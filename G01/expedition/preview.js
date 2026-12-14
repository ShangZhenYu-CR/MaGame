onresize=null
async function preview(){
  await prepareHeroes()
  scene.clear()
  scene.fog=null
  scene.background=new T.Color(0x314959)
  scene.add(player,sun,new T.HemisphereLight(0xfffaff,0xbbd4ff,.67))
  player.position.set(0,0,0)
  const cam=new T.OrthographicCamera(-1.25,1.25,1.42,-1.42,.01,12)
  box(scene,0x425d6c,0,-.055,0,10,.11,10)
  const grid=new T.GridHelper(10,40,0x789799,0x526e79)
  grid.position.y=.002
  scene.add(grid)
  renderer.shadowMap.enabled=false
  renderer.setPixelRatio(1)
  renderer.setSize(1350,510,false)
  const canvas=renderer.domElement
  canvas.style.width="100%"
  canvas.style.height="auto"
  document.querySelector('main').append(canvas)
  renderer.setScissorTest(true)
  let slot=0,playing=true,slow=false,yaw=1.22,phase=0,kind='run',last=0,dirty=true
  $('person').onclick=()=>{
    slot=1-slot
    $('person').textContent=slot?'切换马楠':'切换蒋玲'
    dirty=true
  }
  function pause(){
    playing=!playing
    $('toggle').textContent=playing?'暂停':'播放'
  }
  $('toggle').onclick=pause
  $('slow').onclick=()=>slow=$('slow').classList.toggle('active')
  $('seek').oninput=()=>{
    if(playing)pause()
    phase=Math.min(.99999,$('seek').value/1000)
    dirty=true
  }
  for(const [id,angle] of Object.entries({front:0,side:Math.PI/2,back:Math.PI})){
    $(id).onclick=()=>{
      yaw=angle
      dirty=true
    }
  }
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    yaw-=e.movementX*.012
    dirty=true
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    cam.zoom=T.MathUtils.clamp(cam.zoom*Math.exp(-e.deltaY*.001),.6,3)
    cam.updateProjectionMatrix()
    dirty=true
  }
  for(const b of document.querySelectorAll('[data-kind]')){
    b.onclick=()=>{
      document.querySelector('[data-kind].active').classList.remove('active')
      b.classList.add('active')
      kind=b.dataset.kind
      phase=0
      dirty=true
    }
  }
  renderer.setAnimationLoop(now=>{
    const dt=Math.min(.06,(now-last)/1000)
    last=now
    if(!playing&&!dirty)return
    const h=heroes[slot]
    if(dirty){
      $('note').textContent='拖动旋转 · 滚轮缩放 · 按动作进度同步'+(kind==='tide'?' · 三列沿用原技能':kind==='returnCut'?' · Quaternius 复用首次攻击':'')
      heroes.forEach((hero,i)=>hero.obj.visible=i===slot)
      h.obj.rotation.y=0
      cam.position.set(5*Math.sin(yaw),1.55,5*Math.cos(yaw))
      cam.lookAt(0,1.08,0)
      dirty=false
    }
    if(playing)phase=(phase+dt*(slow?.5:1)/h.variants.mix[kind].getClip().duration)%1
    $('seek').value=phase*1000
    for(const [i,source] of ['old','mix','q'].entries()){
      h.mixer.stopAllAction()
      const a=h.variants[source][kind]
      a.reset().play()
      h.mixer.setTime(phase*a.getClip().duration)
      h.correct?.()
      h.weapon(null,0)
      if(kind!=='run')h.weapon(kind,phase,source)
      renderer.setViewport(i*450,0,450,510)
      renderer.setScissor(i*450,0,450,510)
      renderer.render(scene,cam)
    }
  })
}
preview()

