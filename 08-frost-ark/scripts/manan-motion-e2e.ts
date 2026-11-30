import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium,type Browser,type Page } from 'playwright';
import { createInitialWorld } from '../src/sim/world';
import { serializeWorld } from '../src/sim/save';
import type { WorldState } from '../src/sim/types';
import { outsideCave } from './p2-cave-fixture';

export function walkFixture(){
 const w=createInitialWorld(202608);
 // Keep the normal start layout and use its clear southeast lane.
 Object.assign(w.player,{x:25.65,y:26.7});
 return w;
}

async function load(page:Page,w:WorldState){
 await page.locator('#action').waitFor({state:'hidden',timeout:6000});
 await page.keyboard.press('i');
 await page.locator('#save-file').setInputFiles({name:'acting-check.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(w))});
 await page.getByText('已载入 JSON 存档。',{exact:true}).waitFor({state:'attached'});
 await page.keyboard.press('Escape');
 await page.locator('#inventory').waitFor({state:'hidden'});
}

async function watchPoses(page:Page){
 await page.evaluate(()=>{
  const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
  const windowWithTrace=window as Window&{mananWalkTrace?:Set<string>;stopMananWatch?:()=>void};
  windowWithTrace.stopMananWatch?.();
  const trace=windowWithTrace.mananWalkTrace=new Set<string>();
  const watcher=new MutationObserver(()=>{if(canvas.dataset.mananPose)trace.add(canvas.dataset.mananPose);});
  watcher.observe(canvas,{attributes:true,attributeFilter:['data-manan-pose']});
  windowWithTrace.stopMananWatch=()=>watcher.disconnect();
 });
}
async function endWatch(page:Page){
 return page.evaluate(()=>{
  const w=window as Window&{mananWalkTrace?:Set<string>;stopMananWatch?:()=>void};
  w.stopMananWatch?.();
  return [...w.mananWalkTrace??[]];
 });
}

export async function runMananMotion(browser:Browser,url:string,dir:string,errors:string[]){
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.on('pageerror',e=>errors.push('Manan motion: '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push('Manan motion: '+m.text());});
 page.on('response',r=>{if(r.status()>=400)errors.push('Manan motion: '+r.status()+' '+r.url());});
 const canvas=page.locator('#game-canvas[data-art-ready=true]');
 try{
  await page.goto(url,{waitUntil:'networkidle'});
  await canvas.waitFor();
  const idle=(facing:string)=>page.locator('#game-canvas[data-manan-pose="manan-'+facing+'"]').waitFor({state:'attached'});
  const fixture=walkFixture();
  for(const [key,side] of [['d','east'],['a','west'],['w','north'],['s','south']]){
   // A real game save places the player in an unobstructed path facing east/west/north/south.
   const w=structuredClone(fixture);
   if(side==='west')w.player.x=26.75;
   if(side==='north'){w.player.x=25.6;w.player.y=25.2;}
   if(side==='south'){w.player.x=25.6;w.player.y=24;}
   await load(page,w);
   await watchPoses(page);
   await page.keyboard.down(key);
   try{
    const prefix='manan-'+side+'-walk-';
    await page.waitForFunction(prefix=>{
     const trace=(window as Window&{mananWalkTrace?:Set<string>}).mananWalkTrace;
     return !!trace?.has(prefix+'4');
    },prefix,{timeout:5000});
    const poses=await endWatch(page);
    assert.deepEqual(poses.filter(x=>x.startsWith(prefix)).slice(0,4),[1,2,3,4].map(n=>prefix+n));
   }finally{await page.keyboard.up(key);}
   await idle(side);
  }
  const edge=walkFixture();
  // At the southeast side, a long held key must return to idle while blocked.
  edge.player.x=27.04;
  await load(page,edge);
  await page.keyboard.down('d');
  try{
   await page.locator('#game-canvas[data-manan-pose^="manan-east-walk"]').waitFor({state:'attached'});
   await idle('east');
   await page.waitForTimeout(200);
   assert.equal(await canvas.getAttribute('data-manan-pose'),'manan-east');
  }finally{await page.keyboard.up('d');}
  const {w}=outsideCave();
  await load(page,w);
  await page.locator('#expedition-context[data-action=cave-enter]').waitFor();
  await page.keyboard.press('e');
  await page.locator('#game-canvas[data-scene=cave]').waitFor();
  await page.keyboard.down('d');
  try{
   await page.locator('#game-canvas[data-scene=cave][data-manan-pose="manan-east-walk-3"]').waitFor({state:'attached'});
   await page.screenshot({path:resolve(dir,'motion-manan-cave.png')});
  }finally{await page.keyboard.up('d');}
  await idle('east');
  console.log('[e2e:manan] four painted walking cycles, idle on release and at deck edge, same motion in cave');
 }finally{await page.close();}
}

if(process.argv[1]?.endsWith('manan-motion-e2e.ts')){
 const dir=resolve('artifacts/manan-motion');mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch(),errors:string[]=[];
 try{await runMananMotion(browser,process.argv[2]??pathToFileURL(resolve('index.html')).href,dir,errors);assert.deepEqual(errors,[]);}
 finally{await browser.close();}
}
