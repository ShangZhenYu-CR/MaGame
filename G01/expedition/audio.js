(function(){
  const AudioCtx=window.AudioContext||window.webkitAudioContext
  let ctx=null
  let master=null
  let comp=null
  let whiteBuf=null
  let pinkBuf=null
  let muted=false

  function makeNoiseBuffers(c){
    const len=Math.floor(c.sampleRate*1.6)
    const wb=c.createBuffer(1,len,c.sampleRate)
    const wd=wb.getChannelData(0)
    for(let i=0;i<len;i++)wd[i]=Math.random()*2-1
    const pb=c.createBuffer(1,len,c.sampleRate)
    const pd=pb.getChannelData(0)
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0
    for(let i=0;i<len;i++){
      const w=Math.random()*2-1
      b0=.99886*b0+w*.0555179
      b1=.99332*b1+w*.0750759
      b2=.96900*b2+w*.1538520
      b3=.86650*b3+w*.3104856
      b4=.55000*b4+w*.5329522
      b5=-.7616*b5-w*.0168980
      pd[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11
      b6=w*.115926
    }
    whiteBuf=wb
    pinkBuf=pb
  }

  function ensure(){
    if(!AudioCtx)return null
    if(!ctx){
      ctx=new AudioCtx()
      comp=ctx.createDynamicsCompressor()
      comp.threshold.value=-10
      comp.knee.value=14
      comp.ratio.value=6
      comp.attack.value=.003
      comp.release.value=.14
      master=ctx.createGain()
      master.gain.value=muted?0:.84
      master.connect(comp)
      comp.connect(ctx.destination)
      makeNoiseBuffers(ctx)
    }
    if(ctx.state==='suspended'){
      ctx.resume().catch(function(){})
    }
    return ctx
  }

  function ready(){
    if(muted)return null
    const c=ensure()
    if(!c)return null
    return c
  }

  function jitter(spread){
    return 1+(Math.random()*2-1)*spread
  }

  function noiseBurst(c,t,dur,buf,filterType,fStart,fEnd,q,peak,attack){
    const src=c.createBufferSource()
    src.buffer=buf
    src.loop=true
    const f=c.createBiquadFilter()
    f.type=filterType
    f.frequency.setValueAtTime(Math.max(20,fStart),t)
    if(fEnd&&fEnd!==fStart){
      f.frequency.exponentialRampToValueAtTime(Math.max(20,fEnd),t+dur)
    }
    if(q!=null)f.Q.setValueAtTime(q,t)
    const g=c.createGain()
    const atk=attack!=null?attack:.005
    g.gain.setValueAtTime(.0001,t)
    g.gain.linearRampToValueAtTime(peak,t+atk)
    g.gain.exponentialRampToValueAtTime(.0001,t+dur)
    src.connect(f)
    f.connect(g)
    g.connect(master)
    src.start(t,Math.random()*.8)
    src.stop(t+dur+.02)
  }

  function tone(c,t,dur,type,fStart,fEnd,peak,attack,filterFreq,filterType){
    const osc=c.createOscillator()
    osc.type=type
    osc.frequency.setValueAtTime(Math.max(18,fStart),t)
    if(fEnd&&fEnd!==fStart){
      osc.frequency.exponentialRampToValueAtTime(Math.max(18,fEnd),t+dur)
    }
    const g=c.createGain()
    const atk=attack!=null?attack:.004
    g.gain.setValueAtTime(.0001,t)
    g.gain.linearRampToValueAtTime(peak,t+atk)
    g.gain.exponentialRampToValueAtTime(.0001,t+dur)
    if(filterFreq){
      const flt=c.createBiquadFilter()
      flt.type=filterType||'lowpass'
      flt.frequency.setValueAtTime(filterFreq,t)
      osc.connect(flt)
      flt.connect(g)
    }else{
      osc.connect(g)
    }
    g.connect(master)
    osc.start(t)
    osc.stop(t+dur+.03)
  }

  function unlock(){
    const c=ensure()
    if(!c)return
    if(c.state==='suspended'){
      c.resume().catch(function(){})
    }
    const b=c.createBuffer(1,1,c.sampleRate)
    const s=c.createBufferSource()
    s.buffer=b
    s.connect(c.destination)
    try{s.start(0)}catch(e){}
  }

  function setMuted(flag){
    muted=Boolean(flag)
    if(master&&ctx){
      master.gain.setTargetAtTime(muted?0:.84,ctx.currentTime,.015)
    }
  }

  function isMuted(){
    return muted
  }

  function swing(weight){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.06)
    if(weight==='heavy'){
      noiseBurst(c,t,.3,pinkBuf,'bandpass',980*j,170*j,1.2,.44,.045)
      noiseBurst(c,t,.24,whiteBuf,'bandpass',1750*j,340*j,1.8,.18,.03)
      tone(c,t,.24,'sine',165*j,54*j,.22,.025)
    }else if(weight==='medium'){
      noiseBurst(c,t,.19,pinkBuf,'bandpass',1550*j,320*j,1.4,.34,.025)
      noiseBurst(c,t,.16,whiteBuf,'bandpass',2600*j,580*j,2.0,.18,.018)
      tone(c,t,.15,'triangle',290*j,110*j,.1,.015,700)
    }else{
      noiseBurst(c,t,.13,whiteBuf,'bandpass',2700*j,720*j,2.2,.25,.012)
      noiseBurst(c,t,.11,pinkBuf,'highpass',950*j,380*j,.8,.14,.01)
      tone(c,t,.1,'sine',920*j,410*j,.065,.008)
    }
  }

  function hit(weight,crit){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.05)
    const heavy=weight==='heavy'
    const light=weight==='light'
    const punchF=heavy?150:light?210:178
    const punchEnd=heavy?36:light?56:44
    const punchDur=heavy?.2:light?.11:.15
    tone(c,t,punchDur,'sine',punchF*j,punchEnd*j,heavy?.62:.46,.003)
    tone(c,t,.075,'triangle',340*j,95*j,heavy?.28:.2,.002,900)
    noiseBurst(c,t,heavy?.13:.09,pinkBuf,'bandpass',860*j,240*j,1.1,heavy?.42:.3,.003)
    noiseBurst(c,t,.06,whiteBuf,'highpass',2400*j,3400*j,.7,crit?.36:.24,.002)
    if(crit){
      tone(c,t,.22,'sine',1480*j,1290*j,.19,.002)
      tone(c,t,.26,'triangle',2240*j,2060*j,.11,.002)
      tone(c,t,.18,'sine',98*j,34*j,.35,.004)
    }
  }

  function punchSwing(heavy){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.06)
    if(heavy){
      noiseBurst(c,t,.18,pinkBuf,'bandpass',940*j,175*j,1.4,.42,.018)
      noiseBurst(c,t,.13,whiteBuf,'bandpass',1760*j,340*j,2.5,.24,.01)
      tone(c,t,.15,'sine',142*j,50*j,.26,.012)
    }else{
      noiseBurst(c,t,.095,whiteBuf,'bandpass',1480*j,410*j,2.6,.22,.007)
      noiseBurst(c,t,.088,pinkBuf,'bandpass',760*j,250*j,1.5,.26,.008)
      tone(c,t,.06,'sine',195*j,82*j,.13,.005)
    }
  }

  function punchHit(heavy,crit){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.05)
    const fStart=heavy?142:168
    const fEnd=heavy?29:37
    const dur=heavy?.24:.17
    tone(c,t,dur,'sine',fStart*j,fEnd*j,heavy?.76:.62,.002)
    tone(c,t,.1,'triangle',275*j,66*j,heavy?.38:.28,.002,620)
    noiseBurst(c,t,heavy?.1:.072,pinkBuf,'bandpass',1120*j,260*j,1.2,heavy?.48:.36,.002)
    noiseBurst(c,t,.034,whiteBuf,'bandpass',1820*j,620*j,1.4,heavy?.28:.2,.0015)
    if(crit){
      tone(c,t,.28,'sine',98*j,25*j,.54,.003)
      tone(c,t,.095,'triangle',920*j,230*j,.24,.002,1650)
      noiseBurst(c,t,.055,whiteBuf,'bandpass',2200*j,740*j,1.6,.26,.002)
    }
  }

  function punchGuard(heavy){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.05)
    const sc=heavy?.86:1
    tone(c,t,.14,'sine',116*sc*j,38*j,heavy?.58:.44,.002)
    tone(c,t,.08,'triangle',195*sc*j,68*j,heavy?.24:.17,.002,480)
    noiseBurst(c,t,.092,pinkBuf,'lowpass',520*j,155*j,1.0,heavy?.42:.3,.002)
    noiseBurst(c,t,.052,whiteBuf,'bandpass',680*j,290*j,1.6,.12,.002)
  }

  function footstepDust(heavy){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.08)
    const dur=heavy?.15:.095
    noiseBurst(c,t,dur,whiteBuf,'bandpass',1620*j,620*j,1.1,heavy?.15:.095,.008)
    noiseBurst(c,t,dur+.02,pinkBuf,'lowpass',460*j,145*j,.9,heavy?.22:.14,.006)
    if(heavy){
      tone(c,t,.11,'sine',96*j,36*j,.22,.004)
    }
  }

  function footstep(running,heavy){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.09)
    const sc=heavy?1.35:running?1:.72
    tone(c,t,heavy?.085:.058,'sine',(heavy?88:102)*j,36*j,.095*sc,.004)
    noiseBurst(c,t,heavy?.085:.06,pinkBuf,'lowpass',(heavy?440:390)*j,150*j,.85,.085*sc,.007)
    if(running||heavy){
      noiseBurst(c,t+.008,heavy?.065:.048,whiteBuf,'bandpass',1350*j,680*j,1.2,.038*sc,.008)
    }
  }

  function land(heavy){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.07)
    tone(c,t,heavy?.19:.13,'sine',(heavy?118:106)*j,(heavy?30:38)*j,heavy?.42:.28,.003)
    tone(c,t,.085,'triangle',175*j,58*j,heavy?.2:.12,.003,420)
    noiseBurst(c,t,heavy?.18:.12,pinkBuf,'lowpass',(heavy?640:480)*j,140*j,.9,heavy?.3:.19,.005)
    noiseBurst(c,t+.006,heavy?.14:.09,whiteBuf,'bandpass',1650*j,540*j,1.15,heavy?.16:.1,.006)
  }

  function guard(heavy){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.04)
    const scale=heavy?.82:1
    tone(c,t,.14,'sine',122*scale*j,39*j,heavy?.62:.46,.002)
    tone(c,t,.09,'triangle',215*scale*j,78*j,heavy?.26:.19,.002,640)
    const partials=[240,368,545]
    for(let i=0;i<partials.length;i++){
      const f=partials[i]*scale*j
      tone(c,t,.09-i*.014,'triangle',f,f*.88,(heavy?.15:.11)/(1+i*.55),.002,880)
    }
    noiseBurst(c,t,.085,pinkBuf,'lowpass',620*j,190*j,1.1,heavy?.44:.32,.002)
    noiseBurst(c,t,.032,whiteBuf,'bandpass',820*j,460*j,1.8,.11,.002)
  }

  function deflect(streak){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const s=Math.max(0,Math.min(6,Number(streak)||0))
    const pitch=(1+s*.052)*jitter(.014)
    const heat=1+s*.055
    noiseBurst(c,t,.028,whiteBuf,'highpass',4100*pitch,6200*pitch,1.1,.38,.0008)
    tone(c,t,.022,'triangle',2380*pitch,740*pitch,.28,.0008)
    tone(c,t,.058,'sine',252*pitch,92*pitch,.25,.0015)
    const base=1240*pitch
    const modes=[
      [1.0,.72,.31,'sine'],
      [1.56,.62,.25,'triangle'],
      [2.28,.54,.19,'sine'],
      [3.18,.44,.14,'sine'],
      [4.36,.34,.095,'sine'],
      [5.64,.24,.065,'sine']
    ]
    for(let i=0;i<modes.length;i++){
      const m=modes[i]
      const f=base*m[0]
      tone(c,t,m[1],m[3],f*1.014,f,m[2]*(i>2?heat:1),.001)
    }
    const shim=3920*pitch
    tone(c,t,.54,'sine',shim,shim*.995,.09*heat,.002)
    tone(c,t,.54,'sine',shim+23,shim+18,.08*heat,.002)
  }

  function glint(perilousFlag){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.02)
    if(perilousFlag){
      noiseBurst(c,t,.14,whiteBuf,'bandpass',2200*j,3900*j,3.8,.22,.006)
      tone(c,t,.19,'sine',1760*j,1710*j,.18,.003)
      tone(c,t,.17,'triangle',2488*j,2420*j,.13,.003,4400)
      tone(c,t,.15,'sine',520*j,470*j,.12,.004)
    }else{
      noiseBurst(c,t,.095,whiteBuf,'bandpass',3100*j,5400*j,4.5,.15,.004)
      tone(c,t,.14,'sine',3120*j,3080*j,.115,.002)
      tone(c,t,.12,'sine',4680*j,4620*j,.075,.002)
      tone(c,t+.012,.11,'triangle',2080*j,2940*j,.06,.003,5200)
    }
  }

  function playerDeflected(){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.02)
    tone(c,t,.17,'sine',176*j,52*j,.54,.002)
    tone(c,t,.11,'triangle',310*j,108*j,.28,.002,920)
    noiseBurst(c,t,.042,whiteBuf,'highpass',2600*j,4200*j,1.0,.34,.001)
    noiseBurst(c,t,.12,pinkBuf,'bandpass',920*j,340*j,1.5,.28,.003)
    const clash=[845,1275,1890,2760]
    for(let i=0;i<clash.length;i++){
      const f=clash[i]*j
      tone(c,t,.42-i*.06,i%2?'triangle':'sine',f*1.04,f*.95,.25/(1+i*.32),.0015)
    }
    tone(c,t+.015,.26,'sawtooth',620*j,460*j,.085,.002,1650)
  }

  function riposte(){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.03)
    noiseBurst(c,t,.15,whiteBuf,'bandpass',3800*j,640*j,2.4,.38,.004)
    noiseBurst(c,t,.12,pinkBuf,'highpass',1100*j,420*j,1.0,.22,.003)
    tone(c,t,.095,'sine',220*j,74*j,.34,.002)
    tone(c,t,.14,'sawtooth',1750*j,2820*j,.11,.003,4600)
    tone(c,t+.01,.28,'sine',2340*j,2260*j,.19,.002)
    tone(c,t+.015,.26,'sine',3510*j,3420*j,.13,.002)
  }

  function perilous(kind){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const low=kind==='slam'?64:kind==='sweep'?78:92
    const chimeA=kind==='slam'?880:kind==='sweep'?988:1046
    const chimeB=kind==='slam'?1245:kind==='sweep'?1397:1480
    tone(c,t,.78,'sine',low*1.05,low*.88,.48,.012)
    tone(c,t,.68,'triangle',low*1.41,low*1.32,.22,.015,480)
    tone(c,t,.58,'sine',low*2.13,low*2.04,.16,.012)
    noiseBurst(c,t,.24,pinkBuf,'bandpass',620,240,2.4,.22,.015)
    tone(c,t,.36,'sine',chimeA,chimeA*.985,.22,.004)
    tone(c,t,.34,'triangle',chimeB,chimeB*.98,.16,.005,3600)
    tone(c,t+.055,.32,'sine',chimeB*1.5,chimeB*1.47,.1,.003)
  }

  function postureBreak(){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    tone(c,t,.58,'sine',138,32,.66,.004)
    tone(c,t,.32,'triangle',220,58,.32,.003,420)
    noiseBurst(c,t,.14,whiteBuf,'bandpass',2300,720,1.5,.38,.002)
    noiseBurst(c,t,.22,pinkBuf,'lowpass',920,180,.9,.34,.004)
    const bell=[332,528,864,1320,2040]
    for(let i=0;i<bell.length;i++){
      const f=bell[i]
      tone(c,t,.85-i*.1,i===1?'triangle':'sine',f*1.03,f*.96,.22/(1+i*.35),.003)
    }
  }

  function execute(){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    tone(c,t,.76,'sine',152,29,.74,.004)
    tone(c,t,.42,'triangle',260,64,.3,.003,600)
    noiseBurst(c,t,.28,whiteBuf,'bandpass',3800,440,1.6,.44,.003)
    noiseBurst(c,t,.34,pinkBuf,'lowpass',1100,190,.8,.36,.005)
    tone(c,t,.22,'sawtooth',1680,560,.16,.002,3200)
    const t2=t+.14
    tone(c,t2,.55,'sine',118,34,.52,.005)
    noiseBurst(c,t2,.24,whiteBuf,'bandpass',2900,520,1.9,.32,.004)
    const ring=[1320,1980,2840]
    for(let i=0;i<ring.length;i++){
      tone(c,t2,.92-i*.14,'sine',ring[i]*1.01,ring[i]*.99,.17/(1+i*.4),.004)
    }
  }

  function dash(perfect){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.05)
    noiseBurst(c,t,.16,whiteBuf,'bandpass',2100*j,540*j,2.2,.26,.008)
    noiseBurst(c,t,.18,pinkBuf,'bandpass',680*j,220*j,1.2,.2,.01)
    if(perfect){
      tone(c,t,.26,'sine',270,82,.32,.005)
      tone(c,t,.44,'sine',1175,1760,.16,.006)
      tone(c,t+.025,.42,'sine',1760,2350,.13,.004)
      tone(c,t+.04,.38,'triangle',3520,3480,.065,.004)
    }
  }

  function skill(family){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const heavy=family==='巨剑'||family==='巨斧'
    const fist=family==='拳击'
    noiseBurst(c,t,.54,pinkBuf,'bandpass',280,1450,1.4,.42,.06)
    noiseBurst(c,t+.14,.42,whiteBuf,'bandpass',1800,360,1.6,.28,.04)
    tone(c,t,.34,'sine',heavy?125:fist?160:145,heavy?38:48,.48,.012)
    if(fist){
      tone(c,t+.06,.24,'triangle',320,85,.34,.005,780)
      noiseBurst(c,t+.05,.18,pinkBuf,'lowpass',720,180,1.0,.36,.004)
    }else{
      const drawLo=heavy?520:780
      const drawHi=heavy?2100:3250
      tone(c,t,.24,'sawtooth',drawLo,drawHi,.12,.01,drawHi)
      tone(c,t+.08,.48,'sine',heavy?880:1320,heavy?860:1290,.16,.005)
      tone(c,t+.1,.42,'sine',heavy?1320:1980,heavy?1300:1950,.11,.005)
    }
  }

  function tagSwap(){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    noiseBurst(c,t,.18,whiteBuf,'bandpass',2400,620,2.0,.28,.006)
    tone(c,t,.14,'sawtooth',1120,2480,.1,.004,3400)
    tone(c,t,.32,'sine',1480,1460,.16,.003)
    const t2=t+.075
    tone(c,t2,.14,'sawtooth',1480,3120,.1,.004,4200)
    tone(c,t2,.38,'sine',1976,1950,.16,.003)
    tone(c,t2,.34,'sine',2960,2920,.09,.004)
  }

  function hurt(){
    const c=ready()
    if(!c)return
    const t=c.currentTime
    const j=jitter(.05)
    tone(c,t,.21,'sine',142*j,40*j,.54,.003)
    noiseBurst(c,t,.13,pinkBuf,'lowpass',480*j,140*j,1.0,.38,.003)
    tone(c,t+.02,.24,'triangle',190*j,136*j,.18,.008,520)
  }

  function heal(){
    const c=ready()
    if(!c)return
    for(const [i,note] of [440,659.25,880].entries()){
      tone(c,c.currentTime+i*.072,.5,'sine',note,note*1.005,.105,.008)
    }
  }

  const phrases=[
    [0,null,7,10,12,null,10,7,5,null,7,null,3,5,null,0],
    [0,3,null,5,7,null,12,null,15,null,12,10,7,null,5,null],
    [0,null,5,7,null,10,12,null,7,5,3,null,0,null,null,null],
    [7,null,5,3,0,null,3,5,7,null,10,7,5,null,3,null]
  ]
  let noteAt=0,tick=0,level=0
  function battleMusic(intensity){
    if(!ctx||muted||!intensity||document.hidden||ctx.state!=='running'){
      noteAt=0
      level=0
      tick=0
      return
    }
    const c=ctx
    const now=c.currentTime
    if(noteAt<now)noteAt=now+.018
    while(noteAt<now+.15){
      const t=noteAt
      const i=tick%16
      const phrase=Math.floor(tick/16)%4
      const bass=[110,87.31,98,82.41][phrase]
      if(level!==intensity){
        level=intensity
        tone(c,t,1.55,'sine',bass*2,bass,.065,.04)
      }
      if(i%8===0||i===6||level>1&&(i===3||i===11||i===14)){
        const strong=i%8===0
        const body=strong?56:85
        tone(c,t,.44,'sine',body*2.8,body,strong?.19:.103,.004)
        noiseBurst(c,t,.115,pinkBuf,'lowpass',950,120,.8,.085,.003)
      }
      if(level>=2&&(i%4===2||level===3&&i%2===1)){
        noiseBurst(c,t,.105,whiteBuf,'bandpass',3800,1500,1.6,.019,.003)
        tone(c,t,.08,'triangle',510,220,.028,.002,780)
      }
      if(i%8===0){
        tone(c,t,2.05,'triangle',bass,bass,.044,.09,415)
        tone(c,t,1.9,'sine',bass*1.5,bass*1.49,.042,.18)
      }
      const step=phrases[phrase][i]
      if(step!==null&&(level>1||i%2===0)){
        const n=220*Math.pow(2,step/12)
        tone(c,t,.54,'triangle',n*1.012,n,.044,.006,2160)
        tone(c,t,.17,'sine',n*2,n*2,.019,.002)
        tone(c,t+.18,.59,'sine',n,n,.012,.015)
      }
      noteAt+=30/[0,88,108,127][level]
      tick++
    }
  }

  window.CombatAudio={
    heal,
    battleMusic,
    unlock:unlock,
    setMuted:setMuted,
    isMuted:isMuted,
    swing:swing,
    hit:hit,
    punchSwing:punchSwing,
    punchHit:punchHit,
    punchGuard:punchGuard,
    footstepDust:footstepDust,
    footstep:footstep,
    land:land,
    guard:guard,
    deflect:deflect,
    glint:glint,
    playerDeflected:playerDeflected,
    riposte:riposte,
    perilous:perilous,
    postureBreak:postureBreak,
    execute:execute,
    dash:dash,
    skill:skill,
    tagSwap:tagSwap,
    hurt:hurt
  }
})()
