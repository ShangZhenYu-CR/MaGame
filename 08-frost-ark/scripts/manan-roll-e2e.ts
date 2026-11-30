import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium,type Browser,type Page } from 'playwright';
import { createInitialWorld } from '../src/sim/world';
import { outsideCave } from './p2-cave-fixture';
import { serializeWorld } from '../src/sim/save';
import type { WorldState } from '../src/sim/types';

export function mananRollFixture(x=25.4,y=26.8){
 const w=createInitialWorld(22018);Object.assign(w.player,{x,y});
 return w;
}
export async function loadMananRoll(page:Page,w:WorldState){
 await page.locator('#game-canvas[data-art-ready=true]').waitFor();
 await page.locator('#action').waitFor({state:'hidden',timeout:6500});
 await page.keyboard.press('i');
 await page.locator('#save-file').setInputFiles({name:'manan-roll.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(w))});
 await page.getByText('已载入 JSON 存档。',{exact:true}).waitFor({state:'attached'});
 await page.keyboard.press('Escape');
 await page.locator('#inventory').waitFor({state:'hidden'});
}

type RollProof=Window&{mananRollObserved?:string[];endMananRollObserve?:()=>void};
async function verifyMotion(page:Page,key:string,side:string){
 const prefix='manan-'+side+'-roll-';
 await page.evaluate(()=>{
  const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!,w=window as RollProof;
  w.endMananRollObserve?.();
  const seen:string[]=w.mananRollObserved=[];
  const observation=new MutationObserver(()=>{
   const pose=canvas.dataset.mananPose??'';
   if(pose!==seen.at(-1))seen.push(pose);
  });
  observation.observe(canvas,{attributes:true,attributeFilter:['data-manan-pose']});
  w.endMananRollObserve=()=>observation.disconnect();
 });
 await page.keyboard.down(key);
 try{await page.keyboard.press('Space');}finally{await page.keyboard.up(key);}
 await page.waitForFunction(prefix=>{
  const seen=(window as RollProof).mananRollObserved??[];
  return seen.includes(prefix+'tuck')&&seen.includes(prefix+'land')&&seen.includes(prefix+'rise')
   && !document.getElementById('game-canvas')?.dataset.mananPose?.includes('-roll-');
 },prefix,{timeout:4500});
 const stages=await page.evaluate(()=>{
  const w=window as RollProof;w.endMananRollObserve?.();return w.mananRollObserved??[];
 });
 const sequence=stages.filter(p=>p.startsWith(prefix)&&!p.endsWith('-brace'));
 assert.deepEqual(sequence,['tuck','land','rise'].map(s=>prefix+s));
}

export async function runMananRoll(browser:Browser,url:string,dir:string,errors:string[]){
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>errors.push('Manan roll: '+e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push('Manan roll: '+m.text());});
 p.on('response',r=>{if(r.status()>=400)errors.push('Manan roll HTTP '+r.status()+': '+r.url());});
 try{
  await p.goto(url,{waitUntil:'networkidle'});
  for(const [key,side,x,y] of [['d','east',25.1,26.8],['a','west',25.6,26.8],['w','north',25.6,26.5],['s','south',25.6,23.3]] as const){
   await loadMananRoll(p,mananRollFixture(x,y));
   await verifyMotion(p,key,side);
  }
  await loadMananRoll(p,outsideCave().w);
  await p.locator('#expedition-context[data-action=cave-enter]').waitFor();
  await p.keyboard.press('e');
  await p.locator('#game-canvas[data-scene=cave]').waitFor();
  await verifyMotion(p,'d','east');
  await p.screenshot({path:resolve(dir,'Manan-Roll-cave-finished.png')});
  console.log('[e2e:manan roll] four directions and cave, actual tuck/land/rise frames, return to control');
 }finally{await p.close();}
}

if(process.argv[1]?.endsWith('manan-roll-e2e.ts')){
 const dir=resolve('artifacts/manan-roll');mkdirSync(dir,{recursive:true});
 const b=await chromium.launch(),errors:string[]=[];
 try{await runMananRoll(b,process.argv[2]??pathToFileURL(resolve('index.html')).href,dir,errors);assert.deepEqual(errors,[]);}
 finally{await b.close();}
}
