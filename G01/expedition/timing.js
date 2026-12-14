let defense=null,guardHeld=false,guardActive=false
const guardHeldSources=new Set()
let deflectUntil=0,parryUntil=0,deflectSpam=0,lastGuardTap=-10
let deflectStreak=0,lastDeflectTime=-10,deflectSide=0,deflectAnimUntil=0
let counterUntil=0,counterType='',staggerUntil=0,recoilUntil=0,guardBroken=false
let playerPosture=0,lastPlayerPostureHit=-10,shaQi=1
let perfectDodgeWindowUntil=0,perfectDodgeTriggered=false
function currentFamily(){
  return activeForm&&moves[activeForm]?moves[activeForm][0]:'单手剑'
}
function currentWeaponSpec(){
  return window.WeaponSpecs?window.WeaponSpecs.getFamily(currentFamily()):{parryWindow:.18,guardCostFactor:1,weight:'medium',hyperArmor:false,shaGain:.24,speedProfile:{windup:1.2,swing:1.6,recover:1.3},arcStyle:{color:0x70f4ff,secondary:0x164a78,radius:2.3,width:.9}}
}
function currentHeroPassive(){
  return window.WeaponSpecs?window.WeaponSpecs.getHeroPassive(role):{label:'均衡',postureBreakMult:1,deflectPostureMult:1,dashCdMult:1,perfectDodgeBonus:0,shaGainMult:1}
}
function strikeWindow(m){
  return strikeTiming(m,heroes[role].actions[m.kind].getClip().duration)
}
function canCancelMotion(m){
  if(!m)return true
  if(m.execute)return false
  if(m.kind==='roll'||m.kind==='shadowStep'){
    const len=heroes[role].actions[m.kind].getClip().duration
    return m.elapsed>=len*.72
  }
  const w=strikeWindow(m)
  return m.elapsed<w.early||m.elapsed>=w.release||m.connected
}
function findMikiriThreat(){
  if(!window.CombatAI)return null
  const threat=window.CombatAI.findIncomingThreat(player.position,.27)
  if(!threat||threat.perilous!=='thrust')return null
  const d=distance(threat.m)
  const maxR=(threat.activeStrike?.range||3.2)+2.4
  return d<=maxR?threat:null
}
function activateGuard(windowLen){
  if(motion)cancelAttack()
  recoilUntil=0
  guardActive=true
  deflectUntil=time+windowLen
  parryUntil=deflectUntil
  deflectAnimUntil=0
  engage()
  const h=heroes[role]
  const target=foe||window.CombatAI?.findIncomingThreat(player.position,.8)
  if(target)h.obj.rotation.y=bearing(target.m)
  animate('guard')
}
function beginGuard(src='key',hold=true){
  window.CombatAudio?.unlock()
  if(defeated||!ready)return
  if(fieldAction)return
  setCrouch(false)
  if(hold){
    guardHeldSources.add(src)
    guardHeld=true
  }
  if(motion?.execute||time<staggerUntil)return
  recoilUntil=0
  const mikiriThreat=findMikiriThreat()
  if(mikiriThreat&&canCancelMotion(motion)){
    performMikiri(mikiriThreat)
    return
  }
  if(time-lastGuardTap>.45)deflectSpam=0
  const baseWin=window.CombatAI.incomingOrb()?.235:currentWeaponSpec().parryWindow
  const scale=deflectSpam===0?1:deflectSpam===1?.67:.44
  const win=Math.max(.075,baseWin*scale)
  lastGuardTap=time
  deflectSpam=Math.min(3,deflectSpam+1)
  queued=0
  if(canCancelMotion(motion)){
    defense=null
    activateGuard(win)
  }else{
    const w=strikeWindow(motion)
    const buffer=Math.max(.22,w.release-motion.elapsed+.06)
    defense={type:'guard',until:time+buffer,window:win}
  }
}
function endGuard(src='key'){
  guardHeldSources.delete(src)
  if(!guardHeldSources.size){
    guardHeld=false
    guardActive=false
  }
}
function requestDefense(type){
  window.CombatAudio?.unlock()
  if(!ready||defeated)return
  if(type==='parry'||type==='guard'){
    beginGuard('tap',false)
    return
  }
  if(fieldAction||motion?.execute||time<staggerUntil)return
  setCrouch(false)
  recoilUntil=0
  const mikiriThreat=findMikiriThreat()
  if(mikiriThreat&&canCancelMotion(motion)){
    const dir=readDirection()
    const toEnemy=V(mikiriThreat.m.position.x-player.position.x,0,mikiriThreat.m.position.z-player.position.z).normalize()
    const neutral=dir.lengthSq()<.02
    const toward=!neutral&&dir.clone().normalize().dot(toEnemy)>=-.25
    if(neutral||toward){
      defense=null
      performMikiri(mikiriThreat)
      return
    }
  }
  if(dash>.16||motion?.kind==='shadowStep'||motion?.kind==='roll')return
  let buffer=.22
  if(motion){
    const w=strikeWindow(motion)
    if(motion.elapsed>=w.early&&!motion.connected)buffer=Math.max(buffer,w.release-motion.elapsed+.05)
  }
  defense={type:'dodge',until:time+buffer,direction:readDirection().clone()}
  queued=0
}
function resolveDefense(){
  if(defeated)return
  if(defense){
    if(time>defense.until){
      defense=null
    }else if(time>=staggerUntil&&!motion?.execute){
      const isDodge=defense.type==='dodge'
      if((!isDodge||dash<=0)&&canCancelMotion(motion)){
        let carryCombo=null
        if(motion&&!motion.skill&&!motion.execute&&!motion.tagSlash&&!motion.riposte&&motion.beats&&!motion.power){
          const w=strikeWindow(motion)
          const idx=motion.index+Number(motion.elapsed>=w.hit)
          if(idx<motion.beats.length)carryCombo={kind:motion.kind,index:idx,role}
        }
        const input=defense
        defense=null
        recoilUntil=0
        if(isDodge){
          guardActive=false
          deflectUntil=0
          parryUntil=0
          dodge(input.direction)
          if(carryCombo){
            const clipLen=heroes[role].actions.shadowStep?.getClip().duration||.32
            resume={...carryCombo,until:time+clipLen+.45}
          }
        }else{
          activateGuard(input.window||currentWeaponSpec().parryWindow||.18)
          if(carryCombo)resume={...carryCombo,until:time+.48}
        }
      }
    }
  }
  if(guardHeld&&!motion&&time>=staggerUntil&&time>=deflectAnimUntil&&time>=recoilUntil){
    guardActive=true
  }else if(!guardHeld){
    guardActive=false
  }
}
function eagerParry(){
  return canCancelMotion(motion)
}
function updatePlayerPosture(dt){
  if(playerPosture<=0)return
  const sinceHit=time-lastPlayerPostureHit
  if(guardActive&&sinceHit>.38){
    playerPosture=Math.max(0,playerPosture-26*dt)
  }else if(sinceHit>.9){
    const hpRatio=.45+.55*(hp/100)
    playerPosture=Math.max(0,playerPosture-13*hpRatio*dt)
  }
}
function addShaQi(amount){
  const mult=currentHeroPassive().shaGainMult||1
  shaQi=Math.min(3,Math.max(0,shaQi+amount*mult))
}
function showTiming(){
  const broken=findBrokenEnemy()
  const threat=window.CombatAI?.findIncomingThreat(player.position,.38)
  let text=''
  let stanceText=''
  if(defeated)text='败退中…'
  else if(broken){
    text=(broken.deathblowReady?'可忍杀':'背后忍杀')+' · J / 左键 / E'
    stanceText=text
  }else if(time<staggerUntil){
    text=guardBroken?'架势崩解':'受击硬直'
    stanceText=text
  }else if(time<recoilUntil){
    text='被弹开！右键 / F 迎击反击'
    stanceText='弹刀震退 · 可秒切格挡'
  }else if(fieldAction){
    if(fieldAction.kind==='jump')text=fieldAction.impact?'踏返压制':fieldAction.stomp?'踏返':'跃起 · 近身越过横扫可踏返'
    else text=fieldAction.done?'灵泉回复':'正在饮用 · 受击会打断'
    stanceText=text
  }else if(motion?.execute){
    text='忍杀处决'
    stanceText='忍 杀'
  }else if(motion?.power){
    const power=motion.power
    text=power.swing?'重击':power.flash?'蓄满 · 重击':'蓄力 · 松开 U 施放'
    stanceText=text
  }else if(motion?.riposte){
    text='弹反追斩'
    stanceText='瞬 斩'
  }else if(window.CombatAI.incomingOrb()){
    text='水球近身 · F 弹回'
    stanceText=text
  }else if(window.CombatAI.orbInFlight()){
    text='水球飞来 · 准备弹反'
    stanceText=text
  }else if(threat?.activeStrike?.orb){
    text='涌泉蟹蓄水 · 等球近身再弹反'
  }else if(threat&&threat.perilous){
    if(threat.perilous==='thrust'){
      text='危 · 突刺！空格 / F 看破'
      stanceText='危 · 可看破'
    }else if(threat.perilous==='sweep'){
      text='危 · 横扫！近身按 X 踏返'
      stanceText='横扫 · X 跳跃'
    }else{
      text='危 · 不可格挡！空格鬼步闪避'
      stanceText='危 · 鬼步闪避'
    }
  }else if(crouching){
    text='潜行 · 绕到未警觉守卫背后'
    stanceText='潜行'
  }else if(time<deflectAnimUntil){
    text=deflectStreak>1?'完美弹反 ×'+deflectStreak:'完美弹反！'
    stanceText=text
  }else if(guardActive){
    text=time<deflectUntil?'弹反判定窗口':'防御架势 · 恢复架势'
    stanceText='防御架势'
  }else if(motion?.kind==='shadowStep'||motion?.kind==='roll'){
    text=time<=perfectDodgeWindowUntil?'鬼步闪避':'疾步'
    stanceText='鬼步'
  }else if(time<counterUntil){
    text=counterType==='shadow'?'极限鬼步 · 突进反击':counterType==='mikiri'?'看破破势 · 追击':'弹反瞬斩 · J / 左键'
    stanceText=text
  }else if(motion){
    const w=strikeWindow(motion)
    const open=canCancelMotion(motion)
    text=w.phase+' · '+(defense?'防御已预输入':queued?'已接下一击':open?'可弹反 / 鬼步':'出招中')
  }else if(resume&&time<resume.until&&resume.index){
    text='可衔接第 '+(resume.index+1)+' 击'
  }else if(threat){
    text='来袭 · '+(controlMode==='mouse'?'右键 / F 弹反':'F 弹反')
  }
  $('phase').textContent=text
  const stanceEl=$('stanceTag')
  if(stanceEl)stanceEl.textContent=stanceText
  const pFill=$('playerPostureFill')
  if(pFill){
    const pct=Math.min(100,Math.max(0,playerPosture))
    pFill.style.width=pct+'%'
    pFill.classList.toggle('danger',pct>=72)
  }
  const pipsBox=$('shaPips')
  if(pipsBox){
    const children=pipsBox.children
    for(let i=0;i<children.length;i++){
      const fill=Math.max(0,Math.min(1,shaQi-i))
      children[i].classList.toggle('full',fill>=.999)
      const inner=children[i].firstElementChild
      if(inner)inner.style.transform='scaleY('+fill.toFixed(3)+')'
    }
  }
  const skillSpec=window.WeaponSpecs?.getSkill(currentFamily())
  const skillHint=$('skillHint')
  if(skillHint&&skillSpec){
    const readySkill=shaQi>=skillSpec.cost&&burst<=0
    skillHint.textContent='K · '+skillSpec.name+' ('+skillSpec.cost+'格)'
    skillHint.style.color=readySkill?'#ffe58f':'#8ec4be88'
  }
  const parryBtn=$('parry')
  if(parryBtn){
    parryBtn.textContent=guardActive?'格挡中':'弹反'
    parryBtn.style.opacity=time<staggerUntil?.5:1
  }
  const skillBtn=$('skill')
  if(skillBtn&&skillSpec){
    const canSkill=shaQi>=skillSpec.cost&&burst<=0
    skillBtn.textContent=burst>0?Math.ceil(burst)+' 秒':'杀意技'
    skillBtn.style.opacity=canSkill?1:.52
  }
}
