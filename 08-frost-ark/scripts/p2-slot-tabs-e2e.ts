import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import { createInitialWorld } from '../src/sim/world';
import { deserializeWorld, serializeWorld } from '../src/sim/save';
import { exportWorld } from './p2-hook-e2e';

const title=(p:Page)=>p.locator('#voyage-title');
const saved=(p:Page,n:number)=>p.locator(`#save-label[data-slot="${n}"][data-saved="true"]`).waitFor();
const manage=async(p:Page)=>{
 await p.keyboard.press('k');await p.locator('#voyage-slot-toggle').click();await title(p).waitFor();
};
const create=async(p:Page,n:number,seed:number)=>{
 await p.locator(`[data-save-slot="${n}"]`).click();
 await p.locator('#voyage-seed').fill(String(seed));
 const start=p.locator('#voyage-start');await start.click();
 await title(p).waitFor({state:'hidden'});await saved(p,n);
};
const read=async(p:Page,id='world-M0')=>p.evaluate(id=>new Promise<{seed:number;metaSeed:number}>((done,fail)=>{
 const r=indexedDB.open('manan-frost-ark',1);
 r.onerror=()=>fail(r.error);
 r.onsuccess=()=>{
  const db=r.result,t=db.transaction('saves'),s=t.objectStore('saves');
  const world=s.get(id),info=s.get(id+':info');
  t.onabort=()=>{db.close();fail(t.error);};
  t.oncomplete=()=>{db.close();done({seed:JSON.parse(world.result).seed,metaSeed:info.result.seed});};
 };
}),id);
async function importVoyage(p:Page,seed:number){
 if(await p.locator('#inventory').isHidden())await p.keyboard.press('i');
 const picker=await chooseImportFile(p);
 await picker.setFiles({name:'replacement.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(createInitialWorld(seed)))});
}
export async function chooseImportFile(p:Page){
 const confirmation=p.waitForEvent('dialog',{timeout:5000}).then(async d=>{
  const type=d.type(),message=d.message();
  await d.accept();assert.equal(type,'confirm');assert.match(message,/当前存档槽 [123]/);
 });
 const [picker]=await Promise.all([p.waitForEvent('filechooser',{timeout:5000}),p.locator('#import').click(),confirmation]);
 return picker;
}
export async function runP2SlotTabs(browser:Browser,url:string,errors:string[]){
 const context=await browser.newContext({viewport:{width:1280,height:720}});
 context.on('page',p=>{
  p.on('pageerror',e=>errors.push('P2 slots tab: '+e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push('P2 slots tab: '+m.text());});
  p.on('response',r=>{if(r.status()===404)errors.push('P2 slots tab 404: '+r.url());});
 });
 try{
  const a=await context.newPage(),b=await context.newPage();
  await a.goto(url,{waitUntil:'networkidle'});await title(a).waitFor();await create(a,1,19001);
  await b.goto(url,{waitUntil:'networkidle'});await saved(b,1);
  assert.equal((await exportWorld(b)).seed,19001);
  const stale=await context.newCDPSession(b);
  await stale.send('Page.setWebLifecycleState',{state:'frozen'});
  await a.bringToFront();
  await importVoyage(a,19005);
  await a.locator('#action').filter({hasText:'已载入 JSON 存档。'}).waitFor();
  await saved(a,1);assert.deepEqual(await read(a),{seed:19005,metaSeed:19005});
  await a.close();
  await stale.send('Page.setWebLifecycleState',{state:'active'});
  await b.bringToFront();
  await b.keyboard.press('g'); // Drop a plank through the real UI, forcing a save.
  const label=b.locator('#save-label');
  // Also cross a periodic autosave (and keep A closed so it cannot mask the bug).
  await b.waitForTimeout(3800);
  assert.deepEqual(await read(b),{seed:19005,metaSeed:19005},'a stale tab must not overwrite a newer voyage or its slot card');
  await label.filter({hasText:/另一页面/}).waitFor({timeout:5000});
  await b.keyboard.press('i');
  const [download]=await Promise.all([b.waitForEvent('download'),b.locator('#export').click()]);
  assert.equal(deserializeWorld(await readFile((await download.path())!,'utf8')).seed,19001,
   'the displaced tab can download its original voyage from the bag');
  await b.reload({waitUntil:'networkidle'});await saved(b,1);
  assert.equal((await exportWorld(b)).seed,19005);

  // Even the explicit two-click restart must not overwrite a newly changed
  // slot if another tab writes after the user saw the confirmation.
  await manage(b);await b.locator('#voyage-seed').fill('19006');
  const start=b.locator('#voyage-start');
  await start.click();await start.filter({hasText:/确认覆盖/}).waitFor();
  await stale.send('Page.setWebLifecycleState',{state:'frozen'});
  const second=await context.newPage();
  await second.goto(url,{waitUntil:'networkidle'});await saved(second,1);
  await importVoyage(second,19007);
  await second.locator('#action').filter({hasText:'已载入 JSON 存档。'}).waitFor();
  await second.close();
  await stale.send('Page.setWebLifecycleState',{state:'active'});
  await b.bringToFront();await start.click();
  await b.locator('#voyage-prompt').filter({hasText:/刚更新.*未覆盖/}).waitFor();
  assert.deepEqual(await read(b),{seed:19007,metaSeed:19007});
  assert.equal((await exportWorld(b)).seed,19005,'failure does not replace the current in-memory voyage');

  // Different tabs can simultaneously write different slots.
  const other=await context.newPage();await other.goto(url,{waitUntil:'networkidle'});await saved(other,1);
  await create(b,2,19002);
  await other.keyboard.press('g');await saved(other,1);
  await b.bringToFront();await b.keyboard.press('g');await saved(b,2);
  assert.deepEqual(await read(b,'world-P2-S2'),{seed:19002,metaSeed:19002});
  assert.deepEqual(await read(b),{seed:19007,metaSeed:19007});
  console.log('[e2e:P2 slot concurrency] OK: replacement survives stale drop and autosave; stale export, reload, concurrent confirmation and independent slots');
 }finally{await context.close();}
}
if(process.argv[1]?.endsWith('p2-slot-tabs-e2e.ts')){
 const b=await chromium.launch(),errors:string[]=[];
 try{await runP2SlotTabs(b,process.env.FROST_SLOT_URL??pathToFileURL(resolve('index.html')).href,errors);assert.deepEqual(errors,[]);}
 finally{await b.close();}
}
