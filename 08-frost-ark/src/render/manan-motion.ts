import { incapacitated } from '../sim/rescue';
import { rolling,rollAge,ROLL_TICKS } from '../sim/roll';
import type { Vec2,WorldState } from '../sim/types';

export const MANAN_SIZE=1.43;
const stride=.24; // World tiles between two consecutive painted poses.
const sides=['south','north','east','west'] as const;
type Side=typeof sides[number];
const poses=Object.fromEntries(sides.map(d=>[d,[
  'manan-'+d,...[1,2,3,4].map(n=>'manan-'+d+'-walk-'+n),
]])) as Record<Side,string[]>;
export const MANAN_ART=sides.flatMap(d=>poses[d]);

// Lantern-glass centers on the 128px frames, including the original idle poses.
const lamps:Record<Side,readonly (readonly [number,number])[]>={
  south:[[48,77],[45,70],[46,73],[45,70],[47,73]],
  north:[[83,80],[85,78],[82,77],[87,77],[87,71]],
  east:[[64,83],[64,77],[63,76],[64,76],[63,77]],
  west:[[52,72],[46,64],[45,66],[44,66],[45,66]],
};

export interface MananPose {
  art:string; width:number; height:number; scale:number; rotation:number; lantern:Vec2;
}

/** Presentation only. Use travelled ground distance, not key presses or wall-clock time. */
export class MananMotion {
  private world?:WorldState;
  private scene='';
  private x=0;private y=0;private tick=-1;
  private travel=0;
  private idleSince=0;

  sample(w:WorldState,scene:'surface'|'cave'):MananPose {
    const p=w.player;
    const side:Side=Math.abs(p.facing.x)>Math.abs(p.facing.y)?
      (p.facing.x<0?'west':'east'):(p.facing.y<0?'north':'south');
    const down=incapacitated(w),tumble=rolling(w);
    const moving=!down&&!tumble&&(p.vx!==0||p.vy!==0);
    const distance=Math.hypot(p.x-this.x,p.y-this.y);
    const continuous=this.world===w&&scene===this.scene&&w.tick>=this.tick&&distance<=.6;
    if(!continuous||moving||down||tumble)this.idleSince=w.tick;
    if(!continuous||!moving)this.travel=0;
    else if(w.tick>this.tick)this.travel=(this.travel+distance)%(stride*4);
    this.world=w;this.scene=scene;this.x=p.x;this.y=p.y;this.tick=w.tick;
    const frame=moving?1+Math.min(3,Math.floor(this.travel/stride)):0;
    const breath=moving||down||tumble?0:.5-.5*Math.cos((w.tick-this.idleSince)*Math.PI/39);
    const height=MANAN_SIZE*(1+.015*breath);
    const ease=tumble?Math.sin(Math.PI*rollAge(w)/ROLL_TICKS):0;
    const age=w.tick-(p.rescue.startedAt??w.tick);
    const rotation=down?(scene==='cave'?1.27:Math.max(0,Math.min(1,age/14))*1.49):
      tumble?(scene==='cave'?Math.min(1,rollAge(w)/ROLL_TICKS)*6.28:(p.roll.dx<0?-1:1)*ease*1.43):0;
    const scale=scene==='surface'?1-.19*ease:1;
    const [lx,ly]=lamps[side][frame],dx=(lx-64)*MANAN_SIZE*scale/128,dy=(ly-121)*height*scale/128;
    const sin=Math.sin(rotation),cos=Math.cos(rotation);
    return {art:poses[side][frame],width:MANAN_SIZE,height,scale,rotation,
      lantern:{x:dx*cos-dy*sin,y:dx*sin+dy*cos}};
  }
}
