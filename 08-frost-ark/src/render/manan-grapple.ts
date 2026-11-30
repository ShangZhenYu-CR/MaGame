import type { Vec2,WorldState } from '../sim/types';
import { spinSockets } from './manan-spin-sockets';

const dirs=['south','north','east','west'] as const;
export type MananSide=typeof dirs[number];
export const sideFor=(x:number,y:number):MananSide=>Math.abs(x)>Math.abs(y)?(x<0?'west':'east'):(y<0?'north':'south');
const phases=['windup','cast','reel'] as const;
type GrappleStage=typeof phases[number];
const sheets=Object.fromEntries(dirs.map(dir=>[dir,Object.fromEntries(phases.map(stage=>[stage,'manan-'+dir+'-hook-'+stage]))])) as Record<MananSide,Record<GrappleStage,string>>;
const spinArt=(dir:MananSide)=>'manan-'+dir+'-hook-spin';
export const MANAN_GRAPPLE_ART=dirs.flatMap(dir=>[...Object.values(sheets[dir]),spinArt(dir)]);
type Points=readonly [number,number,number,number];
// [Free fist x/y, lantern glass x/y], authored on 128×128 source frames.
const anchors:Record<MananSide,Record<GrappleStage,Points>>={
 south:{windup:[81,32,37,81],cast:[80,44,33,72],reel:[80,37,30,73]},
 north:{windup:[44,26,88,80],cast:[41,6,95,80],reel:[42,30,101,72]},
 east:{windup:[56,34,82,76],cast:[112,25,86,77],reel:[52,40,93,70]},
 west:{windup:[82,29,48,77],cast:[20,29,56,76],reel:[72,40,40,70]},
};
export function mananGrapplePose(w:WorldState){
 const {grapple:g,x,y,facing}=w.player;
 if(!g.charging&&!g.active)return undefined;
 const cargo=g.caughtDebrisId?w.sky.debris.find(d=>d.id===g.caughtDebrisId):undefined;
 const dx=(cargo?.x??g.targetX)-x,dy=(cargo?.y??g.targetY)-y;
 const side=dx||dy?sideFor(dx,dy):sideFor(facing.x,facing.y);
 const caught=!!g.caughtDebrisId;
 if(g.charging&&g.charge>=.10){
  const [hx,hy,lx,ly]=spinSockets[side];
  return {art:spinArt(side),stage:'spin',side,fist:{x:hx,y:hy},lamp:{x:lx,y:ly},rotation:0,overhead:true};
 }
 const stage:GrappleStage=g.charging?'windup':caught||g.charge>=1?'reel':'cast';
 const [hx,hy,lx,ly]=anchors[side][stage];
 const lean=side==='east'?1:side==='west'?-1:0;
 const rotation=lean*(stage==='cast'?.035:stage==='reel'?-.035+.018*Math.sin(w.tick*.78):0);
 return {art:sheets[side][stage],stage,side,fist:{x:hx,y:hy},lamp:{x:lx,y:ly},rotation,overhead:false};
}
export function mananPoint(point:Vec2,width:number,height:number,scale:number,rotation:number):Vec2{
 const dx=(point.x-64)*width*scale/128,dy=(point.y-121)*height*scale/128;
 if(!rotation)return {x:dx,y:dy};
 const sin=Math.sin(rotation),cos=Math.cos(rotation);
 return {x:dx*cos-dy*sin,y:dx*sin+dy*cos};
}
