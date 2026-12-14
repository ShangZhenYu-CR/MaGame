const source=new URLSearchParams(location.search).get('motion')||'mix'
let activeForm,finishSwap
let combatUntil=0,carry=0
function engage(){
  combatUntil=time+7
}
const strideLength={mixSwordRun:1.5,mixGuardRun:1.49,mixHeavyRun:1.36,mixAxeRun:.91,mixRun:1.68}
const saveKey='g01.expedition.v1'
const controlKey='g01.controls'
const muteKey='g01.muted'
const legendKey='g01.legend'
const presetLabels={
  island:'海岛探索',
  duel_ronin:'单挑 · 浪人剑豪',
  duel_crab:'单挑 · 潮汐蟹王',
  skirmish:'混战 · 剑侍小队',
  gauntlet:'双豪车轮战',
  reef:'礁岸伏击',
  stealth:'背后潜行'
}
let controlMode=localStorage.getItem(controlKey)||(matchMedia('(pointer:coarse)').matches?'keyboard':'mouse')
if(controlMode!=='mouse'&&controlMode!=='keyboard')controlMode='mouse'
let legendExpanded=localStorage.getItem(legendKey)==='1'
let activePreset='island'
let stash=Number(localStorage.getItem(saveKey)),loot=0,hp=100,opened=false
let yaw=0,pitch=islandType==='desert'?-.064:.214,zoom=6.85,role=0,ready=false,time=0,notice=0
let immune=0,dash=0,burst=0,tagSwapCd=0,motion=null,lastCut=-2,reverseCut=false
let defeated=false,defeatTimer=0,playerHitFlash=0,lungeDustCd=0
let mouseAttackDown=false,dragPointerId=null,dragMoved=false
const keys=new Set(),stick=new T.Vector2(),effects=[]
const _tmpPos=V(),_tmpPos2=V(),_camShoulder=V(),_lookTarget=V(),_fistPos=V(),_fwdDir=V(),_sampleBase=V(),_sampleTip=V(),_pivotPos=V(),_vibVec=V(),_lastVib=V()
function clearHitVib(){
  if(_lastVib.lengthSq()>0){
    const cur=heroes?.[role]
    if(cur?.obj)cur.obj.position.sub(_lastVib)
    _lastVib.set(0,0,0)
  }
}
const bladeSamples=Array.from({length:12},()=>V())
let bladeSampleCount=0
function isUnarmedWeapon(){
  const spec=currentWeaponSpec()
  return !!(spec.isUnarmed||currentFamily()==='拳击')
}
function resetBladeSamples(){
  bladeSampleCount=0
}
function recordBladeSample(h){
  if(!h||isUnarmedWeapon()||!h.getBladeSample)return false
  const samp=h.getBladeSample(_sampleBase,_sampleTip)
  if(!samp||!samp.valid)return false
  if(bladeSampleCount>0&&bladeSamples[bladeSampleCount-1].distanceToSquared(_sampleTip)<.0004)return true
  if(bladeSampleCount<bladeSamples.length){
    bladeSamples[bladeSampleCount++].copy(_sampleTip)
  }else{
    for(let i=1;i<bladeSamples.length;i++)bladeSamples[i-1].copy(bladeSamples[i])
    bladeSamples[bladeSamples.length-1].copy(_sampleTip)
  }
  return true
}
function kickFootDust(dirVec,intensity=1,heavy=false){
  const scale=(currentWeaponSpec().dustScale||1)*intensity
  window.CombatVFX?.footDust?.(player.position,dirVec,scale)
  window.CombatAudio?.footstepDust?.(heavy)
}
const distance=m=>Math.hypot(player.position.x-m.position.x,player.position.z-m.position.z)
const show=(text,duration=2)=>{
  $('msg').hidden=false
  $('msg').textContent=text
  notice=duration
}
function applyLegendState(){
  const aside=$('controlsLegend')
  if(!aside)return
  aside.classList.toggle('collapsed',!legendExpanded)
  const toggle=$('legendToggle')
  if(toggle)toggle.textContent=legendExpanded?'收起 [H]':'按键 [H]'
}
function toggleLegend(){
  legendExpanded=!legendExpanded
  localStorage.setItem(legendKey,legendExpanded?'1':'0')
  applyLegendState()
}
function updateControlsLegend(){
  const btn=$('controlMode')
  if(btn){
    btn.textContent=controlMode==='mouse'?'键鼠模式':'纯键盘'
    btn.classList.toggle('active',controlMode==='mouse')
  }
  const summary=$('legendSummary')
  const body=$('legendBody')
  if(summary&&body){
    if(controlMode==='mouse'){
      summary.textContent='左键攻 · 右键弹 · 空格鬼步'
      body.innerHTML='WASD 移动　点击画面锁定视角（ESC 释放）　滚轮缩放<br>左键 / J 点按一击，长按连招　右键 格挡/完美弹反　中键/Tab 锁定切换<br>空格 鬼步/看破　K 杀意技　C 切人连击　Q/R 换武器招式　E 互动'
    }else{
      summary.textContent='J 攻 · F 弹 · 空格鬼步'
      body.innerHTML='WASD 移动　← → 或拖动旋转视角　滚轮缩放<br>J 点按一击，长按连招　F 格挡/完美弹反　空格 鬼步/看破　K 杀意技<br>C 切人连击　Tab 锁定切换　L 面敌　Q/R 换武器招式　E 互动　M 地图'
    }
    body.innerHTML+='<br>按住 U 蓄力重击　X 跳跃 / 近身踏返　G 灵泉　V 潜行 / 背后 E 忍杀'
  }
  applyLegendState()
  updateLockHint()
}
function updateLockHint(){
  const hint=$('lockHint')
  if(!hint)return
  if(controlMode==='mouse'){
    const locked=document.pointerLockElement===renderer.domElement
    hint.textContent=locked?'视角已锁定 · 按 ESC 释放鼠标':'点击画面锁定视角 · 右键弹反 · H 展开按键'
  }else{
    hint.textContent='纯键盘模式 · ←/→ 转向 · F 弹反 · Tab 锁定'
  }
}
function setControlMode(mode){
  controlMode=mode==='keyboard'?'keyboard':'mouse'
  localStorage.setItem(controlKey,controlMode)
  if(controlMode==='keyboard'&&document.pointerLockElement===renderer.domElement){
    try{document.exitPointerLock?.()}catch(_){}
  }
  updateControlsLegend()
  show(controlMode==='mouse'?'已切换至键鼠模式':'已切换至纯键盘模式',1.5)
}
function updateMuteButton(){
  const btn=$('muteBtn')
  if(!btn)return
  const muted=!!window.CombatAudio?.isMuted()
  btn.textContent=muted?'声音关':'声音开'
  btn.classList.toggle('active',!muted)
}
function hud(){
  const passive=currentHeroPassive()
  $('who').textContent=['马楠','蒋玲'][role]+'　生命 '+Math.ceil(hp)+' / 100'
  $('hp').value=hp
  const badge=$('passiveBadge')
  if(badge)badge.textContent=passive.label
  $('bag').textContent='随身灵晶 '+loot+'　木筏库存 '+stash
  const total=enemies.length
  const left=enemies.filter(e=>isAliveEnemy(e)).length
  if(activePreset==='island'){
    $('task').textContent=opened?'沿小路返回木筏':left?'清除遗迹守卫　'+(total-left)+' / '+total:'打开遗迹宝箱'
  }else{
    const label=presetLabels[activePreset]||'演练'
    $('task').textContent=left?label+' · 剩余 '+left+' / '+total:label+' · 挑战完成！'
  }
  updateBossHud()
}
function updateBossHud(){
  const box=$('boss')
  if(!box)return
  const boss=window.CombatAI?.getActiveBoss()
  const showBoss=!!boss&&(activePreset!=='island'||boss.aggroed||distance(boss.m)<16)
  box.hidden=!showBoss
  if(!showBoss)return
  const nameEl=$('bossName')
  if(nameEl){
    nameEl.textContent=boss.name+(boss.phase>1?' · 二阶段':'')
  }
  const pipsEl=$('bossPips')
  if(pipsEl){
    const maxP=boss.maxPips||1
    if(pipsEl.children.length!==maxP){
      pipsEl.replaceChildren()
      for(let i=0;i<maxP;i++){
        const d=document.createElement('span')
        d.className='boss-pip'
        pipsEl.append(d)
      }
    }
    for(let i=0;i<maxP;i++){
      pipsEl.children[i].classList.toggle('spent',i>=boss.pips)
    }
  }
  const hpFill=$('bossHpFill')
  if(hpFill){
    hpFill.style.width=Math.max(0,Math.min(100,(boss.hp/Math.max(1,boss.max))*100))+'%'
  }
  const pFill=$('bossPostureFill')
  if(pFill){
    const pct=Math.max(0,Math.min(100,(boss.posture/Math.max(1,boss.maxPosture))*100))
    pFill.style.width=pct+'%'
    pFill.classList.toggle('danger',pct>=72&&!boss.deathblowReady)
    pFill.classList.toggle('broken',!!boss.deathblowReady)
  }
}
function switchHero(){
  clearHitVib()
  heroes.forEach((h,i)=>{
    h.obj.visible=i===role
    if(i!==role)h.setHitFlash?.(0)
  })
  $('swap').textContent=role?'切换马楠 (C)':'切换蒋玲 (C)'
  hud()
}
function pickMagnetTarget(maxDist=4.6){
  if(lockedFoe&&isAliveEnemy(lockedFoe)&&distance(lockedFoe.m)<=maxDist)return lockedFoe
  if(foe&&isAliveEnemy(foe)&&distance(foe.m)<=maxDist)return foe
  let best=null,bestD=maxDist
  for(const e of enemies){
    if(!isAliveEnemy(e))continue
    const d=distance(e.m)
    if(d<bestD){
      best=e
      bestD=d
    }
  }
  return best
}
function applyAttackMagnetism(m,dt){
  const t=m.magnetTarget
  if(!t||!isAliveEnemy(t))return
  const d=distance(t.m)
  if(d>4.8)return
  m.aim=bearing(t.m)
  const cap=(m.riposte||m.tagSlash||m.rush)?1.75:1.15
  m.magnetMoved=m.magnetMoved||0
  if(m.magnetMoved>=cap)return
  const ideal=t.isBoss?1.85:1.52
  const minStop=t.isBoss?1.52:1.34
  if(d<=ideal)return
  const duration=heroes[role].actions[m.kind].getClip().duration
  const startT=m.index?strikeEnd(m.beats,m.index-1)*duration:0
  const hitT=m.beats[m.index]*duration
  const tNorm=T.MathUtils.clamp((m.elapsed-startT)/Math.max(.05,hitT-startT),0,1)
  if(tNorm<.08||tNorm>.85)return
  const u=(tNorm-.08)/.77
  const shape=Math.pow(1-u,1.8)
  const baseSpeed=m.rush?9.5:m.riposte?9:m.tagSlash?8.2:6.2
  const remain=cap-m.magnetMoved
  const pull=Math.min(d-minStop,remain,dt*baseSpeed*shape*1.65)
  if(pull>0){
    step(player,Math.sin(m.aim)*pull,Math.cos(m.aim)*pull,.24)
    m.magnetMoved+=pull
    if(lungeDustCd<=0&&pull>.05){
      lungeDustCd=.26
      _fwdDir.set(Math.sin(m.aim),0,Math.cos(m.aim))
      kickFootDust(_fwdDir,.8,false)
    }
  }
}
function emitPlayerStrikeVFX(m){
  if(!window.CombatVFX)return
  const h=heroes[role]
  const family=currentFamily()
  const spec=currentWeaponSpec()
  const heading=h.obj.rotation.y
  const isFinisher=m.beats.length>1&&m.index===m.beats.length-1
  const heavyBeat=!!(m.execute||m.skill||m.riposte||m.tagSlash||isFinisher||spec.weight==='heavy')
  _fwdDir.set(Math.sin(heading),.05,Math.cos(heading)).normalize()
  if(heavyBeat){
    kickFootDust(_fwdDir,m.execute||m.skill?1.3:1.05,true)
  }
  if(isUnarmedWeapon()){
    const pos=h.getStrikeLimbWorldPos?.(family,m.index,_fistPos)
    if(!pos){
      _fistPos.set(player.position.x+Math.sin(heading)*.85,player.position.y+1.18,player.position.z+Math.cos(heading)*.85)
    }
    const color=m.execute?0xff4757:m.riposte?0xffe478:m.skill?0x72f7ff:heavyBeat?0xffe08a:0x8ef5ff
    window.CombatVFX.fistBurst?.(_fistPos,_fwdDir,heavyBeat,color)
    return
  }
  if(!heavyBeat)return
  if(!window.CombatVFX.slashArcFromPoints)return
  recordBladeSample(h)
  if(bladeSampleCount<3)return
  const startTip=bladeSamples[0]
  const midTip=bladeSamples[Math.floor((bladeSampleCount-1)*.5)]
  const endTip=bladeSamples[bladeSampleCount-1]
  if(startTip.distanceTo(endTip)<.32)return
  const samp=h.getBladeSample?.(_sampleBase,_sampleTip)
  if(samp&&samp.valid)_pivotPos.copy(_sampleBase)
  else _pivotPos.set(player.position.x,player.position.y+1.15,player.position.z)
  const style=spec.arcStyle||{color:0x70f4ff,secondary:0x164a78,radius:2.3,width:.84}
  let color=style.color
  let secondary=style.secondary
  let life=.22
  let width=style.width
  if(m.execute){
    color=0xff344e
    secondary=0xffcf6b
    life=.26
    width*=.86
  }else if(m.riposte){
    const rSpec=window.WeaponSpecs?.getRiposte(family)
    color=rSpec?.arcColor||0xffe478
    secondary=rSpec?.secondaryColor||0xff7b29
    life=.24
    width*=1.12
  }else if(m.skill){
    const sk=window.WeaponSpecs?.getSkill(family)
    color=sk?.color||style.color
    life=.28
    width*=1.28
  }else if(m.tagSlash){
    color=role===1?0x60f5ff:0xffd46b
    life=.25
    width*=1.12
  }else if(isFinisher){
    color=0xffe58a
    life=.25
    width*=1.16
  }
  window.CombatVFX.slashArcFromPoints(_pivotPos,startTip,midTip,endTip,color,secondary,life,width)
}
function tagSwap(){
  window.CombatAudio?.unlock()
  if(!ready||defeated||fieldAction||motion?.execute||tagSwapCd>0||time<staggerUntil)return
  setCrouch(false)
  if(motion&&!motion.connected&&!canCancelMotion(motion))return
  const prevHero=heroes[role]
  const facing=prevHero.obj.rotation.y
  window.CombatVFX?.afterimage(prevHero.obj,role===0?0xffcf6b:0x63f2ff,.44)
  if(motion)cancelAttack()
  recoilUntil=0
  guardActive=false
  deflectUntil=0
  parryUntil=0
  resume=null
  role=1-role
  heroes[role].obj.rotation.y=facing
  tagSwapCd=2.5
  switchHero()
  window.CombatAudio?.tagSwap()
  const target=pickMagnetTarget(6.8)
  if(target||time<combatUntil){
    const h=heroes[role]
    const aim=target?bearing(target.m):facing
    if(target){
      foe=target
      const d=distance(target.m)
      if(d>2.1){
        const lunge=Math.min(2.4,d-1.45)
        step(player,Math.sin(aim)*lunge,Math.cos(aim)*lunge,.24)
      }
    }
    h.obj.rotation.y=aim
    velocity.set(0,0,0)
    resetBladeSamples()
    const spec=currentWeaponSpec()
    motion={kind:'tagSlash',elapsed:0,skill:false,riposte:false,tagSlash:true,execute:false,range:Math.max(3.6,(spec.range||3.3)+.5),path:null,beats:[.44],index:0,aim,held:null,connected:false,arcFired:false,magnetTarget:target}
    engage()
    animate('tagSlash')
    addShaQi(.25)
    _fwdDir.set(Math.sin(aim),0,Math.cos(aim))
    kickFootDust(_fwdDir,1.15,true)
    window.CombatVFX?.ring(player.position,1.5,role===1?0x66f5ff:0xffd470,3)
    window.CombatVFX?.fovKick(2.2,.15)
  }else{
    show('切换至 '+(role?'蒋玲':'马楠')+'（'+currentHeroPassive().label+'）',1.2)
  }
}
$('swap').onclick=tagSwap
function animate(name){
  const h=heroes[role]
  let next=h.actions[name]
  if(!next)return
  const once=name!=='guard'&&(Boolean(durations[name])||Boolean(moves[name]))
  const previous=h.current
  if(previous===next&&!once)return
  if(once&&next.isScheduled()&&next.getEffectiveWeight()>0)next=replayChannel(h,next)
  const nextClip=next.getClip()
  const lastClip=previous?.getClip()
  const blend=motion?chainBlend(lastClip?.name,nextClip.name):name==='guard'?chainFade:.14
  const moving=velocity.lengthSq()>.008
  const keepStride=moving&&Object.hasOwn(footPeak,nextClip.name)&&(previous===h.actions.guard||Object.hasOwn(footPeak,lastClip?.name))
  if(moving&&Object.hasOwn(footPeak,lastClip?.name))h.stridePhase=(previous.time/lastClip.duration-footPeak[lastClip.name]+1)%1
  if(previous)previous.setEffectiveWeight(previous.getEffectiveWeight()).fadeOut(blend)
  h.current=next
  next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1)
  next.setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity)
  next.clampWhenFinished=once
  next.play()
  if(previous)next.fadeIn(blend)
  if(keepStride)next.time=(h.stridePhase+footPeak[nextClip.name])%1*nextClip.duration
}
function pulse(at,r,color){
  if(window.CombatVFX){
    window.CombatVFX.ring(at,r,color,2.8)
    return
  }
  const m=ring(scene,color,1)
  m.position.copy(at)
  m.position.y+=.4
  m.material.transparent=true
  effects.push({m,r,start:time})
}
function walkable(x,z,r){
  return field(x,z)>.35&&!blocks.some(([a,b,size])=>Math.hypot(x-a,z-b)<size+r)
}
function bodyRadius(e){
  if(!e)return .36
  return e.isHuman?.42:e.spec.hitRadius
}
function groundShift(obj,x,z,r){
  const p=obj.position
  if(walkable(p.x+x,p.z,r))p.x+=x
  if(walkable(p.x,p.z+z,r))p.z+=z
  p.y=height(p.x,p.z)
}
function step(obj,x,z,r){
  const p=obj.position
  const self=obj===player?null:enemies.find(e=>e.m===obj)
  const steps=Math.max(1,Math.ceil(Math.hypot(x,z)/.22))
  const body=bodyRadius(self)
  for(let n=0;n<steps;n++){
    let dx=x/steps,dz=z/steps
    for(let i=-1;i<enemies.length;i++){
      const e=i<0?null:enemies[i]
      if(e===self||e&&!isAliveEnemy(e))continue
      const q=e?e.m.position:player.position
      const ax=p.x-q.x,az=p.z-q.z
      const min=(body+bodyRadius(e))*.89
      const dot=ax*dx+az*dz
      if(dot>=0||Math.hypot(ax+dx,az+dz)>=min)continue
      const d=Math.hypot(ax,az)
      const blocked=dot/d+Math.max(0,d-min)
      dx-=blocked*ax/d
      dz-=blocked*az/d
    }
    groundShift(obj,dx,dz,r)
  }
}
function separateBodies(dt){
  const rate=1-Math.exp(-14*dt)
  for(let i=0;i<enemies.length;i++){
    const a=enemies[i]
    if(!isAliveEnemy(a))continue
    for(let j=-1;j<i;j++){
      const b=j<0?null:enemies[j]
      if(b&&!isAliveEnemy(b))continue
      const other=b?b.m:player
      const x=a.m.position.x-other.position.x,z=a.m.position.z-other.position.z
      const d=Math.hypot(x,z)
      const overlap=bodyRadius(a)+bodyRadius(b)-d
      if(overlap<=0)continue
      const fixedA=motion?.executeTarget===a
      const fixedB=motion?.execute&&(b===null||motion.executeTarget===b)
      if(fixedA&&fixedB)continue
      const share=fixedA?0:fixedB?1:a.isBoss?.27:b?.isBoss?.73:.5
      const dx=(d?x/d:1)*overlap*rate,dz=(d?z/d:0)*overlap*rate
      if(share>0)groundShift(a.m,dx*share,dz*share,a.spec.hitRadius*.6)
      if(share<1)groundShift(other,-dx*(1-share),-dz*(1-share),b?b.spec.hitRadius*.6:.24)
    }
  }
}
function canReachFinish(e){
  const q=e.m.position,p=player.position
  const dist=distance(e.m)
  const stop=bodyRadius(e)+.61
  for(let u=.16;u<dist-stop+.16;u+=.16){
    const a=Math.min(u,dist-stop)/dist
    const x=p.x+(q.x-p.x)*a,z=p.z+(q.z-p.z)*a
    if(!walkable(x,z,.24))return false
    if(enemies.some(other=>other!==e&&isAliveEnemy(other)&&Math.hypot(x-other.m.position.x,z-other.m.position.z)<bodyRadius(other)+.32))return false
  }
  return true
}
function findBrokenEnemy(){
  if(fieldAction||motion?.execute||defeated||time<staggerUntil||time<recoilUntil)return null
  const hidden=sneakTarget()
  if(hidden&&canReachFinish(hidden))return hidden
  let best=null,bestD=3.85
  for(const e of enemies){
    if(!isAliveEnemy(e)||!e.deathblowReady)continue
    const d=distance(e.m)
    if(d<=bestD&&canReachFinish(e)){
      best=e
      bestD=d
    }
  }
  return best
}
function finishAngle(aim){
  const p=player.position
  const delta=Math.atan2(Math.sin(aim-Math.PI-yaw),Math.cos(aim-Math.PI-yaw))
  if(Math.abs(delta)>.86||matchMedia('(prefers-reduced-motion: reduce)').matches)return 0
  const side=delta>0?-1:1
  for(const sign of [side,-side]){
    const turn=delta+sign*1.02
    const x=Math.sin(yaw+turn),z=Math.cos(yaw+turn)
    if(blocks.every(([a,b,r])=>{
      const t=T.MathUtils.clamp((a-p.x)*x+(b-p.z)*z,0,3.8)
      return Math.hypot(p.x+x*t-a,p.z+z*t-b)>r+.42
    }))return turn
  }
  return 0
}
function executeDeathblow(enemy){
  if(!enemy||!ready||defeated||fieldAction||motion?.execute)return
  const stealth=!enemy.deathblowReady
  setCrouch(false)
  window.CombatAudio?.unlock()
  if(motion)cancelAttack()
  recoilUntil=0
  guardActive=false
  deflectUntil=0
  parryUntil=0
  defense=null
  const h=heroes[role]
  const aim=bearing(enemy.m)
  const d=distance(enemy.m)
  const slide=d-(bodyRadius(enemy)+.61)
  window.CombatAI.beginFinish(enemy,aim,stealth)
  h.obj.rotation.y=aim
  velocity.set(0,0,0)
  resetBladeSamples()
  immune=1.15
  foe=enemy
  document.body.classList.add('finishing')
  motion={kind:'execute',cameraTurn:finishAngle(aim),elapsed:0,skill:false,riposte:false,tagSlash:false,execute:true,executeTarget:enemy,executeDone:false,slide,stealth,aim,beats:[.42],index:0,connected:false,arcFired:false,magnetTarget:enemy}
  engage()
  animate('execute')
  _fwdDir.set(Math.sin(aim),0,Math.cos(aim))
  kickFootDust(_fwdDir,1.3,true)
  window.CombatAudio?.execute()
  window.CombatVFX?.slowMo(.38,.44)
  window.CombatVFX?.fovKick(-6,.34)
  window.CombatVFX?.afterimage(h.obj,0xff3b52,.42)
  window.CombatVFX?.setDeathblowTarget(null)
}
function performMikiri(enemy){
  if(!enemy||!ready||defeated)return
  window.CombatAudio?.unlock()
  if(motion)cancelAttack()
  recoilUntil=0
  guardActive=false
  deflectUntil=0
  parryUntil=0
  deflectSpam=0
  defense=null
  const h=heroes[role]
  const aim=bearing(enemy.m)
  const d=distance(enemy.m)
  if(d>1.45){
    const dashIn=Math.min(3.4,d-1.35)
    step(player,Math.sin(aim)*dashIn,Math.cos(aim)*dashIn,.24)
  }
  h.obj.rotation.y=aim
  foe=enemy
  velocity.set(0,0,0)
  immune=.62
  counterUntil=time+1.5
  counterType='mikiri'
  deflectAnimUntil=time+.34
  animate('shadowStep')
  window.CombatVFX?.afterimage(h.obj,0xffd85c,.46)
  const res=window.CombatAI?.onPlayerMikiri(enemy)||{broken:false,postureDmg:45}
  const chestPos=window.CombatAI?.getChestPos(enemy,_tmpPos)||enemy.m.position
  window.CombatAudio?.deflect(5)
  if(res.broken)window.CombatAudio?.postureBreak()
  window.CombatVFX?.sparks(chestPos,'break',26)
  window.CombatVFX?.ring(enemy.m.position,2.4,0xffcb4d,2.8)
  window.CombatVFX?.hitStop(.085)
  window.CombatVFX?.slowMo(.32,.46)
  window.CombatVFX?.shake(.32,.24)
  window.CombatVFX?.fovKick(-4.2,.22)
  window.CombatVFX?.floatText(chestPos,res.broken?'看破·破势':'看 破！','#ffd859',true)
  addShaQi(.75)
  engage()
  if(res.broken)show('看破破势！按 J / 左键 / E 忍杀！',1.8)
  hud()
}
let queued=0,attackPointer=null,pressedAt=0,resume=null
function pressAttack(){
  window.CombatAudio?.unlock()
  pressedAt=performance.now()
  if(!ready||defeated)return
  if(fieldAction){
    if(fieldAction.elapsed>fieldAction.duration-.27)queued=1
    return
  }
  if(motion?.execute||time<recoilUntil||time<staggerUntil)return
  const broken=findBrokenEnemy()
  if(broken&&!motion?.skill){
    executeDeathblow(broken)
    return
  }
  if(motion)queued=1
  else attack(false)
}
function wantsAttack(){
  const held=keys.has('KeyJ')||attackPointer!==null||mouseAttackDown
  return queued||held&&performance.now()-pressedAt>=180
}
function attack(skill,follow=null){
  window.CombatAudio?.unlock()
  if(!ready||defeated||fieldAction||time<staggerUntil||time<recoilUntil||motion?.execute)return
  setCrouch(false)
  if(motion&&!canCancelMotion(motion))return
  const family=currentFamily()
  const h=heroes[role]
  const spec=currentWeaponSpec()
  if(!skill&&!follow?.heavy&&time<counterUntil&&counterType==='deflect'&&h.actions.riposte){
    if(motion)cancelAttack()
    guardActive=false
    deflectUntil=0
    parryUntil=0
    deflectAnimUntil=0
    counterUntil=0
    const rSpec=window.WeaponSpecs?.getRiposte(family)||{range:3.6,beat:.26}
    const target=pickMagnetTarget(4.8)
    if(tracking&&target&&!lockedFoe)foe=target
    readDirection()
    const aim=target?bearing(target.m):foe?bearing(foe.m):direction.lengthSq()>.002?Math.atan2(direction.x,direction.z):h.obj.rotation.y
    h.obj.rotation.y=aim
    velocity.set(0,0,0)
    resetBladeSamples()
    resume=null
    motion={kind:'riposte',elapsed:0,skill:false,riposte:true,tagSlash:false,execute:false,range:rSpec.range||3.6,path:null,beats:[rSpec.beat||.26],index:0,aim,held:null,connected:false,arcFired:false,magnetTarget:target}
    engage()
    animate('riposte')
    _fwdDir.set(Math.sin(aim),0,Math.cos(aim))
    kickFootDust(_fwdDir,1.1,true)
    if(isUnarmedWeapon())window.CombatAudio?.punchSwing?.(true)
    else window.CombatAudio?.riposte()
    window.CombatVFX?.fovKick(3.2,.18)
    window.CombatVFX?.afterimage(h.obj,0xffe488,.3)
    return
  }
  if(skill){
    const sk=window.WeaponSpecs?.getSkill(family)
    const cost=sk?sk.cost:1
    if(burst>0)return
    if(shaQi<cost){
      show('杀意不足 · 需 '+cost+' 格（攻击或弹反积攒）',1.3)
      return
    }
    shaQi=Math.max(0,shaQi-cost)
    burst=.65
  }
  if(motion)cancelAttack()
  guardActive=false
  deflectUntil=0
  parryUntil=0
  deflectAnimUntil=0
  const sk=skill?window.WeaponSpecs?.getSkill(family):null
  const range=skill?(sk?.range||5.4):(spec.range||3.35)
  const target=pickMagnetTarget(Math.max(4.6,range+1.6))
  if(tracking&&target&&!lockedFoe)foe=target
  readDirection()
  const aim=target?bearing(target.m):foe?bearing(foe.m):direction.lengthSq()>.002?Math.atan2(direction.x,direction.z):h.obj.rotation.y
  const sprint=!skill&&!follow&&velocity.lengthSq()>13&&direction.lengthSq()>.1&&!guardActive
  const rush=!skill&&!follow?.heavy&&(follow?.dash||sprint||!follow&&time<counterUntil&&counterType==='shadow')
  if(rush)window.CombatVFX?.afterimage(h.obj,0x67f2ff,.26)
  velocity.set(0,0,0)
  if(!skill){
    reverseCut=time-lastCut<1.05&&!reverseCut
    lastCut=time
  }
  const carryStep=!skill&&!follow&&!rush&&resume?.role===role&&time<resume.until&&moves[resume.kind]?.[0]===family
  let kind=skill?'tide':activeForm||(reverseCut?'returnCut':'slash')
  if(carryStep)kind=resume.kind
  else if(follow?.kind)kind=follow.kind
  else if(rush&&activeForm)kind=family==='单手剑'?'qSlash':family==='拳击'?'mixLeap':activeForm
  const clip=h.actions[kind].getClip()
  const path=h.travel.get(clip.name)
  const beats=skill?(sk?.beats||[.24,.52,.78]):(moves[clip.name]?.[4]||[source==='q'?.28:.44])
  const index=follow?.heavy?beats.length-1:carryStep?resume.index:follow?.second&&beats.length>1?1:0
  resume=null
  resetBladeSamples()
  const elapsed=index?strikeEnd(beats,index-1)*clip.duration:0
  motion={kind,elapsed,skill,rush,riposte:false,execute:false,tagSlash:false,range,path,beats,index,aim,held:skill?readDirection().clone():null,connected:false,arcFired:false,magnetTarget:target}
  engage()
  animate(kind)
  h.current.time=elapsed
  if(follow?.heavy){
    motion.power={age:0,start:elapsed,level:0,swing:false,released:false,flash:false}
    return
  }
  if(rush){
    _fwdDir.set(Math.sin(aim),0,Math.cos(aim))
    kickFootDust(_fwdDir,.85,true)
  }
  if(skill){
    _fwdDir.set(Math.sin(aim),0,Math.cos(aim))
    kickFootDust(_fwdDir,1.3,true)
    if(isUnarmedWeapon())window.CombatAudio?.punchSwing?.(true)
    else window.CombatAudio?.skill(family)
    window.CombatVFX?.afterimage(h.obj,sk?.color||0x5ef8ff,.42)
    window.CombatVFX?.ring(player.position,range*.72,sk?.color||0x5ef8ff,2.4)
    window.CombatVFX?.fovKick(2.8,.22)
  }else if(isUnarmedWeapon()){
    window.CombatAudio?.punchSwing?.(index===beats.length-1&&beats.length>1)
  }else{
    window.CombatAudio?.swing(spec.weight||'medium')
  }
}
function impact(m){
  const family=currentFamily()
  const passive=currentHeroPassive()
  const h=heroes[role]
  const skillSpec=m.skill?window.WeaponSpecs?.getSkill(family):null
  const moveHit=window.WeaponSpecs?.getMoveHit(m.riposte?'riposte':m.kind,m.index,m.beats.length,family)||{
    range:m.range||3.35,arcDeg:110,maxTargets:2,hpDmg:12,postureDmg:14,guardPostureMult:1,weight:'medium',hyperArmor:false,knockback:.6,shaGain:.24,isFinisher:false
  }
  const range=skillSpec?skillSpec.range:moveHit.range
  const arcDeg=skillSpec?skillSpec.arcDeg:moveHit.arcDeg
  const maxTargets=skillSpec?6:moveHit.maxTargets
  const fx=Math.sin(h.obj.rotation.y),fz=Math.cos(h.obj.rotation.y)
  const minCos=Math.cos(T.MathUtils.degToRad(arcDeg*.5))
  const victims=enemies.filter(e=>{
    if(!isAliveEnemy(e))return false
    const d=distance(e.m)
    const hr=e.spec?.hitRadius||.65
    if(d>range+hr)return false
    if(d<1.45)return true
    const dx=(e.m.position.x-player.position.x)/d
    const dz=(e.m.position.z-player.position.z)/d
    return (fx*dx+fz*dz)>=minCos
  }).sort((a,b)=>distance(a.m)-distance(b.m)).slice(0,maxTargets)
  m.connected=victims.length>0
  if(!m.connected)return
  const isCounter=!m.skill&&!m.riposte&&time<counterUntil
  if(isCounter)counterUntil=0
  const level=m.power?.level||0
  const dmgMult=m.power?1.12+level*(family==='巨剑'?.94:.66):m.riposte?1:isCounter?1.45:m.tagSlash?1.25:m.rush?1.14:1
  const posMult=(m.power?1.22+level*(family==='巨斧'?1.58:.99):1)*(m.riposte?1:isCounter?1.55:m.tagSlash?1.35:1)*(passive.postureBreakMult||1)
  const hpDmg=Math.round((skillSpec?skillSpec.hpDmg:moveHit.hpDmg)*dmgMult)
  const postureDmg=Math.round((skillSpec?skillSpec.postureDmg:moveHit.postureDmg)*posMult)
  const knockback=skillSpec?skillSpec.knockback:moveHit.knockback
  const weight=moveHit.weight||'medium'
  const heavy=weight==='heavy'||!!m.skill||!!m.power
  const unarmed=isUnarmedWeapon()
  for(const e of victims){
    const chestPos=window.CombatAI?.getChestPos(e,_tmpPos)||e.m.position
    const res=window.CombatAI?.onPlayerAttack(e,{
      hpDmg,postureDmg,guardPostureMult:moveHit.guardPostureMult*(m.power?1.35:1),knockback:knockback*(1+level*.48),
      fromPos:player.position,stepFn:step,heavy,isSkill:!!m.skill,
      unblockable:level===1&&(family==='巨斧'||unarmed&&distance(e.m)<1.8),time
    })||{outcome:'hit',hpDmg,postureDmg,counterTriggered:false,killed:false}
    if(res.outcome==='hit'){
      const crit=isCounter||m.riposte||moveHit.isFinisher||!!m.skill||level===1
      if(unarmed)window.CombatAudio?.punchHit?.(heavy||moveHit.isFinisher,crit)
      else window.CombatAudio?.hit(weight,crit)
      window.CombatVFX?.sparks(chestPos,'hit',crit?18:12)
      window.CombatVFX?.hitStop(heavy?.062:.038)
      window.CombatVFX?.shake(heavy?.22:.11,.13)
      window.CombatVFX?.floatText(chestPos,'-'+res.hpDmg,crit?'#ffe169':'#fff5dd',crit)
      if(!m.skill)addShaQi(moveHit.shaGain)
    }else if(res.outcome==='guard'){
      if(unarmed)window.CombatAudio?.punchGuard?.(heavy||moveHit.isFinisher)
      else window.CombatAudio?.guard(heavy)
      window.CombatVFX?.sparks(clashPoint(e,null,false),'guard',13)
      window.CombatVFX?.hitStop(.03)
      window.CombatVFX?.shake(.09,.09)
      window.CombatVFX?.floatText(chestPos,'格挡','#ffb86b',false)
      if(!m.skill)addShaQi(moveHit.shaGain*.45)
    }else if(res.outcome==='deflect'){
      const pushAng=bearing(e.m)
      cancelAttack()
      recoilUntil=time+.3
      playerHitFlash=.55
      animate('deflectedRecoil')
      step(player,-Math.sin(pushAng)*.38,-Math.cos(pushAng)*.38,.24)
      _fwdDir.set(-Math.sin(pushAng),0,-Math.cos(pushAng))
      kickFootDust(_fwdDir,1.15,true)
      window.CombatAudio?.playerDeflected()
      window.CombatVFX?.sparks(clashPoint(e,null,false),'deflect',22)
      window.CombatVFX?.hitStop(.055)
      window.CombatVFX?.shake(.22,.16)
      window.CombatVFX?.fovKick(-2.8,.16)
      window.CombatVFX?.floatText(chestPos,res.counterTriggered?'被弹反·防！':'被弹反','#ff8a4c',true)
      hud()
      return
    }else if(res.outcome==='break'){
      window.CombatAudio?.postureBreak()
      window.CombatVFX?.sparks(chestPos,'break',26)
      window.CombatVFX?.ring(e.m.position,2.6,0xff344e,2.6)
      window.CombatVFX?.hitStop(.08)
      window.CombatVFX?.slowMo(.4,.34)
      window.CombatVFX?.shake(.32,.22)
      window.CombatVFX?.fovKick(-4.5,.24)
      window.CombatVFX?.floatText(chestPos,'破 势！','#ff4055',true)
      show('敌人架势崩解！按 J / 左键 / E 忍杀处决',2.1)
    }
    if(res.killed){
      const reward=res.loot||(e.isBoss?8:2)
      loot+=reward
      if(e.isBoss)combatSeal('破敌')
      window.CombatVFX?.floatText(chestPos,'击破 +'+reward,'#7effdb',true)
      show((e.name||'强敌')+' 已击败　灵晶 +'+reward,2)
    }
  }
  hud()
}
function clashPoint(enemy,hand,defending){
  const h=heroes[role]
  const shield=defending?h.weapon.getGuardPoint(V()):enemy.rig.weapon?.getGuardPoint(V())
  if(shield)return shield
  const a=h.getBladeSample(V(),V())
  const b=enemy.rig.getBladeSample?.(V(),V())
  const first=b?.base||enemy.getChestWorldPos(V())
  const last=b?.tip||window.CombatAI.getWeaponTipPos(enemy,{hand},V())
  const u=a.tip.clone().sub(a.base)
  const v=last.clone().sub(first)
  const start=a.base.clone().sub(first)
  const uu=u.lengthSq(),vv=v.lengthSq(),uv=u.dot(v)
  const du=start.dot(u),dv=start.dot(v)
  const denom=uu*vv-uv*uv
  const clamp01=x=>T.MathUtils.clamp(x,0,1)
  let s=denom>1e-8?clamp01((uv*dv-du*vv)/denom):0
  const t=vv>1e-8?clamp01((dv+s*uv)/vv):0
  if(uu>1e-8)s=clamp01((uv*t-du)/uu)
  const p=a.base.addScaledVector(u,s)
  const q=first.addScaledVector(v,t)
  if(p.distanceToSquared(q)>.25)return defending?p:q
  return p.lerp(q,.5)
}
function returnOrb(enemy,point){
  const result=window.CombatAI.onPlayerAttack(enemy,{
    time,fromPos:player.position,stepFn:step,hpDmg:17,postureDmg:25,knockback:.35,unblockable:true
  })
  window.CombatVFX.sparks(point,'deflect',21)
  window.CombatVFX.floatText(point,result.killed?'水球反击 · 击破':result.outcome==='break'?'水球破势':'水球反击 -'+result.hpDmg,'#ffdc8e',true)
  window.CombatAudio.hit('medium',true)
  if(result.killed)loot+=result.loot
  show('水球弹回 · '+(result.killed?'击破涌泉蟹':result.outcome==='break'?'架势崩解':'涌泉蟹 -'+result.hpDmg),1.35)
  hud()
}
function onEnemyStrike(enemy,strike){
  if(defeated||!ready)return
  const d=distance(enemy.m)
  const reach=(strike.range||2.2)+.48
  if(!strike.orb&&d>reach)return
  if(!strike.orb&&d>1.05){
    const fx=Math.sin(enemy.shell.rotation.y),fz=Math.cos(enemy.shell.rotation.y)
    const dx=(player.position.x-enemy.m.position.x)/d
    const dz=(player.position.z-enemy.m.position.z)/d
    const minCos=Math.cos(T.MathUtils.degToRad((strike.arcDeg||120)*.5+12))
    if(fx*dx+fz*dz<minCos)return
  }
  const h=heroes[role]
  const playerChest=_tmpPos.set(player.position.x,player.position.y+1.1,player.position.z)
  const playerHead=_tmpPos2.set(player.position.x,player.position.y+1.95,player.position.z)
  if((motion?.kind==='shadowStep'||motion?.kind==='roll')&&time<=perfectDodgeWindowUntil&&!perfectDodgeTriggered){
    perfectDodgeTriggered=true
    immune=Math.max(immune,.55)
    counterUntil=time+1.55
    counterType='shadow'
    const sideDir=evade.lengthSq()>.01?evade:V(-Math.cos(bearing(enemy.m)),0,Math.sin(bearing(enemy.m)))
    step(player,sideDir.x*1.15,sideDir.z*1.15,.24)
    window.CombatAudio?.dash(true)
    window.CombatVFX?.afterimage(h.obj,0x64f6ff,.5)
    window.CombatVFX?.sparks(playerChest,'deflect',18)
    window.CombatVFX?.slowMo(.28,.42)
    window.CombatVFX?.shake(.14,.12)
    window.CombatVFX?.fovKick(3,.2)
    window.CombatVFX?.floatText(playerHead,'极限鬼步！','#6ef7ff',true)
    addShaQi(.55)
    engage()
    return
  }
  if(immune>0)return
  if(strike.perilous==='sweep'&&evadeSweep(enemy))return
  engage()
  const clashPos=strike.orbPoint||clashPoint(enemy,strike.hand,true)
  if(strike.perilous){
    if(strike.perilous==='thrust'&&time<=deflectUntil){
      performMikiri(enemy)
      return
    }
  }else if(time<=deflectUntil){
    recoilUntil=0
    deflectSpam=0
    deflectStreak=time-lastDeflectTime<2.2?Math.min(6,deflectStreak+1):1
    lastDeflectTime=time
    const spec=currentWeaponSpec()
    const passive=currentHeroPassive()
    playerPosture=Math.min(95,playerPosture+strike.postureDmg*.42*(spec.guardCostFactor||1))
    lastPlayerPostureHit=time
    deflectSide=1-deflectSide
    deflectAnimUntil=time+.22
    playerHitFlash=.45
    h.obj.rotation.y=bearing(enemy.m)
    animate(deflectSide?'deflectR':'deflectL')
    _fwdDir.set(-Math.sin(h.obj.rotation.y),0,-Math.cos(h.obj.rotation.y))
    kickFootDust(_fwdDir,.8,false)
    const deflectDmg=(strike.heavy?26:19)*(passive.deflectPostureMult||1)
    const broke=!strike.orb&&window.CombatAI.onPlayerDeflect(enemy,deflectDmg).broken
    window.CombatAudio?.deflect(deflectStreak)
    window.CombatVFX?.sparks(clashPos,'deflect',26)
    window.CombatVFX?.ring(clashPos,1.55,0xffe074,3.4)
    window.CombatVFX?.hitStop(strike.heavy?.066:.045)
    window.CombatVFX?.shake(strike.heavy?.24:.15,.14)
    window.CombatVFX?.fovKick(-2.6,.14)
    window.CombatVFX?.floatText(clashPos,deflectStreak>1?'弹反 ×'+deflectStreak:'弹反','#ffe678',true)
    addShaQi(.35)
    counterUntil=time+1.15
    counterType='deflect'
    immune=.02
    if(broke){
      const eChest=window.CombatAI?.getChestPos(enemy,V())||enemy.m.position
      window.CombatAudio?.postureBreak()
      window.CombatVFX?.sparks(eChest,'break',26)
      window.CombatVFX?.slowMo(.4,.34)
      window.CombatVFX?.fovKick(-4.5,.24)
      window.CombatVFX?.floatText(eChest,'破 势！','#ff3a52',true)
      show('弹反破势！按 J / 左键 / E 忍杀处决',2.0)
    }
    hud()
    if(strike.orb)return 'reflect'
    return
  }else if(guardActive){
    const spec=currentWeaponSpec()
    const chip=strike.heavy?Math.round(strike.hpDmg*.15):0
    if(chip)hp=Math.max(1,hp-chip)
    playerPosture+=strike.postureDmg*(spec.guardCostFactor||1)
    lastPlayerPostureHit=time
    if(!strike.orb&&currentFamily()==='剑盾'&&playerPosture<100){
      const reflected=window.CombatAI.shieldRebound(enemy,strike.heavy?13:8)
      window.CombatVFX.floatText(enemy.m.position.clone().add(V(0,1.75,0)),reflected?'反震破势':'盾反震','#ffe09c',reflected)
      if(reflected)window.CombatAudio.postureBreak()
    }
    const pushAngle=bearing(enemy.m)
    step(player,-Math.sin(pushAngle)*.45,-Math.cos(pushAngle)*.45,.24)
    _fwdDir.set(-Math.sin(pushAngle),0,-Math.cos(pushAngle))
    kickFootDust(_fwdDir,1.05,true)
    if(isUnarmedWeapon())window.CombatAudio?.punchGuard?.(!!strike.heavy)
    else window.CombatAudio?.guard(!!strike.heavy)
    window.CombatVFX?.sparks(clashPos,'guard',13)
    window.CombatVFX?.shake(.14,.12)
    if(playerPosture>=100){
      playerPosture=0
      guardActive=false
      guardBroken=true
      staggerUntil=time+.78
      animate('guardBreak')
      window.CombatAudio?.postureBreak()
      window.CombatVFX?.sparks(playerChest,'break',20)
      window.CombatVFX?.shake(.34,.24)
      window.CombatVFX?.fovKick(-3.6,.22)
      window.CombatVFX?.floatText(playerHead,'架势崩解！','#ff4757',true)
    }else{
      window.CombatVFX?.floatText(clashPos,'格挡','#ffd28a',false)
    }
    immune=.08
    hud()
    return
  }
  const spec=currentWeaponSpec()
  const hasArmor=!strike.perilous&&motion&&!motion.execute&&spec.hyperArmor&&hp>strike.hpDmg
  playerHitFlash=hasArmor?.65:1
  if(!hasArmor){
    if(fieldAction){
      if(fieldAction.kind==='drink'&&!fieldAction.done)show('饮用被打断 · 灵泉未消耗',1.25)
      const airborne=fieldAction.kind==='jump'&&h.obj.position.y>.02
      const lift=airborne?h.obj.position.clone():null
      clearField()
      if(airborne)h.fall={lift,start:time}
      finishSwap?.()
    }
    setCrouch(false)
    if(motion)cancelAttack()
    recoilUntil=0
    guardActive=false
    guardBroken=false
    staggerUntil=time+.28
    animate('hitLight')
  }
  const braced=hasArmor&&currentFamily()==='巨剑'&&motion.power?.level>=.55
  const dmg=Math.round((strike.hpDmg||12)*(braced?.56:1))
  hp=Math.max(0,hp-dmg)
  playerPosture=Math.min(100,playerPosture+(strike.postureDmg||14)*.65)
  lastPlayerPostureHit=time
  immune=.42
  window.CombatAudio?.hurt()
  window.CombatVFX?.sparks(playerChest,'hit',15)
  window.CombatVFX?.shake(.28,.2)
  window.CombatVFX?.floatText(playerHead,strike.perilous?'危 -'+dmg:'-'+dmg,'#ff5454',true)
  if(hp<=0)triggerDefeat()
  hud()
}
function triggerDefeat(){
  if(defeated)return
  defeated=true
  defeatTimer=1.4
  resetCombatInput()
  if(motion)cancelAttack()
  recoilUntil=0
  guardActive=false
  guardHeld=false
  guardHeldSources.clear()
  defense=null
  animate('guardBreak')
  window.CombatAudio?.postureBreak()
  window.CombatVFX?.slowMo(.32,1.2)
  window.CombatVFX?.setDeathblowTarget(null)
  const banner=$('defeatBanner')
  if(banner)banner.hidden=false
}
function pickLabSpot(){
  const s1=plan?.spine?.[1]||[0,12]
  const candidates=[[0,13.5],[s1[0],13.2],[0,14.5],[0,7.5]]
  for(const [x,z] of candidates){
    if(field(x,z)<=1.2)continue
    const blockedSelf=blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+1.2)
    const blockedCam=blocks.some(([u,v,r])=>Math.hypot(x-u,(z+3.2)-v)<r+1.6)
    if(!blockedSelf&&!blockedCam)return [x,z]
  }
  return [0,13.5]
}
function completeRespawn(){
  resetCombatInput()
  defeated=false
  defeatTimer=0
  const banner=$('defeatBanner')
  if(banner)banner.hidden=true
  hp=100
  playerPosture=0
  shaQi=1
  combatUntil=0
  staggerUntil=0
  recoilUntil=0
  guardBroken=false
  immune=.6
  velocity.set(0,0,0)
  clearTargetLock()
  if(activePreset==='island'){
    player.position.set(0,height(0,16),16)
    yaw=0
  }else{
    const [sx,sz]=pickLabSpot()
    player.position.set(sx,height(sx,sz),sz)
    yaw=0
  }
  window.CombatAI?.resetAll(height)
  if(activePreset!=='island'&&enemies.length){
    const first=enemies.find(isAliveEnemy)
    if(first){
      yaw=bearing(first.m)-Math.PI
      heroes[role].obj.rotation.y=yaw+Math.PI
      if(activePreset==='stealth')setCrouch(true)
      else lockedFoe=foe=first
    }
  }
  show('重整旗鼓 · 已回到安全点',2)
  hud()
}
function applyLabPreset(presetId){
  window.CombatAudio?.unlock()
  activePreset=presetId||'island'
  window.CombatVFX.clearAll()
  resetCombatInput()
  if(motion)cancelAttack()
  recoilUntil=0
  guardActive=false
  guardHeld=false
  guardHeldSources.clear()
  defense=null
  defeated=false
  defeatTimer=0
  const banner=$('defeatBanner')
  if(banner)banner.hidden=true
  hp=100
  playerPosture=0
  shaQi=Math.max(shaQi,1.5)
  staggerUntil=0
  burst=0
  tagSwapCd=0
  velocity.set(0,0,0)
  clearTargetLock()
  window.CombatVFX?.setDeathblowTarget(null)
  if(activePreset==='island'){
    player.position.set(0,height(0,16),16)
    yaw=0
    window.CombatAI?.populateIsland(islandType,plan,height,scene)
    show('已切换至海岛探索 · 沿小路迎战遗迹守卫',2.2)
  }else{
    const [sx,sz]=pickLabSpot()
    player.position.set(sx,height(sx,sz),sz)
    window.CombatAI?.spawnPreset(activePreset,player.position,height,scene)
    if(activePreset==='stealth'){
      setCrouch(true)
      foe=null
      const aim=bearing(enemies[0].m)
      heroes[role].obj.rotation.y=aim
      yaw=aim-Math.PI
    }else if(enemies.length){
      lockedFoe=enemies[0]
      foe=lockedFoe
      const aim=bearing(foe.m)
      heroes[role].obj.rotation.y=aim
      yaw=aim-Math.PI
      cameraRelease=0
      engage()
    }
    if(activePreset==='stealth')show('保持潜行 · 按 W 靠近背后，再按 E 或 J 忍杀',4.5)
    else if(activePreset==='reef')show('绕背破盾 · 水球近身时按 F 弹回',2.4)
    else show('实验台 · '+(presetLabels[activePreset]||activePreset)+' 开战！',2.2)
  }
  hud()
}
const direction=V(),evade=V()
function readDirection(){
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
  const radius=stick.length()
  const analog=radius>.1?(radius-.1)/(.9*radius):0
  direction.set(axis('KeyD','KeyA')+stick.x*analog,0,axis('KeyS','KeyW')+stick.y*analog)
  const basis=foe?bearing(foe.m)-Math.PI:yaw
  return direction.clampLength(0,1).applyAxisAngle(upAxis,basis)
}
function cancelAttack(){
  motion=null
  queued=0
  resume=null
  lastCut=-2
  finishSwap?.()
}
function dodge(input){
  if(!ready||defeated||dash>0||motion?.kind==='shadowStep'||motion?.kind==='roll'||motion?.execute)return
  if(motion)cancelAttack()
  recoilUntil=0
  guardActive=false
  deflectUntil=0
  parryUntil=0
  readDirection()
  resume=null
  const passive=currentHeroPassive()
  dash=.68*(passive.dashCdMult||1)
  immune=.34
  perfectDodgeWindowUntil=time+.22+(passive.perfectDodgeBonus||0)
  perfectDodgeTriggered=false
  evade.copy(input)
  if(evade.lengthSq()<.01){
    const heading=foe?bearing(foe.m):yaw
    evade.set(-Math.sin(heading),0,-Math.cos(heading))
  }
  evade.normalize()
  const clipKind=heroes[role].actions.shadowStep?'shadowStep':'roll'
  motion={kind:clipKind,elapsed:0,skill:false,riposte:false,execute:false,landDustDone:false}
  velocity.set(0,0,0)
  animate(clipKind)
  kickFootDust(evade,1.15,false)
  window.CombatAudio?.dash(false)
  window.CombatVFX?.afterimage(heroes[role].obj,0x78f0ff,.28)
  pulse(player.position,.85,0x94ffff)
}
let target
function returnHome(){
  stash=Number(localStorage.getItem(saveKey))+loot
  localStorage.setItem(saveKey,stash)
  loot=0
  hud()
  location.replace('../')
}
$('return').onclick=returnHome
function interact(){
  if(fieldAction)return
  window.CombatAudio?.unlock()
  if(!ready||defeated)return
  const broken=findBrokenEnemy()
  if(broken){
    executeDeathblow(broken)
    return
  }
  if(motion||!target)return
  if(target===raft)return returnHome()
  const site=sites.find(s=>s.m===target)
  if(site){
    visitSite(site)
    target=null
    return
  }
  if(target===chest){
    if(enemies.some(e=>isAliveEnemy(e)))return show('先清除遗迹守卫')
    opened=true
    lid.rotation.x=1.84
    loot+=12
    show('遗迹宝箱　灵晶 +12　回到海滩结算',4)
  }else{
    target.visible=false
    loot++
    hp=Math.min(100,hp+18)
    show('灵晶 +1　恢复生命')
  }
  target=null
  hud()
}
function bind(id,fn){
  const el=$(id)
  if(el)el.onpointerdown=e=>{e.preventDefault();fn()}
}
const attackButton=$('attack')
attackButton.onpointerdown=e=>{
  if(!ready||e.button!==0||attackPointer!==null)return
  e.preventDefault()
  attackPointer=e.pointerId
  attackButton.setPointerCapture(e.pointerId)
  pressAttack()
}
attackButton.onpointerup=attackButton.onpointercancel=attackButton.onlostpointercapture=e=>{
  if(attackPointer===e.pointerId)attackPointer=null
}
attackButton.oncontextmenu=e=>e.preventDefault()
const parryBtn=$('parry')
parryBtn.onpointerdown=e=>{
  e.preventDefault()
  parryBtn.setPointerCapture(e.pointerId)
  beginGuard('touch',true)
}
parryBtn.onpointerup=parryBtn.onpointercancel=parryBtn.onlostpointercapture=()=>{
  endGuard('touch')
}
parryBtn.oncontextmenu=e=>e.preventDefault()
bind('tracking',toggleTracking)
bind('skill',()=>attack(true))
bind('dash',()=>requestDefense('dodge'))
const heavyButton=$('heavy')
heavyButton.onpointerdown=e=>{
  if(e.button!==0||heavyPointer!==null)return
  e.preventDefault()
  heavyButton.setPointerCapture(e.pointerId)
  heavyPointer=e.pointerId
  beginHeavy()
}
heavyButton.onpointerup=heavyButton.onpointercancel=heavyButton.onlostpointercapture=e=>{
  if(e.pointerId===heavyPointer)heavyPointer=null
}
heavyButton.oncontextmenu=e=>e.preventDefault()
bind('jump',()=>startField('jump'))
bind('drink',()=>startField('drink'))
bind('sneak',toggleSneak)
bind('use',interact)
$('controlMode').onclick=()=>setControlMode(controlMode==='mouse'?'keyboard':'mouse')
$('legendToggle').onclick=toggleLegend
$('muteBtn').onclick=()=>{
  window.CombatAudio?.unlock()
  const next=!window.CombatAudio?.isMuted()
  window.CombatAudio?.setMuted(next)
  localStorage.setItem(muteKey,next?'1':'0')
  updateMuteButton()
}
function showTools(open){
  $('tools').classList.toggle('open',open)
  $('menuToggle').setAttribute('aria-expanded',String(open))
  $('menuToggle').textContent=open?'收起 ×':'战斗选项'
}
$('menuToggle').onclick=()=>showTools(!$('tools').classList.contains('open'))
document.addEventListener('pointerdown',e=>{
  if($('tools').classList.contains('open')&&!$('tools').contains(e.target))showTools(false)
})
$('tools').addEventListener('click',e=>{
  if(e.target!==$('menuToggle')&&e.target.matches('button,a'))showTools(false)
})
$('seal').onanimationend=e=>{
  if(e.animationName==='bars')$('seal').classList.remove('show')
}
$('labPreset').onchange=e=>{
  showTools(false)
  e.target.blur()
  applyLabPreset(e.target.value)
}
onkeydown=e=>{
  window.CombatAudio?.unlock()
  if(surveying){
    if(e.code==='Escape'||e.code==='KeyM')exitSurvey()
    return
  }
  if(!ready||e.target.tagName==='SELECT')return
  if(['Space','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  keys.add(e.code)
  if(e.code==='Escape')showTools(false)
  if(e.code==='Tab')lockOrCycleTarget()
  if(e.code==='KeyH')toggleLegend()
  if(e.code==='KeyL')toggleTracking()
  if(e.code==='KeyM')toggleChart()
  if(e.code==='KeyJ')pressAttack()
  if(e.code==='KeyK')attack(true)
  if(e.code==='KeyU')beginHeavy()
  if(e.code==='KeyG')startField('drink')
  if(e.code==='KeyX')startField('jump')
  if(e.code==='KeyV')toggleSneak()
  if(e.code==='KeyC')tagSwap()
  if(e.code==='Space')requestDefense('dodge')
  if(e.code==='KeyF')beginGuard('key',true)
  if(e.code==='KeyE')interact()
}
onkeyup=e=>{
  keys.delete(e.code)
  if(e.code==='KeyF')endGuard('key')
}
onblur=()=>{
  defense=null
  keys.clear()
  steer=0
  stick.set(0,0)
  velocity.set(0,0,0)
  attackPointer=null
  mouseAttackDown=false
  heavyPointer=null
  guardHeld=false
  guardActive=false
  guardHeldSources.clear()
  queued=0
}
const canvas=renderer.domElement
canvas.addEventListener('contextmenu',e=>e.preventDefault())
canvas.addEventListener('mousedown',e=>{
  window.CombatAudio?.unlock()
  if(!ready||surveying)return
  if(controlMode==='mouse'){
    if(e.button===0){
      if(document.pointerLockElement!==canvas){
        try{canvas.requestPointerLock?.()}catch(_){}
      }
      mouseAttackDown=true
      pressAttack()
    }else if(e.button===2){
      e.preventDefault()
      beginGuard('mouse',true)
    }else if(e.button===1){
      e.preventDefault()
      lockOrCycleTarget()
    }
  }
})
window.addEventListener('mouseup',e=>{
  if(e.button===0)mouseAttackDown=false
  if(e.button===2)endGuard('mouse')
})
document.addEventListener('pointerlockchange',updateLockHint)
document.addEventListener('mousemove',e=>{
  if(document.pointerLockElement!==canvas||surveying)return
  cameraRelease=time+1.5
  yaw-=e.movementX*.0038
  pitch=T.MathUtils.clamp(pitch+e.movementY*.0032,-.08,1.25)
})
canvas.onpointerdown=e=>{
  if(controlMode==='mouse'&&document.pointerLockElement===canvas)return
  if(controlMode==='mouse'&&e.button!==0)return
  dragPointerId=e.pointerId
  dragMoved=false
  try{canvas.setPointerCapture(e.pointerId)}catch(_){}
}
canvas.onpointermove=e=>{
  if(document.pointerLockElement===canvas)return
  if(dragPointerId!==e.pointerId)return
  if(!dragMoved&&Math.hypot(e.movementX,e.movementY)<2)return
  dragMoved=true
  if(surveying){
    surveyYaw-=e.movementX*.006
    surveyPitch=T.MathUtils.clamp(surveyPitch+e.movementY*.005,.07,1.51)
    return
  }
  cameraRelease=time+1.8
  yaw-=e.movementX*.006
  pitch=T.MathUtils.clamp(pitch+e.movementY*.005,-.08,1.27)
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(dragPointerId===e.pointerId)dragPointerId=null
}
canvas.onwheel=e=>{
  if(surveying)surveyDistance=T.MathUtils.clamp(surveyDistance*Math.exp(e.deltaY*.001),3,76)
  else zoom=T.MathUtils.clamp(zoom+e.deltaY*.005,3,10)
}
const pad=$('stick')
pad.onpointerdown=e=>{
  pad.setPointerCapture(e.pointerId)
  pad.onpointermove(e)
}
pad.onpointermove=e=>{
  if(!pad.hasPointerCapture(e.pointerId))return
  const rect=pad.getBoundingClientRect()
  stick.set(e.clientX-rect.left-59,e.clientY-rect.top-59).divideScalar(35).clampLength(0,1)
  $('dot').style.transform='translate('+stick.x*35+'px,'+stick.y*35+'px)'
}
pad.onlostpointercapture=()=>{
  stick.set(0,0)
  $('dot').style.transform=''
}
function updateCamera(realDt){
  const p=player.position
  if(islandType==='desert'&&p.z>10&&velocity.lengthSq()>.01&&pitch<.26){
    pitch=Math.min(.26,pitch+realDt*.19)
  }
  const inDuel=!!(lockedFoe||(foe&&isAliveEnemy(foe)&&time<combatUntil&&distance(foe.m)<10.5))
  const finish=motion?.execute?motion:null
  const cut=finish?ease(finish.elapsed,0,.32)*(1-ease(finish.elapsed,.55,durations.execute)):0
  const viewYaw=finish?yaw+finish.cameraTurn*cut:yaw
  const zoomTarget=T.MathUtils.lerp(inDuel?Math.min(zoom,5.1):zoom,3.55,cut)
  const dampRate=1-Math.exp(-realDt*7.5)
  cameraZoomBlend+=(zoomTarget-cameraZoomBlend)*dampRate
  shoulderBlend+=((inDuel?.44:0)-shoulderBlend)*dampRate
  duelPitchBlend+=((inDuel?-.042:0)-duelPitchBlend)*dampRate
  const effPitch=T.MathUtils.clamp(pitch+duelPitchBlend,-.08,1.25)
  const back=V(Math.sin(viewYaw)*Math.cos(effPitch),Math.sin(effPitch),Math.cos(viewYaw)*Math.cos(effPitch))
  let spaceTarget=cameraZoomBlend
  let liftTarget=0
  const minClamp=1.62
  const sideX=Math.cos(viewYaw),sideZ=-Math.sin(viewYaw)
  for(const [x,z,r] of blocks){
    const along=((x-p.x)*back.x+(z-p.z)*back.z)/(back.x**2+back.z**2)
    if(along<=0||along>spaceTarget+r)continue
    const offset=shoulderBlend*T.MathUtils.clamp(along/cameraZoomBlend,0,1)
    const side=Math.abs((x-p.x)*sideX+(z-p.z)*sideZ-offset)
    const radius=r+(r<.6?.46:.27)
    if(side>radius||along*back.y>=6)continue
    const near=along-Math.sqrt(radius*radius-side*side)/Math.cos(effPitch)-.24
    spaceTarget=Math.min(spaceTarget,Math.max(minClamp,near))
    if(near<2.65)liftTarget=Math.max(liftTarget,Math.min(1.22,(2.65-near)*.66))
  }
  const obsDamp=1-Math.exp(-realDt*8.5)
  cameraSpaceBlend+=(spaceTarget-cameraSpaceBlend)*obsDamp
  cameraLiftBlend+=(liftTarget-cameraLiftBlend)*obsDamp
  const space=Math.min(cameraSpaceBlend,spaceTarget+.09)
  const airLift=fieldAction?.kind==='jump'?heroes[role].obj.position.y*.44:0
  _camShoulder.set(sideX*shoulderBlend,0,sideZ*shoulderBlend)
  camera.position.copy(back).multiplyScalar(space).add(p).add(_camShoulder)
  camera.position.y+=1.16+cameraLiftBlend+airLift
  if(islandType==='desert'){
    let floor=p.y+.62
    for(let i=2;i<=10;i++){
      const f=i/10
      const x=p.x+back.x*space*f,z=p.z+back.z*space*f
      const rise=height(x,z)+.45-p.y-1.14
      floor=Math.max(floor,p.y+1.14+rise/f)
    }
    camera.position.y=Math.max(camera.position.y,floor)
  }
  if(window.CombatVFX){
    camera.position.add(window.CombatVFX.getShakeOffset())
    const targetFov=51+(window.CombatVFX.getFovOffset?.()||0)
    if(Math.abs(camera.fov-targetFov)>.01){
      camera.fov=targetFov
      camera.updateProjectionMatrix()
    }
  }
  const focusTarget=finish?finish.executeTarget:lockedFoe&&isAliveEnemy(lockedFoe)?lockedFoe:inDuel&&foe&&isAliveEnemy(foe)?foe:null
  if(focusTarget){
    _lookTarget.set(
      p.x*.64+focusTarget.m.position.x*.36,
      p.y+1.18+airLift,
      p.z*.64+focusTarget.m.position.z*.36
    )
    camera.lookAt(_lookTarget)
  }else{
    camera.lookAt(p.x,p.y+1.14+airLift,p.z)
  }
}
function advanceStrike(m,duration,end,isDash){
  const finished=m.elapsed>=end*duration
  const more=end<1
  const windowAt=m.execute||isDash?null:strikeWindow(m)
  const chainable=isDash?m.elapsed>=duration*.72:!m.execute&&m.elapsed>=windowAt.chainAt
  const requested=!m.execute&&wantsAttack()
  if(more){
    if(!finished)return
    if(m.skill||requested){
      if(!m.skill)queued=0
      m.index++
      m.rush=false
      m.connected=false
      m.arcFired=false
      m.magnetMoved=0
      resetBladeSamples()
      m.magnetTarget=pickMagnetTarget(m.skill?5.4:4.6)
      if(isUnarmedWeapon())window.CombatAudio?.punchSwing?.(m.skill||m.index===m.beats.length-1)
      else window.CombatAudio?.swing(m.skill?'heavy':currentWeaponSpec().weight||'medium')
      return
    }
    resume={kind:m.kind,index:m.index+1,role,until:time+.42}
  }else if(!finished){
    const canMove=windowAt&&m.elapsed>=windowAt.moveAt&&direction.lengthSq()>.002
    if(requested?!chainable:!canMove)return
  }
  if(m.execute)document.body.classList.remove('finishing')
  const selected=activeForm
  const h=heroes[role]
  h.current.time=m.elapsed
  motion=null
  queued=0
  finishSwap?.()
  if(!requested)return
  if(selected!==activeForm||!activeForm||m.skill)attack(false,{})
  else if(m.power)attack(false,{})
  else if(isDash)attack(false,{dash:true})
  else if(m.tagSlash||m.riposte)attack(false,{second:true})
  else attack(false,{kind:followingForm(activeForm,m.kind)})
}
function update(dt,realDt){
  if(defeated){
    clearHitVib()
    window.CombatAudio.battleMusic(0)
    defeatTimer-=realDt
    heroes[role].mixer.update(dt)
    heroes[role].alignShadow?.(height,player.position)
    updateCamera(realDt)
    if(defeatTimer<=0)completeRespawn()
    return
  }
  if(dt<=0){
    const hNow=heroes[role]
    const vib=window.CombatVFX?.getHitVibrate?.(_vibVec)
    if(hNow?.obj){
      if(_lastVib.lengthSq()>0)hNow.obj.position.sub(_lastVib)
      if(vib&&vib.lengthSq()>1e-8){
        _lastVib.copy(vib)
        hNow.obj.position.add(_lastVib)
      }else{
        _lastVib.set(0,0,0)
      }
      hNow.alignShadow?.(height,player.position)
    }
    updateCamera(realDt)
    return
  }
  clearHitVib()
  time+=dt
  meadowTime.value=time
  const steering=Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight'))
  steer+=(steering-steer)*(1-Math.exp(-dt*20))
  yaw+=steer*dt*2.45
  if(!motion?.execute){
    trackEnemy()
    if(steering)cameraRelease=time+1.8
    followFacing(dt)
  }
  dash=Math.max(0,dash-dt)
  immune=Math.max(0,immune-dt)
  burst=Math.max(0,burst-dt)
  tagSwapCd=Math.max(0,tagSwapCd-dt)
  lungeDustCd=Math.max(0,lungeDustCd-dt)
  playerHitFlash=Math.max(0,playerHitFlash-dt*5.5)
  notice-=realDt
  $('msg').hidden=notice<=0
  $('dash').style.opacity=dash>0?.55:1
  const swapBtn=$('swap')
  if(swapBtn)swapBtn.style.opacity=tagSwapCd>0?.58:1
  updatePlayerPosture(dt)
  readDirection()
  const h=heroes[role]
  if(fieldAction)advanceField(h,dt)
  else resolveDefense()
  if(!motion&&!fieldAction&&!guardHeld&&!defense&&!crouching&&wantsAttack()&&time>=Math.max(staggerUntil,recoilUntil,deflectAnimUntil,deflectUntil)){
    queued=0
    attack(false)
  }
  let motionSpeed=1,activeMotion=null
  if(motion){
    const active=motion
    activeMotion=active
    const duration=h.actions[motion.kind].getClip().duration
    const previous=motion.elapsed/duration
    const isDash=motion.kind==='roll'||motion.kind==='shadowStep'
    const end=isDash||motion.execute?1:strikeEnd(motion.beats,motion.index)
    const winding=motion.power&&!motion.power.swing
    if(winding)chargeStrike(motion,dt,duration)
    else if(isDash||motion.execute){
      motionSpeed=isDash?1.12:1
      motion.elapsed=Math.min(duration,motion.elapsed+dt*motionSpeed)
    }else{
      const w=strikeWindow(motion)
      const sp=currentWeaponSpec().speedProfile
      const stepEnd=end*duration
      if(swordLinks[motion.kind]&&!motion.power){
        const chain=end===1&&motion.elapsed<w.chainAt&&wantsAttack()
        const stopAt=chain?w.chainAt:stepEnd
        let left=dt
        for(const [limit,rate] of strikeStages(w,sp,stopAt)){
          if(motion.elapsed>=limit)continue
          motionSpeed=rate
          const span=(limit-motion.elapsed)/rate
          if(left<span){
            motion.elapsed+=left*rate
            break
          }
          motion.elapsed=limit
          left-=span
        }
      }else{
        const pace=motion.riposte?{windup:1.2,swing:1.95,recover:.95}:sp
        motionSpeed=motion.elapsed<w.early?pace.windup:motion.elapsed<w.activeEnd?pace.swing:pace.recover
        motion.elapsed=Math.min(stepEnd,motion.elapsed+dt*motionSpeed)
      }
    }
    const t=motion.elapsed/duration
    if(isDash){
      turnTo(h,Math.atan2(evade.x,evade.z),30,dt)
      const burstCurve=x=>{
        const u=T.MathUtils.clamp((x-.02)/.88,0,1)
        return 1-Math.pow(1-u,2.7)
      }
      const distLen=motion.kind==='shadowStep'?2.55:2.35
      const stepLength=distLen*(burstCurve(t)-burstCurve(previous))
      step(player,evade.x*stepLength,evade.z*stepLength,.24)
      if(!motion.landDustDone&&t>=.7){
        motion.landDustDone=true
        kickFootDust(evade,1.05,true)
      }
    }else if(motion.execute){
      turnTo(h,motion.aim,26,dt)
      const slide=motion.slide*(ease(t,0,.36)-ease(previous,0,.36))
      step(player,Math.sin(motion.aim)*slide,Math.cos(motion.aim)*slide,.24)
      if(!motion.executeDone&&t>=.42){
        motion.executeDone=true
        h.current.time=motion.elapsed
        h.mixer.update(0)
        if(role===0)h.correct()
        h.weapon(motion.kind,t,source,activeForm,1,'execute')
        emitPlayerStrikeVFX(motion)
        const e=motion.executeTarget
        if(e&&isAliveEnemy(e)){
          const ex=window.CombatAI?.onPlayerExecute(e)||{killed:true,boss:e.isBoss,loot:e.loot||3}
          combatSeal(ex.killed&&ex.boss?'破敌':'忍杀')
          const eChest=window.CombatAI?.getChestPos(e,_tmpPos)||e.m.position
          window.CombatVFX?.sparks(eChest,'execute',21)
          window.CombatVFX?.ring(e.m.position,1.65,0xffad52,3.2)
          window.CombatVFX?.hitStop(.095)
          window.CombatVFX?.shake(.42,.3)
          const healed=Math.min(20,100-hp)
          hp+=healed
          addShaQi(1.5)
          if(ex.killed){
            const reward=ex.loot||(ex.boss?8:2)
            loot+=reward
            show(e.name+' 已击破'+(healed?'　生命 +'+healed:'')+'　灵晶 +'+reward,2.4)
          }else if(ex.phaseChanged){
            show(ex.bannerText||((e.name||'Boss')+' 进入二阶段！'),2.6)
          }
          hud()
        }
      }
    }else{
      if(previous<motion.beats[motion.index]){
        if(!winding)applyAttackMagnetism(motion,dt)
        turnTo(h,motion.aim,26,dt)
      }
      if(motion.rush&&!motion.magnetTarget){
        const d=1.55*(ease(t,0,motion.beats[0])-ease(previous,0,motion.beats[0]))
        step(player,Math.sin(motion.aim)*d,Math.cos(motion.aim)*d,.24)
      }
      if(motion.path){
        const before=V().fromArray(motion.path.evaluate(previous*duration))
        const delta=V().fromArray(motion.path.evaluate(motion.elapsed)).sub(before).applyQuaternion(h.obj.quaternion)
        step(player,delta.x,delta.z,.24)
      }else if(motion.tagSlash){
        const stepLen=1.5*(ease(t,.08,.5)-ease(previous,.08,.5))
        if(stepLen>0)step(player,Math.sin(motion.aim)*stepLen,Math.cos(motion.aim)*stepLen,.24)
      }
      const w=strikeWindow(motion)
      if(!motion.arcFired&&motion.elapsed>=w.hit){
        motion.arcFired=true
        h.current.time=motion.elapsed
        h.mixer.update(0)
        if(role===0)h.correct()
        const fxNow=motion.skill?'skill':motion.riposte?'riposte':motion.tagSlash?'tag':time<counterUntil?'counter':'normal'
        h.weapon(motion.kind,t,source,activeForm,1,fxNow)
        emitPlayerStrikeVFX(motion)
        if(motion.power?.flash&&currentWeaponSpec().weight==='heavy'){
          const at=player.position.clone().add(V(Math.sin(motion.aim)*1.5,0,Math.cos(motion.aim)*1.5))
          window.CombatVFX.crack(at,1.28)
        }
      }
      if(!motion.connected&&motion.elapsed>=w.hit&&previous*duration<w.activeEnd)impact(motion)
    }
    resolveDefense()
    if(motion===active)advanceStrike(active,duration,end,isDash)
  }
  if((motion&&motion.kind!=='roll'&&motion.kind!=='shadowStep')||guardActive||time<deflectUntil||time<staggerUntil||time<recoilUntil)engage()
  const fighting=time<combatUntil
  carry=(motion&&motion.kind!=='roll'&&motion.kind!=='shadowStep')||guardActive||time<deflectAnimUntil||time<recoilUntil?1:T.MathUtils.clamp(carry+dt*(fighting?5:-3),0,1)
  const family=currentFamily()
  const stance=base=>fighting?combatCycles[family][base]:base
  if(!motion&&!fieldAction&&time>=staggerUntil&&time>=deflectAnimUntil&&time>=recoilUntil){
    locomote(h,stance,dt)
  }else{
    velocity.set(0,0,0)
  }
  if(!motion&&time<staggerUntil){
    const sAnim=guardBroken?'guardBreak':'hitLight'
    if(h.current.getClip().name!==h.actions[sAnim].getClip().name)animate(sAnim)
  }else if(!motion&&time<recoilUntil){
    if(h.current.getClip().name!==h.actions.deflectedRecoil.getClip().name)animate('deflectedRecoil')
  }
  showTiming()
  fieldHUD()
  $('combatState').hidden=!fighting
  if(fighting){
    const move=motion&&moves[motion.kind]
    $('combatState').textContent='战斗中 · '+family+(move?' · '+(motion.rush?'突进':'')+move[1]:'')
  }
  if(motion){
    if(motion.power&&!motion.power.swing){
      h.current.paused=true
      h.current.time=motion.elapsed
    }else{
      const syncSpeed=motion===activeMotion?motionSpeed:1
      h.current.paused=false
      h.current.setEffectiveTimeScale(syncSpeed)
      h.current.time=Math.max(0,motion.elapsed-dt*syncSpeed)
    }
  }
  const linking=motion&&motion!==activeMotion&&swordLinks[activeMotion?.kind]&&swordLinks[motion.kind]
  h.mixer.update(linking?0:dt)
  if(fieldAction?.stomp)alignStomp(h,fieldAction)
  if(h.fall){
    const u=T.MathUtils.clamp((time-h.fall.start)/.235,0,1)
    h.obj.position.copy(h.fall.lift).multiplyScalar(1-u*u)
    if(u===1)h.fall=null
  }
  h.alignShadow?.(height,player.position)
  if(velocity.lengthSq()>.008&&(guardActive||cycleIds.has(h.current.getClip().name)))blendSteps(h,family,dt)
  if(fieldAction?.kind==='drink')updateFlask(h)
  attackButton.textContent=findBrokenEnemy()?'忍杀':motion?.beats?.length>1?String(motion.index+1)+' / '+motion.beats.length:'攻击'
  if(role===0)h.correct()
  const activeAnim=motion?motion.kind:time<deflectAnimUntil?(deflectSide?'deflectR':'deflectL'):time<recoilUntil?'deflectedRecoil':guardActive?'guard':null
  const activePhase=motion?motion.elapsed/h.actions[motion.kind].getClip().duration:h.current?h.current.time/h.current.getClip().duration:0
  const fxMode=motion?.execute?'execute':motion?.skill?'skill':motion?.riposte?'riposte':motion?.tagSlash?'tag':time<counterUntil?'counter':'normal'
  h.weapon(activeAnim,activePhase,source,activeForm,fieldAction?.kind==='drink'||crouching?0:carry,fxMode)
  h.setHitFlash?.(playerHitFlash*.22)
  if(motion&&motion.kind!=='roll'&&motion.kind!=='shadowStep'){
    recordBladeSample(h)
  }
  if(window.CombatAI){
    window.CombatAI.update(dt,{
      time,
      player,
      sneaking:crouching,
      drinking:fieldAction?.kind==='drink'&&!fieldAction.done,
      stepFn:step,
      heightFn:height,
      camera,
      onStrike:onEnemyStrike,
      onReturn:returnOrb,
      onPerilous(enemy,kind,headPos){
        const label=kind==='thrust'?'突刺 · 空格/F 看破':kind==='sweep'?'横扫 · X 跃起踏返':'重砸 · 鬼步闪避'
        window.CombatVFX?.perilousMark(headPos,label)
      },
      onAudio(fn,...args){
        window.CombatAudio?.[fn]?.(...args)
      },
      onVfx(fn,...args){
        window.CombatVFX?.[fn]?.(...args)
      },
      onPhaseChange(enemy,phase,p2){
        window.CombatVFX?.shake(.36,.3)
        window.CombatVFX?.fovKick(-4,.26)
        const banner=typeof p2==='string'?p2:p2?.bannerText||((enemy.name||'Boss')+' 进入二阶段！')
        show(banner,2.6)
        hud()
      }
    })
  }
  separateBodies(dt)
  const broken=findBrokenEnemy()
  if(window.CombatVFX){
    window.CombatVFX.setDeathblowTarget(broken?window.CombatAI?.getChestPos(broken,_tmpPos):null)
  }
  let score=0
  for(const e of enemies){
    if(e.aggroed&&isAliveEnemy(e)&&distance(e.m)<e.spec.aggroRange*1.3)score=Math.max(score,e.isBoss?1+e.phase:1)
  }
  window.CombatAudio.battleMusic(score)
  updateBossHud()
  updateCamera(realDt)
  for(let i=effects.length-1;i>=0;i--){
    const {m,r,start}=effects[i],t=(time-start)*2.7
    m.scale.setScalar(t*r)
    m.material.opacity=Math.max(0,1-t)
    if(t>=1){
      scene.remove(m)
      m.geometry.dispose()
      m.material.dispose()
      effects.splice(i,1)
    }
  }
  updateSites()
  drawChart()
  const point=sites.find(s=>!s.done&&distance(s.m)<2.25)
  target=point?.m||items.find(m=>m.visible&&distance(m)<2)||(!opened&&chest&&distance(chest)<2.5?chest:raft&&distance(raft)<3.35?raft:null)
  const useBtn=$('use')
  if(broken){
    useBtn.hidden=false
    useBtn.textContent=broken.deathblowReady?'忍杀处决':'背后忍杀'
  }else{
    useBtn.hidden=!target
    useBtn.textContent=point?point.label:target===raft?'结算返航':target===chest?'打开宝箱':'采集灵晶'
  }
}
async function start(){
  if(window.CombatVFX)window.CombatVFX.init(scene,camera)
  if(localStorage.getItem(muteKey)==='1')window.CombatAudio?.setMuted(true)
  updateMuteButton()
  updateControlsLegend()
  cameraZoomBlend=zoom
  cameraSpaceBlend=zoom
  cameraLiftBlend=0
  $('labPreset').disabled=true
  await prepareHeroes()
  for(const h of heroes)h.actions=h.variants[source]||h.variants.mix
  window.addEventListener('storage',async e=>{
    for(const [index,h] of heroes.entries()){
      if(e.key!=='g01.expedition.look.'+index)continue
      const id=selectedLook(index)
      await attachLook(h,index,id)
      if(h.lookId===id)show((index?'蒋玲':'马楠')+' · '+expeditionLooks[index][id],1.8)
    }
  })
  if(!new URLSearchParams(location.search).has('motion')){
    $('loadout').hidden=false
    finishSwap=installGear()
  }
  if(window.CombatAI){
    window.CombatAI.populateIsland(islandType,plan,height,scene)
  }
  $('labPreset').disabled=false
  ready=true
  switchHero()
  show('沿小路前往'+plan.goal+'，或切换上方实验台即刻开战！',3)
  const clock=new T.Clock()
  renderer.setAnimationLoop(()=>{
    const realDt=Math.min(clock.getDelta(),.05)
    const ts=window.CombatVFX?window.CombatVFX.getTimeScale():1
    const dt=realDt*ts
    if(window.CombatVFX)window.CombatVFX.update(dt,realDt)
    if(surveying)surveyFrame(realDt)
    else update(dt,realDt)
    cropMeadow()
    renderer.render(scene,camera)
  })
}
start()
