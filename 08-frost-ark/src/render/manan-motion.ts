import { incapacitated } from '../sim/rescue';
import { rolling,rollAge } from '../sim/roll';
import type { Vec2,WorldState } from '../sim/types';
import { MANAN_GRAPPLE_ART,mananGrapplePose,mananPoint,sideFor,type MananSide } from './manan-grapple';
import { GRAPPLE_RELEASE_BLEND,hoopTip,spinSpeed } from './grapple-aim-view';
import { MANAN_ROLL_ART,mananRollPose } from './manan-roll';

export const MANAN_SIZE=1.43;
const stride=.24; // World tiles between two consecutive painted poses.
const sides=['south','north','east','west'] as const;
type Side=MananSide;
const poses=Object.fromEntries(sides.map(d=>[d,[
  'manan-'+d,...[1,2,3,4].map(n=>'manan-'+d+'-walk-'+n),
]])) as Record<Side,string[]>;
export const MANAN_ART=[...sides.flatMap(d=>poses[d]),...MANAN_GRAPPLE_ART,...MANAN_ROLL_ART];

// Lantern-glass centers on the 128px frames, including the original idle poses.
const lamps:Record<Side,readonly (readonly [number,number])[]>={
  south:[[48,77],[45,70],[46,73],[45,70],[47,73]],
  north:[[83,80],[85,78],[82,77],[87,77],[87,71]],
  east:[[64,83],[64,77],[63,76],[64,76],[63,77]],
  west:[[52,72],[46,64],[45,66],[44,66],[45,66]],
};

export interface MananPose {
  art:string; width:number; height:number; scale:number; rotation:number; lantern:Vec2;
  fist?:Vec2; grappling:string; spin?:number; spinExit?:Vec2;
}

/** Presentation only. Use travelled ground distance, not key presses or wall-clock time. */
export class MananMotion {
  private world?:WorldState;
  private scene='';
  private x=0;private y=0;private tick=-1;
  private travel=0;
  private idleSince=0;
  private spin=0;
  private spinning=false;
  private release?:Vec2;

  sample(w:WorldState,scene:'surface'|'cave'):MananPose {
    const p=w.player;
    const side=sideFor(p.facing.x,p.facing.y);
    const down=incapacitated(w),tumble=rolling(w);
    const roll=!down&&tumble?mananRollPose(p.roll.dx,p.roll.dy,rollAge(w)):undefined;
    const moving=!down&&!tumble&&(p.vx!==0||p.vy!==0);
    const hook=scene==='surface'&&!down&&!tumble?mananGrapplePose(w):undefined;
    // Keep the authored throwing hand for the brief launch, even when the
    // movement command points in the opposite direction. No sim input changes.
    const releasing=hook?.stage==='cast'&&p.grapple.charge<GRAPPLE_RELEASE_BLEND;
    // A loaded line keeps the actor braced towards the cargo while the
    // feet travel. The empty return still lets ordinary steps take over.
    const pulling=hook?.stage==='reel'&&!!p.grapple.caughtDebrisId;
    const acting=hook&&(!moving||hook.overhead||releasing||pulling)?hook:undefined;
    const distance=Math.hypot(p.x-this.x,p.y-this.y);
    const continuous=this.world===w&&scene===this.scene&&w.tick>=this.tick&&distance<=.6;
    if(acting?.overhead){
      const delta=continuous&&this.spinning?Math.min(7,w.tick-this.tick):0;
      this.spin=(delta?this.spin+delta*spinSpeed(p.grapple.charge):continuous&&this.spinning?this.spin:0)%(2*Math.PI);
    }
    this.spinning=!!acting?.overhead;
    if(!continuous||moving||down||tumble||acting)this.idleSince=w.tick;
    if(!continuous||!moving)this.travel=0;
    else if(w.tick>this.tick)this.travel=(this.travel+distance)%(stride*4);
    this.world=w;this.scene=scene;this.x=p.x;this.y=p.y;this.tick=w.tick;
    const frame=moving?1+Math.min(3,Math.floor(this.travel/stride)):0;
    const breath=moving||down||tumble||acting?0:.5-.5*Math.cos((w.tick-this.idleSince)*Math.PI/39);
    const height=MANAN_SIZE*(1+.015*breath);
    const spinLean=this.spinning?.026*Math.sin(this.spin):0;
    // Shift the brace with ground travel, pivoting pose, fist and lamp together.
    const pullingSway=pulling&&moving?.022*Math.sin(this.travel*Math.PI/(stride*2)):0;
    const age=w.tick-(p.rescue.startedAt??w.tick);
    const rotation=down?(scene==='cave'?1.27:Math.max(0,Math.min(1,age/14))*1.49):roll?.rotation??((acting?.rotation??0)+spinLean+pullingSway);
    const scale=1;
    const [lx,ly]=lamps[side][frame];
    const walkFist=hook?(side==='south'?{x:81,y:63}:side==='north'?{x:47,y:67}:side==='east'?{x:68,y:63}:{x:59,y:63}):undefined;
    const fist=walkFist?mananPoint(acting?.fist??walkFist,MANAN_SIZE,height,scale,rotation):undefined;
    if(this.spinning&&fist)this.release=hoopTip(fist,1,this.spin,p.grapple.charge);
    else if(!continuous||hook?.stage!=='cast'||p.grapple.charge>=GRAPPLE_RELEASE_BLEND)this.release=undefined;
    return {art:roll?.art??acting?.art??poses[side][frame],width:MANAN_SIZE,height:acting?.overhead?height*1.25:height,scale,rotation,
      lantern:mananPoint(roll?.lantern??acting?.lamp??{x:lx,y:ly},MANAN_SIZE,height,scale,rotation),
      fist,grappling:hook?.stage??'',spin:this.spinning?this.spin:undefined,spinExit:hook?.stage==='cast'?this.release:undefined};
  }
}
