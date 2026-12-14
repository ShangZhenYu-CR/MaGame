window.WeaponSpecs=(()=>{
  const families={
    '单手剑':{
      range:3.35,
      arcDeg:108,
      maxTargets:2,
      hpDmg:11,
      postureDmg:13,
      guardPostureMult:.8,
      weight:'medium',
      hyperArmor:false,
      isUnarmed:false,
      trailScale:1.22,
      dustScale:1,
      parryWindow:.18,
      guardCostFactor:1,
      shaGain:.24,
      finisherMult:1.35,
      knockback:.55,
      speedProfile:{windup:.95,swing:1.88,recover:.86},
      arcStyle:{color:0x62f5ff,secondary:0x16497a,radius:1.85,width:.56},
      skillName:'惊涛三连斩',
      skillHits:[.22,.48,.76],
      skillDmg:14,
      skillPosture:18,
      skillRange:5.4,
      skillArcDeg:135,
      skillKnockback:1.05,
      skillCost:1,
      skillColor:0x5cfbff
    },
    '巨剑':{
      range:4.15,
      arcDeg:155,
      maxTargets:4,
      hpDmg:18,
      postureDmg:22,
      guardPostureMult:1.05,
      weight:'heavy',
      hyperArmor:true,
      isUnarmed:false,
      trailScale:1.38,
      dustScale:1.45,
      parryWindow:.16,
      guardCostFactor:.85,
      shaGain:.32,
      finisherMult:1.45,
      knockback:1.15,
      speedProfile:{windup:.78,swing:1.92,recover:.7},
      arcStyle:{color:0xffe494,secondary:0x0e6b8a,radius:2.55,width:.78},
      skillName:'断海裂空斩',
      skillHits:[.32,.7],
      skillDmg:25,
      skillPosture:32,
      skillRange:6.2,
      skillArcDeg:180,
      skillKnockback:1.75,
      skillCost:2,
      skillColor:0xffc95c
    },
    '巨斧':{
      range:3.85,
      arcDeg:140,
      maxTargets:3,
      hpDmg:20,
      postureDmg:26,
      guardPostureMult:1.22,
      weight:'heavy',
      hyperArmor:true,
      isUnarmed:false,
      trailScale:1.32,
      dustScale:1.45,
      parryWindow:.16,
      guardCostFactor:1.05,
      shaGain:.34,
      finisherMult:1.5,
      knockback:1.35,
      speedProfile:{windup:.74,swing:1.98,recover:.68},
      arcStyle:{color:0xffa64d,secondary:0xa61d24,radius:2.35,width:.82},
      skillName:'碎潮开山劈',
      skillHits:[.3,.68],
      skillDmg:28,
      skillPosture:38,
      skillRange:5.8,
      skillArcDeg:165,
      skillKnockback:2,
      skillCost:2,
      skillColor:0xff7a45
    },
    '剑盾':{
      range:3.15,
      arcDeg:102,
      maxTargets:2,
      hpDmg:10,
      postureDmg:16,
      guardPostureMult:.95,
      weight:'medium',
      hyperArmor:false,
      isUnarmed:false,
      trailScale:1.12,
      dustScale:1,
      parryWindow:.21,
      guardCostFactor:.6,
      shaGain:.25,
      finisherMult:1.3,
      knockback:.85,
      speedProfile:{windup:.92,swing:1.78,recover:.86},
      arcStyle:{color:0x8efae8,secondary:0xe8ffff,radius:1.72,width:.52},
      skillName:'潮壁盾击阵',
      skillHits:[.24,.55,.8],
      skillDmg:12,
      skillPosture:24,
      skillRange:5,
      skillArcDeg:150,
      skillKnockback:1.45,
      skillCost:1,
      skillColor:0x68f0ff
    },
    '拳击':{
      range:2.55,
      arcDeg:90,
      maxTargets:1,
      hpDmg:7,
      postureDmg:9,
      guardPostureMult:.72,
      weight:'light',
      hyperArmor:false,
      isUnarmed:true,
      trailScale:0,
      dustScale:1.25,
      parryWindow:.17,
      guardCostFactor:1.2,
      shaGain:.2,
      finisherMult:1.45,
      knockback:.38,
      speedProfile:{windup:1,swing:1.96,recover:.92},
      arcStyle:{color:0x8ef9ff,secondary:0x2088b8,radius:1.38,width:.42},
      skillName:'沧澜疾风破',
      skillHits:[.18,.36,.54,.76],
      skillDmg:9,
      skillPosture:13,
      skillRange:4.4,
      skillArcDeg:115,
      skillKnockback:.85,
      skillCost:1,
      skillColor:0x8ef9ff
    }
  }
  const passives=[
    {
      role:0,
      name:'马楠',
      label:'破势刚猛',
      desc:'架势破坏与弹反压制 +20%',
      postureBreakMult:1.2,
      deflectPostureMult:1.2,
      dashCdMult:1,
      perfectDodgeBonus:0,
      shaGainMult:1
    },
    {
      role:1,
      name:'蒋玲',
      label:'灵步连锋',
      desc:'闪避冷却 -15% · 极限闪避 +40ms · 杀意获取 +20%',
      postureBreakMult:1,
      deflectPostureMult:1,
      dashCdMult:.85,
      perfectDodgeBonus:.04,
      shaGainMult:1.2
    }
  ]
  function getFamily(family){
    return families[family]||families['单手剑']
  }
  function getSkill(family){
    const spec=getFamily(family)
    return {
      name:spec.skillName,
      range:spec.skillRange,
      arcDeg:spec.skillArcDeg,
      beats:spec.skillHits.slice(),
      hpDmg:spec.skillDmg,
      postureDmg:spec.skillPosture,
      knockback:spec.skillKnockback,
      cost:spec.skillCost,
      color:spec.skillColor,
      isUnarmed:spec.isUnarmed
    }
  }
  function getRiposte(family){
    const spec=getFamily(family)
    return {
      range:+(spec.range+.55).toFixed(2),
      arcDeg:Math.max(spec.arcDeg+18,128),
      hpDmg:Math.round(spec.hpDmg*1.45),
      postureDmg:Math.round(spec.postureDmg*1.65),
      knockback:+(spec.knockback*1.25).toFixed(2),
      shaGain:+(spec.shaGain*1.35).toFixed(2),
      arcColor:0xffe173,
      secondaryColor:spec.arcStyle.secondary,
      radius:+(spec.arcStyle.radius*1.12).toFixed(2),
      width:+(spec.arcStyle.width*1.15).toFixed(2),
      weight:spec.weight==='light'?'medium':spec.weight,
      isUnarmed:spec.isUnarmed,
      beat:.26
    }
  }
  function getMoveHit(kind,beatIndex=0,beatsLen=1,family){
    const resolved=family||(typeof moves!=='undefined'&&moves[kind]?moves[kind][0]:'单手剑')
    const spec=getFamily(resolved)
    const total=Math.max(1,beatsLen||1)
    const idx=Math.max(0,Math.min(total-1,beatIndex||0))
    if(kind==='riposte'){
      const rp=getRiposte(resolved)
      return {
        range:rp.range,
        arcDeg:rp.arcDeg,
        maxTargets:Math.max(spec.maxTargets,2),
        hpDmg:rp.hpDmg,
        postureDmg:rp.postureDmg,
        guardPostureMult:Math.max(1.1,spec.guardPostureMult*1.25),
        weight:rp.weight,
        hyperArmor:true,
        isUnarmed:spec.isUnarmed,
        knockback:rp.knockback,
        shaGain:rp.shaGain,
        isFinisher:true
      }
    }
    if(kind==='tide'){
      const sk=getSkill(resolved)
      const isFinisher=idx===total-1
      const mult=isFinisher?1.2:1
      return {
        range:sk.range,
        arcDeg:sk.arcDeg,
        maxTargets:Math.max(spec.maxTargets+2,4),
        hpDmg:Math.round(sk.hpDmg*mult),
        postureDmg:Math.round(sk.postureDmg*mult),
        guardPostureMult:Math.max(1,spec.guardPostureMult*1.15),
        weight:'heavy',
        hyperArmor:true,
        isUnarmed:spec.isUnarmed,
        knockback:sk.knockback*mult,
        shaGain:0,
        isFinisher
      }
    }
    if(kind==='tagSlash'){
      return {
        range:spec.range+.85,
        arcDeg:Math.max(spec.arcDeg,135),
        maxTargets:Math.max(spec.maxTargets+1,3),
        hpDmg:Math.round(spec.hpDmg*1.35),
        postureDmg:Math.round(spec.postureDmg*1.4),
        guardPostureMult:spec.guardPostureMult*1.15,
        weight:spec.weight==='light'?'medium':spec.weight,
        hyperArmor:true,
        isUnarmed:spec.isUnarmed,
        knockback:spec.knockback*1.25,
        shaGain:+(spec.shaGain*1.25).toFixed(2),
        isFinisher:true
      }
    }
    const isFinisher=total>1&&idx===total-1
    const pace=total>=6?.68:total>=4?.84:total===1?1.12:1
    const mult=(isFinisher?spec.finisherMult:1)*pace
    return {
      range:+(spec.range+(isFinisher?.2:0)).toFixed(2),
      arcDeg:Math.min(180,spec.arcDeg+(isFinisher?15:0)),
      maxTargets:spec.maxTargets+(isFinisher&&spec.maxTargets<4?1:0),
      hpDmg:Math.max(1,Math.round(spec.hpDmg*mult)),
      postureDmg:Math.max(1,Math.round(spec.postureDmg*mult)),
      guardPostureMult:spec.guardPostureMult,
      weight:spec.weight,
      hyperArmor:spec.hyperArmor||isFinisher&&spec.weight==='medium',
      isUnarmed:spec.isUnarmed,
      knockback:+(spec.knockback*(isFinisher?spec.finisherMult:1)).toFixed(2),
      shaGain:+(spec.shaGain*(isFinisher?1.2:1)).toFixed(2),
      isFinisher
    }
  }
  function getHeroPassive(role){
    return passives[role?1:0]
  }
  return {families,getFamily,getMoveHit,getSkill,getRiposte,getHeroPassive}
})()
