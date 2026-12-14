(function(){
  let scene=null
  let camera=null
  let layer=null
  let deathblowEl=null
  let deathblowPos=null
  let deathblowActive=false

  let sparkGeo=null
  let diamondGeo=null
  let ringGeo=null
  let slashArcGeo=null
  let fistConeGeo=null
  let dustGeo=null
  let tmpVec=null
  let tmpDir=null
  let upAxis=null
  let fwdAxis=null
  let shakeOffset=null
  let hitVibrate=null
  let worldFromBind=null
  let basisMat=null
  let tmpA=null
  let tmpB=null
  let tmpC=null
  let tmpX=null
  let tmpY=null
  let tmpZ=null
  const boneMatPool=[]
  const sparkMatCache=Object.create(null)

  const sparks=[]
  const flares=[]
  const rings=[]
  const arcs=[]
  const cones=[]
  const dusts=[]
  const ghosts=[]
  const floats=[]
  const marks=[]

  let shakeIntensity=0
  let shakeDuration=0
  let shakeTime=0
  let shakeClock=0

  let fovCurrent=0
  let fovStart=0
  let fovTarget=0
  let fovElapsed=0
  let fovDuration=0

  let hitStopTimer=0
  let hitStopDuration=0
  let hitStopClock=0
  let hitDragTimer=0
  const hitDragDuration=.045
  let slowMoTimer=0
  let slowMoScale=1

  const MAX_SPARKS=240
  const MAX_ARCS=24
  const MAX_CONES=18
  const MAX_DUSTS=84
  const MAX_GHOSTS=10
  const MAX_FLOATS=16

  const SLASH_VS=
    'uniform float uRadius;'+
    'uniform float uWidth;'+
    'uniform float uSweep;'+
    'uniform float uProgress;'+
    'varying vec2 vUv;'+
    'void main(){'+
      'vUv=uv;'+
      'float ang=(uv.x-0.5)*uSweep;'+
      'float taper=pow(max(0.0,sin(uv.x*3.14159265)),0.72);'+
      'float expand=0.92+0.16*(1.0-pow(1.0-uProgress,2.4));'+
      'float outerR=uRadius*expand*(0.96+0.08*taper);'+
      'float innerR=max(0.08,outerR-uWidth*taper*(1.04-0.36*uProgress));'+
      'float r=mix(innerR,outerR,uv.y);'+
      'vec3 p=vec3(sin(ang)*r,(uv.y-0.5)*0.022*taper,cos(ang)*r);'+
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);'+
    '}'

  const SLASH_FS=
    'uniform float uProgress;'+
    'uniform float uDir;'+
    'uniform vec3 uColor;'+
    'uniform vec3 uSecondary;'+
    'varying vec2 vUv;'+
    'void main(){'+
      'float s=uDir>0.0?vUv.x:(1.0-vUv.x);'+
      'float head=smoothstep(0.0,0.24,uProgress)*1.12;'+
      'float tail=smoothstep(0.14,1.0,uProgress)*1.08;'+
      'float arcMask=smoothstep(tail-0.16,tail+0.08,s)*(1.0-smoothstep(head-0.05,head+0.02,s));'+
      'float radialFade=smoothstep(0.0,0.28,vUv.y)*(1.0-smoothstep(0.965,1.0,vUv.y));'+
      'float edge=smoothstep(0.79,0.955,vUv.y)*(1.0-smoothstep(0.968,1.0,vUv.y));'+
      'float streaks=0.84+0.16*sin(vUv.y*36.0-s*18.0-uProgress*18.0);'+
      'float tipGlow=smoothstep(head-0.28,head-0.02,s)*(1.0-smoothstep(head-0.03,head+0.02,s));'+
      'vec3 body=mix(uSecondary,uColor,smoothstep(0.18,0.78,vUv.y))*streaks;'+
      'vec3 hot=vec3(1.0,0.995,0.96);'+
      'vec3 col=mix(body,hot,clamp(edge*0.95+tipGlow*0.58*smoothstep(0.45,0.92,vUv.y),0.0,1.0));'+
      'float lifeFade=1.0-smoothstep(0.52,1.0,uProgress);'+
      'float alpha=arcMask*radialFade*lifeFade*(0.66+0.34*edge+0.18*tipGlow);'+
      'if(alpha<0.01)discard;'+
      'gl_FragColor=vec4(col,clamp(alpha,0.0,0.95));'+
    '}'

  const FIST_CONE_VS=
    'varying vec2 vUv;'+
    'void main(){'+
      'vUv=uv;'+
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);'+
    '}'

  const FIST_CONE_FS=
    'uniform float uProgress;'+
    'uniform vec3 uColor;'+
    'varying vec2 vUv;'+
    'void main(){'+
      'float wavePos=0.14+uProgress*0.82;'+
      'float band=exp(-pow((vUv.y-wavePos)*4.2,2.0));'+
      'float body=smoothstep(0.0,0.16,vUv.y)*(1.0-smoothstep(0.56,1.0,vUv.y));'+
      'float streaks=0.68+0.32*sin(vUv.x*37.6991+uProgress*12.0);'+
      'float fade=pow(1.0-uProgress,1.45);'+
      'vec3 col=mix(uColor,vec3(1.0,0.99,0.94),clamp(band*0.72,0.0,1.0));'+
      'float alpha=(body*0.42+band*0.56)*streaks*fade;'+
      'if(alpha<0.01)discard;'+
      'gl_FragColor=vec4(col,clamp(alpha,0.0,0.86));'+
    '}'

  function ensureThreeHelpers(){
    if(!window.THREE)return false
    const T=window.THREE
    if(!tmpVec){
      tmpVec=new T.Vector3()
      tmpDir=new T.Vector3()
      upAxis=new T.Vector3(0,1,0)
      fwdAxis=new T.Vector3(0,0,1)
      shakeOffset=new T.Vector3()
      hitVibrate=new T.Vector3()
      worldFromBind=new T.Matrix4()
      basisMat=new T.Matrix4()
      tmpA=new T.Vector3()
      tmpB=new T.Vector3()
      tmpC=new T.Vector3()
      tmpX=new T.Vector3()
      tmpY=new T.Vector3()
      tmpZ=new T.Vector3()
    }
    if(!sparkGeo){
      sparkGeo=new T.OctahedronGeometry(1,0)
    }
    if(!dustGeo){
      dustGeo=new T.IcosahedronGeometry(1,0)
    }
    if(!diamondGeo){
      const g=new T.BufferGeometry()
      const verts=new Float32Array([
        0,.5,0,
        .5,0,0,
        0,-.5,0,
        -.5,0,0
      ])
      g.setAttribute('position',new T.BufferAttribute(verts,3))
      g.setIndex([0,3,2,0,2,1])
      diamondGeo=g
    }
    if(!ringGeo){
      ringGeo=new T.RingGeometry(.72,1,32)
    }
    if(!fistConeGeo){
      const cg=new T.CylinderGeometry(.56,.05,1,20,1,true)
      cg.translate(0,.5,0)
      fistConeGeo=cg
    }
    if(!slashArcGeo){
      const segs=36
      const vCount=(segs+1)*2
      const pos=new Float32Array(vCount*3)
      const uvs=new Float32Array(vCount*2)
      const idx=new Uint16Array(segs*6)
      for(let i=0;i<=segs;i++){
        const u=i/segs
        const v0=i*2
        const v1=v0+1
        uvs[v0*2]=u
        uvs[v0*2+1]=0
        uvs[v1*2]=u
        uvs[v1*2+1]=1
        if(i<segs){
          const o=i*6
          idx[o]=v0
          idx[o+1]=v1
          idx[o+2]=v0+2
          idx[o+3]=v1
          idx[o+4]=v1+2
          idx[o+5]=v0+2
        }
      }
      const sg=new T.BufferGeometry()
      sg.setAttribute('position',new T.BufferAttribute(pos,3))
      sg.setAttribute('uv',new T.BufferAttribute(uvs,2))
      sg.setIndex(new T.BufferAttribute(idx,1))
      slashArcGeo=sg
    }
    return true
  }

  function getSparkMat(hex,additive){
    const key=hex+'_'+(additive?1:0)
    if(!sparkMatCache[key]){
      const T=window.THREE
      sparkMatCache[key]=new T.MeshBasicMaterial({
        color:hex,
        transparent:true,
        opacity:.95,
        depthWrite:false,
        blending:additive?T.AdditiveBlending:T.NormalBlending,
        side:T.DoubleSide
      })
    }
    return sparkMatCache[key]
  }

  function ensureDOM(){
    if(typeof document==='undefined'||!document.body)return
    if(!document.getElementById('combat-fx-style')){
      const st=document.createElement('style')
      st.id='combat-fx-style'
      st.textContent=
        '#combat-fx-layer{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:4}'+
        '.cfx-float{position:absolute;left:0;top:0;will-change:transform,opacity;font-weight:800;font-size:14px;letter-spacing:.4px;white-space:nowrap;text-shadow:0 1px 5px rgba(0,0,0,.92),0 0 8px rgba(0,0,0,.6);user-select:none}'+
        '.cfx-float.big{font-size:20px;font-weight:900;letter-spacing:1.1px;text-shadow:0 2px 8px rgba(0,0,0,.95),0 0 14px currentColor}'+
        '.cfx-perilous{position:absolute;left:0;top:0;will-change:transform,opacity;display:flex;flex-direction:column;align-items:center;pointer-events:none;user-select:none}'+
        '.cfx-perilous-kanji{font-family:"Kaiti SC","STKaiti","KaiTi","Noto Serif SC","Songti SC",serif;font-size:66px;font-weight:900;line-height:1;color:#ff2d20;text-shadow:0 0 12px #ff1e14,0 0 28px #b80000,0 4px 10px rgba(0,0,0,.95);filter:drop-shadow(0 0 14px rgba(255,48,28,.85))}'+
        '.cfx-perilous-label{margin-top:2px;padding:2px 10px;border-radius:10px;background:rgba(36,4,6,.82);border:1px solid rgba(255,74,56,.75);color:#ffd7c2;font-size:12px;font-weight:800;letter-spacing:2px;text-shadow:0 1px 4px rgba(0,0,0,.9)}'+
        '.cfx-deathblow{position:absolute;left:0;top:0;width:62px;height:62px;margin:0;will-change:transform,opacity;display:none;pointer-events:none}'+
        '.cfx-db-outer{position:absolute;inset:0;border-radius:50%;border:2.5px solid rgba(255,46,38,.92);box-shadow:0 0 16px rgba(255,30,24,.9),inset 0 0 12px rgba(255,40,30,.5);animation:cfxDbPulse .68s ease-in-out infinite}'+
        '.cfx-db-inner{position:absolute;inset:12px;border-radius:50%;border:2px dashed rgba(255,156,120,.88);animation:cfxDbSpin 2.4s linear infinite}'+
        '.cfx-db-core{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:radial-gradient(circle,#fff4e8 0%,#ff3224 42%,rgba(196,0,0,.85) 75%,rgba(196,0,0,0) 100%);box-shadow:0 0 18px #ff2218,0 0 32px rgba(255,30,20,.9);animation:cfxDbCore .68s ease-in-out infinite}'+
        '@keyframes cfxDbPulse{0%{transform:scale(.84);opacity:.95}65%{transform:scale(1.22);opacity:.45}100%{transform:scale(.84);opacity:.95}}'+
        '@keyframes cfxDbCore{0%,100%{transform:scale(.92)}50%{transform:scale(1.26)}}'+
        '@keyframes cfxDbSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}'
      document.head.appendChild(st)
    }
    layer=document.getElementById('combat-fx-layer')
    if(!layer){
      layer=document.createElement('div')
      layer.id='combat-fx-layer'
      document.body.appendChild(layer)
    }
    deathblowEl=layer.querySelector('.cfx-deathblow')
    if(!deathblowEl){
      deathblowEl=document.createElement('div')
      deathblowEl.className='cfx-deathblow'
      deathblowEl.innerHTML='<div class="cfx-db-outer"></div><div class="cfx-db-inner"></div><div class="cfx-db-core"></div>'
      layer.appendChild(deathblowEl)
    }
  }

  function disposeGhost(g){
    if(scene&&g.group)scene.remove(g.group)
    for(let i=0;i<g.ownedGeos.length;i++)g.ownedGeos[i].dispose()
    if(g.mat)g.mat.dispose()
  }

  function clearAll(){
    if(scene){
      fadeCracks(3)
      for(let i=0;i<sparks.length;i++)scene.remove(sparks[i].m)
      for(let i=0;i<flares.length;i++){
        scene.remove(flares[i].group)
        for(let j=0;j<flares[i].mats.length;j++)flares[i].mats[j].dispose()
      }
      for(let i=0;i<rings.length;i++){
        scene.remove(rings[i].m)
        rings[i].m.material.dispose()
      }
      for(let i=0;i<arcs.length;i++){
        scene.remove(arcs[i].m)
        arcs[i].m.material.dispose()
      }
      for(let i=0;i<cones.length;i++){
        scene.remove(cones[i].m)
        cones[i].m.material.dispose()
      }
      for(let i=0;i<dusts.length;i++){
        scene.remove(dusts[i].m)
        dusts[i].m.material.dispose()
      }
      for(let i=0;i<ghosts.length;i++)disposeGhost(ghosts[i])
    }
    sparks.length=0
    flares.length=0
    rings.length=0
    arcs.length=0
    cones.length=0
    dusts.length=0
    ghosts.length=0
    for(let i=0;i<floats.length;i++)floats[i].el.remove()
    floats.length=0
    for(let i=0;i<marks.length;i++)marks[i].el.remove()
    marks.length=0
    deathblowActive=false
    hitStopTimer=hitStopDuration=hitStopClock=hitDragTimer=slowMoTimer=0
    slowMoScale=1
    shakeTime=shakeIntensity=0
    if(hitVibrate)hitVibrate.set(0,0,0)
    fovCurrent=0
    fovStart=0
    fovTarget=0
    fovElapsed=0
    fovDuration=0
    if(deathblowEl)deathblowEl.style.display='none'
  }

  function init(sc,cam){
    clearAll()
    scene=sc||null
    camera=cam||null
    ensureThreeHelpers()
    ensureDOM()
    if(!deathblowPos&&window.THREE)deathblowPos=new window.THREE.Vector3()
  }

  function copyPos(src,dst){
    if(!src)return false
    dst.set(Number(src.x)||0,Number(src.y)||0,Number(src.z)||0)
    return true
  }

  function spawnCrossFlare(pos,mainColor,coreColor,size,life,extraCross,spinSpeed){
    if(!scene||!ensureThreeHelpers())return
    const T=window.THREE
    const g=new T.Group()
    g.position.copy(pos)
    g.userData.isVfx=true
    const mats=[]
    const mMain=new T.MeshBasicMaterial({
      color:mainColor,
      transparent:true,
      opacity:1,
      depthWrite:false,
      blending:T.AdditiveBlending,
      side:T.DoubleSide
    })
    const mCore=new T.MeshBasicMaterial({
      color:coreColor,
      transparent:true,
      opacity:1,
      depthWrite:false,
      blending:T.NormalBlending,
      side:T.DoubleSide
    })
    mats.push(mMain,mCore)
    const beams=[]
    const angles=extraCross?[.28,-1.28,.78,-.78]:[.32,-1.24]
    for(let i=0;i<angles.length;i++){
      const mesh=new T.Mesh(diamondGeo,i<2?mMain:mCore)
      mesh.rotation.z=angles[i]
      const lenScale=i<2?size:size*.62
      const widScale=i<2?size*.14:size*.09
      mesh.scale.set(widScale,lenScale,1)
      mesh.userData.isVfx=true
      g.add(mesh)
      beams.push({mesh:mesh,len:lenScale,wid:widScale,baseAngle:angles[i]})
    }
    const core=new T.Mesh(diamondGeo,mCore)
    core.scale.set(size*.36,size*.36,1)
    core.userData.isVfx=true
    g.add(core)
    if(camera)g.quaternion.copy(camera.quaternion)
    scene.add(g)
    flares.push({
      group:g,
      mats:mats,
      beams:beams,
      core:core,
      coreSize:size*.36,
      age:0,
      life:life,
      spin:spinSpeed||0
    })
  }

  function bladeGlint(worldPos,color,scale){
    if(!scene||!ensureThreeHelpers()||!worldPos)return
    const T=window.THREE
    const p=new T.Vector3()
    copyPos(worldPos,p)
    const sc=Math.max(.35,Number(scale)||1)
    const col=color!=null?color:0xfff0b0
    const g=new T.Group()
    g.position.copy(p)
    g.userData.isVfx=true
    const mOuter=new T.MeshBasicMaterial({
      color:col,
      transparent:true,
      opacity:.96,
      depthWrite:false,
      blending:T.AdditiveBlending,
      side:T.DoubleSide
    })
    const mMid=new T.MeshBasicMaterial({
      color:col,
      transparent:true,
      opacity:.92,
      depthWrite:false,
      blending:T.NormalBlending,
      side:T.DoubleSide
    })
    const mCore=new T.MeshBasicMaterial({
      color:0xfffef2,
      transparent:true,
      opacity:1,
      depthWrite:false,
      blending:T.NormalBlending,
      side:T.DoubleSide
    })
    const defs=[
      [Math.PI*.5,2.25*sc,.1*sc,mOuter],
      [Math.PI*.5,1.55*sc,.055*sc,mCore],
      [0,1.32*sc,.085*sc,mOuter],
      [0,.92*sc,.045*sc,mCore],
      [.785,.78*sc,.055*sc,mMid],
      [-.785,.78*sc,.055*sc,mMid]
    ]
    const beams=[]
    for(let i=0;i<defs.length;i++){
      const d=defs[i]
      const mesh=new T.Mesh(diamondGeo,d[3])
      mesh.rotation.z=d[0]
      mesh.scale.set(d[2],d[1],1)
      mesh.userData.isVfx=true
      g.add(mesh)
      beams.push({mesh:mesh,len:d[1],wid:d[2],baseAngle:d[0]})
    }
    const core=new T.Mesh(diamondGeo,mCore)
    core.scale.set(.34*sc,.34*sc,1)
    core.userData.isVfx=true
    g.add(core)
    if(camera)g.quaternion.copy(camera.quaternion)
    scene.add(g)
    flares.push({
      group:g,
      mats:[mOuter,mMid,mCore],
      beams:beams,
      core:core,
      coreSize:.34*sc,
      age:0,
      life:.24,
      spin:.95
    })
    spawnBillboardRing(p,.82*sc,col,.2)
  }

  function createSlashMesh(radius,width,sweep,dir,color,secondaryColor,life){
    const T=window.THREE
    if(arcs.length>=MAX_ARCS){
      const old=arcs.shift()
      scene.remove(old.m)
      old.m.material.dispose()
    }
    const r=Math.max(.4,Number(radius)||2.0)
    const w=Math.max(.14,Number(width)||r*.34)
    const sw=Math.max(1.2,Math.min(3.5,Number(sweep)||2.85))
    const dur=Math.max(.08,Number(life)||.22)
    const c1=new T.Color(color!=null?color:0x7ceeff)
    const c2=secondaryColor!=null?new T.Color(secondaryColor):c1.clone().multiplyScalar(.3)
    const mat=new T.ShaderMaterial({
      uniforms:{
        uRadius:{value:r},
        uWidth:{value:w},
        uSweep:{value:sw},
        uProgress:{value:0},
        uDir:{value:dir},
        uColor:{value:c1},
        uSecondary:{value:c2}
      },
      vertexShader:SLASH_VS,
      fragmentShader:SLASH_FS,
      transparent:true,
      depthWrite:false,
      side:T.DoubleSide,
      blending:T.NormalBlending
    })
    const m=new T.Mesh(slashArcGeo,mat)
    m.frustumCulled=false
    m.renderOrder=6
    m.userData.isVfx=true
    scene.add(m)
    arcs.push({
      m:m,
      age:0,
      life:dur
    })
    return m
  }

  function slashArc(originPos,yaw,pitch,roll,radius,color,secondaryColor,life,width){
    if(!scene||!ensureThreeHelpers()||!originPos)return
    const dir=(Number(roll)||0)<0?-1:1
    const m=createSlashMesh(radius,width,2.85,dir,color,secondaryColor,life)
    copyPos(originPos,m.position)
    m.rotation.order='YXZ'
    m.rotation.set(Number(pitch)||0,Number(yaw)||0,Number(roll)||0)
  }

  function slashArcFromPoints(pivotPos,startTip,midTip,endTip,color,secondaryColor,life,width){
    if(!scene||!ensureThreeHelpers()||!pivotPos||!startTip||!endTip)return
    const T=window.THREE
    const pv=new T.Vector3()
    copyPos(pivotPos,pv)
    copyPos(startTip,tmpA)
    tmpA.sub(pv)
    if(midTip){
      copyPos(midTip,tmpB)
      tmpB.sub(pv)
    }else{
      tmpB.copy(tmpA)
    }
    copyPos(endTip,tmpC)
    tmpC.sub(pv)

    const l0=tmpA.length()
    const l1=tmpB.length()
    const l2=tmpC.length()
    let sumR=0,cntR=0
    if(l0>.12){sumR+=l0;cntR++}
    if(l1>.12){sumR+=l1;cntR++}
    if(l2>.12){sumR+=l2;cntR++}
    const radius=Math.max(.85,Math.min(4.4,(cntR?sumR/cntR:1.85)*1.06))

    if(l0>.05)tmpA.divideScalar(l0)
    else tmpA.set(-1,0,0)
    if(l2>.05)tmpC.divideScalar(l2)
    else tmpC.set(1,0,0)
    if(l1>.05){
      tmpB.divideScalar(l1)
    }else{
      tmpB.copy(tmpA).add(tmpC)
      if(tmpB.lengthSq()<1e-5)tmpB.set(0,0,1)
      else tmpB.normalize()
    }

    tmpY.crossVectors(tmpA,tmpB)
    tmpX.crossVectors(tmpB,tmpC)
    tmpY.add(tmpX)
    if(tmpY.lengthSq()<1e-5){
      tmpY.crossVectors(tmpA,tmpC)
    }
    if(tmpY.lengthSq()<1e-5){
      tmpY.crossVectors(tmpB,upAxis)
      if(tmpY.lengthSq()<1e-5)tmpY.set(0,1,0)
    }
    tmpY.normalize()

    const dotMid=tmpB.dot(tmpY)
    tmpZ.copy(tmpB).addScaledVector(tmpY,-dotMid)
    if(tmpZ.lengthSq()<1e-5){
      tmpZ.copy(tmpA).add(tmpC)
      tmpZ.addScaledVector(tmpY,-tmpZ.dot(tmpY))
    }
    if(tmpZ.lengthSq()<1e-5){
      tmpZ.set(0,0,1)
      if(Math.abs(tmpY.z)>.9)tmpZ.set(1,0,0)
      tmpZ.addScaledVector(tmpY,-tmpZ.dot(tmpY))
    }
    tmpZ.normalize()
    tmpX.crossVectors(tmpY,tmpZ).normalize()

    const ang0=Math.atan2(tmpA.dot(tmpX),tmpA.dot(tmpZ))
    const ang2=Math.atan2(tmpC.dot(tmpX),tmpC.dot(tmpZ))
    const span=Math.max(1.85,Math.min(3.15,Math.abs(ang2-ang0)*1.38))
    const sweepDir=ang2>=ang0?1:-1

    const m=createSlashMesh(radius,width||radius*.32,span,sweepDir,color,secondaryColor,life||.21)
    m.position.copy(pv)
    basisMat.makeBasis(tmpX,tmpY,tmpZ)
    m.quaternion.setFromRotationMatrix(basisMat)
  }

  function fistBurst(worldPos,forwardDir,heavy,color){
    if(!scene||!ensureThreeHelpers()||!worldPos)return
    const T=window.THREE
    const p=new T.Vector3()
    copyPos(worldPos,p)
    const dir=new T.Vector3(0,0,1)
    if(forwardDir){
      copyPos(forwardDir,dir)
      if(dir.lengthSq()<1e-5)dir.set(0,0,1)
      else dir.normalize()
    }
    const hv=Boolean(heavy)
    const mainCol=new T.Color(color!=null?color:(hv?0xffe08a:0x8ef5ff))
    const mainHex=mainCol.getHex()
    const lightHex=mainCol.clone().lerp(new T.Color(0xffffff),.62).getHex()

    if(cones.length>=MAX_CONES){
      const old=cones.shift()
      scene.remove(old.m)
      old.m.material.dispose()
    }
    const coneMat=new T.ShaderMaterial({
      uniforms:{
        uProgress:{value:0},
        uColor:{value:mainCol}
      },
      vertexShader:FIST_CONE_VS,
      fragmentShader:FIST_CONE_FS,
      transparent:true,
      depthWrite:false,
      side:T.DoubleSide,
      blending:T.AdditiveBlending
    })
    const cone=new T.Mesh(fistConeGeo,coneMat)
    cone.position.copy(p)
    cone.quaternion.setFromUnitVectors(upAxis,dir)
    const baseRad=hv?.95:.65
    const baseLen=hv?1.85:1.25
    cone.scale.set(baseRad*.5,baseLen*.45,baseRad*.5)
    cone.userData.isVfx=true
    scene.add(cone)
    cones.push({
      m:cone,
      dir:dir.clone(),
      age:0,
      life:hv?.24:.18,
      maxRad:baseRad,
      maxLen:baseLen,
      speed:hv?2.4:1.7
    })

    const rMat1=new T.MeshBasicMaterial({
      color:mainHex,
      transparent:true,
      opacity:.92,
      depthWrite:false,
      blending:T.AdditiveBlending,
      side:T.DoubleSide
    })
    const r1=new T.Mesh(ringGeo,rMat1)
    r1.position.copy(p).addScaledVector(dir,.08)
    r1.quaternion.setFromUnitVectors(fwdAxis,dir)
    r1.scale.setScalar(.14)
    r1.userData.isVfx=true
    scene.add(r1)
    rings.push({
      m:r1,
      radius:hv?1.36:.88,
      speed:hv?4.4:5.4,
      age:0,
      billboard:false,
      baseOpacity:.92,
      drift:dir.clone().multiplyScalar(hv?2.6:1.9)
    })

    const rMat2=new T.MeshBasicMaterial({
      color:0xfff6d8,
      transparent:true,
      opacity:.88,
      depthWrite:false,
      blending:T.AdditiveBlending,
      side:T.DoubleSide
    })
    const r2=new T.Mesh(ringGeo,rMat2)
    r2.position.copy(p).addScaledVector(dir,hv?.34:.22)
    r2.quaternion.setFromUnitVectors(fwdAxis,dir)
    r2.scale.setScalar(.1)
    r2.userData.isVfx=true
    scene.add(r2)
    rings.push({
      m:r2,
      radius:hv?1.02:.62,
      speed:hv?5.6:6.6,
      age:0,
      billboard:false,
      baseOpacity:.88,
      drift:dir.clone().multiplyScalar(hv?3.8:2.8)
    })

    spawnCrossFlare(p,mainHex,0xfffdf2,hv?1.15:.75,hv?.16:.12,false,.4)

    const n=hv?14:9
    const palette=[0xfff8dc,lightHex,mainHex]
    for(let i=0;i<n;i++){
      if(sparks.length>=MAX_SPARKS){
        const old=sparks.shift()
        scene.remove(old.m)
      }
      const m=new T.Mesh(sparkGeo,getSparkMat(palette[i%palette.length],true))
      m.position.copy(p)
      const spread=hv?.62:.48
      const vel=new T.Vector3(
        dir.x+(Math.random()-.5)*spread*2,
        dir.y+(Math.random()-.42)*spread*1.8,
        dir.z+(Math.random()-.5)*spread*2
      ).normalize().multiplyScalar((hv?6.4:4.6)+Math.random()*5.2)
      tmpDir.copy(vel).normalize()
      m.quaternion.setFromUnitVectors(upAxis,tmpDir)
      const th=hv?.024:.018
      const ln=hv?.26:.18
      m.scale.set(th,ln,th)
      m.userData.isVfx=true
      scene.add(m)
      sparks.push({
        m:m,
        vel:vel,
        age:0,
        life:(hv?.22:.16)+Math.random()*.12,
        thick:th,
        len:ln,
        gravity:5.5,
        drag:3.4,
        swirl:0
      })
    }
  }

  function footDust(worldPos,dir,intensity){
    if(!scene||!ensureThreeHelpers()||!worldPos)return
    const T=window.THREE
    const p=new T.Vector3()
    copyPos(worldPos,p)
    const inten=Math.max(.35,Math.min(2.2,Number(intensity)||1))
    const back=new T.Vector3(0,0,0)
    if(dir){
      copyPos(dir,back)
      back.y=0
      if(back.lengthSq()>1e-4)back.normalize().negate()
      else back.set(0,0,0)
    }
    const count=Math.max(5,Math.min(12,Math.round(4.5+inten*4.2)))
    const palette=[0xe6d4b5,0xd6be96,0xf0e3ca,0xcbb38b]

    for(let i=0;i<count;i++){
      if(dusts.length>=MAX_DUSTS){
        const old=dusts.shift()
        scene.remove(old.m)
        old.m.material.dispose()
      }
      const hex=palette[i%palette.length]
      const baseOp=.38+Math.random()*.18
      const mat=new T.MeshBasicMaterial({
        color:hex,
        transparent:true,
        opacity:baseOp,
        depthWrite:false,
        blending:T.NormalBlending
      })
      const m=new T.Mesh(dustGeo,mat)
      const ang=Math.random()*Math.PI*2
      const rad=.08+Math.random()*.28*inten
      m.position.set(
        p.x+Math.cos(ang)*rad,
        p.y+.06+Math.random()*.2,
        p.z+Math.sin(ang)*rad
      )
      const sideSpd=(.65+Math.random()*1.45)*inten
      const backSpd=(1.1+Math.random()*1.7)*inten
      const vel=new T.Vector3(
        Math.cos(ang)*sideSpd+back.x*backSpd,
        .48+Math.random()*.92*inten,
        Math.sin(ang)*sideSpd+back.z*backSpd
      )
      const startSc=(.085+Math.random()*.075)*Math.min(1.45,inten)
      m.scale.setScalar(startSc)
      m.rotation.set(Math.random()*6.28,Math.random()*6.28,Math.random()*6.28)
      m.userData.isVfx=true
      scene.add(m)
      dusts.push({
        m:m,
        vel:vel,
        age:0,
        life:.38+Math.random()*.34,
        startSc:startSc,
        endSc:startSc*(2.3+Math.random()*1.1),
        baseOp:baseOp,
        spin:(Math.random()-.5)*3.4
      })
    }

    if(inten>=.9){
      const dMat=new T.MeshBasicMaterial({
        color:0xe2cfa9,
        transparent:true,
        opacity:.42,
        depthWrite:false,
        blending:T.NormalBlending,
        side:T.DoubleSide
      })
      const rm=new T.Mesh(ringGeo,dMat)
      rm.position.set(p.x,p.y+.06,p.z)
      rm.rotation.x=-Math.PI/2
      rm.scale.setScalar(.15)
      rm.userData.isVfx=true
      scene.add(rm)
      rings.push({
        m:rm,
        radius:.88*inten,
        speed:3.1,
        age:0,
        billboard:false,
        baseOpacity:.42,
        drift:null
      })
    }
  }

  function spawnBillboardRing(pos,radius,color,life){
    if(!scene||!ensureThreeHelpers())return
    const T=window.THREE
    const mat=new T.MeshBasicMaterial({
      color:color,
      transparent:true,
      opacity:.95,
      depthWrite:false,
      blending:T.AdditiveBlending,
      side:T.DoubleSide
    })
    const m=new T.Mesh(ringGeo,mat)
    m.position.copy(pos)
    m.scale.setScalar(.12)
    m.userData.isVfx=true
    if(camera)m.quaternion.copy(camera.quaternion)
    scene.add(m)
    rings.push({
      m:m,
      radius:radius,
      speed:1/Math.max(.05,life),
      age:0,
      billboard:true,
      baseOpacity:.95,
      drift:null
    })
  }

  function spawnSparks(worldPos,tier,count){
    if(!scene||!ensureThreeHelpers()||!worldPos)return
    const T=window.THREE
    const p=new T.Vector3()
    copyPos(worldPos,p)
    const kind=tier||'hit'
    let palette=[0xfff2b8,0xffffff,0x7ceeff]
    let n=count||14
    let spdMin=3.2,spdMax=7.5
    let lifeMin=.16,lifeMax=.34
    let thick=.022,len=.22
    let gravity=11
    let additive=true

    if(kind==='deflect'){
      palette=[0xfff7d6,0xffc94a,0xff8b24,0xffffff]
      n=count||28
      spdMin=5.2
      spdMax=12.5
      lifeMin=.22
      lifeMax=.48
      thick=.028
      len=.34
      gravity=12.5
      spawnCrossFlare(p,0xffb336,0xfffbe6,2.25,.22,true,.55)
      spawnBillboardRing(p,1.42,0xffe48a,.19)
    }else if(kind==='guard'){
      palette=[0xff9d3a,0xff6a1c,0xffd180]
      n=count||14
      spdMin=3.0
      spdMax=6.8
      lifeMin=.14
      lifeMax=.28
      thick=.02
      len=.18
      gravity=14
      spawnCrossFlare(p,0xff7f24,0xffd699,.88,.12,false,0)
    }else if(kind==='break'){
      palette=[0xff2f28,0xffb830,0xffe89e,0xff5a1f]
      n=count||34
      spdMin=4.8
      spdMax=12.0
      lifeMin=.28
      lifeMax=.62
      thick=.034
      len=.38
      gravity=10.5
      spawnCrossFlare(p,0xff3b22,0xffea9a,2.6,.28,true,.65)
      spawnBillboardRing(p,1.95,0xff5228,.26)
      ring(p,2.8,0xff4824,3.1)
    }else if(kind==='execute'){
      palette=[0xff1f24,0xffc83c,0xff5030,0xfff0b8]
      n=count||21
      additive=false
      spdMin=3.5
      spdMax=8.2
      lifeMin=.2
      lifeMax=.52
      thick=.024
      len=.24
      gravity=9.5
      spawnCrossFlare(p,0xff5021,0xffdf95,1.16,.16,true,.3)
      spawnBillboardRing(p,1.1,0xff5726,.2)
    }else{
      spawnCrossFlare(p,0xffe89e,0xffffff,.95,.12,false,0)
    }

    for(let i=0;i<n;i++){
      if(sparks.length>=MAX_SPARKS){
        const old=sparks.shift()
        scene.remove(old.m)
      }
      const hex=palette[i%palette.length]
      const m=new T.Mesh(sparkGeo,getSparkMat(hex,additive))
      m.position.copy(p)
      const theta=Math.random()*Math.PI*2
      const elev=(Math.random()-.22)*1.35
      const spd=spdMin+Math.random()*(spdMax-spdMin)
      const vel=new T.Vector3(
        Math.cos(theta)*Math.cos(elev)*spd,
        Math.sin(elev)*spd+.9+Math.random()*1.6,
        Math.sin(theta)*Math.cos(elev)*spd
      )
      tmpDir.copy(vel).normalize()
      m.quaternion.setFromUnitVectors(upAxis,tmpDir)
      const sc=.72+Math.random()*.65
      m.scale.set(thick*sc,len*sc,thick*sc)
      m.userData.isVfx=true
      scene.add(m)
      sparks.push({
        m:m,
        vel:vel,
        age:0,
        life:lifeMin+Math.random()*(lifeMax-lifeMin),
        thick:thick*sc,
        len:len*sc,
        gravity:gravity,
        drag:2.2,
        swirl:0
      })
    }
  }

  function dissolveBurst(worldPos,color,count){
    if(!scene||!ensureThreeHelpers()||!worldPos)return
    const T=window.THREE
    const p=new T.Vector3()
    copyPos(worldPos,p)
    const cMain=new T.Color(color!=null?color:0x62f2ff)
    const hexMain=cMain.getHex()
    const hexLight=cMain.clone().lerp(new T.Color(0xffffff),.55).getHex()
    const hexAsh=cMain.clone().multiplyScalar(.38).getHex()
    const palette=[hexMain,hexLight,hexAsh,hexMain]
    const n=Math.max(8,Number(count)||24)

    ring(p,2.1,hexMain,1.8)
    spawnCrossFlare(p,hexMain,hexLight,1.45,.26,false,.45)

    for(let i=0;i<n;i++){
      if(sparks.length>=MAX_SPARKS){
        const old=sparks.shift()
        scene.remove(old.m)
      }
      const isMist=i%3===2
      const hex=palette[i%palette.length]
      const m=new T.Mesh(sparkGeo,getSparkMat(hex,!isMist))
      const a=Math.random()*Math.PI*2
      const rad=Math.random()*.62
      m.position.set(
        p.x+Math.cos(a)*rad,
        p.y+(Math.random()-.35)*1.15,
        p.z+Math.sin(a)*rad
      )
      const outSpd=.45+Math.random()*1.45
      const vel=new T.Vector3(
        Math.cos(a)*outSpd,
        1.15+Math.random()*2.35,
        Math.sin(a)*outSpd
      )
      const sc=isMist?(.07+Math.random()*.07):(.032+Math.random()*.038)
      const ln=isMist?sc*1.35:sc*3.4
      m.scale.set(sc,ln,sc)
      m.userData.isVfx=true
      scene.add(m)
      sparks.push({
        m:m,
        vel:vel,
        age:0,
        life:.62+Math.random()*.68,
        thick:sc,
        len:ln,
        gravity:-1.15,
        drag:1.35,
        swirl:(Math.random()<.5?-1:1)*(1.4+Math.random()*1.8)
      })
    }
  }

  const cracks=[]
  function crack(pos,radius){
    const T=window.THREE
    const vertices=[]
    const count=radius>2?11:7
    const segment=(x,z,u,v,width)=>{
      const scale=width/Math.max(.001,Math.hypot(x-u,z-v))
      const a=(v-z)*scale,b=(x-u)*scale
      const point=(cx,cz)=>vertices.push(cx,height(cx,cz)+.032,cz)
      point(x-a,z-b)
      point(x+a,z+b)
      point(u+a*.67,v+b*.67)
      point(u+a*.67,v+b*.67)
      point(u-a*.67,v-b*.67)
      point(x-a,z-b)
    }
    for(let i=0;i<count;i++){
      const heading=(i+Math.random()*.65)*Math.PI*2/count
      const size=radius*(.55+.45*Math.random())
      let x=pos.x,z=pos.z
      for(let j=0;j<6;j++){
        const angle=heading+(Math.random()-.5)*1.15
        const length=size*(.13+Math.random()*.08)
        const u=x+Math.cos(angle)*length,v=z+Math.sin(angle)*length
        if(field(u,v)<.42)break
        const width=(.018+radius*.012)*(1-j*.143)
        segment(x,z,u,v,width)
        if(j===2||j===4){
          const branch=angle+(Math.random()>.5?.85:-.85)
          segment(u,v,u+length*Math.cos(branch),v+length*Math.sin(branch),width*.45)
        }
        x=u
        z=v
      }
    }
    if(!vertices.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    const mat=new T.MeshBasicMaterial({color:0x462e2b,side:T.DoubleSide,transparent:true,opacity:.75,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
    const m=new T.Mesh(geo,mat)
    m.userData.isVfx=true
    scene.add(m)
    cracks.push({m,age:0})
  }

  function fadeCracks(dt){
    for(let i=cracks.length-1;i>=0;i--){
      const c=cracks[i]
      c.age+=dt
      c.m.material.opacity=.75*(1-THREE.MathUtils.smoothstep(c.age,.65,2.4))
      if(c.age<2.4)continue
      scene.remove(c.m)
      c.m.geometry.dispose()
      c.m.material.dispose()
      cracks.splice(i,1)
    }
  }

  function ring(worldPos,radius,color,speed){
    if(!scene||!ensureThreeHelpers()||!worldPos)return
    const T=window.THREE
    const mat=new T.MeshBasicMaterial({
      color:color!=null?color:0xffe48a,
      transparent:true,
      opacity:.88,
      depthWrite:false,
      blending:T.AdditiveBlending,
      side:T.DoubleSide
    })
    const m=new T.Mesh(ringGeo,mat)
    copyPos(worldPos,m.position)
    m.position.y+=.1
    m.rotation.x=-Math.PI/2
    m.scale.setScalar(.15)
    m.userData.isVfx=true
    scene.add(m)
    rings.push({
      m:m,
      radius:radius||2.2,
      speed:speed||2.8,
      age:0,
      billboard:false,
      baseOpacity:.88,
      drift:null
    })
  }

  function bakeSkinnedMesh(mesh,mat){
    const T=window.THREE
    const geo=mesh.geometry
    const skel=mesh.skeleton
    if(!geo||!geo.attributes||!geo.attributes.position)return null
    const posAttr=geo.attributes.position
    const count=posAttr.count
    if(!skel||!skel.bones||!skel.bones.length||!geo.attributes.skinIndex||!geo.attributes.skinWeight){
      const fallback=new T.Mesh(geo,mat)
      fallback.matrixAutoUpdate=false
      fallback.matrix.copy(mesh.matrixWorld)
      return {mesh:fallback,ownsGeo:false}
    }
    const bones=skel.bones
    const invs=skel.boneInverses
    const bLen=bones.length
    while(boneMatPool.length<bLen)boneMatPool.push(new T.Matrix4())
    for(let b=0;b<bLen;b++){
      boneMatPool[b].multiplyMatrices(bones[b].matrixWorld,invs[b])
    }
    worldFromBind.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse)
    const bm=mesh.bindMatrix.elements
    const wb=worldFromBind.elements
    const skinIdx=geo.attributes.skinIndex
    const skinWgt=geo.attributes.skinWeight
    const out=new Float32Array(count*3)

    for(let i=0;i<count;i++){
      const lx=posAttr.getX(i),ly=posAttr.getY(i),lz=posAttr.getZ(i)
      const bx=bm[0]*lx+bm[4]*ly+bm[8]*lz+bm[12]
      const by=bm[1]*lx+bm[5]*ly+bm[9]*lz+bm[13]
      const bz=bm[2]*lx+bm[6]*ly+bm[10]*lz+bm[14]

      let sx=0,sy=0,sz=0
      const w0=skinWgt.getX(i)
      if(w0!==0){
        const bm0=boneMatPool[skinIdx.getX(i)]
        if(bm0){
          const e=bm0.elements
          sx+=(e[0]*bx+e[4]*by+e[8]*bz+e[12])*w0
          sy+=(e[1]*bx+e[5]*by+e[9]*bz+e[13])*w0
          sz+=(e[2]*bx+e[6]*by+e[10]*bz+e[14])*w0
        }
      }
      const w1=skinWgt.getY(i)
      if(w1!==0){
        const bm1=boneMatPool[skinIdx.getY(i)]
        if(bm1){
          const e=bm1.elements
          sx+=(e[0]*bx+e[4]*by+e[8]*bz+e[12])*w1
          sy+=(e[1]*bx+e[5]*by+e[9]*bz+e[13])*w1
          sz+=(e[2]*bx+e[6]*by+e[10]*bz+e[14])*w1
        }
      }
      const w2=skinWgt.getZ(i)
      if(w2!==0){
        const bm2=boneMatPool[skinIdx.getZ(i)]
        if(bm2){
          const e=bm2.elements
          sx+=(e[0]*bx+e[4]*by+e[8]*bz+e[12])*w2
          sy+=(e[1]*bx+e[5]*by+e[9]*bz+e[13])*w2
          sz+=(e[2]*bx+e[6]*by+e[10]*bz+e[14])*w2
        }
      }
      const w3=skinWgt.getW(i)
      if(w3!==0){
        const bm3=boneMatPool[skinIdx.getW(i)]
        if(bm3){
          const e=bm3.elements
          sx+=(e[0]*bx+e[4]*by+e[8]*bz+e[12])*w3
          sy+=(e[1]*bx+e[5]*by+e[9]*bz+e[13])*w3
          sz+=(e[2]*bx+e[6]*by+e[10]*bz+e[14])*w3
        }
      }

      const o=i*3
      out[o]=wb[0]*sx+wb[4]*sy+wb[8]*sz+wb[12]
      out[o+1]=wb[1]*sx+wb[5]*sy+wb[9]*sz+wb[13]
      out[o+2]=wb[2]*sx+wb[6]*sy+wb[10]*sz+wb[14]
    }

    const baked=new T.BufferGeometry()
    baked.setAttribute('position',new T.BufferAttribute(out,3))
    if(geo.index){
      const arr=geo.index.array
      const copy=new arr.constructor(arr)
      baked.setIndex(new T.BufferAttribute(copy,1))
    }
    const ghostMesh=new T.Mesh(baked,mat)
    ghostMesh.frustumCulled=false
    ghostMesh.userData.isVfx=true
    return {mesh:ghostMesh,ownsGeo:true,geo:baked}
  }

  function afterimage(rootObj,color,life){
    if(!scene||!rootObj||!ensureThreeHelpers())return
    const T=window.THREE
    if(ghosts.length>=MAX_GHOSTS){
      disposeGhost(ghosts.shift())
    }
    rootObj.updateMatrixWorld(true)
    const baseOpacity=.46
    const mat=new T.MeshBasicMaterial({
      color:color!=null?color:0x66efff,
      transparent:true,
      opacity:baseOpacity,
      depthWrite:false,
      side:T.FrontSide
    })
    const grp=new T.Group()
    grp.userData.isVfx=true
    const ownedGeos=[]

    function walk(node){
      if(!node||!node.visible)return
      if(node.userData&&(node.userData.isVfx||node.userData.noAfterimage))return
      if(node.isSkinnedMesh){
        const res=bakeSkinnedMesh(node,mat)
        if(res){
          grp.add(res.mesh)
          if(res.ownsGeo&&res.geo)ownedGeos.push(res.geo)
        }
      }else if(node.isMesh&&node.geometry){
        const clone=new T.Mesh(node.geometry,mat)
        clone.matrixAutoUpdate=false
        clone.matrix.copy(node.matrixWorld)
        clone.userData.isVfx=true
        grp.add(clone)
      }
      const children=node.children
      for(let i=0;i<children.length;i++)walk(children[i])
    }

    walk(rootObj)
    if(!grp.children.length){
      mat.dispose()
      return
    }
    scene.add(grp)
    ghosts.push({
      group:grp,
      mat:mat,
      ownedGeos:ownedGeos,
      age:0,
      life:life||.34,
      baseOpacity:baseOpacity
    })
  }

  function shake(intensity,duration){
    const mag=Math.max(0,Number(intensity)||0)
    const dur=Math.max(.02,Number(duration)||.16)
    if(mag>=shakeIntensity||shakeTime<=0){
      shakeIntensity=mag
      shakeDuration=dur
      shakeTime=dur
    }else{
      shakeTime=Math.max(shakeTime,dur*.7)
      shakeDuration=Math.max(shakeDuration,shakeTime)
    }
  }

  function getShakeOffset(){
    ensureThreeHelpers()
    return shakeOffset
  }

  function fovKick(deltaFov,duration){
    const d=Math.max(-12,Math.min(12,Number(deltaFov)||0))
    const dur=Math.max(.06,Number(duration)||.2)
    fovStart=fovCurrent
    fovTarget=d
    fovElapsed=0
    fovDuration=dur
  }

  function getFovOffset(){
    return fovCurrent
  }

  function slowMo(scale,duration){
    const sc=Math.max(.05,Math.min(1,Number(scale)||.35))
    const dur=Math.max(0,Number(duration)||0)
    if(dur<=0)return
    if(slowMoTimer<=0||sc<slowMoScale)slowMoScale=sc
    slowMoTimer=Math.max(slowMoTimer,dur)
  }

  function hitStop(duration){
    const dur=Math.max(0,Math.min(.35,Number(duration)||0))
    if(dur<=0)return
    ensureThreeHelpers()
    if(dur>=hitStopTimer){
      hitStopTimer=dur
      hitStopDuration=dur
    }
    hitStopClock=.008
    if(hitVibrate){
      hitVibrate.set(
        Math.sin(hitStopClock*138)*.028,
        Math.cos(hitStopClock*112)*.01,
        Math.sin(hitStopClock*164+1.1)*.024
      )
    }
  }

  function getHitVibrate(out){
    ensureThreeHelpers()
    if(out){
      if(typeof out.copy==='function'&&hitVibrate)return out.copy(hitVibrate)
      out.x=hitVibrate?hitVibrate.x:0
      out.y=hitVibrate?hitVibrate.y:0
      out.z=hitVibrate?hitVibrate.z:0
      return out
    }
    return hitVibrate
  }

  function getTimeScale(){
    if(hitStopTimer>0)return 0
    const dragScale=hitDragTimer>0?(.48+.52*(1-hitDragTimer/hitDragDuration)):1
    if(slowMoTimer>0)return Math.min(slowMoScale,dragScale)
    if(hitDragTimer>0)return dragScale
    return 1
  }

  function projectToScreen(pos){
    if(!camera||!tmpVec)return null
    tmpVec.copy(pos)
    tmpVec.project(camera)
    if(tmpVec.z<-1||tmpVec.z>1)return null
    const w=window.innerWidth||1
    const h=window.innerHeight||1
    return {
      x:(tmpVec.x*.5+.5)*w,
      y:(-tmpVec.y*.5+.5)*h
    }
  }

  function floatText(worldPos,text,color,big){
    if(!worldPos||text==null)return
    ensureThreeHelpers()
    ensureDOM()
    if(!layer||!window.THREE)return
    if(floats.length>=MAX_FLOATS){
      const old=floats.shift()
      old.el.remove()
    }
    const el=document.createElement('div')
    el.className=big?'cfx-float big':'cfx-float'
    el.textContent=String(text)
    if(color)el.style.color=typeof color==='number'?'#'+color.toString(16).padStart(6,'0'):String(color)
    else el.style.color='#fff3c4'
    el.style.display='none'
    layer.appendChild(el)
    const p=new window.THREE.Vector3()
    copyPos(worldPos,p)
    p.x+=(Math.random()-.5)*.38
    p.z+=(Math.random()-.5)*.38
    floats.push({
      el:el,
      pos:p,
      age:0,
      life:big?.82:.62,
      rise:big?.98:.78,
      big:Boolean(big)
    })
  }

  function perilousMark(worldPos,label){
    if(!worldPos)return
    ensureThreeHelpers()
    ensureDOM()
    if(!layer||!window.THREE)return
    const el=document.createElement('div')
    el.className='cfx-perilous'
    const k=document.createElement('div')
    k.className='cfx-perilous-kanji'
    k.textContent='危'
    el.appendChild(k)
    if(label){
      const sub=document.createElement('div')
      sub.className='cfx-perilous-label'
      sub.textContent=String(label)
      el.appendChild(sub)
    }
    el.style.display='none'
    layer.appendChild(el)
    const p=new window.THREE.Vector3()
    copyPos(worldPos,p)
    marks.push({
      el:el,
      pos:p,
      age:0,
      life:.92
    })
  }

  function setDeathblowTarget(worldPosOrNull){
    ensureThreeHelpers()
    ensureDOM()
    if(!worldPosOrNull){
      deathblowActive=false
      if(deathblowEl)deathblowEl.style.display='none'
      return
    }
    if(!deathblowPos&&window.THREE)deathblowPos=new window.THREE.Vector3()
    if(deathblowPos){
      copyPos(worldPosOrNull,deathblowPos)
      deathblowActive=true
    }
  }

  function update(dt,realDt){
    ensureThreeHelpers()
    const rdt=realDt!=null&&realDt>0?realDt:(dt||0)
    const gdt=dt!=null?dt:rdt
    fadeCracks(gdt)
    const vdt=Math.max(gdt,rdt*.18)
    const adt=Math.max(gdt,rdt*.35)

    if(hitStopTimer>0){
      hitStopTimer=Math.max(0,hitStopTimer-rdt)
      hitStopClock+=rdt
      if(hitStopTimer<=0){
        hitStopDuration=0
        hitDragTimer=hitDragDuration
        if(hitVibrate)hitVibrate.set(0,0,0)
      }else if(hitVibrate){
        const ratio=hitStopDuration>0?hitStopTimer/hitStopDuration:0
        const amp=.028*Math.sqrt(Math.max(0,ratio))
        hitVibrate.set(
          Math.sin(hitStopClock*138)*amp,
          Math.cos(hitStopClock*112)*amp*.35,
          Math.sin(hitStopClock*164+1.1)*amp*.85
        )
      }
    }else{
      if(hitVibrate&&(hitVibrate.x!==0||hitVibrate.y!==0||hitVibrate.z!==0)){
        hitVibrate.set(0,0,0)
      }
      if(hitDragTimer>0){
        hitDragTimer=Math.max(0,hitDragTimer-rdt)
      }
    }
    if(slowMoTimer>0){
      slowMoTimer=Math.max(0,slowMoTimer-rdt)
      if(slowMoTimer<=0)slowMoScale=1
    }

    if(fovDuration>0&&fovElapsed<fovDuration){
      fovElapsed=Math.min(fovDuration,fovElapsed+rdt)
      const u=fovElapsed/fovDuration
      if(u<.2){
        const k=u/.2
        const ease=1-(1-k)*(1-k)
        fovCurrent=fovStart+(fovTarget-fovStart)*ease
      }else{
        const k=(u-.2)/.8
        fovCurrent=fovTarget*Math.pow(1-k,2.2)
      }
      if(fovElapsed>=fovDuration){
        fovCurrent=0
        fovDuration=0
      }
    }else if(fovCurrent!==0){
      fovCurrent=0
    }

    if(shakeOffset){
      if(shakeTime>0){
        shakeTime=Math.max(0,shakeTime-rdt)
        shakeClock+=rdt
        const ratio=shakeDuration>0?shakeTime/shakeDuration:0
        const amp=shakeIntensity*ratio*Math.sqrt(ratio)
        shakeOffset.set(
          (Math.sin(shakeClock*57.3)+.5*Math.cos(shakeClock*91.7))*amp*.67,
          (Math.cos(shakeClock*49.1)+.5*Math.sin(shakeClock*83.3))*amp*.67,
          (Math.sin(shakeClock*63.9+1.2))*amp*.45
        )
      }else{
        shakeOffset.set(0,0,0)
        shakeIntensity=0
      }
    }

    for(let i=sparks.length-1;i>=0;i--){
      const s=sparks[i]
      s.age+=vdt
      const u=s.age/s.life
      if(u>=1){
        if(scene)scene.remove(s.m)
        sparks.splice(i,1)
        continue
      }
      s.vel.y-=s.gravity*vdt
      if(s.swirl){
        const ang=s.swirl*vdt
        const c=Math.cos(ang),sn=Math.sin(ang)
        const vx=s.vel.x*c-s.vel.z*sn
        const vz=s.vel.x*sn+s.vel.z*c
        s.vel.x=vx
        s.vel.z=vz
      }
      const drag=Math.max(0,1-s.drag*vdt)
      s.vel.multiplyScalar(drag)
      s.m.position.addScaledVector(s.vel,vdt)
      const spd=s.vel.length()
      if(spd>.02){
        tmpDir.copy(s.vel).divideScalar(spd)
        s.m.quaternion.setFromUnitVectors(upAxis,tmpDir)
      }
      const fade=1-u
      const stretch=s.swirl?1:Math.min(1.6,.35+spd*.12)
      s.m.scale.set(s.thick*fade,s.len*fade*stretch,s.thick*fade)
    }

    for(let i=flares.length-1;i>=0;i--){
      const f=flares[i]
      f.age+=rdt
      const u=f.age/f.life
      if(u>=1){
        if(scene)scene.remove(f.group)
        for(let j=0;j<f.mats.length;j++)f.mats[j].dispose()
        flares.splice(i,1)
        continue
      }
      if(camera)f.group.quaternion.copy(camera.quaternion)
      const pop=u<.2?u/.2:1
      const fade=u<.2?1:Math.pow(1-(u-.2)/.8,1.5)
      const lenMul=.3+(.95*pop)+u*.22
      const widMul=pop*(1-u*.82)
      const rotOff=f.spin*u
      for(let j=0;j<f.beams.length;j++){
        const b=f.beams[j]
        b.mesh.rotation.z=b.baseAngle+rotOff
        b.mesh.scale.set(Math.max(.001,b.wid*widMul),b.len*lenMul,1)
      }
      const cSc=Math.max(.001,f.coreSize*pop*(1-u*.78))
      f.core.scale.set(cSc,cSc,1)
      for(let j=0;j<f.mats.length;j++)f.mats[j].opacity=fade
    }

    for(let i=arcs.length-1;i>=0;i--){
      const a=arcs[i]
      a.age+=adt
      const u=a.age/a.life
      if(u>=1){
        if(scene)scene.remove(a.m)
        a.m.material.dispose()
        arcs.splice(i,1)
        continue
      }
      a.m.material.uniforms.uProgress.value=u
    }

    for(let i=cones.length-1;i>=0;i--){
      const c=cones[i]
      c.age+=adt
      const u=c.age/c.life
      if(u>=1){
        if(scene)scene.remove(c.m)
        c.m.material.dispose()
        cones.splice(i,1)
        continue
      }
      const ease=1-Math.pow(1-u,2.4)
      const rad=c.maxRad*(.45+.85*ease)
      const len=c.maxLen*(.4+.8*ease)
      c.m.scale.set(rad,len,rad)
      c.m.position.addScaledVector(c.dir,c.speed*adt*(1-u*.6))
      c.m.material.uniforms.uProgress.value=u
    }

    for(let i=dusts.length-1;i>=0;i--){
      const d=dusts[i]
      d.age+=vdt
      const u=d.age/d.life
      if(u>=1){
        if(scene)scene.remove(d.m)
        d.m.material.dispose()
        dusts.splice(i,1)
        continue
      }
      d.vel.y-=1.65*vdt
      const drag=Math.max(0,1-3.1*vdt)
      d.vel.multiplyScalar(drag)
      d.m.position.addScaledVector(d.vel,vdt)
      d.m.rotation.y+=d.spin*vdt
      d.m.rotation.x+=d.spin*.6*vdt
      const ease=1-Math.pow(1-u,1.8)
      const sc=d.startSc+(d.endSc-d.startSc)*ease
      d.m.scale.setScalar(sc)
      d.m.material.opacity=d.baseOp*Math.pow(1-u,1.5)
    }

    for(let i=rings.length-1;i>=0;i--){
      const r=rings[i]
      r.age+=vdt*r.speed
      if(r.age>=1){
        if(scene)scene.remove(r.m)
        r.m.material.dispose()
        rings.splice(i,1)
        continue
      }
      if(r.billboard&&camera)r.m.quaternion.copy(camera.quaternion)
      if(r.drift)r.m.position.addScaledVector(r.drift,vdt*(1-r.age*.55))
      const ease=1-Math.pow(1-r.age,2.2)
      r.m.scale.setScalar(.12+ease*r.radius)
      r.m.material.opacity=r.baseOpacity*(1-r.age)*(1-r.age)
    }

    for(let i=ghosts.length-1;i>=0;i--){
      const g=ghosts[i]
      g.age+=gdt
      const u=g.age/g.life
      if(u>=1){
        disposeGhost(g)
        ghosts.splice(i,1)
        continue
      }
      g.mat.opacity=g.baseOpacity*Math.pow(1-u,1.65)
    }

    if(camera&&(floats.length||marks.length||deathblowActive)){
      camera.updateMatrixWorld()
    }

    for(let i=floats.length-1;i>=0;i--){
      const ft=floats[i]
      ft.age+=rdt
      const u=ft.age/ft.life
      if(u>=1){
        ft.el.remove()
        floats.splice(i,1)
        continue
      }
      ft.pos.y+=ft.rise*rdt*(1-u*.58)
      const pt=projectToScreen(ft.pos)
      if(!pt){
        ft.el.style.display='none'
        continue
      }
      const pop=u<.16?(.74+.42*(u/.16)):(u<.3?(1.16-.16*((u-.16)/.14)):1)
      const op=u<.56?1:1-(u-.56)/.44
      ft.el.style.display='block'
      ft.el.style.opacity=op.toFixed(3)
      ft.el.style.transform='translate3d('+pt.x.toFixed(1)+'px,'+pt.y.toFixed(1)+'px,0) translate(-50%,-50%) scale('+pop.toFixed(3)+')'
    }

    for(let i=marks.length-1;i>=0;i--){
      const mk=marks[i]
      mk.age+=rdt
      const u=mk.age/mk.life
      if(u>=1){
        mk.el.remove()
        marks.splice(i,1)
        continue
      }
      mk.pos.y+=.22*rdt
      const pt=projectToScreen(mk.pos)
      if(!pt){
        mk.el.style.display='none'
        continue
      }
      let sc=1
      if(u<.16)sc=2.2-1.2*(u/.16)
      else if(u<.55)sc=1+.08*Math.sin((u-.16)*26)
      else sc=1+.22*((u-.55)/.45)
      const op=u<.1?u/.1:(u<.68?1:1-(u-.68)/.32)
      mk.el.style.display='flex'
      mk.el.style.opacity=op.toFixed(3)
      mk.el.style.transform='translate3d('+pt.x.toFixed(1)+'px,'+pt.y.toFixed(1)+'px,0) translate(-50%,-50%) scale('+sc.toFixed(3)+')'
    }

    if(deathblowEl){
      if(deathblowActive&&deathblowPos){
        const pt=projectToScreen(deathblowPos)
        if(pt){
          deathblowEl.style.display='block'
          deathblowEl.style.transform='translate3d('+pt.x.toFixed(1)+'px,'+pt.y.toFixed(1)+'px,0) translate(-50%,-50%)'
        }else{
          deathblowEl.style.display='none'
        }
      }else{
        deathblowEl.style.display='none'
      }
    }
  }

  window.CombatVFX={
    init:init,
    clearAll,
    crack,
    update:update,
    sparks:spawnSparks,
    slashArc:slashArc,
    slashArcFromPoints:slashArcFromPoints,
    fistBurst:fistBurst,
    footDust:footDust,
    bladeGlint:bladeGlint,
    dissolveBurst:dissolveBurst,
    ring:ring,
    afterimage:afterimage,
    shake:shake,
    getShakeOffset:getShakeOffset,
    fovKick:fovKick,
    getFovOffset:getFovOffset,
    slowMo:slowMo,
    hitStop:hitStop,
    getHitVibrate:getHitVibrate,
    getTimeScale:getTimeScale,
    floatText:floatText,
    perilousMark:perilousMark,
    setDeathblowTarget:setDeathblowTarget
  }
})()
