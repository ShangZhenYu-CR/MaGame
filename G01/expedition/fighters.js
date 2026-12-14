const combatCycles={
  '单手剑':{idle:'qSwordIdle',run:'mixSwordRun'},
  '巨剑':{idle:'mixHeavyIdle',run:'mixHeavyRun'},
  '剑盾':{idle:'mixGuardIdle',run:'mixGuardRun'},
  '巨斧':{idle:'mixAxeIdle',run:'mixAxeRun'},
  '拳击':{idle:'mixFightIdle',run:'mixRun'}
}
const cycleIds=new Set(Object.values(combatCycles).flatMap(Object.values))
const heroes=[]
const rawTravel=new Map()
const flashTarget=new T.Color(0xfff2cc)
const shadowZAxis=V(0,0,1)
const shadowNorm=V()
const shadowLocalNorm=V()
const shadowWorldPos=V()
const shadowParentQ=new T.Quaternion()
let shadowTexture=null
function getContactShadowTexture(){
  if(shadowTexture||typeof document==='undefined')return shadowTexture
  const c=document.createElement('canvas')
  c.width=c.height=64
  const g=c.getContext('2d')
  const grad=g.createRadialGradient(32,32,2,32,32,31)
  grad.addColorStop(0,'rgba(8,14,22,0.68)')
  grad.addColorStop(.46,'rgba(10,18,28,0.36)')
  grad.addColorStop(.8,'rgba(10,18,28,0.1)')
  grad.addColorStop(1,'rgba(10,18,28,0)')
  g.fillStyle=grad
  g.fillRect(0,0,64,64)
  shadowTexture=new T.CanvasTexture(c)
  return shadowTexture
}
function addContactShadow(obj,radius=.42){
  const tex=getContactShadowTexture()
  const geo=tex?new T.PlaneGeometry(radius*2,radius*2):new T.CircleGeometry(radius,20)
  const baseOpacity=tex?.94:.38
  const mat=new T.MeshBasicMaterial({
    color:tex?0xffffff:0x0a121c,
    map:tex||null,
    transparent:true,
    opacity:baseOpacity,
    depthWrite:false,
    polygonOffset:true,
    polygonOffsetFactor:-1
  })
  const disc=new T.Mesh(geo,mat)
  disc.rotation.x=-Math.PI/2
  disc.position.y=.005
  disc.renderOrder=1
  disc.userData.baseOpacity=baseOpacity
  disc.userData.noAfterimage=true
  disc.userData.isVfx=true
  obj.add(disc)
  return disc
}
function alignContactShadow(shadow,worldPos,scale,liftY,heightFn){
  if(!shadow||!worldPos||typeof heightFn!=='function')return
  const x=worldPos.x,z=worldPos.z,eps=.28
  const gy=heightFn(x,z)
  const hx=(heightFn(x+eps,z)-heightFn(x-eps,z))/(2*eps)
  const hz=(heightFn(x,z+eps)-heightFn(x,z-eps))/(2*eps)
  shadowNorm.set(-hx,1,-hz).normalize()
  const parent=shadow.parent
  if(parent){
    parent.updateWorldMatrix(true,false)
    parent.getWorldQuaternion(shadowParentQ).invert()
    shadowLocalNorm.copy(shadowNorm).applyQuaternion(shadowParentQ).normalize()
  }else{
    shadowLocalNorm.copy(shadowNorm)
  }
  shadow.quaternion.setFromUnitVectors(shadowZAxis,shadowLocalNorm)
  const s=scale||parent?.scale?.y||1
  const actualLift=typeof liftY==='number'?liftY:(parent?Math.max(0,shadowWorldPos.setFromMatrixPosition(parent.matrixWorld).y-gy):0)
  shadow.position.y=(.008-actualLift)/s
  const air=T.MathUtils.clamp(actualLift/1.4,0,1)
  shadow.scale.setScalar(1-.32*air)
  const baseOp=shadow.userData.baseOpacity??.94
  shadow.material.opacity=baseOp*(1-.45*air)
}
window.alignContactShadow=alignContactShadow
function createFlashController(materials){
  return intensity=>{
    const v=T.MathUtils.clamp(intensity||0,0,1)
    for(const mat of materials){
      const base=mat.userData.baseEmissive
      if(!mat.emissive||!base)continue
      if(v<=.001){
        mat.emissive.copy(base)
        mat.emissiveIntensity=1
      }else{
        mat.emissive.copy(base).lerp(flashTarget,v)
        mat.emissiveIntensity=1+v*1.4
      }
    }
  }
}
function dressHeroManan(obj,registerMat){
  const hips=obj.getObjectByName('mixamorigHips')
  if(hips){
    const belt=part(hips,new T.CylinderGeometry(.094,.099,.044,14),0x1a2634,0,.022,0)
    belt.scale.set(.86,1,1.08)
    belt.material.roughness=.58
    belt.material.metalness=.26
    registerMat(belt.material)
    const buckle=part(hips,new T.BoxGeometry(.016,.032,.046),0xd4a448,.081,.022,0)
    buckle.material.metalness=.72
    buckle.material.roughness=.3
    registerMat(buckle.material)
    for(const s of [-1,1]){
      const ring=part(hips,new T.TorusGeometry(.016,.004,6,12),0xd4a448,0,.02,s*.104)
      ring.rotation.x=Math.PI/2
      ring.material.metalness=.7
      ring.material.roughness=.32
      registerMat(ring.material)
    }
    const sashGroup=group(hips,-.036,.006,-.094)
    sashGroup.rotation.x=-.26
    sashGroup.rotation.z=.22
    const sashMain=part(sashGroup,new T.BoxGeometry(.034,.145,.009),0x16384c,0,-.072,0)
    sashMain.material.roughness=.66
    sashMain.material.metalness=.14
    registerMat(sashMain.material)
    const sashTrim=part(sashGroup,new T.BoxGeometry(.036,.014,.011),0xd4a448,0,-.138,0)
    sashTrim.material.metalness=.65
    sashTrim.material.roughness=.32
    registerMat(sashTrim.material)
    const sashSub=part(sashGroup,new T.BoxGeometry(.024,.105,.008),0x1f4f66,.014,-.052,-.012)
    sashSub.rotation.x=-.14
    sashSub.material.roughness=.66
    registerMat(sashSub.material)
  }
  for(const side of ['Right','Left']){
    const fore=obj.getObjectByName('mixamorig'+side+'ForeArm')
    if(!fore)continue
    const cuff=part(fore,new T.CylinderGeometry(.027,.031,.058,10),0x192532,0,.08,0)
    cuff.material.roughness=.55
    cuff.material.metalness=.28
    registerMat(cuff.material)
    for(const y of [.054,.106]){
      const band=part(fore,new T.TorusGeometry(.029,.0032,5,12),0xd4a448,0,y,0)
      band.rotation.x=Math.PI/2
      band.material.metalness=.68
      band.material.roughness=.32
      registerMat(band.material)
    }
  }
}
function cloneSkinned(source){
  source.updateMatrixWorld(true)
  const clone=source.clone(true)
  const map=new Map()
  const pair=(a,b)=>{
    map.set(a,b)
    for(let i=0;i<a.children.length;i++)pair(a.children[i],b.children[i])
  }
  pair(source,clone)
  for(const [src,dst] of map){
    if(!src.isSkinnedMesh)continue
    const bones=src.skeleton.bones.map(b=>map.get(b))
    const inverses=src.skeleton.boneInverses.map(m=>m.clone())
    dst.bindMode=src.bindMode
    dst.bind(new T.Skeleton(bones,inverses),src.bindMatrix.clone())
  }
  clone.updateMatrixWorld(true)
  return clone
}
function scaleTravel(scale){
  const map=new Map()
  for(const [key,track] of rawTravel){
    const copy=track.clone()
    const v=copy.values
    for(let i=0;i<v.length;i+=3){
      v[i]*=scale
      v[i+2]*=scale
    }
    map.set(key,copy.createInterpolant())
  }
  return map
}
function dressRonin(obj,tint,accent){
  const materials=[]
  const registerMat=mat=>{
    mat.userData.baseEmissive=(mat.emissive?mat.emissive.clone():new T.Color(0x000000))
    materials.push(mat)
  }
  obj.traverse(m=>{
    if(!m.isSkinnedMesh)return
    m.castShadow=true
    m.receiveShadow=true
    m.frustumCulled=false
    const isHead=m.material?.name==='Portrait'
    const baseColor=new T.Color(isHead?0x151822:tint)
    const emissive=new T.Color(isHead?accent:tint).multiplyScalar(isHead?.18:.08)
    const mat=new T.MeshStandardMaterial({
      color:baseColor,
      emissive,
      roughness:isHead?.42:.56,
      metalness:isHead?.25:.44,
      skinning:true
    })
    m.material=mat
    registerMat(mat)
  })
  const head=obj.getObjectByName('mixamorigHead')
  if(head){
    const kasa=part(head,new T.CylinderGeometry(.024,.185,.062,16),0x141720,0,.112,0)
    kasa.material.roughness=.5
    kasa.material.metalness=.3
    registerMat(kasa.material)
    const brim=part(head,new T.TorusGeometry(.182,.006,6,20),accent,0,.083,0,true)
    brim.rotation.x=Math.PI/2
    const eyeGeo=new T.SphereGeometry(.009,6,6)
    for(const z of [-.021,.021])part(head,eyeGeo,accent,.064,.044,z,true)
  }
  const chest=obj.getObjectByName('mixamorigSpine2')
  if(chest){
    const padGeo=new T.BoxGeometry(.056,.022,.052)
    for(const s of [-1,1]){
      const pad=part(chest,padGeo,tint,0,.052,s*.094)
      pad.rotation.x=s*.32
      registerMat(pad.material)
      part(pad,new T.BoxGeometry(.06,.007,.056),accent,0,.011,0,true)
    }
  }
  return materials
}
function createRoninRig(options){
  const bank=window.HeroRigBank
  if(!bank.ready||!bank.baseScene||!bank.clips)return null
  const {scale=1.85,tint=0x1a1f2c,accent=0xd9383a,weaponFamily='单手剑'}=options||{}
  const obj=cloneSkinned(bank.baseScene)
  obj.scale.setScalar(scale)
  const materials=dressRonin(obj,tint,accent)
  const shadow=addContactShadow(obj,.44)
  const mixer=new T.AnimationMixer(obj)
  const actions={}
  const loopSet=new Set(['idle','run','guard','qSprint'])
  for(const [name,clip] of Object.entries(bank.clips)){
    const act=mixer.clipAction(clip)
    const loops=loopSet.has(name)||name.endsWith('Idle')||name.endsWith('Run')
    if(!loops){
      act.setLoop(T.LoopOnce,1)
      act.clampWhenFinished=true
    }
    actions[name]=act
  }
  const cycle=combatCycles[weaponFamily]||combatCycles['单手剑']
  actions.combatIdle=actions[cycle.idle]||actions.idle
  actions.combatRun=actions[cycle.run]||actions.run
  actions.strafeL=actions[weaponFamily==='巨剑'?'mixWideLeftRun':'mixLeftRun']||actions.run
  actions.strafeR=actions[weaponFamily==='巨剑'?'mixWideRightRun':'mixRightRun']||actions.run
  actions.strafeBack=actions[weaponFamily==='巨剑'?'mixWideBackRun':'mixBackRun']||actions.run
  actions.strafe=actions.strafeL
  const travel=scaleTravel(scale)
  const weapon=tideBlade(obj,{
    blade:tint,
    hilt:0x12151e,
    trim:accent,
    edge:accent,
    trailBody:accent,
    trailCore:0xffe49e
  })
  const getBladeTipWorldPos=out=>{
    if(obj.userData.getBladeTipWorldPos)return obj.userData.getBladeTipWorldPos(out)
    const target=out||new T.Vector3()
    obj.updateMatrixWorld(true)
    return obj.localToWorld(target.set(0,.7,.45))
  }
  const getBladeSample=(outBase,outTip)=>weapon.getBladeSample(outBase,outTip)
  const getStrikeLimbWorldPos=(family,beatIndex,out)=>weapon.getStrikeLimbWorldPos(family,beatIndex,out)
  const setHitFlash=createFlashController(materials)
  const rig={
    obj,
    mixer,
    actions,
    travel,
    weapon,
    weaponFamily,
    materials,
    shadow,
    current:actions.combatIdle,
    alignShadow(heightFn,worldPos){
      alignContactShadow(shadow,worldPos,obj.scale.y,undefined,heightFn)
    },
    getBladeTipWorldPos,
    getBladeSample,
    getStrikeLimbWorldPos,
    setHitFlash,
    play(name,fade=.12){
      const next=actions[name]
      if(!next)return null
      const prev=rig.current
      const loops=loopSet.has(name)||name.endsWith('Idle')||name.endsWith('Run')||name.startsWith('strafe')||name==='combatIdle'||name==='combatRun'
      if(prev===next&&loops)return next
      if(prev&&prev!==next)prev.fadeOut(fade)
      rig.current=next
      next.reset().setEffectiveWeight(1).play()
      if(prev&&prev!==next)next.fadeIn(fade)
      return next
    }
  }
  rig.current.play()
  mixer.update(0)
  weapon(null,0,'mix',weaponFamily,1)
  return rig
}
window.HeroRigBank={
  ready:false,
  baseScene:null,
  dataset:null,
  clips:null,
  createRoninRig
}
const expeditionLooks=[
  {
    base:'求生装',
    '928d9aec-a892-46d0-ae66-2403c22ec867':'炼体决武者劲装',
    'cb30511c-16c0-4bfa-83a1-e85eabca45d5':'暗夜机能装',
    '13d1b475-96e0-4201-91b7-173f8dde0ccc':'深海海盗船长装'
  },
  {
    base:'棉麻日常装',
    'fe573516-0818-48bb-9247-5160a2ef540b':'深海女海盗船长装',
    'b7db0d3d-6266-4854-b7e7-edad9a8e49fc':'潮酷露肩运动套',
    '996c04d6-8138-4537-9abe-26b2a5687325':'牛仔轻装'
  }
]
function selectedLook(index){
  const id=localStorage.getItem('g01.expedition.look.'+index)
  return Object.hasOwn(expeditionLooks[index],id)?id:'base'
}
async function attachLook(h,index,id){
  h.lookRequest=id
  if(!h.looks.has(id)){
    const {scene:outfit}=await new T.GLTFLoader().loadAsync('models/'+id+'.glb')
    if(h.lookRequest!==id)return
    const parts=[]
    const mats=[]
    outfit.updateMatrixWorld(true)
    outfit.traverse(mesh=>{
      if(!mesh.isSkinnedMesh)return
      const bones=mesh.skeleton.bones.map(b=>h.obj.getObjectByName(b.name))
      mesh.bind(new T.Skeleton(bones,mesh.skeleton.boneInverses),mesh.bindMatrix)
      mesh.castShadow=true
      mesh.frustumCulled=false
      IslandPortrait.shade(mesh)
      mesh.material.userData.baseEmissive=mesh.material.emissive.clone()
      mats.push(mesh.material)
      parts.push(mesh)
    })
    const suit=new T.Group()
    for(const mesh of parts)suit.attach(mesh)
    const correct=index===0?elbowShape(suit):null
    h.obj.add(suit)
    h.looks.set(id,{parts:[suit],correct,flash:createFlashController(mats)})
  }
  const look=h.looks.get(id)
  for(const part of h.looks.get(h.lookId).parts)part.visible=false
  for(const part of look.parts)part.visible=true
  h.lookId=id
  h.correct=look.correct
  h.setHitFlash=look.flash
}
function replayChannel(h,action){
  h.alternates??=new Map()
  if(!h.alternates.has(action))h.alternates.set(action,h.mixer.clipAction(action.getClip().clone()))
  return h.alternates.get(action)
}
async function prepareHeroes(){
  const datasets=await Promise.all(['mn','jl'].map(async id=>{
    const [base,field]=await Promise.all(['full.json?v=link02','field.json?v=flow1'].map(file=>fetch('library/'+id+'-'+file).then(r=>r.json())))
    return {...base,...field}
  }))
  const loader=new T.GLTFLoader()
  loader.register(parser=>({name:'IslandAnimationOnly',beforeRoot(){
    if(parser.json.animations?.length>10){
      for(const n of parser.json.nodes){
        delete n.mesh
        delete n.skin
      }
      parser.json.animations=parser.json.animations.filter(a=>['Anim_CMN_Idle_Normal','Anim_CMN_Move_Run','Anim_CMN_Act_EatDrink'].includes(a.name))
    }
  }}))
  const [lib,...models]=await Promise.all([
    'models/field-actions.glb',
    'models/manan-base.glb',
    'models/6f5a8242-57f3-4375-ac69-d33e11f1998a.glb'
  ].map(path=>loader.loadAsync(path)))
  window.HeroRigBank.baseScene=cloneSkinned(models[0].scene)
  window.HeroRigBank.dataset=datasets[0]
  const bankClips={}
  for(const model of models){
    const heroIndex=heroes.length
    const obj=model.scene
    player.add(obj)
    obj.scale.setScalar(heroIndex?1.67:1.8)
    obj.rotation.y=Math.PI
    const heroMats=[]
    const registerMat=mat=>{
      if(!mat)return
      mat.userData.baseEmissive=(mat.emissive?mat.emissive.clone():new T.Color(0x000000))
      heroMats.push(mat)
    }
    obj.traverse(m=>{
      if(!m.isSkinnedMesh)return
      m.castShadow=true
      m.frustumCulled=false
      IslandPortrait.shade(m)
      registerMat(m.material)
    })
    if(heroIndex===0)dressHeroManan(obj,registerMat)
    const baseParts=[]
    obj.traverse(m=>{if(m.isMesh)baseParts.push(m)})
    const shadow=addContactShadow(obj,heroIndex?.39:.42)
    const mixer=new T.AnimationMixer(obj),actions={}
    let rest
    for(const [name,suffix] of Object.entries({idle:'Idle_Normal',run:'Move_Run',drink:'Act_EatDrink'})){
      const src=lib.animations.find(c=>c.name==='Anim_CMN_'+suffix)
      const tracks=src.tracks.filter(t=>t.name.startsWith('mixamorig')&&obj.getObjectByName(t.name.split('.')[0]))
      const clip=new T.AnimationClip(name,src.duration,tracks)
      if(name==='idle')rest=clip
      const adjust=heroIndex===0&&name!=='drink'
      const built=adjust?locomotion(obj,clip,name==='run',rest):clip
      actions[name]=mixer.clipAction(built)
      if(heroIndex===0)bankClips[name]=built
    }
    for(const kind of Object.keys(durations)){
      const clip=battleClip(obj,actions.idle.getClip(),kind)
      actions[kind]=mixer.clipAction(clip)
      if(heroIndex===0)bankClips[kind]=clip
    }
    const variants={old:{...actions},mix:{...actions},q:{...actions}}
    const travel=new Map()
    const fieldDurations={qJumpStart:.62,qJumpLand:.24,qKneel:.36,qFall:.64,qHitHead:.34,qHitChest:.29}
    const imports={mixRun:['run',.70],mixRoll:['roll',.92],mixSlash:['slash',.71],mixBack:['returnCut',.66],
      qRun:['run',.76],qSprint:['sprint',.67],qRoll:['roll',.92],qSlash:['slash',.82]}
    for(const [key,tracks] of Object.entries(datasets[heroIndex])){
      const cycle=!imports[key]&&(key.endsWith('Run')||key.endsWith('Idle'))
      const length=tracks.Hips.length/3
      const [action,duration]=fieldDurations[key]?[key,fieldDurations[key]]:cycle?[key,(length-1)/30]:imports[key]||['slash',moves[key][3]]
      const times=Array.from({length},(_,i)=>duration*i/(length-1))
      const curves=Object.entries(tracks).map(([n,v])=>n==='Hips'?
        new T.VectorKeyframeTrack('mixamorigHips.position',times,v):
        new T.QuaternionKeyframeTrack('mixamorig'+n.slice(0,-2)+'.quaternion',times,v))
      if(moves[key]){
        const hips=curves.find(track=>track.name==='mixamorigHips.position')
        const rawPath=hips.clone()
        const path=hips.clone()
        const v=hips.values
        const end=v.length-3
        const advances=Math.hypot(v[end]-v[0],v[end+2]-v[2])>.12
        for(let i=0;i<v.length;i+=3){
          rawPath.values[i+1]=0
          path.values[i+1]=0
          for(const axis of [0,2]){
            const offset=v[i+axis]-v[axis]
            const shift=advances?offset:offset-Math.max(-.045,Math.min(.045,offset))
            rawPath.values[i+axis]=shift
            path.values[i+axis]=shift*obj.scale.x
            v[i+axis]-=shift
          }
        }
        travel.set(key,path.createInterpolant())
        if(heroIndex===0)rawTravel.set(key,rawPath)
      }
      const clip=new T.AnimationClip(key,duration,curves)
      const imported=mixer.clipAction(clip)
      if(heroIndex===0)bankClips[key]=clip
      if(cycle||key==='mixRun'||fieldDurations[key]){
        for(const set of Object.values(variants))set[key]=imported
      }
      const set=key.startsWith('q')?variants.q:variants.mix
      set[imports[key]?action:key]=imported
    }
    variants.q.returnCut=variants.q.slash
    for(const id of Object.keys(moves)){
      if(id==='qSlash')variants.mix[id]=variants.q.slash
      if(id==='mixSlash')variants.mix[id]=variants.mix.slash
      if(id==='mixBack')variants.mix[id]=variants.mix.returnCut
    }
    const weapon=tideBlade(obj)
    const setHitFlash=createFlashController(heroMats)
    const correct=heroIndex?null:elbowShape(obj)
    heroes.push({
      looks:new Map([['base',{parts:baseParts,correct,flash:setHitFlash}]]),
      lookId:'base',
      obj,
      mixer,
      actions,
      variants,
      shadow,
      alignShadow(heightFn,worldPos){
        alignContactShadow(shadow,worldPos,obj.scale.y,undefined,heightFn)
      },
      stridePhase:0,
      travel,
      weapon,
      getBladeTipWorldPos:weapon.getBladeTipWorldPos,
      getBladeSample:weapon.getBladeSample,
      getStrikeLimbWorldPos:weapon.getStrikeLimbWorldPos,
      setHitFlash,
      correct
    })
  }
  await Promise.all(heroes.map((hero,index)=>attachLook(hero,index,selectedLook(index))))
  window.HeroRigBank.clips=bankClips
  window.HeroRigBank.ready=true
}
