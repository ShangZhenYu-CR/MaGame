import { sideFor,type MananSide } from './manan-grapple';
import type { Vec2 } from '../sim/types';
import { rollSockets } from './manan-roll-sockets';

const stages=['brace','tuck','land','rise'] as const;
const sides=['south','north','east','west'] as const;
type RollStage=typeof stages[number];
const arts=Object.fromEntries(sides.map(side=>[side,Object.fromEntries(stages.map(stage=>[stage,`manan-${side}-roll-${stage}`]))])) as Record<MananSide,Record<RollStage,string>>;
export const MANAN_ROLL_ART=sides.flatMap(side=>Object.values(arts[side]));

export function mananRollPose(dx:number,dy:number,age:number){
 const side=sideFor(dx,dy);
 const stage:RollStage=age<2?'brace':age<6?'tuck':age<9?'land':'rise';
 const [x,y]=rollSockets[side][stage];
 const lean=side==='east'?1:side==='west'?-1:0;
 const rotation=stage==='tuck'?lean*(age-3.5)*.07:stage==='land'?lean*.035:0;
 const lantern:Vec2={x,y};
 return {art:arts[side][stage],stage,rotation,lantern};
}
