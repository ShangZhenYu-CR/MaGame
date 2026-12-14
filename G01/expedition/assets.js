const T=THREE,V=(...a)=>new T.Vector3(...a)
const seed=document.querySelector('#seed')
const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
renderer.outputEncoding=T.sRGBEncoding
renderer.setSize(800,520)
const camera=new T.OrthographicCamera(-8,8,5.2,-5.2,.1,80)
camera.position.set(0,6,20)
camera.lookAt(0,0,0)
const scene=new T.Scene()
const keyLight=new T.DirectionalLight(0xffedbf,1.14)
keyLight.position.set(-3,6,4)
scene.add(keyLight,new T.HemisphereLight(0xfffaff,0xbbd4ff,.67))
const rim=new T.DirectionalLight(0xffecb0,.79)
rim.position.set(3,4,-5)
scene.add(rim)
const redraw=[]
const refresh=[]
function repaint(){
  layerMix.value.set(Number(document.querySelector('#tiles').checked),Number(document.querySelector('#wear').checked))
  redraw.forEach(draw=>draw())
}
document.querySelector('#tiles').onchange=repaint
document.querySelector('#wear').onchange=repaint
tilesReady.then(repaint)
function card(label,build,random=false){
  const article=document.createElement('article')
  article.innerHTML='<canvas width="800" height="520"></canvas><footer><b>'+label+'</b><span></span></footer>'
  document.querySelector('main').append(article)
  const canvas=article.querySelector('canvas'),ctx=canvas.getContext('2d')
  const pivot=new T.Group()
  pivot.rotation.y=-.47
  function draw(){
    scene.add(pivot)
    renderer.render(scene,camera)
    scene.remove(pivot)
    ctx.clearRect(0,0,800,520)
    const radius=190
    ctx.save()
    ctx.translate(400,260-pivot.userData.base*47)
    ctx.scale(1,.18)
    const shade=ctx.createRadialGradient(0,0,0,0,0,radius)
    shade.addColorStop(0,'#07181e99')
    shade.addColorStop(1,'#07181e00')
    ctx.fillStyle=shade
    ctx.fillRect(-radius,-radius,2*radius,2*radius)
    ctx.restore()
    ctx.drawImage(renderer.domElement,0,0)
    article.querySelector('span').textContent=(random?'随机':'拼装')+' · '+renderer.info.render.triangles.toLocaleString()+' 三角面'
  }
  function update(){
    pivot.traverse(m=>{
      if(m.isMesh){
        m.geometry.dispose()
        m.material.dispose()
      }
    })
    pivot.clear()
    pivot.scale.setScalar(1)
    pivot.updateMatrixWorld(true)
    const model=group(pivot)
    build(model,islandRandom(seed.valueAsNumber))
    const bounds=new T.Box3().setFromObject(model)
    model.position.sub(bounds.getCenter(V()))
    const size=bounds.getSize(V())
    pivot.scale.setScalar(Math.min(13/Math.hypot(size.x,size.z),8/(size.y+.23*size.z)))
    pivot.userData.base=-size.y*pivot.scale.x*.5
    draw()
  }
  let x
  canvas.onpointerdown=e=>{
    x=e.clientX
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    pivot.rotation.y+=(e.clientX-x)*.014
    x=e.clientX
    draw()
  }
  redraw.push(draw)
  if(random)refresh.push(update)
  update()
}
function natural(label,color,build,light=paintedSurface){
  card(label,(root,rand)=>{
    const data=islandMesh()
    build(vegetation(data,rand,()=>0),rand)
    const m=part(root,natureGeometry(data),new T.Color(color).convertSRGBToLinear(),0,0,0)
    m.material.vertexColors=true
    const edged=data.surfaces.includes(Finish.basalt)||data.surfaces.includes(Finish.bark)
    if(edged)m.geometry=bevelGeometry(m.geometry)
    light(m.material,edged)
    m.material.side=T.DoubleSide
  },true)
}
natural('海岸椰树',0xffffff,(v,r)=>v.palm(0,0,4.6+r()*3.7))
for(const [id,entry] of Object.entries(archipelago)){
  if(entry.asset)natural(entry.asset,0xffffff,(v,r)=>biomeProp(v,id,0,0,5+r()*2))
}
natural('苔石',0xffffff,(v,r)=>v.rock(0,0,1,.7+r(),true))
natural('柱状山崖',0xffffff,(v,r)=>v.rock(0,0,2,3+r()*5,true))
natural('野草',0x8ab548,v=>v.tuft(false),meadowLight)
natural('花丛',0xffffff,(v,r)=>v.tuft(true,[0xfff9de,0xffc443,0xb5b0ff][Math.floor(r()*3)]),meadowLight)
card('渡口风旗',root=>portFlags(root,0x107883))
card('潮汐守卫',root=>tideKeeper(root,'coast',false))
card('遗迹蟹王',root=>tideKeeper(root,'lava',true))
card('海晶矿脉',root=>tideGem(root,'coast'))
card('建筑深木条',root=>{
  for(let i=-2;i<=2;i++){
    coated(box(root,0x594436,i*.268,0,0,.259,1.62,.16),Finish.post)
  }
  for(const y of [-.61,.61])coated(box(root,0x634b3d,0,y,.11,1.45,.15,.09),Finish.rail)
  combineStatic(root)
})
for(const [id,entry] of Object.entries(archipelago)){
  if(entry.asset)card(entry.name+' · 路标',root=>islandMarker(root,id,2.4))
}
for(const [kind,name] of Object.entries(buildingNames))card(name,root=>buildLandmark(root,kind))
for(const [id,entry] of Object.entries(voyagePlans))card(entry.goal,root=>sanctuary(root,id))
card('遗迹石柱',root=>ruinPillar(root,3.7))
card('绳索木桥',root=>ropeBridge(root,x=>.58+.44*Math.cos(x*Math.PI/12)))
card('石板栈道',root=>stoneBridge(root,x=>.55+.13*Math.cos(x*Math.PI/12)))
card('西岬灯塔',lighthouse)
card('沉船残骸',shipwreck)
seed.onchange=()=>{
  if(seed.value&&seed.reportValidity())refresh.forEach(update=>update())
}
document.querySelector('#next').onclick=()=>{
  seed.value=1+Math.floor(Math.random()*999999)
  seed.onchange()
}
