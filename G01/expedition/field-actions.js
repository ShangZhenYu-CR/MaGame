const heavyForms={'单手剑':'mixOne','剑盾':'mixGuard','巨剑':'mixTwo','巨斧':'mixAxe3','拳击':'mixElbow'}
let heavyPointer=null
function beginHeavy(){
  if(!activeForm||motion?.power||motion&&!canCancelMotion(motion))return
  attack(false,{heavy:true,kind:heavyForms[currentFamily()]})
}
function chargeStrike(m,dt,duration){
  const charge=m.power
  charge.age+=dt
  const pressed=keys.has('KeyU')||heavyPointer!==null
  if(!pressed||charge.age>=.9)charge.released=true
  charge.level=Math.min(1,charge.age/.68)
  if(charge.level===1&&!charge.flash){
    charge.flash=true
    window.CombatAudio.glint(true)
    const h=heroes[role]
    const pos=h.obj.getObjectByName('mixamorigRightHand').getWorldPosition(V())
    window.CombatVFX.bladeGlint(pos,0xffce65,1.45)
    window.CombatVFX.ring(player.position,1.1,0xffcc60,3)
  }
  const t=Math.min(1,charge.age/.16)
  m.elapsed=charge.start+(duration*m.beats[m.index]-charge.start)*(.44*ease(t,0,1)+.07*charge.level)
  if(t===1&&charge.released){
    charge.swing=true
    if(isUnarmedWeapon())window.CombatAudio.punchSwing(true)
    else window.CombatAudio.swing('heavy')
    if(charge.flash)window.CombatVFX.fovKick(-2.3,.14)
  }
}
function updateChargeHint(){
  const charge=motion?.power
  const btn=$('heavy')
  const loading=charge&&!charge.swing
  btn.textContent=loading?(charge.flash?'蓄满':Math.round(charge.level*100)+'%'):'U 重击'
  btn.style.setProperty('--charge',loading?Math.round(charge.level*100)+'%':'0%')
  btn.classList.toggle('charged',!!loading&&charge.flash)
}
let fieldAction=null,crouching=false,drinks=3
function setCrouch(value){
  crouching=value
  $('sneak').classList.toggle('active',value)
  $('sneak').setAttribute('aria-pressed',String(value))
}
function toggleSneak(){
  if(!ready||defeated||motion||fieldAction||guardHeld||time<staggerUntil||time<recoilUntil)return
  setCrouch(!crouching)
  if(crouching){
    clearTargetLock()
    combatUntil=0
    resume=null
  }
}
function sneakTarget(){
  if(!crouching||motion||fieldAction)return null
  let best=null,limit=1.9
  for(const e of enemies){
    if(!isAliveEnemy(e)||e.isBoss||e.aggroed||e.state!=='idle')continue
    const d=distance(e.m)
    if(d>limit||Math.cos(bearing(e.m)-e.shell.rotation.y)<.47)continue
    best=e
    limit=d
  }
  return best
}
function clearField(){
  if(typeof clearHitVib==='function')clearHitVib()
  const h=heroes[role]
  h.obj.position.set(0,0,0)
  h.fall=null
  if(h.alignShadow)h.alignShadow(height,player.position)
  else if(h.shadow)h.shadow.position.y=.005
  if(h.flask)h.flask.visible=false
  fieldAction=null
  queued=0
}
function resetCombatInput(){
  clearField()
  setCrouch(false)
  resume=null
  defense=null
  deflectUntil=parryUntil=deflectAnimUntil=counterUntil=0
  deflectStreak=deflectSpam=0
  counterType=''
  document.body.classList.remove('finishing')
  perfectDodgeWindowUntil=0
  playerHitFlash=0
  immune=.45
  dash=burst=tagSwapCd=0
  drinks=3
  combatUntil=0
  guardActive=guardHeld=guardBroken=false
  guardHeldSources.clear()
  keys.clear()
  mouseAttackDown=false
  heavyPointer=null
  attackPointer=null
  velocity.set(0,0,0)
  $('seal').classList.remove('show')
}
function startField(kind){
  if(!ready||defeated||fieldAction||motion?.execute||time<staggerUntil||time<recoilUntil)return
  const h=heroes[role]
  if(kind==='drink'){
    if(hp>=100)return show('生命已满',1.1)
    if(!drinks)return show('灵泉已用尽',1.2)
    if(motion)return
  }else if(motion){
    if(!canCancelMotion(motion))return
    cancelAttack()
  }
  window.CombatAudio.unlock()
  setCrouch(false)
  defense=resume=null
  guardActive=false
  deflectUntil=parryUntil=deflectAnimUntil=counterUntil=0
  queued=0
  const jump=kind==='jump'
  fieldAction={kind,elapsed:0,done:false,duration:jump?.72:1.04}
  if(jump){
    const v=readDirection().clone()
    fieldAction.travel=v.multiplyScalar(3.6)
    fieldAction.assist=0
    fieldAction.landAt=.48
    kickFootDust(v,.72)
    animate('qJumpStart')
  }else{
    animate('drink')
    h.flask??=makeFlask(h.obj)
    h.flask.visible=true
  }
  velocity.set(0,0,0)
}
function makeFlask(obj){
  const group=new T.Group()
  const points=[[0,-.094],[.038,-.089],[.052,-.06],[.049,-.035],[.022,-.005],[.033,.02],[.032,.044],[.015,.061],[.015,.078],[0,.078]]
  const geo=new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),16)
  group.add(new T.Mesh(geo,new T.MeshToonMaterial({color:0x208578})))
  const trim=new T.MeshToonMaterial({color:0xf1c67a})
  for(const [y,r] of [[.073,.019],[-.004,.028]]){
    const band=new T.Mesh(new T.CylinderGeometry(r,r,.012,16),trim)
    band.position.y=y
    group.add(band)
  }
  group.hand=obj.getObjectByName('mixamorigRightHand')
  group.head=obj.getObjectByName('mixamorigHead')
  obj.add(group)
  return group
}
function updateFlask(h){
  const f=h.flask
  const hand=h.obj.worldToLocal(f.hand.getWorldPosition(V()))
  const mouth=h.obj.worldToLocal(f.head.getWorldPosition(V()))
  mouth.z+=.064
  mouth.y+=.018
  const axis=mouth.sub(hand).normalize()
  f.position.copy(hand).addScaledVector(axis,.014)
  f.quaternion.setFromUnitVectors(upAxis,axis)
}
function evadeSweep(e){
  const a=fieldAction
  if(a?.kind!=='jump'||a.elapsed<.06||a.elapsed>.44)return false
  const away=direction.dot(e.m.position.clone().sub(player.position).normalize())<-.5
  if(a.stomp||away||distance(e.m)>(e.isBoss?2.65:2.12)||!canReachFinish(e)){
    window.CombatVFX.floatText(player.position.clone().add(V(0,2,0)),'跃过横扫','#9cecff',false)
    return true
  }
  const h=heroes[role]
  a.stomp=e
  a.stompAt=a.elapsed
  a.contactAt=Math.max(.26,a.elapsed+.12)
  a.landAt=a.contactAt+.36
  a.duration=a.landAt+.22
  a.lift=h.obj.position.y
  a.travel.set(0,0,0)
  const feet=['Left','Right'].map(s=>h.obj.getObjectByName('mixamorig'+s+'ToeBase'))
  a.foot=feet.sort((l,r)=>l.getWorldPosition(V()).distanceToSquared(e.m.position)-r.getWorldPosition(V()).distanceToSquared(e.m.position))[0]
  return true
}
function alignStomp(h,a){
  if(a.impact)return
  const e=a.stomp
  const pos=e.isHuman?e.rig.obj.getObjectByName('mixamorigHead').getWorldPosition(V()).add(V(0,.145,0)):e.rig.body.localToWorld(V(0,1,.26))
  const weight=ease(a.elapsed,a.stompAt,a.contactAt)
  const foot=a.foot.getWorldPosition(V())
  foot.y-=.04
  h.obj.position.addScaledVector(pos.clone().sub(foot),weight)
  if(h.alignShadow)h.alignShadow(height,player.position)
  else if(h.shadow)h.shadow.position.y=.005-h.obj.position.y/h.obj.scale.x
  if(a.elapsed<a.contactAt)return
  a.impact=h.obj.position.clone()
  const hit=window.CombatAI.onPlayerMikiri(e,.39)
  window.CombatVFX.sparks(pos,'deflect',17)
  window.CombatVFX.hitStop(.06)
  window.CombatVFX.shake(.16,.13)
  window.CombatVFX.floatText(pos,hit.broken?'踏破架势':'踏返 · 架势 +'+hit.postureDmg,'#ffda72',true)
  window.CombatAudio.deflect(1)
  addShaQi(.55)
  engage()
}
function advanceJump(h,a,dt){
  const t=a.elapsed
  const target=a.stomp||window.CombatAI.findIncomingThreat(player.position,.55)
  const assist=target&&target.perilous==='sweep'&&distance(target.m)<2.85&&direction.dot(target.m.position.clone().sub(player.position).normalize())>-.5
  if(a.stomp||assist){
    const heading=bearing(target.m)
    turnTo(h,heading,24,dt)
    const approach=Math.min(Math.max(0,distance(target.m)-bodyRadius(target)-.4),dt*5.8)
    const pull=a.impact?-1.48*dt:approach
    step(player,Math.sin(heading)*pull,Math.cos(heading)*pull,.24)
  }else if(t<a.landAt){
    a.travel.lerp(direction.clone().multiplyScalar(3.6),1-Math.exp(-dt*1.5))
    step(player,a.travel.x*dt,a.travel.z*dt,.24)
    if(foe)turnTo(h,bearing(foe.m),13,dt)
    else if(a.travel.lengthSq()>.1)turnTo(h,Math.atan2(a.travel.x,a.travel.z),14,dt)
  }
  if(a.impact){
    const u=T.MathUtils.clamp((t-a.contactAt)/(a.landAt-a.contactAt),0,1)
    h.obj.position.copy(a.impact).multiplyScalar(1-ease(u,0,.85))
    h.obj.position.y=a.impact.y*(1-u*u)+.88*u*(1-u)
  }else if(a.stomp){
    const u=ease(t,a.stompAt,a.contactAt)
    h.obj.position.set(0,a.lift+.22*Math.sin(Math.PI*u),0)
  }else{
    const u=T.MathUtils.clamp((t-.04)/Math.max(.1,a.landAt-.04),0,1)
    a.assist+=((assist?1:0)-a.assist)*(1-Math.exp(-dt*14))
    let arc=0
    if(u<.46){
      const r=u/.46
      arc=1-(1-r)*(1-r)
    }else{
      const f=(u-.46)/.54
      arc=Math.max(0,1-Math.pow(f,2.15))
    }
    h.obj.position.y=arc*(.9+.36*a.assist)
  }
  if(h.alignShadow)h.alignShadow(height,player.position)
  else if(h.shadow)h.shadow.position.y=.005-h.obj.position.y/h.obj.scale.x
  if(!a.done&&t>=a.landAt){
    a.done=true
    animate('qJumpLand')
    window.CombatAudio?.land?.(!!a.impact)
    kickFootDust(a.travel,a.impact?1.25:.95,true)
    window.CombatVFX?.shake?.(a.impact?.11:.07,.09)
  }
  h.current.time=a.done?t-a.landAt:Math.min(.61,t*(.61/Math.max(.1,a.landAt)))
}
function advanceField(h,dt){
  const a=fieldAction
  const limit=a.stomp&&!a.impact?a.contactAt:a.duration
  a.elapsed=Math.min(a.elapsed+dt,limit)
  const t=a.elapsed
  if(a.kind==='jump'){
    advanceJump(h,a,dt)
  }else{
    h.current.time=t/a.duration*h.current.getClip().duration
    if(!a.done&&t>=.64){
      a.done=true
      drinks--
      const amount=Math.min(38,100-hp)
      hp+=amount
      const pos=player.position.clone().add(V(0,1.55,0))
      window.CombatVFX.floatText(pos,'灵泉 +'+amount,'#94ffd9',true)
      window.CombatVFX.ring(player.position,1.38,0x57e9ba,2.5)
      window.CombatAudio.heal()
      hud()
    }
  }
  h.current.paused=true
  if(t>=a.duration){
    const follow=queued
    clearField()
    finishSwap?.()
    if(follow)attack(false,{})
  }
}
function fieldHUD(){
  updateChargeHint()
  const a=fieldAction
  $('drink').textContent=a?.kind==='drink'?(a.done?'已回复':'饮用中'):'G 灵泉 '+drinks
  $('drink').disabled=!drinks||!!a||hp>=100
  $('jump').classList.toggle('active',a?.kind==='jump')
  $('vignette').style.opacity=String(Math.max(playerHitFlash*.78,Math.max(0,(playerPosture-71)/29)*(.4+.19*Math.cos(time*6))))
  $('vignette').classList.toggle('impact',playerHitFlash>.1)
}
function combatSeal(title){
  const seal=$('seal')
  seal.querySelector('b').textContent=title
  seal.classList.remove('show')
  void seal.offsetWidth
  seal.classList.add('show')
}

