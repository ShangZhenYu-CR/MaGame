const moves={
  mixOne:['单手剑','逐浪','One Hand Sword Combo',2.25,[.245,.448,.673]],
  qSlash:['单手剑','疾风','',.82,[.43]],
  mixSlash:['单手剑','内旋','',.71,[.44]],
  mixBack:['单手剑','回锋','',.66,[.44]],
  mixGreat:['巨剑','破浪','Great Sword Slash',1.95,[.3,.61]],
  mixTwo:['巨剑','断潮','Two Hand Sword Combo',1.84,[.25,.53,.75]],
  mixAxe1:['巨斧','双潮','Standing Melee Combo Attack Ver. 1',2.05,[.31,.61]],
  mixAxe2:['巨斧','惊涛','Standing Melee Combo Attack Ver. 2',2.38,[.23,.46,.69]],
  mixAxe3:['巨斧','裂礁','Standing Melee Combo Attack Ver. 3',1.86,[.28,.62]],
  mixGuard:['剑盾','潮壁','Sword And Shield Slash',1.95,[.27,.55,.75]],
  mixFour:['拳击','四连','Punch Combo',1.46,[.18,.36,.54,.75]],
  mixEight:['拳击','八连','Combo Punch',2.45,[.1,.2,.3,.4,.51,.61,.72,.84]],
  mixQuad:['拳击','疾雨','Quad Punch',1.55,[.16,.34,.52,.73]],
  mixBox:['拳击','交错','Boxing',1.08,[.24,.58]],
  mixElbow:['拳击','回澜','Punch To Elbow Combo',1.37,[.23,.59]],
  mixLeap:['拳击','腾跃','Flying Knee Punch Combo',1.65,[.34,.65]],
  mixJab:['拳击','追风','Jab To Elbow Punch',1.31,[.24,.62]]
}
if(typeof module!=='undefined')module.exports=moves

const chainFade=.09
const swordLinks={
  mixOne:{cut:.798,blend:.18},
  mixBack:{cut:.76,blend:.17},
  qSlash:{cut:.60,blend:.155},
  mixSlash:{cut:.64,blend:.17}
}
function chainBlend(from,to){
  return swordLinks[from]&&swordLinks[to]?swordLinks[from].blend:chainFade
}
const rhythm={
  '拳击':[.035,.022],
  '单手剑':[.06,.035],
  '剑盾':[.05,.03],
  '巨剑':[.095,.065],
  '巨斧':[.115,.08],
  '潮汐':[.11,.085,.15]
}
function strikeEnd(beats,index){
  return index+1===beats.length?1:(beats[index]+beats[index+1])*.5
}
function strikeStages(w,speed,end){
  return [[w.early,speed.windup],[w.activeEnd,speed.swing],[end,speed.recover]]
}
function strikeTiming(m,length){
  if(m.execute){
    return {phase:'忍杀处决',hit:length*.42,activeEnd:length*.56,early:0,release:length,moveAt:length}
  }
  const beats=m.beats||[.45]
  const hit=beats[m.index]*length
  const end=strikeEnd(beats,m.index)*length
  const start=m.index?strikeEnd(beats,m.index-1)*length:0
  const [lock,exit]=rhythm[m.skill?'潮汐':moves[m.kind]?.[0]||'单手剑']
  const activeEnd=hit+Math.min(.055,(end-hit)*.35)
  const early=hit-Math.min(lock,(hit-start)*.62)
  const release=Math.min(end,activeEnd+exit*(m.connected?.32:1))
  const recovery=m.skill?.16:m.riposte||m.tagSlash?.12:lock+.08
  const last=m.index===beats.length-1
  const link=last&&!m.power&&swordLinks[m.kind]
  const ready=Math.max(release,hit+recovery)
  const chainAt=Math.min(end,link?Math.max(ready,link.cut*length):ready)
  const moveAt=last?Math.min(end,ready+.035):end
  const phase=m.elapsed<early?'起手':m.elapsed<hit?'出招前摇':m.elapsed<activeEnd?'命中判定':m.connected?'连击收招':'收招'
  return {phase,hit,activeEnd,early,release,chainAt,moveAt}
}
