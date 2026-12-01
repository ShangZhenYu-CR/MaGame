import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import { chromium, type Browser } from 'playwright';
import { createInitialWorld,stepWorld } from '../src/sim/world';
import { helmPoint,setDestination,toggleCruise } from '../src/sim/sky-map';
import { areaAt,gangwayGeometry,toggleGangway } from '../src/sim/island';
import { serializeWorld } from '../src/sim/save';

export function shoreForSurvival(){
  const w=createInitialWorld(),helm=helmPoint(w);
  Object.assign(w.player,helm);
  assert.equal(setDestination(w,'shallows_lantern'),null);
  assert.equal(toggleCruise(w),null);
  stepWorld(w,600);
  const g=gangwayGeometry(w)!;
  Object.assign(w.player,{x:g.x-.5,y:g.y+.5});
  assert.equal(toggleGangway(w),null);
  for(let n=0;n<100&&!w.activeIsland;n++)stepWorld(w,1,{x:1,y:0});
  assert.equal(areaAt(w,w.player.x,w.player.y),'island');
  return w;
}

export async function runP2Rescue(browser:Browser,url:string,dir:string,errors:string[]):Promise<void>{
 const p=await browser.newPage({viewport:{width:1280,height:720}});
 p.on('pageerror',e=>errors.push('rescue page: '+e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push('rescue console: '+m.text());});
 try{
   const w=shoreForSurvival();
   // Shorten setup, not the damage path. The browser's real climate must
   // drive the player to zero; do not import an already unconscious player.
   Object.assign(w.player,{warmth:1,hp:2});
   await p.goto(url,{waitUntil:'networkidle'});
   await p.locator('#game-canvas[data-art-ready=true]').waitFor();
   await p.keyboard.press('i');
   await p.locator('#save-file').setInputFiles({name:'before-fall.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(w))});
   await p.getByText('已载入 JSON 存档。',{exact:true}).waitFor();
   await p.keyboard.press('Escape');
   await p.locator('#game-canvas[data-player-state=down]').waitFor();
   await p.getByText('马楠失去意识',{exact:true}).waitFor();
   await p.keyboard.press('e');await p.keyboard.press('b');
   assert.equal(await p.locator('#build-catalog').isVisible(),false);
   await p.screenshot({path:resolve(dir,'P2-01-01-unconscious.png')});
   await p.locator('#game-canvas[data-player-state=shield]').waitFor();
   await p.getByText('复苏护盾',{exact:true}).waitFor();
   assert.ok(await p.locator('#life-meter').evaluate(e=>(e as HTMLMeterElement).value)>0);
   assert.equal(await p.locator('#expedition-context').getAttribute('data-area'),'ark');
   await p.screenshot({path:resolve(dir,'P2-01-02-rescued.png')});
   console.log('[e2e:P2-01] OK: actual cold triggers fall, locks actions, emergency return and recovery HUD');
 }finally{await p.close();}
}


// The countdown hides nonessential combat UI. When those alerts return,
// the shield and the active weather banner must not obscure one another.
export async function checkWhiteoutRescueLayout(browser:Browser,url:string,dir:string,errors:string[]):Promise<void>{
 const overlaps:string[]=[];
 for(const [width,height] of [[1280,720],[1920,1080]]){
  const p=await browser.newPage({viewport:{width,height}});
  p.on('pageerror',e=>errors.push('whiteout rescue page: '+e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push('whiteout rescue console: '+m.text());});
  p.on('response',r=>{if(r.status()===404)errors.push('whiteout rescue 404: '+r.url());});
  try{
   const w=shoreForSurvival();w.day=5;w.timeOfDay=.80;w.weather='whiteout';w.ambientTemp=-55;
   Object.assign(w.player,{warmth:1,hp:2});
   await p.goto(url,{waitUntil:'networkidle'});
   await p.locator('#game-canvas[data-art-ready=true]').waitFor();
   await p.locator('#save-file').setInputFiles({name:'whiteout-cold-rescue.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(w))});
   await p.locator('#raid-alert[data-phase=active]').waitFor();
   await p.locator('#rescue-status[data-phase=down]').waitFor();
   await p.locator('#raid-alert').waitFor({state:'hidden'});
   const shield=p.locator('#rescue-status[data-phase=shield]');
   await shield.waitFor();await p.locator('#raid-alert[data-phase=active]').waitFor();
   const alert=await p.locator('#raid-alert').boundingBox(),status=await shield.boundingBox();
   assert.ok(alert&&status);
   const gap=status.y-(alert.y+alert.height);
   if(gap<7||status.y+status.height>height)overlaps.push(`${width}x${height} shield gap: ${gap.toFixed(1)}px`);
   await p.screenshot({path:resolve(dir,`P2-whiteout-rescue-${width}x${height}.png`)});

   // A coast medal can expire while waiting for rescue. Trigger a fresh
   // medal on deck with the real merchant card already expanded instead.
   const m=shoreForSurvival();
   m.activeIsland=null;Object.assign(m.player,{x:24.5,y:25.4});
   m.ark.buildings.find(b=>b.defId==='hearth_core')!.fuel=60;
   await p.locator('#save-file').setInputFiles({name:'merchant-hud.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(m))});
   // The previous voyage can already show a merchant after rescue. Wait for this import.
   await p.getByText('已载入 JSON 存档。',{exact:true}).waitFor();
   await p.locator('#sky-event-brief[data-event=merchant]').waitFor();
   await p.keyboard.press('r');
   const award=p.locator('#achievement-toast[data-medal=spark]');
   await award.waitFor();
   const sector=await p.locator('.sector').boundingBox(),medal=await award.boundingBox();
   assert.ok(sector&&medal);
   const sideGap=sector.x-(medal.x+medal.width);
   if(sideGap<7)overlaps.push(`${width}x${height} sector/achievement gap: ${sideGap.toFixed(1)}px`);
   await p.screenshot({path:resolve(dir,`P2-merchant-medal-${width}x${height}.png`)});
  }finally{await p.close();}
 }
 assert.deepEqual(overlaps,[],'Combat status and sector/achievement cards need a visible gap at both launch resolutions.');
 console.log('[e2e:whiteout rescue] shield clears the weather alert and a fresh medal clears the merchant HUD at 1280x720 and 1920x1080');
}

if(process.argv[1]?.endsWith('/p2-rescue-e2e.ts')||process.argv[1]==='scripts/p2-rescue-e2e.ts'){
 const dir=resolve('artifacts/p2-s1');mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch(),errors:string[]=[];
 try{const url=pathToFileURL(resolve('index.html')).href;await runP2Rescue(browser,url,dir,errors);await checkWhiteoutRescueLayout(browser,url,dir,errors);assert.deepEqual(errors,[]);}
 finally{await browser.close();}
}
