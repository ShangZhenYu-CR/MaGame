import type { Vec2 } from '../sim/types';

const tau=Math.PI*2;
export const GRAPPLE_RELEASE_BLEND=.23;
export function spinSpeed(charge:number){return .23+.51*Math.max(0,Math.min(charge,1));}

export function hoopTip(grip:Vec2,tile:number,phase:number,charge:number):Vec2 {
 const spread=.51+.23*charge;
 return {x:grip.x+Math.cos(phase)*tile*spread,y:grip.y+Math.sin(phase)*tile*spread*.37};
}

export function paintGrappleHoop(c:CanvasRenderingContext2D,hook:HTMLImageElement,grip:Vec2,tile:number,phase:number,charge:number){
 const head=hoopTip(grip,tile,phase,charge);
 const curve=hoopTip(grip,tile,phase-.56,charge);
 c.save();c.lineCap='round';
 // The short fading arc follows the flying hardware, not the entire ring.
 for(let i=4;i>=0;i--){
  const a=phase-(i+1)*.28,b=phase-i*.28;
  const p=hoopTip(grip,tile,a,charge),q=hoopTip(grip,tile,b,charge);
  c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);
  c.lineWidth=2.8;c.strokeStyle='rgba(14,22,29,.48)';c.stroke();
  c.lineWidth=1.4;c.strokeStyle=`rgba(244,194,128,${(.75-i*.14)*(.67+charge*.33)})`;c.stroke();
 }
 c.beginPath();c.moveTo(grip.x,grip.y);c.quadraticCurveTo((grip.x+curve.x)/2,(grip.y+curve.y)/2,head.x,head.y);
 c.lineWidth=3.4;c.strokeStyle='rgba(18,27,35,.86)';c.stroke();
 c.lineWidth=1.6;c.strokeStyle='#cda67a';c.stroke();
 const radius=tile*.18;
 c.translate(head.x,head.y);c.rotate(Math.atan2(Math.cos(phase)*.37,-Math.sin(phase))+Math.PI/4);
 c.drawImage(hook,-radius,-radius,radius*2,radius*2);
 c.restore();
}

export function paintGrappleAim(c:CanvasRenderingContext2D,start:Vec2,tip:Vec2,charge:number,tick:number,tile:number){
 const dx=tip.x-start.x,dy=tip.y-start.y,len=Math.hypot(dx,dy);
 const ux=len>.01?dx/len:1,uy=len>.01?dy/len:0;
 const gap=Math.min(tile*.31,len*.18);
 const r=6.3+charge*4.0,stop=Math.min(r,len*.2);
 c.save();c.lineJoin='round';c.lineCap='round';
 c.beginPath();c.moveTo(start.x,start.y);c.lineTo(tip.x-ux*stop,tip.y-uy*stop);
 c.strokeStyle='rgba(8,18,30,.95)';c.lineWidth=5.8;c.stroke();
 c.setLineDash([12,5]);c.lineDashOffset=-tick*(1.25+charge*.9);
 c.lineWidth=2.6;c.strokeStyle='#ffedb9';c.stroke();
 c.setLineDash([]);c.lineDashOffset=0;
 // Keep the contact with the fist visible even when a moving dash is between
 // segments. Only the lead is solid; the rest still flows toward the reticle.
 const lead=Math.min(7,len-stop);
 c.beginPath();c.moveTo(start.x,start.y);c.lineTo(start.x+ux*lead,start.y+uy*lead);c.stroke();
 // Direction chevrons run toward the collision endpoint, not toward the cursor.
 if(len>tile*1.8){
  const step=Math.max(31,tile*.66),startDistance=gap+((tick*2.15)%step);
  c.lineWidth=1.3;c.strokeStyle='rgba(255,231,179,.68)';
  for(let d=startDistance;d<len-r-10;d+=step){
   const x=start.x+ux*d,y=start.y+uy*d;
   c.beginPath();c.moveTo(x-ux*6-uy*3,y-uy*6+ux*3);c.lineTo(x,y);
   c.lineTo(x-ux*6+uy*3,y-uy*6-ux*3);c.stroke();
  }
 }
 const {x,y}=tip;
 c.beginPath();c.arc(x,y,r,0,tau);c.lineWidth=4.6;c.strokeStyle='#102034';c.stroke();
 c.fillStyle='rgba(17,30,42,.48)';c.fill();
 c.lineWidth=1.45;c.strokeStyle='#ffebba';c.stroke();
 c.beginPath();c.arc(x,y,r+4,-Math.PI/2,-Math.PI/2+tau*Math.max(.05,charge));
 c.lineWidth=3.7;c.strokeStyle='#162637';c.stroke();
 c.lineWidth=1.75;c.strokeStyle=charge>=.99?'#ffe4a7':'#f1ad63';c.stroke();
 c.beginPath();
 c.moveTo(x-3,y);c.lineTo(x+3,y);c.moveTo(x,y-3);c.lineTo(x,y+3);
 c.strokeStyle='#fff7dc';c.lineWidth=1.4;c.stroke();
 c.restore();
}
