const T=THREE,$=id=>document.getElementById(id),V=(...v)=>new T.Vector3(...v)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,innerWidth/innerHeight,.08,140)
const renderer=new T.WebGLRenderer({antialias:true})
renderer.outputEncoding=T.sRGBEncoding
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
document.body.append(renderer.domElement)
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
onresize=resize
resize()
scene.background=new T.Color(0x97daff)
scene.fog=new T.FogExp2(0xb7e4fc,.019)
const sun=new T.DirectionalLight(0xffedbf,1.14)
sun.position.set(-21,41,20)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-43,right:43,top:33,bottom:-33,near:.5,far:86})
sun.shadow.bias=-.00028
sun.shadow.normalBias=.023
scene.add(sun,new T.HemisphereLight(0xfffaff,0xbbd4ff,.67))
const player=group(scene,0,0,0)
const enemies=[]
let islandType='coast',zone=null,islandSeed=121,plan=null,terrain=null
let height=()=>0,field=()=>1,blocks=[],meadowCells=[],gateY=0,chest=null,lid=null,raft=null
const items=[]
const viewVolume=new T.Frustum()
const viewProjection=new T.Matrix4()
function cropMeadow(){
  if(!meadowCells.length)return
  camera.updateMatrixWorld()
  viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  viewVolume.setFromProjectionMatrix(viewProjection)
  for(const m of meadowCells){
    const bounds=m.userData.bounds
    m.visible=viewVolume.intersectsBox(bounds)
    if(m.visible){
      const base=m.instanceMatrix.count
      const far=T.MathUtils.smoothstep(bounds.distanceToPoint(camera.position),12,33)
      m.count=Math.ceil(base*(1-.89*far))
    }
  }
}
if(typeof archipelago!=='undefined'&&typeof voyagePlans!=='undefined'){
  islandType=new URLSearchParams(location.search).get('island')||'coast'
  if(!archipelago[islandType])islandType='coast'
  zone=archipelago[islandType]
  islandSeed=zone.seed
  plan=voyagePlans[islandType]
  sun.color.setHex({ice:0xe1f4ff,lava:0xffbd86,forest:0xffe9b8,jungle:0xfff5ce,desert:0xffe3b5,coast:0xffedbf}[islandType])
  const heading=document.querySelector('section strong')
  if(heading)heading.textContent=zone.name
  document.title=zone.name+' · 水世界'
  const routesBox=$('routes')
  if(routesBox){
    for(const [id,entry] of Object.entries(archipelago)){
      const link=document.createElement('a')
      link.href='?island='+id
      link.target='_blank'
      link.textContent=entry.label
      link.title=entry.name+' · 新窗口登陆'
      if(id===islandType)link.setAttribute('aria-current','page')
      routesBox.append(link)
    }
  }
  if(islandType!=='coast'){
    scene.background.setHex(zone.sky)
    scene.fog.color.setHex(plan.sky[1])
    scene.fog.density=islandType==='jungle'?.032:.019
  }
  terrain=buildIsland(islandSeed,islandType)
  height=terrain.height
  field=terrain.field
  blocks=terrain.blocks
  const tiles=new Map()
  const {positions,indices,colors,surfaces}=terrain
  for(let i=0;i<indices.length;i+=3){
    const first=indices[i],id=surfaces[first]
    const hard=id===Finish.basalt||id===Finish.bark
    const col=Math.floor(positions[first*3]/12)
    const row=Math.floor(positions[first*3+2]/12)
    const key=col*64+row*2+Number(hard)
    if(!tiles.has(key))tiles.set(key,{hard,remap:new Map(),positions:[],colors:[],surfaces:[],indices:[]})
    const tile=tiles.get(key)
    for(let j=i;j<i+3;j++){
      const k=indices[j]
      if(!tile.remap.has(k)){
        tile.remap.set(k,tile.surfaces.length)
        tile.positions.push(positions[k*3],positions[k*3+1],positions[k*3+2])
        tile.colors.push(colors[k*3],colors[k*3+1],colors[k*3+2])
        tile.surfaces.push(surfaces[k])
      }
      tile.indices.push(tile.remap.get(k))
    }
  }
  for(const tile of tiles.values()){
    const geo=natureGeometry(tile)
    const land=part(scene,tile.hard?bevelGeometry(geo):geo,0xffffff,0,0,0)
    land.material.side=T.DoubleSide
    land.material.vertexColors=true
    paintedSurface(land.material,tile.hard)
    if(!tile.hard)groundFinish(land.material,islandType)
  }
  if(terrain.patches[0].length)scatterGrass(scene,terrain.patches,islandSeed)
  positions.length=indices.length=colors.length=surfaces.length=terrain.patches.length=0
  meadowCells=scene.children.filter(m=>m.userData.bounds)
  const ocean=part(scene,new T.PlaneGeometry(240,240),0x16acc1,0,0,0)
  ocean.rotation.x=-Math.PI/2
  ocean.material.onBeforeCompile=s=>{
    s.uniforms.tideTime=meadowTime
    s.uniforms.polarSea={value:islandType==='ice'?1:0}
    s.uniforms.shoreMap={value:shoreAtlas(terrain.shore)}
    s.uniforms.seaNoise={value:islandPigment}
    s.fragmentShader='uniform float polarSea; uniform sampler2D shoreMap,seaNoise; uniform float tideTime;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec3 world=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
      vec2 p=world.xz;
      vec2 coord=p/vec2(102.4,51.2)+.5;
      vec2 sampleDepth=texture2D(shoreMap,coord).rg;
      float outside=length(max(abs(p)-vec2(51.2,25.6),vec2(0.)));
      float d=16.*dot(sampleDepth,vec2(1.,1./255.))-2.+outside;
      float time=tideTime;
      vec3 eye=normalize(cameraPosition-world);
      vec2 bed=texture2D(seaNoise,p*.021).rg;
      vec2 swell=texture2D(seaNoise,p*.043+vec2(.006,-.009)*time).rg-.5;
      vec2 drift=p+.34*swell+.13*bed;
      vec2 chop=texture2D(seaNoise,drift*vec2(.052,.16)+vec2(.009,.026)*time).rg-.5;
      vec2 crossWave=texture2D(seaNoise,mat2(.85,.53,-.53,.85)*drift*vec2(.048,.115)-time*.014).rg-.5;
      float farFade=1.-smoothstep(12.,54.,length(cameraPosition-world));
      float depth=d+1.45*(bed.r-.5)+.55*swell.r;
      float shoal=1.-smoothstep(-.85,3.5,depth);
      vec3 sea=mix(vec3(.004,.39,.39),vec3(.002,.145,.32),smoothstep(.25,8.4,depth));
      sea=mix(sea,vec3(.001,.057,.21),smoothstep(7.,29.,depth));
      vec3 sand=mix(vec3(.035,.43,.37),vec3(.25,.64,.46),bed.r*.72+bed.g*.28);
      float lace=abs(chop.x+crossWave.x*.74+.32*swell.g);
      sand+=vec3(.09,.14,.10)*(1.-smoothstep(.01,.084,lace))*farFade;
      sea=mix(sea,sand,shoal);
      float slope=.63*chop.x+.47*crossWave.x+.29*swell.r+.24*chop.y;
      sea*=.94+.24*swell.r+.16*crossWave.r+.21*smoothstep(.09,.18,slope);
      float sky=pow(1.-clamp(eye.y+.22*slope,0.,1.),3.);
      sea=mix(sea,vec3(.20,.53,.79),sky*.36);
      vec2 ripples=texture2D(seaNoise,drift*vec2(.088,.39)+.023*time).gb-.5;
      float sparkle=smoothstep(.42,.56,ripples.x+.43*ripples.y+.29*chop.r);
      sea*=1.+.12*ripples.x*farFade;
      float flash=.33*smoothstep(.36,.47,slope+.18*crossWave.y)+sparkle*(.47+.53*farFade);
      float sunward=max(0.,dot(eye.xz,vec2(.724,-.69)));
      sea+=vec3(.63,.84,.91)*flash*(.44+.56*farFade)*(.45+pow(sunward,12.));
      float front=d-.36+.32*sin(time*1.3+2.*swell.r)+.45*chop.x+.14*crossWave.y;
      float froth=(1.-smoothstep(.02,.16,abs(front)))*smoothstep(-.41,.12,chop.y+.32*crossWave.x);
      froth+=smoothstep(.24,.48,chop.y+.48*crossWave.g)*(1.-smoothstep(.06,.62,abs(front+.19)));
      sea=mix(sea,vec3(.015,.17,.39)+sea*vec3(.71,.61,.58),polarSea);
      diffuseColor.rgb=mix(sea,vec3(.69,.91,.9),clamp(froth,0.,1.));
    `)
  }
  islandSky(plan,islandType)
  localDetails(islandType,terrain,plan)
  gateY=height(0,-11)
  sanctuary(group(scene,0,gateY,-11),islandType)
  for(const side of [-1,1])blocks.push([side*3.68,-11,1.15])
  if(islandType==='desert'){
    for(let x=-6;x<=6;x+=2)blocks.push([x,-14.2,1.6])
  }
  for(const [j,[x,z]] of plan.spine.entries()){
    if(j===0||j>plan.spine.length-3)continue
    const side=j%2?-1:1
    const u=x+side*2.48
    if(terrain.shore(u,z)<1||terrain.trail(u,z)<1.55||blocks.some(([a,b,r])=>Math.hypot(a-u,b-z)<r+1.45))continue
    const marker=group(scene,u,height(u,z)-.16,z)
    if(islandType==='coast')ruinPillar(marker,1.36)
    else islandMarker(marker,islandType,1.56)
    marker.scale.setScalar(.59)
    blocks.push([u,z,.41])
  }
  tidePools(islandType)
  if(islandType==='jungle'||islandType==='coast'){
    const x=9,z=islandType==='coast'?-9.47:-8.4
    falls(x,z,height(x,z))
    blocks.push([x,z,1.93])
  }
  chest=group(scene,0,height(0,-10),-10)
  finishPart(box(chest,0x8b4126,0,.42,0,1.65,.84,1),Finish.timber)
  for(const x of [-.7,0,.7])finishPart(box(chest,gold,x,.46,0,.15,.94,1.09),Finish.metal)
  lid=group(chest,0,.85,-.5)
  finishPart(box(lid,gold,0,.12,.5,1.78,.25,1.17),Finish.metal)
  finishPart(box(lid,0x057887,0,0,1.13,.32,.32,.12),Finish.crystal).rotation.z=.785
  raft=group(scene,0,.16,20.7)
  for(let i=-4;i<=4;i++)finishPart(box(raft,0xb57c42,i*.44,0,0,.42,.21,3.9),Finish.deck)
  for(const [x,z] of [...plan.spine.slice(1,-1),...plan.branches.slice(0,2).map(path=>path[1])]){
    const m=group(scene,x,height(x,z),z)
    tideGem(m,islandType)
    ring(m,0xeaffd5,.48)
    items.push(m)
  }
  player.position.set(0,height(0,16),16)
}
