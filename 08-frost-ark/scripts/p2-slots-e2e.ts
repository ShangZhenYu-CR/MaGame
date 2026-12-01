import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium,type Browser } from 'playwright';
import { countItem } from '../src/sim/ark';
import { daySpeed,difficultyOf,type Difficulty } from '../src/sim/challenge';
import { exportWorld } from './p2-hook-e2e';
import { createInitialWorld } from '../src/sim/world';
import { serializeWorld } from '../src/sim/save';
import { chooseImportFile } from './p2-slot-tabs-e2e';

async function verifyImportDestination(browser:Browser,url:string,errors:string[]){
 const p=await browser.newPage({viewport:{width:1280,height:720}}),title=p.locator('#voyage-title');
 p.on('pageerror',e=>errors.push('P2-38 import destination: '+e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push('P2-38 import destination: '+m.text());});
 p.on('response',r=>{if(r.status()===404)errors.push('P2-38 import destination 404: '+r.url());});
 const choose=(n:number)=>p.locator(`[data-save-slot="${n}"]`).click();
 const saved=(n:number)=>p.locator(`#save-label[data-slot="${n}"][data-saved="true"]`).waitFor({state:'attached'});
 const create=async(seed:number)=>{
  await p.locator('#voyage-seed').fill(String(seed));
  await p.locator('#voyage-start').click();await title.waitFor({state:'hidden'});
 };
 const manage=async()=>{await p.keyboard.press('k');await p.locator('#voyage-slot-toggle').click();await title.waitFor();};
 const message=async(accept:boolean)=>{
  const dialog=p.waitForEvent('dialog',{timeout:5000});
  const clicked=p.locator('#import').click();
  const prompt=await dialog;
  const text=prompt.message(),type=prompt.type();
  if(accept)await prompt.accept();else await prompt.dismiss();
  await clicked;assert.equal(type,'confirm');
  return text;
 };
 try{
  await p.goto(url,{waitUntil:'networkidle'});await title.waitFor();
  await create(717001);await saved(1);await manage();await choose(2);
  assert.equal(await p.locator('[data-save-slot="2"]').getAttribute('data-filled'),'false');
  assert.match(await p.locator('#voyage-prompt').innerText(),/点选存档槽不会切换航程/);
  await p.locator('#voyage-close').click();await title.waitFor({state:'hidden'});
  await p.keyboard.press('Escape');await p.keyboard.press('i');
  let pickers=0;p.on('filechooser',()=>{pickers++;});
  const declined=await message(false);
  assert.match(declined,/当前存档槽 1/);assert.match(declined,/先导出 JSON/);
  assert.equal(pickers,0);
  await p.reload({waitUntil:'networkidle'});await saved(1);
  assert.equal((await exportWorld(p)).seed,717001);
  await manage();await choose(2);await create(717002);await saved(2);
  await p.keyboard.press('i');
  const chooser=p.waitForEvent('filechooser',{timeout:5000});
  const [file,allowed]=await Promise.all([chooser,message(true)]);
  assert.match(allowed,/当前存档槽 2/);assert.equal(pickers,1);
  await file.setFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(createInitialWorld(717003)))});
  await p.getByText('已载入 JSON 存档。',{exact:true}).waitFor({state:'attached'});
  await p.reload({waitUntil:'networkidle'});await saved(2);
  assert.equal((await exportWorld(p)).seed,717003);
  await manage();await choose(1);await p.locator('#voyage-resume').click();await title.waitFor({state:'hidden'});await saved(1);
  assert.equal((await exportWorld(p)).seed,717001);
  console.log('[e2e:P2-38 import destination] OK: highlight-only warns about real slot; Cancel never opens chooser; actual switch imports only into slot 2');
 }finally{await p.close();}
}

export async function runP2Slots(browser:Browser,url:string,dir:string,errors:string[]){
 const p=await browser.newPage({viewport:{width:1280,height:720}}),title=p.locator('#voyage-title');
 p.on('pageerror',e=>errors.push('P2-38 slots page: '+e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push('P2-38 slots console: '+m.text());});
 p.on('response',r=>{if(r.status()===404)errors.push('P2-38 slots 404: '+r.url());});
 const shot=(n:string)=>p.screenshot({path:resolve(dir,'P2-38-'+n+'.png')});
 const choose=(n:number)=>p.locator(`[data-save-slot="${n}"]`).click();
 const manage=async()=>{await p.keyboard.press('k');await p.locator('#voyage-slot-toggle').click();await title.waitFor();};
 const create=async(n:number,seed:number,diff:Difficulty)=>{
  await choose(n);await p.locator('#voyage-difficulty').selectOption(diff);
  await p.locator('#voyage-seed').fill(String(seed));
  await p.locator('#voyage-start').click();await title.waitFor({state:'hidden'});
  await p.locator(`#save-label[data-slot="${n}"]`).waitFor({state:'attached'});
  const world=await exportWorld(p);assert.equal(world.seed,seed);assert.equal(difficultyOf(world),diff);return world;
 };
 // Corrupt only disposable test records, after creating real saves in the UI.
 const rawSlot=async(key:string,replacement?:string)=>p.evaluate(({key,replacement})=>new Promise<unknown>((done,fail)=>{
  const request=indexedDB.open('manan-frost-ark',1);
  request.onerror=()=>fail(request.error);
  request.onsuccess=()=>{
   const db=request.result,tx=db.transaction('saves',replacement===undefined?'readonly':'readwrite'),store=tx.objectStore('saves');
   const result=replacement===undefined?store.get(key):store.put(replacement,key);
   tx.oncomplete=()=>{db.close();done(result.result);};
   tx.onabort=()=>{db.close();fail(tx.error);};
  };
 }),{key,replacement});
 try{
  await p.goto(url,{waitUntil:'networkidle'});await title.waitFor();
  assert.equal(await title.locator('[data-filled=false]').count(),3);
  await shot('01-fresh-title-three-slots');
  const first=await create(1,19001,'relaxed');
  const wood=countItem(first,'driftwood');
  await p.keyboard.press('g');
  assert.equal(countItem(await exportWorld(p),'driftwood'),wood-1);
  await manage();await create(2,19002,'hardcore');
  assert.equal(countItem(await exportWorld(p),'driftwood'),wood);
  await p.keyboard.press('k');
  await p.locator('#day-pace').selectOption('2');
  const shake=p.locator('#settings-shake');
  await shake.uncheck();
  await p.locator('#music-volume').fill('43');
  await shot('02-settings-and-pace');
  await p.keyboard.press('Escape');
  assert.equal(daySpeed(await exportWorld(p)),2);
  await p.reload({waitUntil:'networkidle'});
  await p.locator('#save-label[data-slot="2"]').waitFor({state:'attached'});
  await p.keyboard.press('k');
  assert.equal(await p.locator('#day-pace').inputValue(),'2');
  assert.equal(await p.locator('#music-volume').inputValue(),'43');
  assert.equal(await p.locator('#settings-shake').isChecked(),false);
  await p.locator('#voyage-slot-toggle').click();await title.waitFor();
  await create(3,19003,'standard');
  await manage();
  assert.equal(await title.locator('[data-filled=true]').count(),3);
  await shot('03-three-filled-isolated');
  await choose(1);await p.locator('#voyage-resume').click();await title.waitFor({state:'hidden'});
  const back=await exportWorld(p);
  assert.equal(back.seed,19001);assert.equal(difficultyOf(back),'relaxed');
  assert.equal(countItem(back,'driftwood'),wood-1);assert.equal(daySpeed(back),1);
  await p.locator('#save-file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{invalid')});
  await p.getByText(/导入失败/).waitFor({state:'attached'});
  assert.equal((await exportWorld(p)).seed,19001);
  await p.reload({waitUntil:'networkidle'});await p.locator('#save-label[data-slot="1"]').waitFor({state:'attached'});
  assert.equal((await exportWorld(p)).seed,19001);
  await p.locator('#save-label[data-saved="true"]').waitFor({state:'attached'});
  const damaged='{"interrupted":';
  const firstMeta=await rawSlot('world-M0:info');
  await rawSlot('world-M0',damaged);
  await p.reload({waitUntil:'networkidle'});
  await title.waitFor({timeout:5000});
  await p.getByText('存档无法读取',{exact:true}).waitFor();
  assert.equal(await p.locator('#voyage-resume').isDisabled(),true);
  assert.equal(await p.locator('#voyage-close').isDisabled(),true);
  await p.keyboard.press('Escape');
  await p.locator('#fuel-hearth').click();
  assert.equal(await title.isVisible(),true);
  // Exercise the real visibility-save listener and wait past one autosave interval.
  await p.evaluate(()=>{
   Object.defineProperty(document,'hidden',{configurable:true,value:true});
   try{document.dispatchEvent(new Event('visibilitychange'));}
   finally{Reflect.deleteProperty(document,'hidden');}
  });
  await p.waitForTimeout(3200);
  await shot('04-unreadable-slot-recovery');
  assert.equal(await rawSlot('world-M0'),damaged);
  assert.deepEqual(await rawSlot('world-M0:info'),firstMeta);
  await choose(2);await p.locator('#voyage-resume').click();await title.waitFor({state:'hidden'});
  await p.locator('#save-label[data-slot="2"][data-saved="true"]').waitFor({state:'attached'});
  const recovered=await exportWorld(p);
  assert.equal(recovered.seed,19002);assert.equal(difficultyOf(recovered),'hardcore');
  assert.equal(countItem(recovered,'driftwood'),wood);assert.equal(daySpeed(recovered),2);
  assert.equal(await rawSlot('world-M0'),damaged);
  assert.deepEqual(await rawSlot('world-M0:info'),firstMeta);
  await p.reload({waitUntil:'networkidle'});
  await p.locator('#save-label[data-slot="2"][data-saved="true"]').waitFor({state:'attached'});
  assert.equal((await exportWorld(p)).seed,19002);
  await manage();await choose(1);await p.locator('#voyage-resume').click();
  await p.getByText('存档无法读取',{exact:true}).waitFor();
  await p.locator('#voyage-start').click();
  await p.locator('#voyage-start').filter({hasText:'确认覆盖槽 1'}).waitFor();
  assert.match(await p.locator('#voyage-start').innerText(),/确认覆盖槽 1/);
  assert.equal(await rawSlot('world-M0'),damaged);
  // Choosing a different slot cancels confirmation, without touching the bytes.
  await choose(2);await choose(1);await p.locator('#voyage-seed').fill('19004');
  await p.locator('#voyage-start').click();
  assert.equal(await rawSlot('world-M0'),damaged);
  await p.locator('#voyage-start').click();await title.waitFor({state:'hidden'});
  await p.locator('#save-label[data-slot="1"][data-saved="true"]').waitFor({state:'attached'});
  assert.equal((await exportWorld(p)).seed,19004);
  assert.notEqual(await rawSlot('world-M0'),damaged);
  console.log('[e2e:P2-38 recovery] OK: malformed startup slot stays intact, healthy save and settings resume, explicit overwrite only');
  // Hold only the named reads, not the import handler, saving, or browser UI.
  await p.evaluate(()=>{
   const reads=new Map<string,()=>void>(),finished=new Set<string>(),native=File.prototype.text;
   File.prototype.text=function(){
    if(!this.name.startsWith('held-'))return native.call(this);
    return new Promise<void>(done=>reads.set(this.name,done)).then(()=>native.call(this)).then(raw=>{
     queueMicrotask(()=>queueMicrotask(()=>finished.add(this.name)));
     return raw;
    });
   };
   Object.assign(window,{heldImportReads:reads,finishedImportReads:finished});
  });
  const isSaved=(n:number)=>p.locator(`#save-label[data-slot="${n}"][data-saved="true"]`).waitFor({state:'attached'});
  const resume=async(n:number)=>{
   await manage();await choose(n);await p.locator('#voyage-resume').click();await title.waitFor({state:'hidden'});
   await isSaved(n);
  };
  const importFile=async(name:string,seed:number)=>{
   if(await p.locator('#inventory').isHidden())await p.keyboard.press('i');
   const picker=await chooseImportFile(p);
   await picker.setFiles({name,mimeType:'application/json',buffer:Buffer.from(serializeWorld(createInitialWorld(seed)))});
   if(name.startsWith('held-'))await p.waitForFunction(name=>Reflect.get(window,'heldImportReads').has(name),name);
  };
  const release=async(name:string)=>{
   await p.evaluate(name=>{
    const reads=Reflect.get(window,'heldImportReads');
    reads.get(name)();reads.delete(name);
   },name);
   await p.waitForFunction(name=>Reflect.get(window,'finishedImportReads').has(name),name);
  };
  const savedSeed=async(key:string)=>JSON.parse(String(await rawSlot(key))).seed;
  const result=p.locator('#action');
  const expectImport=async()=>result.filter({hasText:'已载入 JSON 存档。'}).waitFor();
  const expectCancel=async()=>result.filter({hasText:/导入已取消|已载入 JSON 存档/}).waitFor({timeout:5000});

  await importFile('held-slot-switch.json',19099);
  await p.keyboard.press('Escape');
  await resume(2);
  assert.equal((await exportWorld(p)).seed,19002);
  await release('held-slot-switch.json');await expectCancel();await isSaved(2);
  await shot('05-import-slot-switch');
  assert.equal(await savedSeed('world-M0'),19004);
  assert.equal(await savedSeed('world-P2-S2'),19002,'a pending import must not overwrite a different slot');
  assert.match(await result.innerText(),/导入已取消/);
  await resume(1);assert.equal((await exportWorld(p)).seed,19004);
  await importFile('held-same-slot-restart.json',19096);
  await p.keyboard.press('Escape');await manage();await choose(1);
  await p.locator('#voyage-seed').fill('19005');await p.locator('#voyage-start').click();
  await p.locator('#voyage-start').click();await title.waitFor({state:'hidden'});await isSaved(1);
  await release('held-same-slot-restart.json');await expectCancel();await isSaved(1);
  assert.equal(await savedSeed('world-M0'),19005,'a pending import must not overwrite a new voyage in the same slot');
  assert.match(await result.innerText(),/导入已取消/);

  await importFile('held-older-import.json',19097);
  await importFile('newer-import.json',19098);await expectImport();await isSaved(1);
  assert.equal((await exportWorld(p)).seed,19098);
  await release('held-older-import.json');
  assert.equal((await exportWorld(p)).seed,19098,'a slower earlier import must lose to the newer selection');
  assert.equal(await savedSeed('world-M0'),19098);

  // Selecting a second file also supersedes the first before either changes the world.
  await importFile('held-first-selection.json',19095);
  await importFile('held-second-selection.json',19094);
  await release('held-first-selection.json');
  assert.equal((await exportWorld(p)).seed,19098);
  assert.equal(await savedSeed('world-M0'),19098);
  await release('held-second-selection.json');await expectImport();await isSaved(1);
  assert.equal(await savedSeed('world-M0'),19094);
  await p.reload({waitUntil:'networkidle'});await isSaved(1);assert.equal((await exportWorld(p)).seed,19094);
  await resume(2);assert.equal((await exportWorld(p)).seed,19002);
  await p.reload({waitUntil:'networkidle'});await isSaved(2);assert.equal((await exportWorld(p)).seed,19002);
  console.log('[e2e:P2-38 import isolation] OK: delayed import canceled across slot switch and same-slot restart; newer import wins; reload preserves both');
  // Keep the second store completion pending while using the real file chooser.
  // The previous success notice must not authorize Escape against a still-switching world.
  await p.evaluate(()=>{
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(value:unknown,key?:IDBValidKey){
    const request=put.call(this,value,key);
    if(key==='world-P2-S2'&&typeof value==='string'&&JSON.parse(value).seed===19102){
     const tx=this.transaction,complete=tx.oncomplete;
     tx.oncomplete=function(event){
      Reflect.set(window,'finishHeldStore',()=>complete?.call(tx,event));
     };
    }
    return request;
   };
  });
  await importFile('repeat-first.json',19101);await expectImport();
  await importFile('repeat-second.json',19102);
  await p.waitForFunction(()=>typeof Reflect.get(window,'finishHeldStore')==='function');
  assert.notEqual(await result.innerText(),'已载入 JSON 存档。','a previous success is stale while the new import is still committing');
  assert.equal((await exportWorld(p)).seed,19101);
  await p.keyboard.press('Escape');await p.locator('#inventory').waitFor();
  await p.evaluate(()=>Reflect.get(window,'finishHeldStore')());
  await expectImport();
  assert.equal((await exportWorld(p)).seed,19102);
  await p.keyboard.press('Escape');await p.locator('#inventory').waitFor({state:'hidden'});
  console.log('[e2e:P2-38 repeat import] OK: fresh status, actual storage completion and one Escape after the new success');
  console.log('[e2e:P2-38] OK: 3 isolated seeds and independent worlds, custom difficulty & pace, persisted mix/shake, safe invalid import');
 }finally{await p.close();}
 await verifyImportDestination(browser,url,errors);
}
if(process.argv[1]?.endsWith('/p2-slots-e2e.ts')||process.argv[1]==='scripts/p2-slots-e2e.ts'){
 const dir=resolve('artifacts/p2-s7');mkdirSync(dir,{recursive:true});const b=await chromium.launch(),errors:string[]=[];
 try{await runP2Slots(b,process.env.FROST_SLOT_URL??pathToFileURL(resolve('index.html')).href,dir,errors);assert.deepEqual(errors,[]);}finally{await b.close();}
}
