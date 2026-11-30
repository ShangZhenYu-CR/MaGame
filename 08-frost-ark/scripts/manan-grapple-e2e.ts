import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium,type Browser,type Page } from 'playwright';
import { createInitialWorld } from '../src/sim/world';
import { countItem } from '../src/sim/ark';
import { FROST_GRAPPLE } from '../src/sim/grapple-tools';
import { serializeWorld } from '../src/sim/save';
import { exportWorld } from './p2-hook-e2e';

export function mananGrappleFixture(){
 const w=createInitialWorld(72084);
 Object.assign(w.player,{x:26.45,y:26.65,facing:{x:1,y:0}});
 w.sky.debris=[{id:'manan-test-crate',x:30.25,y:26.65,vx:0,vy:0,loot:[{itemId:'driftwood',count:3}]}];
 return w;
}
export async function loadMananGrapple(page:Page){
 const w=mananGrappleFixture();
 await page.locator('#game-canvas[data-art-ready=true]').waitFor();
 await page.keyboard.press('i');
 await page.locator('#save-file').setInputFiles({name:'manan-grapple.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(w))});
 await page.getByText('已载入 JSON 存档。',{exact:true}).waitFor({state:'attached'});
 await page.keyboard.press('Escape');
 await page.locator('#inventory').waitFor({state:'hidden'});
 return countItem(w,'driftwood');
}
export async function aimMananGrapple(page:Page,x:number,y:number){
 const at=await page.locator('#game-canvas').evaluate((el,{x,y})=>{
  const c=el as HTMLCanvasElement,r=c.getBoundingClientRect(),s=Number(c.dataset.tileScale);
  const u=(Number(c.dataset.originX)+x*s)*r.width/c.width,v=(Number(c.dataset.originY)+y*s)*r.height/c.height;
  return {x:r.left+Math.max(16,Math.min(r.width-16,u)),y:r.top+Math.max(16,Math.min(r.height-22,v))};
 },{x,y});
 await page.mouse.move(at.x,at.y);
}

async function startWatch(page:Page){
 await page.evaluate(()=>{
  const el=document.querySelector<HTMLElement>('#game-canvas')!;
  const w=window as Window&{mananGrappleProof?:string[]};
  const seen:string[]=w.mananGrappleProof=[];
  new MutationObserver(()=>{
   const p=el.dataset.mananPose??'';
   if(seen[seen.length-1]!==p)seen.push(p);
  }).observe(el,{attributes:true,attributeFilter:['data-manan-pose']});
 });
}

type MovingCastSample={art:string;stage:string;ropeX:number};
async function checkMovingCast(page:Page,dir:string){
 const w=mananGrappleFixture(),p=w.player;
 Object.assign(p,{x:24.5,y:26.65});
 w.sky.debris=[];
 for(let x=20;x<=34;x++)for(let y=26;y<=28;y++)w.ark.decks[y*w.ark.size+x]=1;
 await page.locator('#action').waitFor({state:'hidden',timeout:6500});
 await page.keyboard.press('i');
 await page.locator('#save-file').setInputFiles({name:'moving-cast.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(w))});
 await page.getByText('已载入 JSON 存档。',{exact:true}).waitFor({state:'attached'});
 await page.keyboard.press('Escape');
 await page.locator('#inventory').waitFor({state:'hidden'});
 await page.evaluate(()=>{
  const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!;
  const seen:MovingCastSample[]=[];
  (window as Window&{movingCast?:MovingCastSample[]}).movingCast=seen;
  const ctx=canvas.getContext('2d')!,begin=ctx.beginPath,move=ctx.moveTo,stroke=ctx.stroke;
  let ropeX:number|undefined;
  ctx.beginPath=function(){ropeX=undefined;return begin.call(ctx);};
  ctx.moveTo=function(x,y){ropeX??=x;return move.call(ctx,x,y);};
  ctx.stroke=function(path?:Path2D){
   if(ctx.strokeStyle==='#bba082'&&ropeX!==undefined)
    seen.push({art:canvas.dataset.mananPose??'',stage:canvas.dataset.mananGrapple??'',ropeX});
   return Reflect.apply(stroke,ctx,path?[path]:[]);
  };
 });
 await aimMananGrapple(page,16.8,p.y);
 await page.mouse.down();
 let released=false;
 try{
  await page.getByText('抓钩蓄力 100%',{exact:true}).waitFor();
  await page.keyboard.down('d');
  try{
   await page.waitForTimeout(120);
   await page.mouse.up();released=true;
   await page.waitForFunction(()=>((window as Window&{movingCast?:MovingCastSample[]}).movingCast??[]).some(f=>f.stage==='cast'&&f.art.startsWith('manan-east-walk')));
  }finally{await page.keyboard.up('d');}
 }finally{if(!released)await page.mouse.up();}
 const proof=await page.evaluate(()=>(window as Window&{movingCast?:MovingCastSample[]}).movingCast??[]);
 const launch=proof.filter(f=>f.stage==='cast');
 assert.ok(launch.length>=2);
 assert.equal(launch[0].art,'manan-west-hook-cast','west throw stays visible despite east movement');
 assert.equal(launch[1].art,'manan-west-hook-cast','the rope origin follows the cast during the release blend');
 assert.ok(launch[1].ropeX>launch[0].ropeX+1,'the actual cast grip travels east while the player keeps moving');
 assert.ok(launch.some(f=>f.art.startsWith('manan-east-walk')),'resume east steps after the visible throw');
 assert.ok((await exportWorld(page)).player.x>p.x+.5,'movement was not stopped by the presentation');
 await page.screenshot({path:resolve(dir,'Manan-Grapple-moving-complete.png')});
}

type MovingReelSample={art:string;stage:string;ropeX:number;ropeY:number};
async function checkMovingReel(page:Page,dir:string){
 const w=mananGrappleFixture(),p=w.player;
 Object.assign(p,{x:26.25,y:26.60});
 p.inventory[0]={itemId:FROST_GRAPPLE,count:1};
 w.sky.debris=[{id:'reel-heavy-test',x:p.x-10.4,y:p.y,vx:0,vy:0,heavy:true,
  loot:[{itemId:'frost_iron_scrap',count:5}]}];
 const ore=countItem(w,'frost_iron_scrap');
 for(let x=24;x<=35;x++)for(let y=26;y<=28;y++)w.ark.decks[y*w.ark.size+x]=1;
 await page.locator('#action').waitFor({state:'hidden',timeout:6500});
 await page.keyboard.press('i');
 await page.locator('#save-file').setInputFiles({name:'moving-reel.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(w))});
 await page.getByText('已载入 JSON 存档。',{exact:true}).waitFor();
 await page.keyboard.press('Escape');
 const samples=()=>page.evaluate(()=>(window as Window&{movingReel?:MovingReelSample[]}).movingReel??[]);
 await page.evaluate(()=>{
  const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas')!,seen:MovingReelSample[]=[];
  (window as Window&{movingReel?:MovingReelSample[]}).movingReel=seen;
  const c=canvas.getContext('2d')!,begin=c.beginPath,move=c.moveTo,stroke=c.stroke;
  let ropeX:number|undefined,ropeY=0;
  c.beginPath=function(){ropeX=undefined;return begin.call(c);};
  c.moveTo=function(x,y){if(ropeX===undefined){ropeX=x;ropeY=y;}return move.call(c,x,y);};
  c.stroke=function(path?:Path2D){
   if(c.strokeStyle==='#e4bb83'&&ropeX!==undefined)
    seen.push({art:canvas.dataset.mananPose??'',stage:canvas.dataset.mananGrapple??'',ropeX,ropeY});
   return Reflect.apply(stroke,c,path?[path]:[]);
  };
 });
 await aimMananGrapple(page,p.x-12.6,p.y);
 await page.mouse.down();
 try{await page.getByText('抓钩蓄力 100%',{exact:true}).waitFor();}
 finally{await page.mouse.up();}
 await page.getByText('正在拉回：冻铁废件',{exact:true}).waitFor({timeout:5000});
 const first=(await samples()).at(-1)!;
 assert.equal(first.art,'manan-west-hook-reel');
 const offset=(await samples()).length;
 await page.keyboard.down('d');
 try{
  await page.waitForFunction(x=>((window as Window&{movingReel?:MovingReelSample[]}).movingReel??[]).some(f=>f.ropeX>x+16),first.ropeX,{timeout:1700});
  const travelling=(await samples()).slice(offset);
  assert.ok(travelling.length>=3&&travelling.every(f=>f.stage==='reel'));
  assert.ok(travelling.every(f=>f.art==='manan-west-hook-reel'),
   'walking east with western cargo must keep the authored western reel: '+JSON.stringify(travelling.slice(0,6)));
  assert.ok(travelling.every(f=>Math.abs(f.ropeY-first.ropeY)<6),'actual rope stroke stays at the raised hand');
  assert.ok((await exportWorld(page)).player.x>p.x+.25,'movement carries on during the reel');
  await page.screenshot({path:resolve(dir,'Manan-Grapple-moving-reel.png')});
 }finally{await page.keyboard.up('d');}
 await page.getByText('已回收入包：冻铁废件 ×5',{exact:true}).waitFor();
 const recovered=await exportWorld(page);
 assert.equal(countItem(recovered,'frost_iron_scrap'),ore+5);
 await page.keyboard.down('d');
 try{await page.locator('#game-canvas[data-manan-pose^="manan-east-walk-"][data-manan-grapple=""]').waitFor({state:'attached'});}
 finally{await page.keyboard.up('d');}
 console.log('[e2e:manan grapple] western grip while walking east, normal displacement, all five ore and locomotion restored');
}

export async function runMananGrapple(browser:Browser,url:string,dir:string,errors:string[]){
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('pageerror',e=>errors.push('Manan grapple page: '+e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push('Manan grapple console: '+m.text());});
 page.on('response',r=>{if(r.status()>=400)errors.push('Manan grapple HTTP '+r.status()+': '+r.url());});
 try{
  await page.goto(url,{waitUntil:'networkidle'});
  const before=await loadMananGrapple(page);
  const canvas=page.locator('#game-canvas');
  const shot=(n:string)=>page.screenshot({path:resolve(dir,'Manan-Grapple-'+n+'.png')});
  const pose=(side:string,stage:string)=>canvas.and(page.locator('[data-manan-pose="manan-'+side+'-hook-'+stage+'"]'));
  await startWatch(page);
  await aimMananGrapple(page,31.8,26.65);
  await page.mouse.down();
  try{
   await pose('east','spin').waitFor({state:'attached'});
   await page.getByText('抓钩蓄力 100%',{exact:true}).waitFor();
   const phase=await canvas.getAttribute('data-grapple-spin');
   assert.ok(phase&&Number.isFinite(+phase));
   await page.waitForFunction(v=>{
    const n=document.getElementById('game-canvas')?.dataset.grappleSpin;return !!n&&n!==v;
   },phase);
   await shot('01-spin');
  }finally{await page.mouse.up();}
  await pose('east','reel').waitFor({state:'attached'});
  await shot('02-reel');
  await page.getByText('已回收入包：浮木板 ×3',{exact:true}).waitFor();
  assert.equal(countItem(await exportWorld(page),'driftwood'),before+3);
  assert.equal(await canvas.getAttribute('data-grapple-spin'),'');
  let observed=await page.evaluate(()=>(window as Window&{mananGrappleProof?:string[]}).mananGrappleProof!);
  const mainStages=observed.filter(p=>p.includes('east-hook-')&&!p.endsWith('-windup'));
  assert.deepEqual(mainStages.slice(0,3),['spin','cast','reel'].map(p=>'manan-east-hook-'+p));
  for(const [side,x,y] of [['south',26.45,33],['north',26.45,20],['west',19,26.65]] as const){
   await aimMananGrapple(page,x,y);
   await page.mouse.down();
   try{
    await pose(side,'spin').waitFor({state:'attached'});
    await page.keyboard.press('Escape');
    await canvas.and(page.locator('[data-manan-grapple=""]')).waitFor({state:'attached'});
    await page.waitForTimeout(125);
    assert.equal(await canvas.getAttribute('data-manan-grapple'),'','cancel leaves the actor in locomotion');
   }finally{await page.mouse.up();}
  }
  observed=await page.evaluate(()=>(window as Window&{mananGrappleProof?:string[]}).mananGrappleProof!);
  assert.equal(observed.filter(p=>p.endsWith('hook-cast')).length,1,'canceled charges never cast');
  await checkMovingCast(page,dir);
  await checkMovingReel(page,dir);
  console.log('[e2e:manan grapple] four aim directions, overhead spin/cast/reel, real loot, canceled charges, no orphan pose');
 }finally{await page.close();}
}

if(process.argv[1]?.endsWith('manan-grapple-e2e.ts')){
 const dir=resolve('artifacts/manan-grapple');mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch(),errors:string[]=[];
 try{await runMananGrapple(browser,process.argv[2]??pathToFileURL(resolve('index.html')).href,dir,errors);assert.deepEqual(errors,[]);}
 finally{await browser.close();}
}
