onresize=null
async function preview(){
  await prepareHeroes()
  scene.clear()
  scene.background=new T.Color(0x213c4c)
  scene.fog=new T.Fog(scene.background,31,38)
  scene.add(player,sun,new T.HemisphereLight(0xfffaff,0xbbd4ff,.67))
  player.position.set(0,0,0)
  const cam=new T.OrthographicCamera(-1.85,1.85,1.85,-1.85,.01,60)
  const floor=part(scene,new T.PlaneGeometry(56,56),0x445e6d,0,0,0,true)
  floor.rotation.x=-Math.PI/2
  floor.material.color.convertSRGBToLinear()
  const grid=new T.GridHelper(56,112,0xbcdadc,0x799abe)
  grid.material.transparent=true
  grid.material.opacity=.13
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
  let slot=0,playing=true,slow=false,yaw=1.22,phase=0,kind=moves[initialForm()][0],last=0,dirty=true
  const look=$('look'),wear=$('wear')
  function renderLook(){
    $('lookLabel').textContent=(slot?'蒋玲':'马楠')+' · 登岛装束'
    look.replaceChildren(...Object.entries(expeditionLooks[slot]).map(([id,label])=>new Option(label,id)))
    look.disabled=false
    look.value=heroes[slot].lookId
    wear.disabled=look.value===selectedLook(slot)
    wear.textContent=wear.disabled?'已穿戴':'穿戴'
  }
  renderLook()
  look.onchange=async()=>{
    const index=slot
    wear.disabled=true
    wear.textContent='载入中'
    await attachLook(heroes[index],index,look.value)
    if(index===slot&&look.value===heroes[index].lookId)renderLook()
    dirty=true
  }
  wear.onclick=()=>{
    localStorage.setItem('g01.expedition.look.'+slot,look.value)
    renderLook()
  }
  $('person').onclick=()=>{
    slot=1-slot
    renderLook()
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
  const root=document.querySelector('main')
  const favorites=new Set(JSON.parse(localStorage.getItem('g01.favorites')||'[]'))
  let cols,rows,ids
  const mode=$('chainMode'),slots=$('chainSlots'),hint=$('chainHint')
  let previewing=false,sequence=[],loopSeconds=0
  const track=$('chainTrack')
  function orderedDraft(){
    const start=remembered(kind)
    if(mode.value==='repeat')return [start]
    if(mode.value==='auto'){
      const group=autoSequence(kind)
      const at=group.indexOf(start)
      return [...group.slice(at),...group.slice(0,at)]
    }
    const order=[...slots.children].map(s=>s.value).filter(Boolean)
    if(new Set(order).size===order.length)return order
    hint.textContent='每格选不同的招式，第三格可以留空。'
    return null
  }
  function setPreview(on){
    if(on&&!orderedDraft())return
    previewing=on
    $('chainPreview').setAttribute('aria-pressed',String(on))
    $('chainPreview').textContent=on?'返回逐招对照':'连招预览'
    phase=0
    drawLayout()
  }
  $('chainPreview').onclick=()=>setPreview(!previewing)
  function buildTimeline(){
    const speed=window.WeaponSpecs.getFamily(kind).speedProfile
    loopSeconds=0
    sequence=orderedDraft().map(id=>{
      const start=loopSeconds
      const beats=moves[id][4]
      const duration=heroes[slot].variants.mix[id].getClip().duration
      const stages=[]
      let frame=0
      for(const [index] of beats.entries()){
        const w=strikeTiming({kind:id,elapsed:frame,index,beats},duration)
        const end=index===beats.length-1?w.chainAt:strikeEnd(beats,index)*duration
        for(const [until,rate] of strikeStages(w,speed,end)){
          stages.push({start:loopSeconds,frame,rate,index})
          loopSeconds+=(until-frame)/rate
          frame=until
        }
      }
      const button=document.createElement('button')
      button.textContent=moves[id][1]
      button.onclick=()=>{
        phase=start/loopSeconds
        dirty=true
      }
      track.append(button)
      return {id,start,stages,end:frame,duration,button,recover:speed.recover}
    })
    track.append(document.createElement('output'))
  }
  function previewPose(h){
    const cursor=phase*loopSeconds
    const i=sequence.findLastIndex(s=>s.start<=cursor+1e-7)
    const active=sequence[i]
    const stage=active.stages.findLast(s=>s.start<=cursor+1e-7)
    const frame=stage.frame+Math.max(0,cursor-stage.start)*stage.rate
    const tail=sequence[(i+sequence.length-1)%sequence.length]
    const age=Math.max(0,cursor-active.start)
    const fade=Math.min(1,age/chainBlend(tail.id,active.id))
    const action=h.variants.mix[active.id]
    h.mixer.stopAllAction()
    if(fade<1){
      const old=tail.id===active.id?replayChannel(h,action):h.variants.mix[tail.id]
      old.reset().setEffectiveWeight(1-fade).play()
      old.setLoop(T.LoopOnce,1)
      old.clampWhenFinished=true
      old.time=Math.min(tail.duration,tail.end+age*tail.recover)
    }
    action.reset().setEffectiveWeight(fade).play()
    action.time=frame
    h.mixer.update(0)
    h.correct?.()
    h.weapon(active.id,frame/active.duration,'mix',active.id,1)
    if(active.button.getAttribute('aria-current')!=='true'){
      for(const part of sequence)part.button.setAttribute('aria-current',String(part===active))
    }
    track.lastElementChild.textContent=moves[active.id][1]+' · 第 '+(stage.index+1)+' 击　'+cursor.toFixed(2)+' / '+loopSeconds.toFixed(2)+' 秒'
    renderer.render(scene,cam)
  }
  function renderChain(){
    const saved=localStorage.getItem('g01.chain.'+kind)
    mode.value=saved==='repeat'?'repeat':saved?'custom':'auto'
    mode.querySelector('[value=custom]').disabled=ids.length<2
    const start=remembered(kind)
    const defaults=[start,...ids.filter(id=>id!==start)]
    const picks=mode.value==='custom'?saved.split(','):defaults.slice(0,3)
    const head=picks.indexOf(start)
    if(head>0)picks.push(...picks.splice(0,head))
    slots.replaceChildren()
    for(let i=0;i<Math.min(ids.length,3);i++){
      if(i)slots.append('→')
      const sel=document.createElement('select')
      sel.setAttribute('aria-label','第 '+(i+1)+' 招')
      if(i===2)sel.add(new Option('留空',''))
      for(const id of ids)sel.add(new Option(moves[id][1],id))
      sel.value=picks[i]||''
      slots.append(sel)
    }
    const list=formSequence(start)
    const at=list.indexOf(start)
    const order=[...list.slice(at),...list.slice(0,at)]
    slots.hidden=mode.value!=='custom'
    hint.textContent=ids.length===1?'当前只有一套招式，长按平滑循环。':
      !slots.hidden&&!picks.includes(start)?'当前装备在编排之外，暂用自动轮转。':order.map(id=>moves[id][1]).join(' → ')+' ↻'
  }
  function editChain(){
    slots.hidden=mode.value!=='custom'
    hint.textContent=slots.hidden?'保存后从当前招式开始。':'选两到三招，保存后从第一招开始。'
    if(previewing){
      if(orderedDraft()){
        phase=0
        drawLayout()
      }else setPreview(false)
    }
  }
  mode.onchange=editChain
  slots.onchange=editChain
  $('chainApply').onclick=()=>{
    const key='g01.chain.'+kind
    let start=remembered(kind)
    if(mode.value==='custom'){
      const chosen=orderedDraft()
      if(!chosen)return
      start=chosen[0]
      localStorage.setItem(key,chosen.join(','))
    }else if(mode.value==='repeat')localStorage.setItem(key,'repeat')
    else localStorage.removeItem(key)
    equip(start)
    layout()
    hint.textContent='已保存 · '+hint.textContent
  }
  function layout(){
    ids=familyMoves(kind)
    renderChain()
    drawLayout()
  }
  function drawLayout(){
    track.replaceChildren()
    for(const b of $('tabs').children)b.classList.toggle('active',kind===b.textContent)
    dirty=true
    if(previewing){
      buildTimeline()
      $('note').textContent='原地预览 · 点招式名跳转，拖动进度条逐帧查看。实战中会向前移动，命中会有短暂停顿。'
      root.style.maxWidth='100%'
      root.style.margin='auto'
      root.replaceChildren(canvas)
      const top=root.getBoundingClientRect().top+scrollY
      const height=Math.min(root.clientWidth,720,Math.max(315,innerHeight-top-22))
      const width=Math.min(root.clientWidth,Math.round(height*2.35))
      const scale=Math.min(2,Math.max(1,768/height))
      root.style.maxWidth=width+'px'
      root.style.height=height+'px'
      cam.right=1.85*width/height
      cam.left=-cam.right
      cam.updateProjectionMatrix()
      renderer.setSize(width*scale,height*scale,false)
      renderer.setViewport(0,0,canvas.width,canvas.height)
      return
    }
    root.style.height=''
    root.style.maxWidth='none'
    cam.left=-1.85
    cam.right=1.85
    cam.updateProjectionMatrix()
    cols=Math.min(ids.length,Math.max(1,Math.floor((root.clientWidth+10)/318)))
    rows=Math.ceil(ids.length/cols)
    root.style.maxWidth=ids.length*490+'px'
    root.style.margin='auto'
    root.style.gridTemplateColumns='repeat('+cols+',1fr)'
    root.style.gridAutoRows=Math.min(480,(root.clientWidth+10)/cols-10)+'px'
    root.replaceChildren(canvas)
    renderer.setSize(450*cols,450*rows,false)
    for(const id of ids){
      const card=document.createElement('article')
      const [family,label,file,duration]=moves[id]
      const star=favorites.has(id)
      card.innerHTML='<b>'+label+' · '+moves[id][4].length+'段 · '+duration+'s</b><button aria-label="收藏'+label+'">'+(star?'★':'☆')+'</button><button>'+(initialForm()===id?'已装备':'装备')+'</button>'
      card.title=file||id
      const [fav,use]=card.querySelectorAll('button')
      fav.setAttribute('aria-pressed',String(star))
      use.classList.toggle('active',initialForm()===id)
      fav.onclick=()=>{
        const selected=!favorites.has(id)
        if(selected)favorites.add(id)
        else favorites.delete(id)
        localStorage.setItem('g01.favorites',JSON.stringify([...favorites]))
        fav.textContent=selected?'★':'☆'
        fav.setAttribute('aria-pressed',String(selected))
      }
      use.onclick=()=>{
        equip(id)
        layout()
      }
      root.append(card)
    }
    $('note').textContent='已装备 '+moves[initialForm()].slice(0,2).join(' · ')+'　｜　拖动旋转，滚轮缩放，按进度同步　｜　游戏中 Q 换武器，R 换招式'
    dirty=true
  }
  for(const family of families){
    const b=document.createElement('button')
    b.textContent=family
    b.onclick=()=>{
      kind=family
      phase=0
      layout()
    }
    $('tabs').append(b)
  }
  window.addEventListener('storage',e=>{
    if(e.key==='g01.family'||e.key?.startsWith('g01.form.')||e.key?.startsWith('g01.chain.'))layout()
  })
  onresize=drawLayout
  layout()
  renderer.setAnimationLoop(now=>{
    const dt=Math.min(.06,(now-last)/1000)
    last=now
    if(!playing&&!dirty)return
    const h=heroes[slot]
    heroes.forEach((hero,i)=>hero.obj.visible=i===slot)
    h.obj.rotation.y=0
    cam.position.set(28*Math.sin(yaw),3.62,28*Math.cos(yaw))
    cam.lookAt(0,1.1,0)
    dirty=false
    const length=previewing?loopSeconds:Math.max(...ids.map(id=>moves[id][3]))
    if(playing)phase=(phase+dt*(slow?.5:1)/length)%1
    $('seek').value=phase*1000
    renderer.setScissorTest(false)
    renderer.setClearColor(0x091d28)
    renderer.clear()
    if(previewing)return previewPose(h)
    renderer.setScissorTest(true)
    for(const [i,id] of ids.entries()){
      h.mixer.stopAllAction()
      const a=h.variants.mix[id]
      a.reset().setEffectiveWeight(1).play()
      h.mixer.setTime(phase*a.getClip().duration)
      h.correct?.()
      h.weapon(null,0)
      h.weapon(id,phase,'mix',id)
      const x=i%cols*450,y=(rows-1-Math.floor(i/cols))*450
      renderer.setViewport(x,y,450,450)
      renderer.setScissor(x+5,y+5,440,440)
      renderer.render(scene,cam)
    }
  })
}
preview()


