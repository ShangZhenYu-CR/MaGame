(function(){
  const _v1=new T.Vector3()
  const _v2=new T.Vector3()
  let islandCtx=null

  function enemyList(){
    if(typeof enemies!=='undefined')return enemies
    if(!window.enemies)window.enemies=[]
    return window.enemies
  }

  function wrapAngle(a){
    return Math.atan2(Math.sin(a),Math.cos(a))
  }

  function damp(cur,target,rate,dt){
    return cur+(target-cur)*(1-Math.exp(-rate*dt))
  }

  function safeHeight(heightFn,x,z){
    if(typeof heightFn==='function')return heightFn(x,z)
    if(typeof height==='function')return height(x,z)
    return 0
  }

  function validSpot(x,z,r){
    const f=typeof field==='function'?field:null
    if(f&&f(x,z)<=.38)return false
    const b=typeof blocks!=='undefined'?blocks:null
    if(b&&b.some(([u,v,size])=>Math.hypot(x-u,z-v)<size+r+.2))return false
    return true
  }

  function findOpenSpot(x,z,r,anchor){
    if(validSpot(x,z,r))return [x,z]
    for(let ringStep=1;ringStep<=8;ringStep++){
      const rad=ringStep*.85
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6
        const tx=x+Math.cos(a)*rad,tz=z+Math.sin(a)*rad
        if(validSpot(tx,tz,r))return [tx,tz]
      }
    }
    return anchor?[anchor.x,anchor.z]:[x,z]
  }

  function buildFallbackHuman(shell,spec){
    const tint=spec.rigOptions?.tint||0x1d2534
    const accent=spec.rigOptions?.accent||0x5ce7e0
    const sc=spec.isBoss?1.12:1.0
    const root=group(shell)
    root.scale.setScalar(sc)
    const body=group(root,0,.92,0)
    coated(box(body,tint,0,.22,0,.44,.52,.26),Finish.metal)
    coated(box(body,accent,0,.26,.135,.3,.08,.04),Finish.crystal)
    coated(orb(body,0x191d28,0,.64,0,.15,.17,.16),Finish.metal)
    const visor=box(body,accent,0,.64,.145,.18,.045,.04)
    visor.material.emissive?.setHex(accent)
    const hat=part(body,new T.ConeGeometry(.42,.18,12),0x1a1e26,0,.81,0)
    coated(hat,Finish.metal)
    const leftArm=group(body,.28,.38,0)
    coated(box(leftArm,tint,.04,-.24,0,.13,.46,.14),Finish.metal)
    const rightArm=group(body,-.28,.38,0)
    coated(box(rightArm,tint,-.04,-.24,0,.13,.46,.14),Finish.metal)
    const sword=group(rightArm,-.04,-.44,.08)
    const bladeLen=spec.weaponFamily==='巨剑'?1.28:.96
    box(sword,0x2a2f3a,0,0,0,.04,.04,.24)
    box(sword,accent,0,0,.14,.14,.04,.04)
    const blade=box(sword,0xe6f6ff,0,0,.16+bladeLen*.5,.035,.065,bladeLen)
    blade.material.emissive?.setHex(accent)
    const bladeTip=group(sword,0,0,.16+bladeLen)
    const leftLeg=group(root,.13,.88,0)
    coated(box(leftLeg,0x151b24,0,-.44,0,.16,.86,.18),Finish.metal)
    const rightLeg=group(root,-.13,.88,0)
    coated(box(rightLeg,0x151b24,0,-.44,0,.16,.86,.18),Finish.metal)
    const flashMats=[]
    root.traverse(m=>{
      if(m.isMesh&&m.material&&m.material.emissive){
        flashMats.push({mat:m.material,base:m.material.emissive.clone()})
      }
    })
    const flashTint=new T.Color(0xffe8b0)
    return {
      fallback:true,
      obj:root,
      body,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      sword,
      getBladeTipWorldPos(out){
        root.updateMatrixWorld(true)
        return bladeTip.getWorldPosition(out||new T.Vector3())
      },
      setHitFlash(intensity){
        const f=T.MathUtils.clamp(intensity||0,0,1)
        for(const item of flashMats){
          item.mat.emissive.copy(item.base).lerp(flashTint,f)
        }
      }
    }
  }

  function buildStatusBar(m,headOffset,spec){
    const bar=group(m,0,headOffset+.42,0)
    bar.userData.noAfterimage=true
    const w=spec.isBoss?1.65:1.18
    part(bar,new T.BoxGeometry(w+.08,.22,.02),0x0c141d,0,0,0,true)
    const hpBg=part(bar,new T.BoxGeometry(w,.095,.024),0x2b1d26,0,.042,.008,true)
    hpBg.renderOrder=1
    const fill=part(bar,new T.BoxGeometry(w,.082,.028),spec.isBoss?0xe84848:0xff6457,0,.042,.018,true)
    fill.renderOrder=2
    const postBg=part(bar,new T.BoxGeometry(w,.052,.024),0x1a1e28,0,-.055,.008,true)
    postBg.renderOrder=1
    const postureFill=part(bar,new T.BoxGeometry(w,.042,.028),0xffc74a,0,-.055,.018,true)
    postureFill.scale.x=.0001
    postureFill.renderOrder=2
    const pipMeshes=[]
    for(let i=0;i<spec.pips;i++){
      const px=-w*.5+.11+i*.22
      const pip=part(bar,new T.OctahedronGeometry(.062),0xff3248,px,.175,.02,true)
      pip.scale.set(1,1,.4)
      pipMeshes.push(pip)
    }
    return {bar,fill,postureFill,pipMeshes,barWidth:w}
  }

  function updateBars(e,camera){
    if(!e.bar)return
    if(camera)e.bar.quaternion.copy(camera.quaternion)
    e.bar.visible=!e.isBoss&&e.hp>0&&e.state!=='finishing'&&e.state!=='dead'&&e.state!=='dying'
    if(!e.bar.visible)return
    const hpRatio=T.MathUtils.clamp(e.hp/Math.max(1,e.max),0,1)
    e.fill.scale.x=Math.max(.0001,hpRatio)
    e.fill.position.x=-e.barWidth*.5*(1-hpRatio)
    const pRatio=T.MathUtils.clamp(e.posture/Math.max(1,e.maxPosture),0,1)
    e.postureFill.scale.x=Math.max(.0001,pRatio)
    e.postureFill.position.x=0
    if(e.deathblowReady){
      const blink=.5+.5*Math.sin(e._time*16)
      e.postureFill.material.color.setHex(blink>.5?0xff2e44:0xffd86b)
    }else if(pRatio>.72){
      e.postureFill.material.color.setHex(0xff5a2b)
    }else{
      e.postureFill.material.color.setHex(0xffc74a)
    }
    for(let i=0;i<e.pipMeshes.length;i++){
      const active=i<e.pips
      e.pipMeshes[i].material.color.setHex(active?0xff3248:0x2b3442)
      e.pipMeshes[i].scale.setScalar(active?1:.62)
    }
  }

  function disposeGroup(root){
    root.traverse(obj=>{
      if(!obj.isMesh)return
      if(obj.geometry&&!obj.userData.sharedGeo)obj.geometry.dispose()
      if(obj.material&&!obj.userData.sharedMat){
        if(Array.isArray(obj.material))obj.material.forEach(m=>m.dispose())
        else obj.material.dispose()
      }
    })
  }

  function pickClipName(rig,candidates){
    if(!rig||!rig.actions)return null
    for(const name of candidates){
      if(rig.actions[name])return name
    }
    return null
  }

  function playHumanClip(e,candidates,opts={}){
    const rig=e.rig
    if(!rig||rig.fallback||!rig.actions)return null
    const name=pickClipName(rig,Array.isArray(candidates)?candidates:[candidates])
    if(!name)return null
    const next=rig.actions[name]
    const force=!!opts.force
    const loop=opts.loop!==false
    const speed=opts.speed||1
    const fade=opts.fade??.12
    if(e._clipName===name&&!force){
      next.paused=false
      next.setEffectiveTimeScale(speed)
      return next
    }
    const prev=e._clipAction
    if(prev&&prev!==next){
      prev.paused=false
      prev.fadeOut(fade)
    }
    next.reset()
    next.paused=false
    next.setEffectiveWeight(1)
    next.setEffectiveTimeScale(speed)
    next.setLoop(loop?T.LoopRepeat:T.LoopOnce,loop?Infinity:1)
    next.clampWhenFinished=!loop
    next.play()
    if(prev&&prev!==next)next.fadeIn(fade)
    e._clipName=name
    e._clipAction=next
    return next
  }

  function mountHeroRig(e,rig){
    if(!rig||!rig.obj||e.state==='dead'||e.state==='dying'||!e.shell.parent)return
    if(e.rig&&e.rig.fallback&&e.rig.obj){
      e.shell.remove(e.rig.obj)
      disposeGroup(e.rig.obj)
    }
    rig.obj.position.set(0,0,0)
    rig.obj.rotation.set(0,0,0)
    e.shell.add(rig.obj)
    e.rig=rig
    e._clipName=null
    e._clipAction=null
    const fam=e.weaponFamily||'单手剑'
    playHumanClip(e,fam==='巨剑'?['mixHeavyIdle','combatIdle','qSwordIdle','idle']:['combatIdle','qSwordIdle','idle'],{loop:true,fade:.05})
  }

  function attachHumanRig(e,spec){
    const fallback=buildFallbackHuman(e.shell,spec)
    e.rig=fallback
    const bank=window.HeroRigBank
    if(bank&&bank.ready&&typeof bank.createRoninRig==='function'){
      try{
        const res=bank.createRoninRig({...(spec.rigOptions||{}),weaponFamily:e.weaponFamily})
        if(res&&typeof res.then==='function'){
          res.then(rig=>mountHeroRig(e,rig)).catch(()=>{})
        }else if(res&&res.obj){
          mountHeroRig(e,res)
        }
      }catch(_){}
    }
  }

  function getWeaponTipPos(e,step,out){
    const dst=out||new T.Vector3()
    if(e.isHuman){
      if(typeof e.rig?.getBladeTipWorldPos==='function'){
        return e.rig.getBladeTipWorldPos(dst)
      }
      if(typeof e.rig?.getBladeSample==='function'){
        e.rig.getBladeSample(_v1,dst)
        return dst
      }
      if(typeof e.rig?.obj?.userData?.getBladeTipWorldPos==='function'){
        return e.rig.obj.userData.getBladeTipWorldPos(dst)
      }
    }else if(typeof e.rig?.getClawTipWorldPos==='function'){
      return e.rig.getClawTipWorldPos(step?.hand||'both',dst)
    }
    const y=e.m.position.y+e.chestOffset+.25
    const f=e.size*.85
    return dst.set(e.m.position.x+Math.sin(e.shell.rotation.y)*f,y,e.m.position.z+Math.cos(e.shell.rotation.y)*f)
  }

  function recordTipSample(e,step){
    getWeaponTipPos(e,step,_v2)
    if(!isFinite(_v2.x)||!isFinite(_v2.y)||!isFinite(_v2.z))return
    if(e._tipLen<e._tipBuf.length){
      e._tipBuf[e._tipLen++].copy(_v2)
    }else{
      for(let i=1;i<e._tipBuf.length;i++)e._tipBuf[i-1].copy(e._tipBuf[i])
      e._tipBuf[e._tipBuf.length-1].copy(_v2)
    }
  }

  function getClipBeats(clipName){
    if(typeof moves!=='undefined'&&moves[clipName]&&moves[clipName][4]){
      return moves[clipName][4]
    }
    if(clipName==='tide')return [.52]
    if(clipName==='qSlash')return [.28]
    return [.44]
  }

  function spawnEnemy(archetypeId,x,z,islandTypeName,heightFn,targetScene,opts={}){
    const spec=window.EnemyArchetypes?.get(archetypeId)
    if(!spec)return null
    const scn=targetScene||(typeof scene!=='undefined'?scene:null)
    if(!scn)return null
    const list=enemyList()
    const [sx,sz]=opts.exact?[x,z]:findOpenSpot(x,z,spec.hitRadius,opts.anchor)
    const sy=safeHeight(heightFn,sx,sz)
    const m=group(scn,sx,sy,sz)
    const shell=group(m)
    const isHuman=spec.kind==='human'
    let legs=[]
    let rig=null
    const size=isHuman?(spec.isBoss?1.24:1.04):spec.scale
    if(!isHuman){
      legs=tideKeeper(shell,islandTypeName||'coast',spec.isBoss,archetypeId==='foam_crab')
      shell.scale.setScalar(spec.scale)
      rig=shell.userData.rig||{body:shell.children[0],leftClaw:null,rightClaw:null,legs}
    }
    const chestOffset=isHuman?(spec.isBoss?1.18:1.05):spec.scale*.68
    const headOffset=isHuman?(spec.isBoss?2.12:1.92):spec.scale*1.58
    const warnRadius=isHuman?(spec.isBoss?3.1:2.4):spec.scale*2.25
    const warning=ring(m,0xff4224,warnRadius)
    warning.userData.noAfterimage=true
    warning.visible=false
    const ui=buildStatusBar(m,headOffset,spec)
    const e={
      id:archetypeId+'_'+Math.random().toString(36).slice(2,7),
      m,
      shell,
      king:spec.king,
      legs,
      bar:ui.bar,
      fill:ui.fill,
      postureFill:ui.postureFill,
      pipMeshes:ui.pipMeshes,
      barWidth:ui.barWidth,
      warning,
      hp:spec.hp,
      max:spec.hp,
      size,
      cool:.4+Math.random()*.4,
      wind:0,
      archetype:archetypeId,
      spec,
      name:spec.name,
      title:spec.title||'',
      isBoss:spec.isBoss,
      pips:spec.pips,
      maxPips:spec.pips,
      phase:1,
      posture:0,
      maxPosture:spec.posture,
      state:'idle',
      stateTimer:0,
      brokenUntil:0,
      deathblowReady:false,
      isHuman,
      rig,
      weaponFamily:spec.weaponFamily||'单手剑',
      guarding:false,
      guardTimer:0,
      guardHits:0,
      perilous:null,
      perilousAnnounced:false,
      glintFired:false,
      flashTimer:0,
      loot:spec.loot,
      home:{x:sx,z:sz},
      chestOffset,
      headOffset,
      attack:null,
      stepIndex:0,
      stepElapsed:0,
      stepDuration:0,
      stepLungeDone:0,
      strikeIn:Infinity,
      activeStrike:null,
      lastAttackId:null,
      repeatCount:0,
      strafeDir:Math.random()<.5?-1:1,
      strafeTimer:1.4+Math.random()*1.4,
      aggroed:!!opts.aggroed,
      alertAtStart:!!opts.aggroed,
      homeFacing:opts.facing??shell.rotation.y,
      lastBlow:-10,
      chaseAt:0,
      lastPostureTime:-10,
      _time:0,
      _clipName:null,
      _clipAction:null,
      _clipBeatIdx:0,
      _recoverAnimTimer:0,
      _phaseAnnounced:false,
      _dissolveFired:false,
      _strikePulse:0,
      _deflectSide:1,
      _tipBuf:Array.from({length:10},()=>new T.Vector3()),
      _tipLen:0,
      _lungeDustFired:false,
      _pendingDust:null,
      _dustDir:new T.Vector3(),
      getChestWorldPos(out){
        const v=out||new T.Vector3()
        return v.set(this.m.position.x,this.m.position.y+this.chestOffset,this.m.position.z)
      },
      getHeadWorldPos(out){
        const v=out||new T.Vector3()
        return v.set(this.m.position.x,this.m.position.y+this.headOffset,this.m.position.z)
      }
    }
    if(isHuman)attachHumanRig(e,spec)
    if(typeof opts.facing==='number')e.shell.rotation.y=opts.facing
    list.push(e)
    return e
  }

  let orbShot=null
  function clearShot(){
    if(!orbShot)return
    const m=orbShot.mesh
    m.parent.remove(m)
    m.traverse(o=>{
      if(!o.isMesh)return
      o.material.dispose()
      o.geometry.dispose()
    })
    orbShot=null
  }

  function launchOrb(e,step,p,ctx){
    const mesh=new T.Group()
    mesh.userData.isVfx=true
    const forward=new T.Vector3(Math.sin(e.shell.rotation.y),0,Math.cos(e.shell.rotation.y))
    const origin=e.getChestWorldPos(new T.Vector3()).addScaledVector(forward,.46)
    origin.y+=.24
    mesh.position.copy(origin)
    const velocity=forward.clone()
    velocity.y=(p.y+1.03-origin.y)/Math.max(1,origin.distanceTo(p))
    velocity.normalize().multiplyScalar(8.6)
    mesh.lookAt(origin.clone().add(velocity))
    for(let i=0;i<7;i++){
      const r=i===0?.115:i===1?.197:.155-(i-2)*.027
      const mat=new T.MeshBasicMaterial({color:i===0?0xedffff:0x14dce6,transparent:true,opacity:i===0?1:i===1?.72:.68-i*.076,depthWrite:false})
      const bead=new T.Mesh(new T.SphereGeometry(r,14,9),mat)
      bead.position.z=i<2?0:-(i-1)*.165
      mesh.add(bead)
    }
    e.m.parent.add(mesh)
    orbShot={mesh,owner:e,step,velocity,age:0,returned:false,alerted:false}
    ctx.onAudio('dash',false)
    ctx.onVfx('ring',origin,.68,0x96f6ff,3.4)
  }

  function updateShot(dt,p,ctx){
    if(!orbShot)return
    const shot=orbShot
    const {owner,mesh,velocity}=shot
    shot.age+=dt
    if(shot.age>2.15||owner.hp<=0||owner.state==='finishing')return clearShot()
    const q=mesh.position
    q.addScaledVector(velocity,dt)
    const goal=shot.returned?owner.m.position:p
    const distance=Math.hypot(q.x-goal.x,q.z-goal.z)
    if(blocks.some(([x,z,r])=>Math.hypot(x-q.x,z-q.z)<r+.06)||q.y<ctx.heightFn(q.x,q.z)+.1){
      ctx.onVfx('sparks',q,'guard',8)
      clearShot()
      return
    }
    const approach=(goal.x-q.x)*velocity.x+(goal.z-q.z)*velocity.z
    if(approach<0&&distance>1.25)return clearShot()
    if(!shot.returned&&!shot.alerted&&approach>0&&distance<2.55){
      shot.alerted=true
      ctx.onVfx('bladeGlint',q,0x9cffff,1.42)
      ctx.onAudio('glint',false)
    }
    if(distance>(shot.returned?.86:.58)||Math.abs(q.y-goal.y-.94)>.92)return
    if(shot.returned){
      ctx.onReturn(owner,q)
    }else if(ctx.onStrike(owner,{...shot.step,orbPoint:q})==='reflect'){
      shot.returned=true
      shot.age=0
      velocity.copy(owner.getChestWorldPos(_v1)).sub(q).normalize().multiplyScalar(13.6)
      mesh.lookAt(_v2.copy(q).add(velocity))
      for(const bead of mesh.children)bead.material.color.setHex(0xffdb76)
      return
    }
    ctx.onVfx('sparks',q,'guard',9)
    clearShot()
  }

  function clear(targetScene){
    clearShot()
    const scn=targetScene||(typeof scene!=='undefined'?scene:null)
    const list=enemyList()
    for(const e of list){
      if(e.m&&scn)scn.remove(e.m)
      if(e.rig&&e.rig.mixer)e.rig.mixer.stopAllAction()
    }
    list.length=0
  }

  function populateIsland(islandTypeName,islandPlan,heightFn,targetScene){
    const typeName=islandTypeName||(typeof islandType!=='undefined'?islandType:'coast')
    const p=islandPlan||(typeof plan!=='undefined'?plan:null)
    const hFn=heightFn||(typeof height==='function'?height:null)
    const scn=targetScene||(typeof scene!=='undefined'?scene:null)
    islandCtx={islandType:typeName,plan:p,heightFn:hFn,scene:scn}
    clear(scn)
    if(!p||!p.spine||p.spine.length<6)return enemyList()
    const slots=[
      {j:2,id:'crab_guard'},
      {j:3,id:'ronin_blade'},
      {j:4,id:'crab_guard'}
    ]
    for(const slot of slots){
      const a=p.spine[slot.j],b=p.spine[slot.j+1]
      const x=a[0]*.67+b[0]*.33
      const z=a[1]*.67+b[1]*.33
      spawnEnemy(slot.id,x,z,typeName,hFn,scn)
    }
    spawnEnemy('crab_king',0,-7,typeName,hFn,scn,{exact:true})
    return enemyList()
  }

  function spawnPreset(presetId,anchorPos,heightFn,targetScene){
    const hFn=heightFn||islandCtx?.heightFn||(typeof height==='function'?height:null)
    const scn=targetScene||islandCtx?.scene||(typeof scene!=='undefined'?scene:null)
    const typeName=islandCtx?.islandType||(typeof islandType!=='undefined'?islandType:'coast')
    if(presetId==='island'){
      return populateIsland(typeName,islandCtx?.plan||(typeof plan!=='undefined'?plan:null),hFn,scn)
    }
    clear(scn)
    const ax=anchorPos?anchorPos.x:0
    const az=anchorPos?anchorPos.z:16
    const baseDirZ=az>0?-1:1
    const anchor={x:ax,z:az}
    const facePlayer=(ex,ez)=>Math.atan2(ax-ex,az-ez)
    if(presetId==='duel_ronin'){
      const tx=ax,tz=az+baseDirZ*5.2
      spawnEnemy('ronin_master',tx,tz,typeName,hFn,scn,{anchor,aggroed:true,facing:facePlayer(tx,tz)})
    }else if(presetId==='duel_crab'){
      const tx=ax,tz=az+baseDirZ*5.8
      spawnEnemy('crab_king',tx,tz,typeName,hFn,scn,{anchor,aggroed:true,facing:facePlayer(tx,tz)})
    }else if(presetId==='reef'){
      for(const [id,side,dist] of [['reef_bulwark',-1.45,4.3],['foam_crab',2.1,7.9]]){
        const x=ax+side,z=az+baseDirZ*dist
        const e=spawnEnemy(id,x,z,typeName,hFn,scn,{anchor,aggroed:true,facing:facePlayer(x,z)})
        e.cool=e.isHuman?2.65:.38
      }
    }else if(presetId==='stealth'){
      const guard=spawnEnemy('ronin_blade',ax,az+baseDirZ*4.4,typeName,hFn,scn,{anchor})
      const pos=guard.m.position
      guard.shell.rotation.y=guard.homeFacing=facePlayer(pos.x,pos.z)+Math.PI
    }else if(presetId==='skirmish'){
      const spots=[
        ['ronin_blade',ax-2.5,az+baseDirZ*5.2],
        ['ronin_blade',ax+2.5,az+baseDirZ*5.2],
        ['crab_guard',ax,az+baseDirZ*7.0]
      ]
      for(const [id,x,z] of spots){
        spawnEnemy(id,x,z,typeName,hFn,scn,{anchor,aggroed:true,facing:facePlayer(x,z)})
      }
    }else if(presetId==='gauntlet'){
      const spots=[
        ['ronin_blade',ax-1.2,az+baseDirZ*4.6],
        ['ronin_master',ax+1.8,az+baseDirZ*8.0]
      ]
      for(const [id,x,z] of spots){
        spawnEnemy(id,x,z,typeName,hFn,scn,{anchor,aggroed:true,facing:facePlayer(x,z)})
      }
    }else{
      return populateIsland(typeName,islandCtx?.plan||(typeof plan!=='undefined'?plan:null),hFn,scn)
    }
    return enemyList()
  }

  function resetAll(heightFn){
    clearShot()
    const hFn=heightFn||islandCtx?.heightFn||(typeof height==='function'?height:null)
    for(const e of enemyList()){
      if(e.hp<=0||e.state==='dead'||e.state==='dying')continue
      e.hp=e.max
      e.aggroed=e.alertAtStart
      e.chaseAt=0
      e.lastBlow=-10
      e.shell.rotation.y=e.homeFacing
      e.posture=0
      e.pips=e.maxPips
      e.phase=1
      e.weaponFamily=e.spec.weaponFamily||'单手剑'
      e.state='idle'
      e.stateTimer=0
      e.brokenUntil=0
      e.deathblowReady=false
      e.guarding=false
      e.guardTimer=0
      e.guardHits=0
      e.perilous=null
      e.perilousAnnounced=false
      e.glintFired=false
      e.attack=null
      e.stepIndex=0
      e.stepElapsed=0
      e.strikeIn=Infinity
      e.activeStrike=null
      e.cool=e.archetype==='reef_bulwark'?2.65:.6
      e.flashTimer=0
      e.warning.visible=false
      e.m.visible=true
      e.m.position.set(e.home.x,safeHeight(hFn,e.home.x,e.home.z),e.home.z)
      e.shell.position.set(0,0,0)
      e.shell.rotation.x=0
      e.shell.rotation.z=0
      e.rig?.setHitFlash?.(0)
      if(e.isHuman&&e.rig&&!e.rig.fallback){
        playHumanClip(e,e.weaponFamily==='巨剑'?['mixHeavyIdle','combatIdle','qSwordIdle','idle']:['combatIdle','qSwordIdle','idle'],{loop:true,force:true})
      }
    }
  }

  function beginFinish(e,aim,stealth){
    e.state='finishing'
    e.guarding=e.deathblowReady=false
    e.shell.rotation.y=stealth?aim:aim+Math.PI
    e.shell.rotation.x=e.shell.rotation.z=0
    e.flashTimer=0
    e.warning.visible=false
    if(e.isHuman)playHumanClip(e,'qKneel',{loop:false,force:true,speed:1.19,fade:.074})
  }

  function enterDying(e){
    e.pips=0
    e.hp=0
    e.posture=0
    e.deathblowReady=false
    e.perilous=null
    e.perilousAnnounced=false
    e.glintFired=false
    e.guarding=false
    e.attack=null
    e.strikeIn=Infinity
    e.activeStrike=null
    e.warning.visible=false
    if(e.bar)e.bar.visible=false
    e.state='dying'
    e.stateTimer=.85
    e._dissolveFired=false
    e.flashTimer=.24
    if(e.isHuman){
      playHumanClip(e,['qFall','deathFall','guardBreak','hitLight','idle'],{loop:false,force:true,speed:1,fade:.06})
    }
  }

  function enterBroken(e,now){
    e.posture=e.maxPosture
    e.state='broken'
    e.deathblowReady=true
    e.brokenUntil=(now??e._time)+e.spec.brokenDuration
    e.guarding=false
    e.guardTimer=0
    e.guardHits=0
    e.perilous=null
    e.perilousAnnounced=false
    e.glintFired=false
    e.attack=null
    e.strikeIn=Infinity
    e.activeStrike=null
    e.warning.visible=false
    e.flashTimer=.22
    if(e.isHuman){
      playHumanClip(e,['guardBreak','hitLight','idle'],{loop:false,force:true,speed:.9})
    }
  }

  function enterStagger(e,duration,clip='hitLight'){
    e.state='stagger'
    e.stateTimer=duration
    e.guarding=false
    e.perilous=null
    e.perilousAnnounced=false
    e.glintFired=false
    e.attack=null
    e.strikeIn=Infinity
    e.activeStrike=null
    e.warning.visible=false
    if(e.isHuman){
      playHumanClip(e,[clip,'guardBreak','idle'],{loop:false,force:true,speed:1.08,fade:.06})
    }
  }

  function hasOpening(e){
    if(orbShot)return false
    const others=enemyList()
    return !others.some(a=>a!==e&&(a.state==='windup'||a.state==='finishing'||a.state==='recover'&&a._time-a.lastBlow<.18))
  }

  function startAttack(e,pattern,playerPos){
    const speedMult=e.phase===2?(e.spec.phase2?.speedMult||1.18):1
    e.state='windup'
    e.attack=pattern
    if(e.archetype==='ronin_master'&&pattern.steps.length>=3&&Math.random()<(e.phase===2?.58:.34)){
      const delayed={...pattern.steps[2],windup:pattern.steps[2].windup+.29,heavy:true}
      const third=e.phase===2&&Math.random()<.43?findAttackById(e,'master_perilous_thrust').steps[0]:delayed
      const steps=third===delayed?pattern.steps.slice():pattern.steps.slice(0,3)
      steps[2]=third
      e.attack={...pattern,steps}
    }
    e.stepIndex=0
    e.stepElapsed=0
    e.stepLungeDone=0
    e.guarding=false
    e.guardHits=0
    const first=pattern.steps[0]
    e.stepDuration=first.windup/speedMult
    e.perilous=first.perilous||null
    e.perilousAnnounced=false
    e.glintFired=false
    e._tipLen=0
    e._lungeDustFired=false
    e._clipBeatIdx=0
    e.warning.visible=first.perilous==='slam'
    if(e.warning.visible)e.warning.material.color.setHex(0xff2438)
    if(playerPos){
      const dx=playerPos.x-e.m.position.x,dz=playerPos.z-e.m.position.z
      e.shell.rotation.y=Math.atan2(dx,dz)
    }
    if(e.isHuman){
      const animList=pattern.anim?[pattern.anim,'mixOne','slash']:['mixOne','slash']
      const act=playHumanClip(e,animList,{loop:false,force:true,speed:1,fade:.06})
      if(act){
        act.paused=true
        act.time=0
      }
    }
  }

  function findAttackById(e,id){
    return e.spec.attacks.find(a=>a.id===id)||null
  }

  function selectAttack(e,dist){
    const pool=e.spec.attacks.filter(a=>{
      if(a.counterOnly)return false
      if(a.phase!==0&&a.phase!==e.phase)return false
      return dist>=a.minDist&&dist<=a.maxDist
    })
    if(!pool.length)return null
    let total=0
    const weights=pool.map(a=>{
      let w=a.weight
      if(a.id===e.lastAttackId&&e.repeatCount>=1)w*=.3
      if(a.id===e.lastAttackId&&e.repeatCount>=2)w*=.05
      total+=w
      return w
    })
    let r=Math.random()*total
    for(let i=0;i<pool.length;i++){
      r-=weights[i]
      if(r<=0){
        if(pool[i].id===e.lastAttackId)e.repeatCount++
        else{
          e.lastAttackId=pool[i].id
          e.repeatCount=1
        }
        return pool[i]
      }
    }
    return pool[0]
  }

  function applyKnockback(e,fromPos,amount,stepFn){
    if(!fromPos||!amount||typeof stepFn!=='function')return
    const dx=e.m.position.x-fromPos.x
    const dz=e.m.position.z-fromPos.z
    const len=Math.hypot(dx,dz)||1
    stepFn(e.m,(dx/len)*amount,(dz/len)*amount,e.spec.hitRadius*.6)
    if(amount>=.14){
      e._pendingDust={x:dx/len,z:dz/len,scale:Math.min(1.5,.7+amount*1.35)}
    }
  }

  function onPlayerAttack(enemy,attackInfo={}){
    if(!enemy||enemy.hp<=0||enemy.state==='dead'||enemy.state==='dying'){
      return {outcome:'none',hpDmg:0,postureDmg:0,counterTriggered:false,killed:false}
    }
    const now=attackInfo.time??enemy._time
    const spec=enemy.spec
    const baseHp=attackInfo.hpDmg??10
    const basePosture=attackInfo.postureDmg??14
    const guardMult=attackInfo.guardPostureMult??1
    const kb=attackInfo.knockback??.26
    const fromPos=attackInfo.fromPos||null
    const stepFn=attackInfo.stepFn||null
    enemy.aggroed=true
    enemy.lastPostureTime=now

    const canGuard=!attackInfo.unblockable&&
      spec.guard.chance>0&&
      (enemy.state==='idle'||enemy.state==='engage'||enemy.state==='strafe'||enemy.state==='guard'||(enemy.state==='recover'&&enemy.stateTimer<.22))

    let inFront=true
    if(fromPos){
      const fx=Math.sin(enemy.shell.rotation.y),fz=Math.cos(enemy.shell.rotation.y)
      const dx=fromPos.x-enemy.m.position.x,dz=fromPos.z-enemy.m.position.z
      const len=Math.hypot(dx,dz)||1
      inFront=(fx*(dx/len)+fz*(dz/len))>=spec.guard.facingCos
    }

    if(canGuard&&inFront){
      const guardProb=enemy.state==='guard'&&spec.guard.chance<1?.96:spec.guard.chance
      if(Math.random()<guardProb){
        enemy.state='guard'
        enemy.guarding=true
        enemy.guardTimer=.72
        enemy.guardHits++
        enemy.flashTimer=.11
        if(fromPos){
          enemy.shell.rotation.y=Math.atan2(fromPos.x-enemy.m.position.x,fromPos.z-enemy.m.position.z)
        }
        const minHits=spec.guard.minHitsBeforeDeflect||2
        const maxHits=spec.guard.maxHitsBeforeCounter||2
        const canDeflect=!attackInfo.isSkill&&enemy.guardHits>=minHits
        const willDeflect=canDeflect&&(enemy.guardHits>=maxHits||Math.random()<spec.guard.deflectChance)
        const postureGain=Math.max(1,Math.round(basePosture*guardMult*spec.guard.blockPostureRatio*(willDeflect?.6:1)))
        const chipDmg=willDeflect?0:(attackInfo.heavy||attackInfo.isSkill?Math.max(1,Math.round(baseHp*.16)):0)
        enemy.hp=Math.max(1,enemy.hp-chipDmg)
        enemy.posture=Math.min(enemy.maxPosture,enemy.posture+postureGain)
        applyKnockback(enemy,fromPos,kb*(willDeflect?.18:.36),stepFn)
        if(enemy.posture>=enemy.maxPosture){
          enterBroken(enemy,now)
          return {outcome:'break',hpDmg:chipDmg,postureDmg:postureGain,counterTriggered:false,killed:false}
        }
        if(willDeflect){
          enemy._deflectSide*=-1
          enemy.flashTimer=.16
          const counterId=(enemy.phase===2&&spec.guard.counterAttackP2Id)?spec.guard.counterAttackP2Id:spec.guard.counterAttackId
          const counterPat=counterId?findAttackById(enemy,counterId):null
          let counterTriggered=false
          if(counterPat&&hasOpening(enemy)){
            startAttack(enemy,counterPat,fromPos)
            counterTriggered=true
          }else if(enemy.isHuman){
            playHumanClip(enemy,[enemy._deflectSide>0?'deflectR':'deflectL','guard'],{loop:false,force:true,speed:1.15,fade:.05})
          }
          return {outcome:'deflect',hpDmg:0,postureDmg:postureGain,counterTriggered,killed:false}
        }
        if(enemy.isHuman){
          playHumanClip(enemy,['guard','combatIdle','qSwordIdle','idle'],{loop:true,fade:.06})
        }
        return {outcome:'guard',hpDmg:chipDmg,postureDmg:postureGain,counterTriggered:false,killed:false}
      }
    }

    const hpMult=enemy.state==='broken'?1.25:1
    const appliedHp=Math.max(1,Math.round(baseHp*hpMult))
    const appliedPosture=Math.max(1,Math.round(basePosture))
    enemy.hp=Math.max(0,enemy.hp-appliedHp)
    enemy.posture=Math.min(enemy.maxPosture,enemy.posture+appliedPosture)
    enemy.flashTimer=.18
    const offset=fromPos?Math.atan2(fromPos.x-enemy.m.position.x,fromPos.z-enemy.m.position.z)-enemy.shell.rotation.y:0
    const strength=attackInfo.heavy?.29:.18
    enemy.shell.rotation.order='YXZ'
    enemy.shell.rotation.x=-Math.cos(offset)*strength
    enemy.shell.rotation.z=Math.sin(offset)*strength
    enemy.hitClip=Math.cos(offset)<-.4?'qHitHead':'qHitChest'
    applyKnockback(enemy,fromPos,kb*(enemy.isBoss?.4:.88),stepFn)

    if(enemy.hp<=0){
      if(enemy.pips>1){
        enemy.hp=1
        enterBroken(enemy,now)
        return {outcome:'break',hpDmg:appliedHp,postureDmg:appliedPosture,counterTriggered:false,killed:false}
      }
      enterDying(enemy)
      return {outcome:'hit',hpDmg:appliedHp,postureDmg:appliedPosture,counterTriggered:false,killed:true,boss:enemy.isBoss,loot:enemy.loot}
    }

    if(enemy.posture>=enemy.maxPosture&&enemy.state!=='broken'){
      enterBroken(enemy,now)
      return {outcome:'break',hpDmg:appliedHp,postureDmg:appliedPosture,counterTriggered:false,killed:false}
    }

    if(enemy.state!=='broken'&&enemy.state!=='phaseShift'){
      const activeStep=enemy.attack?.steps[enemy.stepIndex]
      const hasPoise=(enemy.isBoss&&enemy.state==='windup')||(activeStep&&(activeStep.perilous||activeStep.heavy))
      if(!hasPoise||attackInfo.isSkill||attackInfo.heavy){
        if(!enemy.isBoss||attackInfo.isSkill){
          enterStagger(enemy,enemy.isBoss?.26:.34,enemy.hitClip)
        }else if(enemy.isHuman&&enemy.state!=='windup'){
          playHumanClip(enemy,[enemy.hitClip,'combatIdle'],{loop:false,force:true,speed:1.18,fade:.05})
        }
      }
    }

    return {outcome:'hit',hpDmg:appliedHp,postureDmg:appliedPosture,counterTriggered:false,killed:false}
  }

  function shieldRebound(e,amount){
    e.posture=Math.min(e.maxPosture,e.posture+amount)
    e.lastPostureTime=e._time
    if(e.posture<e.maxPosture)return false
    enterBroken(e,e._time)
    return true
  }

  function onPlayerDeflect(enemy,deflectPostureDmg){
    if(!enemy||enemy.hp<=0||enemy.state==='dead'||enemy.state==='dying')return {broken:false,staggered:false}
    const dmg=Math.max(1,Math.round(deflectPostureDmg||18))
    enemy.posture=Math.min(enemy.maxPosture,enemy.posture+dmg)
    enemy.lastPostureTime=enemy._time
    enemy.flashTimer=.16
    enemy.shell.rotation.x=-.24
    if(enemy.posture>=enemy.maxPosture){
      enterBroken(enemy,enemy._time)
      return {broken:true,staggered:true}
    }
    const step=enemy.attack?.steps[enemy.stepIndex]
    const shouldStagger=!step||step.staggerOnDeflect
    if(shouldStagger){
      enterStagger(enemy,enemy.isBoss?.44:.64)
      enemy.cool=Math.max(enemy.cool,.55)
      return {broken:false,staggered:true}
    }
    return {broken:false,staggered:false}
  }

  function onPlayerMikiri(enemy,ratio=.55){
    if(!enemy||enemy.hp<=0||enemy.state==='dead'||enemy.state==='dying')return {broken:false,postureDmg:0}
    const dmg=Math.max(1,Math.round(enemy.maxPosture*ratio))
    enemy.posture=Math.min(enemy.maxPosture,enemy.posture+dmg)
    enemy.lastPostureTime=enemy._time
    enemy.flashTimer=.14
    enemy.shell.rotation.x=-.36
    if(enemy.posture>=enemy.maxPosture){
      enterBroken(enemy,enemy._time)
      return {broken:true,postureDmg:dmg}
    }
    enterStagger(enemy,.88)
    enemy.cool=.75
    return {broken:false,postureDmg:dmg}
  }

  function onPlayerExecute(enemy){
    if(!enemy||enemy.state==='dead'||enemy.state==='dying')return {killed:false,phaseChanged:false,boss:false,loot:0}
    if(enemy.pips>1){
      enemy.pips--
      enemy.phase=2
      enemy.hp=enemy.max
      enemy.posture=0
      enemy.deathblowReady=false
      enemy.perilous=null
      enemy.perilousAnnounced=false
      enemy.glintFired=false
      enemy.guarding=false
      enemy.guardHits=0
      enemy.attack=null
      enemy.strikeIn=Infinity
      enemy.activeStrike=null
      enemy.warning.visible=false
      enemy.state='phaseShift'
      enemy.stateTimer=1.25
      enemy._phaseAnnounced=false
      enemy.flashTimer=.25
      const p2=enemy.spec.phase2
      if(p2&&p2.weaponFamily){
        enemy.weaponFamily=p2.weaponFamily
      }
      if(enemy.isHuman){
        playHumanClip(enemy,['tide','guardBreak','idle'],{loop:false,force:true,speed:.85})
      }
      return {
        killed:false,
        phaseChanged:true,
        phase:2,
        pips:enemy.pips,
        boss:enemy.isBoss,
        loot:0,
        bannerText:p2?.bannerText||(enemy.name+' · 二阶段觉醒')
      }
    }
    enterDying(enemy)
    return {killed:true,phaseChanged:false,boss:enemy.isBoss,loot:enemy.loot}
  }

  function animateCrab(e,dt,time,moving){
    const rig=e.rig
    if(!rig)return
    const body=rig.body,L=rig.leftClaw,R=rig.rightClaw,legs=rig.legs||e.legs||[]
    let lx=0,ly=0,lz=0,rx=0,ry=0,rz=0,by=0,bx=0,bz=0
    const breath=Math.sin(time*(e.phase===2?5.2:3.2))
    by=.03*breath
    lx=-.08+.06*breath
    rx=-.08-.06*breath
    if(e.state==='finishing'){
      by=-.18
      bx=.32
      lx=rx=.54
      lz=-.62
      rz=.62
    }else if(e.state==='dying'){
      const p=1-T.MathUtils.clamp(e.stateTimer/.85,0,1)
      bx=-.95*Math.min(1,p*1.4)
      bz=.45*Math.min(1,p*1.2)
      by=-.35*p
      lx=.75;ly=.4;lz=-.7
      rx=.75;ry=-.4;rz=.7
    }else if(e.state==='guard'){
      lx=-.46;ly=-.72;lz=.36
      rx=-.46;ry=.72;rz=-.36
      by=-.05
      bx=.12
    }else if(e.state==='broken'){
      bx=-.62
      bz=Math.sin(time*9)*.1
      lx=.48;ly=.25;lz=-.55
      rx=.48;ry=-.25;rz=.55
      by=-.12
    }else if(e.state==='stagger'){
      bx=-.42
      lx=-.75;ly=.48;lz=-.3
      rx=-.75;ry=-.48;rz=.3
    }else if(e.state==='phaseShift'){
      const p=1-Math.min(1,e.stateTimer/1.25)
      by=Math.sin(p*Math.PI)*.55
      bx=-.32*Math.sin(p*Math.PI)
      lx=-1.35;ly=.55;lz=-.35
      rx=-1.35;ry=-.55;rz=.35
    }else if(e.state==='windup'&&e.attack){
      const step=e.attack.steps[e.stepIndex]
      const t=T.MathUtils.clamp(e.stepElapsed/Math.max(.05,e.stepDuration),0,1)
      const holdP=Math.min(1,t/.52)
      const tremor=t>.5&&t<.74?Math.sin(time*52)*.05:0
      const snap=t>.74?Math.pow((t-.74)/.26,2.2):0
      const raise=(1-(1-holdP)*(1-holdP))*(1-snap)
      if(e.attack.anim==='crabSlam'){
        by=Math.sin(Math.min(1,t/.92)*Math.PI)*1.42
        lx=-1.52*raise+.72*snap+tremor;rx=-1.52*raise+.72*snap-tremor
        ly=.38*raise-.28*snap;ry=-.38*raise+.28*snap
        bx=-.32*raise+.38*snap
      }else if(e.attack.anim==='clawSweep'){
        lx=-.38*raise+.28*snap;rx=-.38*raise+.28*snap
        ly=1.05*raise-.88*snap+tremor;ry=-1.05*raise+.88*snap-tremor
        bx=.22*snap
      }else if(e.attack.anim==='crabCharge'){
        by=-.08+.16*snap
        bx=.24*raise+.32*snap
        lx=-.26+tremor;ly=-.52+.24*snap;lz=.16
        rx=-.26-tremor;ry=.52-.24*snap;rz=-.16
      }else{
        const hand=step?.hand||'right'
        if(hand==='right'||hand==='both'){
          rx=-1.32*raise+.72*snap+tremor
          ry=-.54*raise+.68*snap
          rz=-.28*raise+.2*snap
        }
        if(hand==='left'||hand==='both'){
          lx=-1.32*raise+.72*snap-tremor
          ly=.54*raise-.68*snap
          lz=.28*raise-.2*snap
        }
        bx=-.2*raise+.28*snap
      }
    }else if(e._strikePulse>0){
      const s=e._strikePulse/.22
      lx=.52*s;rx=.52*s
      ly=-.48*s;ry=.48*s
      bx=.26*s
    }
    const k=e.state==='windup'?20:14
    if(L){
      L.rotation.x=damp(L.rotation.x,lx,k,dt)
      L.rotation.y=damp(L.rotation.y,ly,k,dt)
      L.rotation.z=damp(L.rotation.z,lz,k,dt)
    }
    if(R){
      R.rotation.x=damp(R.rotation.x,rx,k,dt)
      R.rotation.y=damp(R.rotation.y,ry,k,dt)
      R.rotation.z=damp(R.rotation.z,rz,k,dt)
    }
    if(body){
      body.position.y=damp(body.position.y,by,k,dt)
      body.rotation.x=damp(body.rotation.x,bx,k,dt)
      body.rotation.z=damp(body.rotation.z,bz,k,dt)
    }
    const legSpeed=e.state==='dying'?0:moving?(e.phase===2?20:15):4
    const legAmp=e.state==='dying'?0:moving?.072:.012
    for(let i=0;i<legs.length;i++){
      legs[i].position.y=.285+legAmp*Math.sin(time*legSpeed+i*2.8)
    }
  }

  function animateFallbackHuman(e,dt,time,moving){
    const r=e.rig
    if(!r||!r.fallback)return
    let bx=0,by=.92,rx=0,ry=0,rz=0,lx=0,ly=0
    if(e.state==='dying'){
      const p=1-T.MathUtils.clamp(e.stateTimer/.85,0,1)
      bx=-1.35*Math.min(1,p*1.35)
      by=.92-.68*p
      rx=-.6*p;lx=-.6*p
    }else if(e.state==='guard'){
      rx=-1.15;ry=.68;rz=.45
      lx=-.9;ly=-.45
      bx=.12
    }else if(e.state==='broken'){
      bx=.55;by=.68
      rx=.35;lx=.35
    }else if(e.state==='stagger'){
      bx=-.36
      rx=-.55;lx=-.55
    }else if(e.state==='windup'&&e.attack){
      const t=T.MathUtils.clamp(e.stepElapsed/Math.max(.05,e.stepDuration),0,1)
      const holdP=Math.min(1,t/.6)
      const snap=t>.72?Math.pow((t-.72)/.28,2.2):0
      const raise=(1-(1-holdP)*(1-holdP))*(1-snap)
      rx=-2.1*raise+.95*snap
      ry=-.45*raise+.72*snap
      bx=-.18*raise+.28*snap
    }else{
      rx=-.32+.05*Math.sin(time*3)
      lx=.18-.05*Math.sin(time*3)
    }
    r.body.position.y=damp(r.body.position.y,by,14,dt)
    r.body.rotation.x=damp(r.body.rotation.x,bx,14,dt)
    r.rightArm.rotation.x=damp(r.rightArm.rotation.x,rx,18,dt)
    r.rightArm.rotation.y=damp(r.rightArm.rotation.y,ry,18,dt)
    r.rightArm.rotation.z=damp(r.rightArm.rotation.z,rz,18,dt)
    r.leftArm.rotation.x=damp(r.leftArm.rotation.x,lx,18,dt)
    r.leftArm.rotation.y=damp(r.leftArm.rotation.y,ly,18,dt)
    const stride=moving&&e.state!=='dying'?Math.sin(time*11)*.52:0
    r.leftLeg.rotation.x=damp(r.leftLeg.rotation.x,stride,14,dt)
    r.rightLeg.rotation.x=damp(r.rightLeg.rotation.x,-stride,14,dt)
  }

  function scrubHumanWindup(e){
    const act=e._clipAction
    if(!act)return false
    const clip=act.getClip()
    if(!clip||clip.duration<=0)return false
    const beats=getClipBeats(e._clipName)
    const bIdx=Math.min(e._clipBeatIdx,beats.length-1)
    const beatHit=beats[bIdx]
    const segStart=bIdx===0?0:Math.min(beatHit-.06,beats[bIdx-1]+.025)
    const preHit=segStart+(beatHit-segStart)*.56
    const t=T.MathUtils.clamp(e.stepElapsed/Math.max(.05,e.stepDuration),0,1)
    let u
    if(t<=.72){
      const p=t/.72
      const easeOut=1-(1-p)*(1-p)
      u=segStart+(preHit-segStart)*easeOut
    }else{
      const s=(t-.72)/.28
      const snap=Math.pow(s,2.1)
      u=preHit+(beatHit-preHit)*snap
    }
    act.paused=true
    act.time=T.MathUtils.clamp(u,0,.99)*clip.duration
    return true
  }

  function animateHuman(e,dt,time,moving){
    const rig=e.rig
    if(!rig)return
    if(rig.fallback){
      animateFallbackHuman(e,dt,time,moving)
      return
    }
    const fam=e.weaponFamily||'单手剑'
    if(e.state==='windup'&&e.attack){
      if(scrubHumanWindup(e)){
        if(rig.mixer)rig.mixer.update(0)
      }else if(rig.mixer){
        rig.mixer.update(dt)
      }
    }else{
      if(e.state==='idle'){
        const idleSet=fam==='巨剑'?['mixHeavyIdle','combatIdle','qSwordIdle','idle']:['combatIdle','qSwordIdle','idle']
        playHumanClip(e,idleSet,{loop:true,speed:1,fade:.14})
      }else if(e.state==='recover'){
        e._recoverAnimTimer=Math.max(0,e._recoverAnimTimer-dt)
        if(e._recoverAnimTimer<=0){
          const idleSet=fam==='巨剑'?['mixHeavyIdle','combatIdle','qSwordIdle','idle']:['combatIdle','qSwordIdle','idle']
          playHumanClip(e,idleSet,{loop:true,speed:1,fade:.16})
        }else if(e._clipAction){
          e._clipAction.paused=false
          e._clipAction.setEffectiveTimeScale(1.15)
        }
      }else if(e.state==='engage'){
        const runSet=fam==='巨剑'?['mixHeavyRun','combatRun','mixSwordRun','mixRun','run']:['combatRun','mixSwordRun','mixRun','run']
        const idleSet=fam==='巨剑'?['mixHeavyIdle','combatIdle','qSwordIdle','idle']:['combatIdle','qSwordIdle','idle']
        playHumanClip(e,moving?runSet:idleSet,{loop:true,speed:moving?(e.phase===2?1.2:1.05):1,fade:.14})
      }else if(e.state==='strafe'){
        const strafeSet=moving?(e.strafeDir>0?['strafeL','strafe','combatRun','run']:['strafeR','strafe','combatRun','run']):['combatIdle','qSwordIdle','idle']
        playHumanClip(e,strafeSet,{loop:true,speed:moving?(e.phase===2?1.15:1):1,fade:.14})
      }else if(e.state==='guard'){
        playHumanClip(e,['guard','combatIdle','qSwordIdle','idle'],{loop:true,fade:.08})
      }
      if(rig.mixer)rig.mixer.update(dt)
    }
    if(typeof rig.correct==='function')rig.correct()
    if(typeof rig.weapon==='function'){
      const clip=e._clipAction?.getClip()
      const progress=clip&&clip.duration>0?T.MathUtils.clamp(e._clipAction.time/clip.duration,0,1):0
      const activeKind=e.state==='windup'?(e._clipName||e.attack?.anim||'slash'):
        e.state==='guard'?'guard':
        e.state==='broken'?'guardBreak':
        e.state==='stagger'?'hitLight':
        e.state==='dying'?'deathFall':null
      const fxMode=e.perilous?'execute':e.phase===2?'counter':'normal'
      rig.weapon(activeKind,progress,'mix',fam,e.state==='dying'?0:1,fxMode)
    }
  }

  function emitEnemySlashArc(e,step,ctx){
    const primary=step.perilous?0xff2b45:(e.phase===2&&e.isBoss?0xffc472:e.spec.arcColor)
    const secondary=step.perilous?0x5c0814:(e.phase===2&&e.isBoss?0xd9283a:e.spec.arcSecondary)
    const life=step.heavy?.26:.20
    const width=step.heavy?.72:.46
    if(e._tipLen>=3){
      const startTip=e._tipBuf[0]
      const midTip=e._tipBuf[Math.floor(e._tipLen/2)]
      const endTip=e._tipBuf[e._tipLen-1]
      if(startTip.distanceTo(endTip)>=.28){
        let pivot=e.getChestWorldPos(_v1)
        if(e.isHuman&&typeof e.rig?.getBladeSample==='function'){
          const sample=e.rig.getBladeSample(_v1,_v2)
          if(sample&&sample.valid)pivot=_v1
        }
        ctx.onVfx?.('slashArcFromPoints',pivot,startTip,midTip,endTip,primary,secondary,life,width)
        return
      }
    }
    const origin=e.getChestWorldPos(_v2)
    const yaw=e.shell.rotation.y
    origin.x+=Math.sin(yaw)*e.size*.25
    origin.z+=Math.cos(yaw)*e.size*.25
    const pitch=step.perilous==='sweep'?-.18:step.perilous==='slam'?.32:.04
    const roll=step.perilous==='sweep'?.06:step.perilous==='slam'?1.42:step.hand==='left'?-.52:step.hand==='both'?.12:.52
    const radius=Math.max(1.55,step.range*.86)
    ctx.onVfx?.('slashArc',origin,yaw,pitch,roll,radius,primary,secondary,life,width)
  }

  function update(dt,ctx={}){
    const now=ctx.time??0
    const playerObj=ctx.player||(typeof player!=='undefined'?player:null)
    const pPos=playerObj?playerObj.position:null
    const stepFn=ctx.stepFn||(typeof step==='function'?step:null)
    const cam=ctx.camera||(typeof camera!=='undefined'?camera:null)
    const list=enemyList()
    updateShot(dt,pPos,ctx)
    for(const e of list){
      e._time=now
      if(e.state==='dead'){
        e.warning.visible=false
        if(e.bar)e.bar.visible=false
        continue
      }
      if(e.state==='dying'){
        if(!e._dissolveFired){
          e._dissolveFired=true
          ctx.onVfx?.('dissolveBurst',e.getChestWorldPos(_v1),e.isBoss?0xff4b66:0x62f2ff,e.isBoss?36:20)
        }
        e.stateTimer-=dt
        const progress=1-T.MathUtils.clamp(e.stateTimer/.85,0,1)
        e.shell.position.y=-.32*Math.max(0,(progress-.35)/.65)
        e.rig?.setHitFlash?.(.12*Math.max(0,1-progress*5))
        if(e.isHuman)animateHuman(e,dt,now,false)
        else animateCrab(e,dt,now,false)
        if(e.stateTimer<=0){
          e.state='dead'
          e.m.visible=false
          e.shell.position.set(0,0,0)
          e.rig?.setHitFlash?.(0)
        }
        continue
      }
      if(e.hp<=0){
        enterDying(e)
        continue
      }
      const spec=e.spec
      const q=e.m.position
      updateBars(e,cam)
      e.shell.rotation.x*=Math.exp(-10*dt)
      e.shell.rotation.z*=Math.exp(-10*dt)
      e.flashTimer=Math.max(0,e.flashTimer-dt)
      e.shell.position.x=e.flashTimer>0?Math.sin(now*95)*.05*(e.flashTimer/.16):0
      e.rig?.setHitFlash?.(Math.min(1,e.flashTimer/.15)*(e.isHuman?.19:.4))
      if(e._pendingDust){
        e._dustDir.set(e._pendingDust.x,0,e._pendingDust.z)
        ctx.onVfx?.('footDust',q,e._dustDir,e._pendingDust.scale)
        e._pendingDust=null
      }
      e._strikePulse=Math.max(0,e._strikePulse-dt)
      e.cool=Math.max(0,e.cool-dt)
      if(e.state!=='windup'){
        e.strikeIn=Infinity
        e.activeStrike=null
        e.warning.visible=false
      }

      if(e.state!=='broken'&&e.state!=='stagger'&&e.state!=='phaseShift'&&e.posture>0&&now-e.lastPostureTime>=spec.postureDelay){
        const hpRatio=e.hp/Math.max(1,e.max)
        const rateScale=hpRatio>=.75?1:hpRatio>=.5?.65:hpRatio>=.25?.35:.1
        e.posture=Math.max(0,e.posture-spec.postureDecay*rateScale*dt)
      }

      const dx=pPos?pPos.x-q.x:0
      const dz=pPos?pPos.z-q.z:0
      const dist=pPos?Math.hypot(dx,dz):999
      const angleToPlayer=Math.atan2(dx,dz)
      const speedMult=e.phase===2?(spec.phase2?.speedMult||1.2):1
      const cdMult=e.phase===2?(spec.phase2?.cooldownMult||.78):1
      let moving=false

      if(e.state==='finishing'){
        if(e.isHuman)animateHuman(e,dt,now,false)
        else animateCrab(e,dt,now,false)
        continue
      }
      if(e.state==='broken'){
        if(now>=e.brokenUntil){
          e.deathblowReady=false
          e.posture=Math.round(e.maxPosture*.62)
          e.state='recover'
          e.stateTimer=.35
        }
      }else if(e.state==='phaseShift'){
        if(!e._phaseAnnounced){
          e._phaseAnnounced=true
          const p2=spec.phase2
          ctx.onVfx?.('ring',q,e.isBoss?4.5:2.8,p2?.auraColor||0xff3a2f,2.0)
          e._dustDir.set(0,1,0)
          ctx.onVfx?.('footDust',q,e._dustDir,1.85)
          ctx.onAudio?.('footstepDust',true)
          ctx.onAudio?.('perilous','slam')
          ctx.onPhaseChange?.(e,e.phase,p2)
        }
        e.stateTimer-=dt
        if(e.stateTimer<=0){
          e.state='engage'
          e.cool=.45
        }
      }else if(e.state==='stagger'){
        e.stateTimer-=dt
        if(e.stateTimer<=0){
          e.state='engage'
        }
      }else if(e.state==='guard'){
        e.shell.rotation.y+=wrapAngle(angleToPlayer-e.shell.rotation.y)*(1-Math.exp(-12*dt))
        e.guardTimer-=dt
        if(e.guardTimer<=0){
          e.guarding=false
          e.guardHits=0
          e.state='engage'
        }
      }else if(e.state==='windup'&&e.attack){
        const step=e.attack.steps[e.stepIndex]
        e.stepElapsed+=dt
        const t=T.MathUtils.clamp(e.stepElapsed/Math.max(.05,e.stepDuration),0,1)
        if(t<.68){
          e.shell.rotation.y+=wrapAngle(angleToPlayer-e.shell.rotation.y)*(1-Math.exp(-11*dt))
        }
        if(step.lunge>0&&t>.52&&stepFn){
          if(!e._lungeDustFired&&step.lunge>=.45){
            e._lungeDustFired=true
            e._dustDir.set(Math.sin(e.shell.rotation.y),0,Math.cos(e.shell.rotation.y))
            ctx.onVfx?.('footDust',q,e._dustDir,e.isBoss?1.35:.95)
            ctx.onAudio?.('footstepDust',!!(step.heavy||e.isBoss))
          }
          const lungeCurve=T.MathUtils.smoothstep(t,.52,.98)
          const deltaLunge=(lungeCurve-e.stepLungeDone)*step.lunge
          e.stepLungeDone=lungeCurve
          const stopDist=e.spec.hitRadius+.55
          if(dist>stopDist||step.perilous==='thrust'||step.perilous==='slam'){
            stepFn(e.m,Math.sin(e.shell.rotation.y)*deltaLunge,Math.cos(e.shell.rotation.y)*deltaLunge,e.spec.hitRadius*.6)
          }
        }
        const rem=Math.max(0,e.stepDuration-e.stepElapsed)
        e.strikeIn=rem
        e.activeStrike={
          range:step.range,
          arcDeg:step.arcDeg,
          perilous:step.perilous||null,
          heavy:!!step.heavy,
          timeLeft:rem,
          orb:!!step.orb,
          comboStep:e.stepIndex,
          comboTotal:e.attack.steps.length
        }
        if(step.perilous&&!e.perilousAnnounced&&rem<=step.perilousLead){
          e.perilousAnnounced=true
          ctx.onPerilous?.(e,step.perilous,e.getHeadWorldPos(_v1))
          ctx.onAudio?.('perilous',step.perilous)
        }
        if(!e.glintFired&&rem<=.19){
          e.glintFired=true
          const tipPos=getWeaponTipPos(e,step,_v2)
          ctx.onVfx?.('bladeGlint',tipPos,step.perilous?0xff2b45:0xfff0b0,step.heavy?1.35:1.0)
          ctx.onAudio?.('glint',!!step.perilous)
        }
        if(step.perilous==='slam'){
          e.warning.visible=true
          const ringScale=T.MathUtils.clamp(step.range/Math.max(1,e.warning.geometry.parameters?.outerRadius||2.5),.5,2.2)
          e.warning.scale.setScalar(ringScale*(1+.04*Math.sin(now*28)))
          e.warning.material.color.setHex(rem<=.22?0xffdf62:0xff1f3a)
        }else{
          e.warning.visible=false
        }
        if(e.stepElapsed>=e.stepDuration){
          if(e.isHuman)animateHuman(e,0,now,false)
          else animateCrab(e,.016,now,false)
          recordTipSample(e,step)
          e._strikePulse=.22
          if(!step.orb)emitEnemySlashArc(e,step,ctx)
          if(step.perilous==='slam'||step.heavy){
            e._dustDir.set(Math.sin(e.shell.rotation.y),0,Math.cos(e.shell.rotation.y))
            ctx.onVfx?.('footDust',q,e._dustDir,step.perilous==='slam'?1.8:(e.isBoss?1.35:1.0))
            if(step.perilous==='slam'){
              ctx.onAudio?.('footstepDust',true)
              ctx.onVfx?.('crack',q,Math.min(3.6,step.range*.82))
            }
          }
          const strike={
            range:step.range,
            arcDeg:step.arcDeg,
            hpDmg:step.hpDmg,
            postureDmg:step.postureDmg,
            perilous:step.perilous||null,
            heavy:!!step.heavy,
            comboStep:e.stepIndex,
            comboTotal:e.attack.steps.length,
            hand:step.hand,
            attackId:e.attack.id
          }
          e.lastBlow=now
          if(step.orb)launchOrb(e,step,pPos,ctx)
          else ctx.onStrike?.(e,strike)
          if(e.state==='windup'&&e.attack){
            if(e.stepIndex+1<e.attack.steps.length){
              e.stepIndex++
              e.stepElapsed=0
              e.stepLungeDone=0
              const nextStep=e.attack.steps[e.stepIndex]
              e.stepDuration=nextStep.windup/speedMult
              e.perilous=nextStep.perilous||null
              e.perilousAnnounced=false
              e.glintFired=false
              e._tipLen=0
              e._lungeDustFired=false
              e.warning.visible=nextStep.perilous==='slam'
              if(e.isHuman&&e.rig&&!e.rig.fallback){
                const beats=getClipBeats(e._clipName)
                if(nextStep.perilous==='thrust'){
                  const act=playHumanClip(e,'qSlash',{loop:false,force:true,fade:.085})
                  act.paused=true
                  e._clipBeatIdx=0
                }else if(e._clipBeatIdx+1<beats.length){
                  e._clipBeatIdx++
                }else{
                  const alt=e.stepIndex%2?['mixBack','returnCut','slash']:['mixSlash','slash']
                  const act=playHumanClip(e,alt,{loop:false,force:true,speed:1,fade:.05})
                  if(act){
                    act.paused=true
                    act.time=0
                  }
                  e._clipBeatIdx=0
                }
              }
            }else{
              e.perilous=null
              e.perilousAnnounced=false
              e.glintFired=false
              e.warning.visible=false
              e.strikeIn=Infinity
              e.activeStrike=null
              e.cool=e.attack.cooldown*cdMult
              e.state='recover'
              e.stateTimer=(step.recover||.48)*cdMult
              e._recoverAnimTimer=Math.min(.28,e.stateTimer)
              if(e._clipAction)e._clipAction.paused=false
              e.attack=null
            }
          }
        }
      }else if(e.state==='recover'){
        e.stateTimer-=dt
        if(e.stateTimer<=0){
          e.state='strafe'
          e.strafeTimer=.8+Math.random()*1.1
          e.strafeDir=Math.random()<.5?-1:1
        }
      }else{
        const behind=Math.cos(angleToPlayer-e.shell.rotation.y)<-.35
        const alertRange=ctx.sneaking&&!e.isBoss?(behind?.68:spec.aggroRange*.42):spec.aggroRange
        if(dist<=alertRange)e.aggroed=true
        if(!e.aggroed||dist>spec.aggroRange*1.75){
          e.state='idle'
        }else{
          e.shell.rotation.y+=wrapAngle(angleToPlayer-e.shell.rotation.y)*(1-Math.exp(-10*dt))
          const opening=hasOpening(e)
          const wantsChase=e.archetype==='ronin_master'&&now>=e.chaseAt&&dist>=2.1&&dist<=6.75&&(ctx.drinking||dist>5.35)
          if(opening&&(e.cool<=0||wantsChase&&e.cool<.5)){
            const chosen=wantsChase?findAttackById(e,'master_perilous_thrust'):selectAttack(e,dist)
            if(chosen){
              if(wantsChase)e.chaseAt=now+5.2
              startAttack(e,chosen,pPos)
            }
          }
          const spacing=spec.preferDist+(opening?0:1.9)
          if(e.state!=='windup'&&stepFn){
            if(dist>spacing+.45){
              e.state='engage'
              const spd=spec.moveSpeed*speedMult*dt
              stepFn(e.m,Math.sin(angleToPlayer)*spd,Math.cos(angleToPlayer)*spd,spec.hitRadius*.6)
              moving=true
            }else if(dist<spacing-.88){
              e.state='strafe'
              const backSpd=spec.moveSpeed*.38*dt
              stepFn(e.m,-Math.sin(angleToPlayer)*backSpd,-Math.cos(angleToPlayer)*backSpd,spec.hitRadius*.6)
              moving=true
            }else{
              e.state='strafe'
              e.strafeTimer-=dt
              if(e.strafeTimer<=0){
                e.strafeDir*=-1
                e.strafeTimer=1.0+Math.random()*1.2
              }
              const sSpd=spec.strafeSpeed*speedMult*dt*e.strafeDir
              const sx=Math.cos(angleToPlayer)*sSpd
              const sz=-Math.sin(angleToPlayer)*sSpd
              stepFn(e.m,sx,sz,spec.hitRadius*.6)
              moving=Math.abs(sSpd)>.002
            }
          }
        }
      }

      if(e.isHuman)animateHuman(e,dt,now,moving)
      else animateCrab(e,dt,now,moving)
      if(e.state==='windup'&&e.attack){
        const curStep=e.attack.steps[e.stepIndex]
        const wt=e.stepElapsed/Math.max(.05,e.stepDuration)
        if(curStep&&wt>=.64)recordTipSample(e,curStep)
      }
    }
  }

  function getChestPos(enemy,out){
    if(!enemy)return null
    if(typeof enemy.getChestWorldPos==='function')return enemy.getChestWorldPos(out)
    const v=out||new T.Vector3()
    return v.set(enemy.m.position.x,enemy.m.position.y+(enemy.size||1)*.8,enemy.m.position.z)
  }

  function getHeadPos(enemy,out){
    if(!enemy)return null
    if(typeof enemy.getHeadWorldPos==='function')return enemy.getHeadWorldPos(out)
    const v=out||new T.Vector3()
    return v.set(enemy.m.position.x,enemy.m.position.y+(enemy.size||1)*1.6,enemy.m.position.z)
  }

  function getActiveBoss(){
    const list=enemyList()
    return list.find(e=>e.isBoss&&e.hp>0&&e.state!=='dead'&&e.state!=='dying')||null
  }

  function findIncomingThreat(playerPos,maxWindow=.38){
    if(!playerPos)return null
    let best=null,bestTime=maxWindow
    for(const e of enemyList()){
      if(e.hp<=0||e.state!=='windup'||!e.activeStrike)continue
      if(e.strikeIn>bestTime)continue
      const d=Math.hypot(playerPos.x-e.m.position.x,playerPos.z-e.m.position.z)
      if(d<=e.activeStrike.range+2.2){
        best=e
        bestTime=e.strikeIn
      }
    }
    return best
  }

  window.CombatAI={
    clear,
    spawnEnemy,
    populateIsland,
    spawnPreset,
    resetAll,
    onPlayerAttack,
    shieldRebound,
    onPlayerDeflect,
    onPlayerMikiri,
    onPlayerExecute,
    beginFinish,
    update,
    getWeaponTipPos,
    incomingOrb:()=>orbShot?.alerted&&!orbShot.returned,
    orbInFlight:()=>orbShot&&!orbShot.returned,
    getChestPos,
    getHeadPos,
    getActiveBoss,
    findIncomingThreat
  }
})()
