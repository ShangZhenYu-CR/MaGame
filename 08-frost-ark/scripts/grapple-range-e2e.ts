import assert from 'node:assert/strict';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { createInitialWorld } from '../src/sim/world';
import { aimEnd } from '../src/sim/cloud';
import type { Vec2 } from '../src/sim/types';

type LineProof={start:Vec2;rope?:Vec2;phase:string};
type ProbeWindow=Window&{grappleLines?:LineProof[]};

export async function runGrappleRange(browser:Browser,baseUrl:string,outDir:string,errors:string[]){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  try{
    page.on('pageerror',e=>errors.push('Grapple range: '+e.message));
    page.on('console',e=>{if(e.type()==='error')errors.push('Grapple range: '+e.text());});
    // Observe actual Canvas paths, not a second copy of the socket math.
    await page.addInitScript(()=>{
      const probe=window as ProbeWindow,seen:LineProof[]=probe.grappleLines=[];
      const ctx=CanvasRenderingContext2D.prototype;
      const begin=ctx.beginPath,move=ctx.moveTo,stroke=ctx.stroke;
      const points=new WeakMap<CanvasRenderingContext2D,Vec2>();
      let rope:Vec2|undefined;
      ctx.beginPath=function(){points.delete(this);return begin.call(this);};
      ctx.moveTo=function(x,y){if(!points.has(this))points.set(this,{x,y});return move.call(this,x,y);};
      ctx.stroke=function(path?:Path2D){
        if(this.canvas.id==='game-canvas'){
          const start=points.get(this);
          if(this.strokeStyle==='#cda67a')rope=start;
          if(this.strokeStyle==='#ffedb9'&&start){
            const phase=this.canvas.dataset.grappleSpin??'';
            if(!seen.length||seen.at(-1)?.phase!==phase){
              seen.push({start,rope,phase});if(seen.length>32)seen.shift();
            }
          }
        }
        return Reflect.apply(stroke,this,path?[path]:[]);
      };
    });
    await page.goto(baseUrl,{waitUntil:'networkidle'});
    await page.locator('#game-canvas[data-art-ready=true]').waitFor();
    const w=createInitialWorld(202608);
    w.day=5;w.timeOfDay=.845;w.weather='whiteout';w.ambientTemp=-55;w.player.warmth=8;
    await page.keyboard.press('i');
    await page.locator('#save-file').setInputFiles({name:'whiteout-range.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(w))});
    await page.getByText('已载入 JSON 存档。',{exact:true}).waitFor();
    await page.keyboard.press('Escape');
    const view=page.locator('#game-canvas');
    const coord=await view.evaluate((e,p)=>{
      const bounds=e.getBoundingClientRect(),s=Number(e.dataset.tileScale);
      return {x:bounds.left+Number(e.dataset.originX)+s*(p.x-9.5),y:bounds.top+Number(e.dataset.originY)+s*p.y};
    },{x:w.player.x,y:w.player.y});
    await page.mouse.move(coord.x,coord.y);
    await page.mouse.down();
    await page.getByText('抓钩蓄力 100%',{exact:true}).waitFor({timeout:4000});
    const cursor={x:w.player.x-9.5,y:w.player.y};
    Object.assign(w.player.grapple,{targetX:cursor.x,targetY:cursor.y,charging:true,charge:1});
    const end=aimEnd(w,cursor);
    await page.waitForFunction(()=>((window as ProbeWindow).grappleLines??[]).filter(f=>f.phase&&f.rope).length>=4);
    const traces=await page.evaluate(()=>((window as ProbeWindow).grappleLines??[]).filter(f=>f.phase&&f.rope).slice(-4));
    assert.equal(traces.length,4);
    for(const frame of traces)assert.deepEqual(frame.start,frame.rope,'preview and rope start on the same moving fist');
    assert.ok(new Set(traces.map(f=>JSON.stringify(f.start))).size>1,'the common origin tracks the spinning pose');
    const colored=(active:boolean)=>view.evaluate((el,p)=>{
      const cv=el as HTMLCanvasElement;
      const s=Number(cv.dataset.tileScale),ox=Number(cv.dataset.originX),oy=Number(cv.dataset.originY);
      const a=p.active?(window as ProbeWindow).grappleLines!.at(-1)!.start:p.last, b={x:ox+s*p.end.x,y:oy+s*p.end.y};
      const c=cv.getContext('2d')!;let hits=0;
      for(let i=30;i<a.x-b.x-15;i++){
        const y=a.y+(b.y-a.y)*i/(a.x-b.x);
        for(let j=-1;j<=1;j++){
          const [r,g,b2]=c.getImageData(Math.round(a.x-i),Math.round(y+j),1,1).data;
          if(r>230&&g>195&&b2<220){hits++;break;}
        }
      }
      return hits;
    },{active,end,last:traces.at(-1)!.start});
    const before=await colored(true);
    assert.ok(before>150,`range line should be visible above whiteout, only ${before} bright pixels`);
    await page.screenshot({path:join(outDir,'grapple-range-whiteout.png')});
    await page.keyboard.press('Escape');
    await page.locator('#meter').waitFor({state:'hidden'});
    await view.and(page.locator('[data-manan-grapple=""]')).waitFor({state:'attached'});
    const after=await colored(false);
    assert.ok(after<before/5,'cancel removes painted charge range');
    await page.mouse.up();
    console.log('[e2e-visual:grapple-range] OK: moving fist shares exact rope and preview origin, whiteout visibility and cancel');
  }finally{await page.close();}
}
