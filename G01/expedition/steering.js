const velocity=V()
const upAxis=V(0,1,0)
const focusMark=ring(scene,0xf2d99a,.46)
focusMark.material.transparent=true
focusMark.material.opacity=.42
focusMark.material.depthWrite=false
focusMark.userData.noAfterimage=true
focusMark.visible=false
let foe=null,lockedFoe=null,tracking=true,steer=0,cameraRelease=0
let cameraZoomBlend=0,cameraSpaceBlend=6.85,cameraLiftBlend=0,shoulderBlend=0,duelPitchBlend=0
function followFacing(dt){
  if(!foe||time<cameraRelease)return
  const delta=bearing(foe.m)-Math.PI-yaw
  const gap=Math.atan2(Math.sin(delta),Math.cos(delta))
  const rate=lockedFoe?9.5:6
  const maxTurn=lockedFoe?5.2:3.6
  yaw+=T.MathUtils.clamp(gap*(1-Math.exp(-dt*rate)),-dt*maxTurn,dt*maxTurn)
}
const footPeak={
  mixRightRun:.86,mixLeftRun:.15,mixBackRun:.13,
  mixWideRightRun:.47,mixWideLeftRun:.53,mixWideBackRun:.09,
  mixSwordRun:.83,mixHeavyRun:.89,mixGuardRun:.86,mixAxeRun:0,mixRun:.85
}
function turnTo(h,goal,rate,dt){
  const facing=h.obj.rotation.y
  const d=goal-facing
  const shortest=Math.atan2(Math.sin(d),Math.cos(d))
  const limit=rate*dt
  h.obj.rotation.y+=T.MathUtils.clamp(shortest*(1-Math.exp(-rate*1.8*dt)),-limit,limit)
}
function bearing(m){
  return Math.atan2(m.position.x-player.position.x,m.position.z-player.position.z)
}
function isAliveEnemy(e){
  return !!e&&e.hp>0&&e.state!=='dead'&&e.state!=='dying'
}
function toggleTracking(){
  tracking=!tracking
  $('tracking').textContent=tracking?'自动面敌':'自由转向'
  if(!tracking&&!lockedFoe)foe=null
}
function clearTargetLock(){
  lockedFoe=null
  if(!tracking)foe=null
}
function lockOrCycleTarget(){
  const camFwd=V(-Math.sin(yaw),0,-Math.cos(yaw))
  const candidates=enemies.filter(e=>isAliveEnemy(e)&&distance(e.m)<=16)
  if(!candidates.length){
    if(lockedFoe){
      lockedFoe=null
      foe=null
      show('解除锁定',.9)
    }
    return
  }
  candidates.sort((a,b)=>{
    const da=distance(a.m),db=distance(b.m)
    const va=V(a.m.position.x-player.position.x,0,a.m.position.z-player.position.z).normalize()
    const vb=V(b.m.position.x-player.position.x,0,b.m.position.z-player.position.z).normalize()
    const sa=da-(va.dot(camFwd)*4.5)
    const sb=db-(vb.dot(camFwd)*4.5)
    return sa-sb
  })
  if(!lockedFoe){
    lockedFoe=candidates[0]
    foe=lockedFoe
    cameraRelease=0
    engage()
    return
  }
  const idx=candidates.indexOf(lockedFoe)
  if(candidates.length===1){
    lockedFoe=null
    foe=null
    return
  }
  lockedFoe=candidates[(idx+1)%candidates.length]
  foe=lockedFoe
  cameraRelease=0
  engage()
}
function trackEnemy(){
  if(lockedFoe){
    if(!isAliveEnemy(lockedFoe)||distance(lockedFoe.m)>22){
      const next=enemies.filter(e=>isAliveEnemy(e)&&distance(e.m)<=14).sort((a,b)=>distance(a.m)-distance(b.m))[0]||null
      lockedFoe=next
    }
    foe=lockedFoe
  }else if(crouching||!tracking||time>=combatUntil){
    foe=null
  }else{
    if(!isAliveEnemy(foe)||distance(foe.m)>8.5)foe=null
    for(const e of enemies){
      if(!isAliveEnemy(e)||distance(e.m)>7.5)continue
      if(!foe||distance(e.m)+1.1<distance(foe.m))foe=e
    }
  }
  focusMark.visible=!!foe
  if(foe){
    focusMark.position.copy(foe.m.position)
    focusMark.position.y+=.06
    const baseScale=foe.isBoss?1.05:foe.isHuman?.72:.68
    const pulseScale=lockedFoe?1+.04*Math.sin(time*6):1
    focusMark.scale.setScalar(baseScale*pulseScale)
    focusMark.material.color.setHex(lockedFoe?0xff9662:0xf2d99a)
    focusMark.material.opacity=lockedFoe?.52:.32
  }
}
function directionalTracks(h,key){
  const clip=h.actions[key].getClip()
  const tracks=clip.tracks.filter(t=>/mixamorig(Left|Right)(UpLeg|Leg|Foot|ToeBase)\.quaternion$/.test(t.name))
  return tracks.map(track=>({
    bone:h.obj.getObjectByName(track.name.split('.')[0]),
    sample:track.createInterpolant(),
    duration:clip.duration
  }))
}
const legRotation=new T.Quaternion()
function blendSteps(h,family,dt){
  const clip=h.current.getClip()
  const forward=combatCycles[family].run
  if(!h.steps){
    h.steps={}
    for(const key of Object.keys(footPeak))h.steps[key]=directionalTracks(h,key)
  }
  const local=velocity.clone().applyAxisAngle(upAxis,-h.obj.rotation.y).normalize()
  const side=local.x*local.x
  const back=Math.max(0,-local.z)**2
  const gain=Math.min(1,velocity.length()/.65)*h.current.getEffectiveWeight()
  const prefix=family==='巨剑'?'mixWide':'mix'
  if(guardActive)h.stridePhase=(h.stridePhase+dt*velocity.length()/(strideLength[forward]*h.obj.scale.x))%1
  else h.stridePhase=(h.current.time/clip.duration-footPeak[clip.name]+1)%1
  const layers=[[prefix+(local.x>0?'LeftRun':'RightRun'),side*gain],[prefix+'BackRun',back*gain]]
  if(guardActive)layers.push([forward,(1-side-back)*gain])
  let total=1-gain*(guardActive?1:side+back)
  for(const [key,weight] of layers){
    if(weight<.001)continue
    total+=weight
    const t=(h.stridePhase+footPeak[key])%1
    for(const {bone,sample,duration} of h.steps[key]){
      legRotation.fromArray(sample.evaluate(t*duration))
      bone.quaternion.slerp(legRotation,weight/total)
    }
  }
}
let lastHeading=null,dustBrakeCd=0
const _dustDir=V()
function locomote(h,stance,dt){
  dustBrakeCd=Math.max(0,dustBrakeCd-dt)
  const heading=foe?bearing(foe.m):null
  if(heading!==null&&lastHeading!==null)velocity.applyAxisAngle(upAxis,heading-lastHeading)
  lastHeading=heading
  const maxSpeed=crouching?1.32:guardActive?2.05:4.55
  const goal=direction.clone().multiplyScalar(maxSpeed)
  const speedSqBefore=velocity.lengthSq()
  const reversing=velocity.dot(goal)<0
  const hardBrake=direction.lengthSq()<.002&&speedSqBefore>10
  const sharpTurn=reversing&&speedSqBefore>8&&goal.lengthSq()>4
  if((hardBrake||sharpTurn)&&dustBrakeCd<=0&&!guardActive){
    dustBrakeCd=.28
    _dustDir.copy(velocity).normalize()
    window.CombatVFX?.footDust?.(player.position,_dustDir,sharpTurn?1.05:.85)
    window.CombatAudio?.footstepDust?.(sharpTurn)
  }
  const delta=goal.sub(velocity)
  const accel=direction.lengthSq()<.002?32:reversing?34:24
  velocity.add(delta.clampLength(0,dt*accel))
  const moving=velocity.lengthSq()>.008
  if(foe)turnTo(h,bearing(foe.m),14,dt)
  else if(moving)turnTo(h,Math.atan2(velocity.x,velocity.z),12.5,dt)
  if(crouching){
    animate(moving?'qCrouchRun':'qCrouchIdle')
  }else if(guardActive){
    animate('guard')
  }else{
    animate(stance(moving?'run':'idle'))
  }
  if(!moving){
    h.lastStridePhase=null
    return
  }
  const facing=h.obj.rotation.y
  const alignment=(velocity.x*Math.sin(facing)+velocity.z*Math.cos(facing))/velocity.length()
  const travel=foe?1:.22+.78*ease(alignment,-.4,.88)
  if(foe){
    const radius=distance(foe.m)
    const forward=velocity.x*Math.sin(heading)+velocity.z*Math.cos(heading)
    const across=velocity.x*Math.cos(heading)-velocity.z*Math.sin(heading)
    const limit=Math.min(radius,foe.isBoss?1.72:1.12)
    const next=Math.max(limit,radius-forward*dt)
    const arc=heading-across*dt/Math.max(1,radius)
    const x=foe.m.position.x-Math.sin(arc)*next-player.position.x
    const z=foe.m.position.z-Math.cos(arc)*next-player.position.z
    step(player,x,z,.24)
  }else{
    step(player,velocity.x*travel*dt,velocity.z*travel*dt,.24)
  }
  if(!guardActive){
    const clip=h.current.getClip()
    const stride=strideLength[clip.name]
    if(stride){
      const speed=velocity.length()*travel
      h.current.setEffectiveTimeScale(T.MathUtils.clamp(speed*clip.duration/(stride*h.obj.scale.x),.5,1.45))
      if(!crouching){
        const phase=(h.current.time/clip.duration)%1
        if(typeof h.lastStridePhase==='number'){
          const planted=(phase<h.lastStridePhase)||(h.lastStridePhase<.5&&phase>=.5)
          if(planted){
            h._stepCount=(h._stepCount||0)+1
            window.CombatAudio?.footstep?.(true,false)
            if(h._stepCount%2===0||speed>3.6){
              _dustDir.copy(velocity).normalize()
              window.CombatVFX?.footDust?.(player.position,_dustDir,.35)
            }
          }
        }
        h.lastStridePhase=phase
      }
    }
  }
}
