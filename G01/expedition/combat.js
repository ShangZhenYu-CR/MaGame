const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const angle=(axis,degrees)=>new T.Quaternion().setFromAxisAngle(axis,degrees*Math.PI/180)
const durations={
  slash:.62,
  returnCut:.57,
  tide:.94,
  roll:.76,
  guard:.6,
  deflectL:.34,
  deflectR:.34,
  shadowStep:.32,
  hitLight:.28,
  guardBreak:.76,
  execute:.78,
  tagSlash:.46,
  riposte:.38,
  deflectedRecoil:.4,
  deathFall:.85
}
function battleClip(model,idle,kind){
  const rig=model.clone(true)
  rig.scale.setScalar(1)
  rig.position.set(0,0,0)
  rig.quaternion.identity()
  const mixer=new T.AnimationMixer(rig)
  mixer.clipAction(idle).play()
  mixer.update(0)
  const bone=n=>rig.getObjectByName('mixamorig'+n)
  const world=b=>b.getWorldQuaternion(new T.Quaternion())
  const rest=new Map()
  rig.traverse(b=>{if(b.isBone)rest.set(b,b.quaternion.clone())})
  const footBones=['LeftFoot','RightFoot','LeftToeBase','RightToeBase'].map(bone).filter(Boolean)
  const lowestFoot=()=>{
    rig.updateMatrixWorld(true)
    let low=Infinity
    for(const b of footBones)low=Math.min(low,b.getWorldPosition(V()).y)
    return low
  }
  const restFloorY=lowestFoot()
  const hip=bone('Hips'),base=hip.position.clone()
  const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
  const duration=durations[kind],times=[],positions=[],samples=new Map()
  const rotate=(name,axis,degrees)=>{
    const b=bone(name)
    if(!b)return
    b.quaternion.copy(world(b.parent).invert().multiply(angle(axis,degrees)).multiply(world(b)))
  }
  function aim(name,child,x,y,z){
    const b=bone(name),c=bone(child)
    if(!b||!c)return
    const q=world(b)
    const dir=c.position.clone().normalize().applyQuaternion(q)
    const target=V(x,y,z)
    if(target.lengthSq()<1e-6)return
    const delta=new T.Quaternion().setFromUnitVectors(dir,target.normalize())
    b.quaternion.copy(world(b.parent).invert().multiply(delta).multiply(q))
  }
  const curlHand=(side,strength=1)=>{
    const idx=bone(side+'HandIndex1'),pnk=bone(side+'HandPinky1')
    if(!idx||!pnk)return
    const across=idx.getWorldPosition(V()).sub(pnk.getWorldPosition(V())).normalize()
    const dir=side==='Right'?1:-1
    for(const finger of ['Index','Middle','Ring','Pinky']){
      for(const [j,a] of [47,34,15].entries())rotate(side+'Hand'+finger+(j+1),across,dir*a*strength)
    }
  }
  const feet=['Left','Right'].map(side=>{
    const foot=bone(side+'Foot')
    const thigh=bone(side+'UpLeg'),shin=bone(side+'Leg')
    const origin=foot.getWorldPosition(V()),orientation=world(foot)
    const a=shin.position.length(),b=foot.position.length()
    const sign=side==='Left'?1:-1
    return (stride,lift,spread)=>{
      const start=thigh.getWorldPosition(V())
      const end=origin.clone().add(V(sign*spread,lift,stride))
      const axis=end.sub(start)
      const length=Math.min(axis.length(),a+b-.0001)
      axis.normalize()
      const center=(a*a-b*b+length*length)/(2*length)
      const normal=V(sign*.28,0,1).projectOnPlane(axis).normalize()
      const knee=axis.clone().multiplyScalar(center).addScaledVector(normal,Math.sqrt(Math.max(0,a*a-center*center)))
      aim(side+'UpLeg',side+'Leg',...knee.toArray())
      aim(side+'Leg',side+'Foot',...axis.multiplyScalar(length).sub(knee).toArray())
      foot.quaternion.copy(world(shin).invert().multiply(orientation))
    }
  })
  for(let i=0;i<=48;i++){
    const t=i/48
    times.push(t*duration)
    for(const [b,q] of rest)b.quaternion.copy(q)
    hip.position.copy(base)
    if(kind==='roll'){
      const tuck=ease(t,0,.29)*(1-ease(t,.68,1))
      const spin=360*ease(t,.055,.905)
      for(const side of ['Right','Left']){
        const sign=side==='Right'?-1:1
        const thigh=(98+sign*13)*tuck*Math.PI/180
        const shin=(-47+sign*9)*tuck*Math.PI/180
        aim(side+'UpLeg',side+'Leg',sign*.12,-Math.cos(thigh),Math.sin(thigh))
        aim(side+'Leg',side+'Foot',sign*.04,-Math.cos(shin),Math.sin(shin))
        aim(side+'Arm',side+'ForeArm',sign*.42,-1,.62+tuck*.66)
        aim(side+'ForeArm',side+'Hand',-sign*.36,.17+.86*tuck,1-.82*tuck)
        rotate(side+'Foot',X,29*tuck)
      }
      rotate('Spine',X,29*tuck)
      rotate('Spine1',X,21*tuck)
      rotate('Spine2',X,14*tuck)
      rotate('Neck',X,30*tuck)
      rotate('Head',X,24*tuck)
      rotate('Hips',Z,17*tuck)
      rotate('Hips',X,spin)
      const pos=n=>bone(n).getWorldPosition(V())
      const head=pos('Head').lerp(pos('Neck'),-1.35)
      let floor=Math.min(head.y-.063,pos('Spine2').y-.069,pos('Spine').y-.07,pos('Hips').y-.078)
      for(const side of ['Right','Left']){
        for(const [name,r] of [['Leg',.037],['ToeBase',.016],['Foot',.061],['Arm',.042],['ForeArm',.032],['Hand',.035]]){
          floor=Math.min(floor,pos(side+name).y-r)
        }
      }
      hip.position.y-=floor
      hip.position.x+=.038*tuck*Math.sin(spin*Math.PI/180)
    }else if(kind==='guard'){
      const breath=Math.sin(t*Math.PI*2)
      hip.position.add(V(-.022,-.124+.007*breath,-.032))
      rotate('Hips',Y,-24)
      rotate('Spine',X,18+1.6*breath)
      rotate('Spine1',Y,17)
      rotate('Spine2',Z,-7)
      rotate('Neck',Y,11)
      rotate('Head',X,-12)
      feet[0](.19,0,.115)
      feet[1](-.2,0,.135)
      aim('RightArm','RightForeArm',-.12,-.28+.03*breath,.92)
      aim('RightForeArm','RightHand',.68,.64+.04*breath,.52)
      aim('RightHand','RightHandMiddle1',.56,.74,.48)
      curlHand('Right',1)
      aim('LeftArm','LeftForeArm',.24,-.26+.03*breath,.94)
      aim('LeftForeArm','LeftHand',-.34,.54+.03*breath,.84)
      aim('LeftHand','LeftHandMiddle1',-.22,.58,.82)
      curlHand('Left',.92)
    }else if(kind==='deflectL'||kind==='deflectR'){
      const left=kind==='deflectL'
      const dir=left?1:-1
      const snap=ease(t,0,.18)*(1-ease(t,.52,1))
      const recoil=ease(t,.04,.28)*(1-ease(t,.58,1))
      hip.position.add(V(.052*dir*snap,-.104-.026*recoil,-.054*recoil))
      rotate('Hips',Y,-18+36*dir*snap)
      rotate('Spine',X,15-6*recoil)
      rotate('Spine1',Y,12+38*dir*snap)
      rotate('Spine2',Z,13*dir*snap)
      rotate('Neck',Y,-26*dir*snap)
      rotate('Head',X,-8)
      feet[0](left?.18+.055*snap:.15,left?.018*Math.sin(Math.PI*snap):0,.11)
      feet[1](left?-.18-.035*recoil:-.18-.055*snap,left?0:.018*Math.sin(Math.PI*snap),.125)
      if(left){
        aim('RightArm','RightForeArm',-.14+.72*snap,-.3+.66*snap,.88-.24*snap)
        aim('RightForeArm','RightHand',.62+.68*snap,.58+.48*snap,.56-.18*snap)
        aim('RightHand','RightHandMiddle1',.34+.74*snap,.66+.26*snap,.5)
        aim('LeftArm','LeftForeArm',.26+.54*snap,-.28+.34*snap,.9-.22*snap)
        aim('LeftForeArm','LeftHand',-.12+.68*snap,.52+.36*snap,.84-.22*snap)
      }else{
        aim('RightArm','RightForeArm',-.18-.82*snap,-.3+.66*snap,.86-.28*snap)
        aim('RightForeArm','RightHand',.54-1.36*snap,.6+.42*snap,.56-.2*snap)
        aim('RightHand','RightHandMiddle1',-.86*snap,.64+.28*snap,.52)
        aim('LeftArm','LeftForeArm',.24-.46*snap,-.3+.26*snap,.88)
        aim('LeftForeArm','LeftHand',-.34-.52*snap,.52+.26*snap,.82)
      }
      curlHand('Right',1)
      curlHand('Left',.94)
    }else if(kind==='riposte'){
      const load=ease(t,0,.14)*(1-ease(t,.14,.25))
      const slash=ease(t,.12,.3)*(1-ease(t,.64,1))
      const stepF=ease(t,.04,.26)*(1-ease(t,.72,1))
      hip.position.add(V(.054*slash,-.125*load-.108*slash,-.045*load+.22*slash))
      rotate('Hips',Y,-28*load+44*slash)
      rotate('Spine',X,18*load+24*slash)
      rotate('Spine1',Y,-32*load+52*slash)
      rotate('Spine2',Z,-11*load+13*slash)
      rotate('Neck',Y,26*load-42*slash)
      rotate('Head',X,-13*slash)
      feet[0](.3*stepF,.05*Math.sin(Math.PI*ease(t,.04,.32)),.105*stepF)
      feet[1](-.2*stepF,0,.105*stepF)
      aim('RightArm','RightForeArm',-.42-.48*load+1.18*slash,-.55+.78*load+.36*slash,.35-.25*load+.68*slash)
      aim('RightForeArm','RightHand',-.25-.52*load+1.26*slash,.28+.48*load-.22*slash,.58-.32*load+.52*slash)
      aim('RightHand','RightHandMiddle1',-.4*load+.88*slash,.22-.12*slash,.76)
      curlHand('Right',1)
      aim('LeftArm','LeftForeArm',.38+.48*slash,-.65+.35*load+.28*slash,.35+.45*load-.52*slash)
      aim('LeftForeArm','LeftHand',-.24-.32*slash,.26+.28*load,.78-.52*slash)
      curlHand('Left',.88)
    }else if(kind==='deflectedRecoil'){
      const shock=ease(t,0,.16)*(1-ease(t,.58,1))
      const wobble=Math.sin(t*Math.PI*2.5)*.22*shock
      hip.position.add(V(-.048*shock,-.105*shock,-.17*shock))
      rotate('Hips',Y,-34*shock+10*wobble)
      rotate('Spine',X,-26*shock)
      rotate('Spine1',Y,-36*shock+12*wobble)
      rotate('Spine2',Z,-17*shock)
      rotate('Neck',Y,28*shock)
      rotate('Head',X,-15*shock)
      feet[0](.05*shock,.025*ease(t,0,.18)*(1-ease(t,.18,.38)),.135*shock)
      feet[1](-.23*shock,0,.155*shock)
      aim('RightArm','RightForeArm',-.35-.72*shock,-.68+1.16*shock,.28-.56*shock)
      aim('RightForeArm','RightHand',-.2-.66*shock,.2+.68*shock,.55-.78*shock)
      aim('RightHand','RightHandMiddle1',-.58*shock,.64*shock+.15,.45-.55*shock)
      curlHand('Right',.9)
      aim('LeftArm','LeftForeArm',.45+.36*shock,-.68+.42*shock,.35+.32*shock)
      aim('LeftForeArm','LeftHand',-.12+.38*shock,.25+.42*shock,.82)
      curlHand('Left',.75)
    }else if(kind==='deathFall'){
      const buckle=ease(t,0,.34)
      const fall=ease(t,.26,.88)
      const slump=ease(t,.56,1)
      hip.position.add(V(.03*fall,-.13*buckle-.37*fall,-.06*buckle-.22*fall))
      rotate('Hips',Y,-18*buckle-12*fall)
      rotate('Hips',X,-66*fall)
      rotate('Spine',X,-22*buckle-26*fall)
      rotate('Spine1',X,-16*buckle-14*fall)
      rotate('Spine2',Z,12*fall)
      rotate('Neck',X,-22*buckle-16*fall)
      rotate('Head',X,-18*fall-10*slump)
      for(const side of ['Left','Right']){
        const s=side==='Left'?1:-1
        const thigh=(24*buckle+58*fall)*Math.PI/180
        const shin=(-58*buckle-26*fall)*Math.PI/180
        aim(side+'UpLeg',side+'Leg',s*(.12+.18*fall),-Math.cos(thigh),Math.sin(thigh))
        aim(side+'Leg',side+'Foot',s*(.08+.12*fall),-Math.cos(shin),Math.sin(shin))
        rotate(side+'Foot',X,24*fall)
      }
      aim('RightArm','RightForeArm',-.48-.52*fall,-.72+.28*buckle-.18*slump,.15-.38*fall)
      aim('RightForeArm','RightHand',-.45-.48*fall,-.18-.42*slump,.32-.36*fall)
      curlHand('Right',.45*(1-.5*slump))
      aim('LeftArm','LeftForeArm',.48+.54*fall,-.7+.24*buckle-.2*slump,.18-.34*fall)
      aim('LeftForeArm','LeftHand',.42+.46*fall,-.16-.44*slump,.3-.32*fall)
      curlHand('Left',.35*(1-.6*slump))
    }else if(kind==='shadowStep'){
      const dash=ease(t,0,.25)*(1-ease(t,.66,1))
      const stride=ease(t,.04,.34)-ease(t,.68,1)
      hip.position.add(V(0,-.185*dash,.15*dash))
      rotate('Hips',Y,-25*dash)
      rotate('Spine',X,38*dash)
      rotate('Spine1',X,20*dash)
      rotate('Spine2',Y,17*dash)
      rotate('Neck',X,-28*dash)
      rotate('Head',X,-17*dash)
      feet[0](.3*stride,.035*Math.sin(Math.PI*dash),.095*dash)
      feet[1](-.28*stride,0,.105*dash)
      aim('RightArm','RightForeArm',-.42-.24*dash,-.85+.22*dash,-.15-.7*dash)
      aim('RightForeArm','RightHand',-.28,-.35,-.88*dash+.35*(1-dash))
      aim('RightHand','RightHandMiddle1',-.15,-.25,-.92*dash+.4*(1-dash))
      curlHand('Right',.95)
      aim('LeftArm','LeftForeArm',.35,-.68+.16*dash,.55+.45*dash)
      aim('LeftForeArm','LeftHand',-.32,.12+.24*dash,.92)
      curlHand('Left',.82)
    }else if(kind==='hitLight'){
      const hit=ease(t,0,.22)*(1-ease(t,.5,1))
      hip.position.add(V(.025*hit,-.055*hit,-.11*hit))
      rotate('Hips',Y,-14*hit)
      rotate('Spine',X,-22*hit)
      rotate('Spine1',X,-14*hit)
      rotate('Spine2',Z,-11*hit)
      rotate('Neck',X,-16*hit)
      rotate('Head',X,-10*hit)
      feet[0](-.08*hit,.02*hit,.06*hit)
      feet[1](-.14*hit,0,.09*hit)
      aim('RightArm','RightForeArm',-.52-.25*hit,-.78+.25*hit,.22-.2*hit)
      aim('RightForeArm','RightHand',-.35,.15+.28*hit,.75-.25*hit)
      curlHand('Right',.8)
      aim('LeftArm','LeftForeArm',.52+.28*hit,-.72+.3*hit,.28)
      aim('LeftForeArm','LeftHand',.25+.25*hit,.22+.28*hit,.75-.22*hit)
      curlHand('Left',.7)
    }else if(kind==='guardBreak'){
      const shock=ease(t,0,.22)*(1-ease(t,.76,1))
      const sway=Math.sin(t*Math.PI*3)*.35*shock
      hip.position.add(V(.05*sway,-.13*shock,-.19*shock))
      rotate('Hips',Y,-20*shock+14*sway)
      rotate('Spine',X,-32*shock)
      rotate('Spine1',X,-20*shock)
      rotate('Spine2',Z,14*sway)
      rotate('Neck',X,-24*shock)
      rotate('Head',X,-16*shock)
      feet[0](.06*shock,.03*ease(t,0,.2)*(1-ease(t,.2,.4)),.14*shock)
      feet[1](-.24*shock,.02*shock,.16*shock)
      aim('RightArm','RightForeArm',-.92*shock-.25,-.38+.42*shock,-.28*shock+.2)
      aim('RightForeArm','RightHand',-.88*shock-.15,.12+.32*shock,-.12*shock+.3)
      curlHand('Right',.6)
      aim('LeftArm','LeftForeArm',.92*shock+.25,-.34+.46*shock,-.22*shock+.2)
      aim('LeftForeArm','LeftHand',.88*shock+.15,.18+.32*shock,-.1*shock+.3)
      curlHand('Left',.55)
    }else if(kind==='execute'){
      const coil=ease(t,0,.16)*(1-ease(t,.16,.3))
      const thrust=ease(t,.15,.3)*(1-ease(t,.38,.5))
      const cleave=ease(t,.44,.66)*(1-ease(t,.76,1))
      const stepF=ease(t,.12,.32)*(1-ease(t,.78,1))
      hip.position.add(V(.045*cleave,-.11*coil-.095*thrust-.07*cleave,-.08*coil+.18*thrust+.11*cleave))
      rotate('Hips',Y,-28*coil+12*thrust+42*cleave)
      rotate('Spine',X,18*coil+24*thrust+14*cleave)
      rotate('Spine1',Y,-24*coil+16*thrust+38*cleave)
      rotate('Spine2',Z,-10*thrust+12*cleave)
      rotate('Neck',Y,20*coil-14*thrust-34*cleave)
      rotate('Head',X,-12*thrust-8*cleave)
      feet[0](.27*stepF,.045*Math.sin(Math.PI*ease(t,.12,.36)),.09*stepF)
      feet[1](-.16*stepF,0,.09*stepF)
      aim('RightArm','RightForeArm',-.32-.28*coil+.22*thrust+.78*cleave,-.82+.35*coil+.78*thrust+.92*cleave,.25-.55*coil+.82*thrust+.35*cleave)
      aim('RightForeArm','RightHand',-.15-.25*coil+.12*thrust+.95*cleave,.15+.1*coil+.22*thrust+.52*cleave,.55-.45*coil+.98*thrust+.22*cleave)
      aim('RightHand','RightHandMiddle1',.65*cleave,.12+.28*cleave,.95-.25*cleave)
      curlHand('Right',1)
      aim('LeftArm','LeftForeArm',.42+.28*thrust+.45*cleave,-.72+.35*thrust+.25*cleave,.25+.45*coil-.45*cleave)
      aim('LeftForeArm','LeftHand',-.22+.35*cleave,.25+.25*coil,.72-.45*cleave)
      curlHand('Left',.9)
    }else if(kind==='tagSlash'){
      const rush=ease(t,0,.26)*(1-ease(t,.32,.52))
      const slash=ease(t,.22,.52)*(1-ease(t,.68,1))
      const stepF=ease(t,.05,.35)*(1-ease(t,.72,1))
      hip.position.add(V(.045*slash,-.12*rush-.085*slash,.15*rush+.12*slash))
      rotate('Hips',Y,-32*rush+36*slash)
      rotate('Spine',X,26*rush+14*slash)
      rotate('Spine1',Y,-34*rush+44*slash)
      rotate('Spine2',Z,-10*rush+9*slash)
      rotate('Neck',Y,28*rush-38*slash)
      rotate('Head',X,-16*rush-8*slash)
      feet[0](.28*stepF,.055*Math.sin(Math.PI*ease(t,.05,.4)),.09*stepF)
      feet[1](-.18*stepF,0,.09*stepF)
      aim('RightArm','RightForeArm',-.45-.45*rush+1.05*slash,-.78+.15*rush+.88*slash,.2-.55*rush+.68*slash)
      aim('RightForeArm','RightHand',-.2-.55*rush+1.15*slash,.12-.18*rush+.62*slash,.65-.65*rush+.42*slash)
      aim('RightHand','RightHandMiddle1',-.45*rush+.78*slash,.12+.35*slash,.72)
      curlHand('Right',1)
      aim('LeftArm','LeftForeArm',.4+.45*slash,-.76+.4*rush+.35*slash,.25+.55*rush-.55*slash)
      aim('LeftForeArm','LeftHand',-.28-.35*slash,.22+.3*rush,.75-.55*slash)
      curlHand('Left',.85)
    }else{
      const reverse=kind==='returnCut',skill=kind==='tide'
      const load=ease(t,0,.27),turn=ease(t,.28,.56),recover=ease(t,.66,1)
      const windup=load-turn,finish=turn-recover
      const sign=reverse?-1:1
      const sweep=sign*(windup-finish)
      const step=ease(t,.1,.43)-ease(t,.69,1)
      const lift=Math.sin(Math.PI*step)*.057
      const pressure=.56*windup+finish
      hip.position.add(V(.035*sign*finish,-.084*pressure-.02*step,.085*finish-.026*windup))
      rotate('Hips',Y,-17*sign*(load-2*ease(t,.19,.49)+recover))
      rotate('Spine',X,6+14*finish+(skill?17*finish-13*windup:0))
      rotate('Spine1',Y,-27*sweep)
      rotate('Spine2',Z,-8*sign*pressure)
      rotate('Neck',Y,32*sweep)
      rotate('Head',X,-10*finish)
      feet[reverse?1:0](.208*step,lift,.079*step)
      feet[reverse?0:1](0,0,0)
      aim('LeftArm','LeftForeArm',.45+.41*finish,-.8+.51*pressure,.15+.63*sweep)
      aim('LeftForeArm','LeftHand',-.3-.51*sweep,.21+.35*windup,.74-.64*finish)
      const arc=sign*(ease(t,0,.29)-2*ease(t,.3,.57)+recover)
      aim('RightArm','RightForeArm',-.37-.83*sweep,-.91+.71*pressure,.34+.25*turn-.24*sweep)
      aim('RightForeArm','RightHand',-.98*arc,.06+.59*arc,.88-.28*windup)
      if(skill){
        aim('RightArm','RightForeArm',-.35,-.77+1.77*windup,.62)
        aim('RightForeArm','RightHand',.25,.23+windup-.91*finish,.81)
      }
      aim('RightHand','RightHandMiddle1',-.7*arc,.1,.85)
      curlHand('Right',1)
    }
    if(kind!=='roll'&&kind!=='deathFall'){
      const curFootY=lowestFoot()
      if(Number.isFinite(curFootY)&&Number.isFinite(restFloorY))hip.position.y+=restFloorY-curFootY
    }
    positions.push(...hip.position.toArray())
    for(const [b,q] of rest){
      if(!samples.has(b.name))samples.set(b.name,[])
      samples.get(b.name).push(...b.quaternion.toArray())
    }
  }
  if(kind==='roll'){
    const raw=positions.slice()
    for(let i=2;i<47;i++){
      positions[3*i+1]=[1,4,6,4,1].reduce((sum,w,k)=>sum+w*raw[(i+k-2)*3+1],0)/16
    }
  }else if(kind!=='deathFall'){
    const raw=positions.slice()
    if(kind==='guard'){
      for(let i=0;i<48;i++){
        const p=(i+47)%48,n=(i+1)%48
        positions[3*i+1]=.25*raw[3*p+1]+.5*raw[3*i+1]+.25*raw[3*n+1]
      }
      positions[3*48+1]=positions[1]
    }else{
      for(let i=1;i<48;i++){
        positions[3*i+1]=.25*raw[3*(i-1)+1]+.5*raw[3*i+1]+.25*raw[3*(i+1)+1]
      }
    }
  }
  const tracks=idle.tracks.map(track=>{
    const [name,type]=track.name.split('.')
    if(name===hip.name&&type==='position')return new T.VectorKeyframeTrack(track.name,times,positions)
    if(type==='quaternion'&&samples.has(name))return new T.QuaternionKeyframeTrack(track.name,times,samples.get(name))
    return new track.constructor(track.name,[0],track.values.slice(0,track.getValueSize()))
  })
  return new T.AnimationClip(kind,duration,tracks)
}
const trailModes={
  normal:{body:0x0696e8,core:0xf6ffff,boost:1.15,width:.74,extend:1.12},
  skill:{body:0x14e8ff,core:0xffe88c,boost:1.55,width:.88,extend:1.38},
  counter:{body:0xff3824,core:0xffe26a,boost:1.6,width:.84,extend:1.28},
  execute:{body:0xe61c2e,core:0xfff2b0,boost:1.78,width:.9,extend:1.45},
  tag:{body:0x1ce6d8,core:0xffe07a,boost:1.55,width:.84,extend:1.32},
  deflect:{body:0xffb838,core:0xfffbe0,boost:1.45,width:.62,extend:1.16},
  riposte:{body:0xffb824,core:0xffffeb,boost:1.72,width:.88,extend:1.4}
}
const fallbackTrailScale={'单手剑':1.22,'剑盾':1.12,'巨剑':1.38,'巨斧':1.32,'拳击':0}
const TRAIL_SEGS=28
function catmullPoint(p0,p1,p2,p3,u,out){
  const u2=u*u,u3=u2*u
  return out.set(
    .5*(2*p1.x+(-p0.x+p2.x)*u+(2*p0.x-5*p1.x+4*p2.x-p3.x)*u2+(-p0.x+3*p1.x-3*p2.x+p3.x)*u3),
    .5*(2*p1.y+(-p0.y+p2.y)*u+(2*p0.y-5*p1.y+4*p2.y-p3.y)*u2+(-p0.y+3*p1.y-3*p2.y+p3.y)*u3),
    .5*(2*p1.z+(-p0.z+p2.z)*u+(2*p0.z-5*p1.z+4*p2.z-p3.z)*u2+(-p0.z+3*p1.z-3*p2.z+p3.z)*u3)
  )
}
function buildBoxingWrap(parent,ink,goldTrim,glow){
  const wrap=group(parent)
  const band=part(wrap,new T.CylinderGeometry(.029,.033,.086,10),ink,0,0,0)
  band.material.roughness=.62
  band.material.metalness=.22
  for(const y of [-.034,0,.034]){
    const ringBand=part(wrap,new T.TorusGeometry(.032,.0045,5,12),goldTrim,0,y,0)
    ringBand.rotation.x=Math.PI/2
  }
  const plate=part(wrap,new T.BoxGeometry(.054,.044,.018),ink,0,.01,.026)
  plate.material.metalness=.48
  plate.material.roughness=.38
  part(wrap,new T.BoxGeometry(.042,.014,.022),goldTrim,0,.016,.028)
  part(wrap,new T.BoxGeometry(.026,.007,.024),glow,0,.016,.03,true)
  return wrap
}
function buildKnuckleGuard(parent,ink,goldTrim,glow){
  const guard=group(parent)
  const cuff=part(guard,new T.BoxGeometry(.062,.028,.052),ink,0,0,0)
  cuff.material.roughness=.55
  cuff.material.metalness=.35
  const bar=part(guard,new T.BoxGeometry(.066,.014,.016),goldTrim,0,.008,.024)
  bar.material.metalness=.72
  bar.material.roughness=.28
  for(const x of [-.02,0,.02])part(guard,new T.OctahedronGeometry(.0075),glow,x,.01,.031,true)
  return guard
}
function tideBlade(obj,theme){
  const mount=group(obj),blade=group(mount)
  blade.scale.setScalar(.85)
  const steel=theme?.blade??0x1b3346
  const jade=theme?.blade??0x0b7f92
  const trim=theme?.trim??0xd8a84a
  const glow=theme?.edge??0x72fff3
  const edgeFront=theme?.edge??0xf2ffff
  const edgeBack=theme?.blade??0x2a546d
  const hiltCol=theme?.hilt??0x142230
  part(blade,new T.CylinderGeometry(.014,.016,.22,8),hiltCol,0,-.01,0)
  for(let i=-3;i<=3;i++){
    const r=part(blade,new T.TorusGeometry(.0165,.0026,4,10),trim,0,i*.026-.01,0)
    r.rotation.x=Math.PI/2
    r.rotation.y=.22*(i%2?1:-1)
  }
  const pommel=part(blade,new T.OctahedronGeometry(.028),trim,0,-.125,0)
  pommel.scale.set(1,1.15,.82)
  part(blade,new T.CylinderGeometry(.004,.013,.11,6),theme?.edge??0xc93a32,0,-.185,0)
  const tsuba=part(blade,new T.BoxGeometry(.108,.017,.034),trim,0,.104,0)
  tsuba.material.metalness=.7
  tsuba.material.roughness=.32
  for(const s of [-1,1]){
    const wing=part(blade,new T.OctahedronGeometry(.026),trim,s*.058,.108,0)
    wing.scale.set(1.35,.42,.52)
    wing.rotation.z=s*.38
  }
  part(blade,new T.OctahedronGeometry(.018),glow,0,.108,.019,true)
  const edge=new T.BufferGeometry(),vertices=[],colors=[]
  const sections=[[0,.112,.024],[.004,.24,.032],[.012,.48,.027],[.032,.68,.019],[.058,.82,0]]
  for(let i=1;i<sections.length;i++){
    for(const s of [-1,1])for(const front of [-1,1]){
      const [x,y,w]=sections[i-1],[u,v,r]=sections[i]
      const points=[[x,y,w*.34*front],[x+s*w,y,0],[u+s*r,v,0],[u,v,r*.34*front]]
      for(const k of [0,1,2,0,2,3]){
        vertices.push(...points[k])
        colors.push(...new T.Color(k===0||k===3?steel:s===1?edgeFront:edgeBack).convertSRGBToLinear().toArray())
      }
    }
  }
  edge.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  edge.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const bladeMesh=part(blade,edge,0xffffff,0,0,0,true)
  bladeMesh.material.vertexColors=true
  const fuller=part(blade,new T.BoxGeometry(.009,.48,.014),hiltCol,.004,.38,0)
  fuller.material.metalness=.6
  fuller.material.roughness=.35
  const gem=part(blade,new T.OctahedronGeometry(.018),glow,0,.18,0,true)
  gem.scale.set(.5,2.4,1.1)
  const greatExtra=group(blade)
  greatExtra.visible=false
  const greatFuller=part(greatExtra,new T.BoxGeometry(.018,.56,.02),hiltCol,.006,.42,0)
  greatFuller.material.metalness=.68
  greatFuller.material.roughness=.3
  for(const s of [-1,1]){
    const horn=part(greatExtra,new T.BoxGeometry(.058,.018,.026),trim,s*.072,.122,0)
    horn.rotation.z=s*.52
    horn.material.metalness=.72
    horn.material.roughness=.28
  }
  const runeCore=part(greatExtra,new T.BoxGeometry(.012,.36,.024),glow,.005,.36,0,true)
  runeCore.scale.set(1,1,1)
  const bone=n=>obj.getObjectByName('mixamorig'+n)
  const at=n=>obj.worldToLocal(bone(n).getWorldPosition(V()))
  const bladeRoot=group(mount,0,.11,0)
  const tip=group(blade,.058,.82,0)
  const trail=[]
  const ribbon=new T.BufferGeometry()
  const vertCount=(TRAIL_SEGS+1)*2
  const attr=new T.Float32BufferAttribute(new Float32Array(vertCount*3),3)
  ribbon.setAttribute('position',attr)
  const uv=[]
  for(let i=0;i<=TRAIL_SEGS;i++){
    const u=i/TRAIL_SEGS
    uv.push(u,0,u,1)
  }
  ribbon.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const faces=[]
  for(let i=0;i<TRAIL_SEGS*2;i+=2)faces.push(i,i+1,i+2,i+1,i+3,i+2)
  ribbon.setIndex(faces)
  const trailUniforms={
    trailBody:{value:new T.Color(theme?.trailBody??trailModes.normal.body)},
    trailCore:{value:new T.Color(theme?.trailCore??trailModes.normal.core)},
    trailBoost:{value:1.15}
  }
  const wake=part(obj,ribbon,0xffffff,0,0,0,true)
  wake.material.customProgramCacheKey=()=>'expedition-trail-v3'
  wake.material.onBeforeCompile=shader=>{
    shader.uniforms.trailBody=trailUniforms.trailBody
    shader.uniforms.trailCore=trailUniforms.trailCore
    shader.uniforms.trailBoost=trailUniforms.trailBoost
    shader.vertexShader='varying vec2 trailUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n trailUV=uv;')
    shader.fragmentShader='varying vec2 trailUV; uniform vec3 trailBody; uniform vec3 trailCore; uniform float trailBoost;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      float outerEdge=1.-smoothstep(0.,.11,trailUV.y);
      float leadFlash=(1.-smoothstep(0.,.24,trailUV.x))*(1.-smoothstep(0.,.45,trailUV.y));
      float streak=.86+.14*sin(trailUV.x*22.-trailUV.y*11.);
      vec3 col=mix(trailBody,trailCore,clamp(outerEdge+leadFlash*.65,0.,1.));
      diffuseColor.rgb=col*trailBoost*streak;
      float tailFade=pow(max(0.,1.-trailUV.x),1.32);
      float widthFade=1.-smoothstep(.22,1.,trailUV.y);
      diffuseColor.a*=tailFade*widthFade;
    `)
  }
  wake.material.transparent=true
  wake.material.depthWrite=false
  wake.material.blending=T.AdditiveBlending
  wake.frustumCulled=false
  wake.userData.noAfterimage=true
  const axe=group(mount),shield=group(obj)
  axe.position.y=-.05
  part(axe,new T.CylinderGeometry(.021,.018,1.02,10),hiltCol,0,.22,0)
  part(axe,new T.OctahedronGeometry(.032),trim,0,-.29,0)
  for(const y of [-.22,-.1,.35,.58,.68])part(axe,new T.CylinderGeometry(.031,.031,.026,10),trim,0,y,0)
  for(const s of [-1,1]){
    const wing=new T.Shape()
    wing.moveTo(0,.64)
    wing.lineTo(.16,.68)
    wing.lineTo(.26,.8)
    wing.quadraticCurveTo(.36,.54,.24,.31)
    wing.lineTo(.13,.43)
    wing.lineTo(0,.46)
    const fin=part(axe,new T.ExtrudeGeometry(wing,{depth:.026,bevelThickness:.007,bevelSize:.01,bevelSegments:1}),jade,0,0,-.013)
    fin.rotation.y=s<0?Math.PI:0
    const bevel=part(axe,new T.BoxGeometry(.016,.42,.016),edgeFront,s*.27,.55,0,true)
    bevel.rotation.z=s*-.08
    part(axe,new T.OctahedronGeometry(.058),glow,s*.15,.55,0).scale.set(.74,1.95,.48)
  }
  part(axe,new T.OctahedronGeometry(.082),trim,0,.55,0)
  part(axe,new T.OctahedronGeometry(.052),glow,0,.55,.048,true)
  const axeRoot=group(axe,0,.35,0)
  const axeTip=group(axe,.27,.64,0)
  for(const [r,y,col] of [[.215,0,trim],[.195,.014,hiltCol],[.148,.025,jade],[.088,.036,trim]]){
    part(shield,new T.CylinderGeometry(r,r,.024,12),col,0,y,0)
  }
  part(shield,new T.OctahedronGeometry(.068),glow,0,.062,0)
  const wrapInk=theme?.hilt??0x17222e
  const boxingWraps={
    Right:{arm:buildBoxingWrap(obj,wrapInk,trim,glow),fist:buildKnuckleGuard(obj,wrapInk,trim,glow)},
    Left:{arm:buildBoxingWrap(obj,wrapInk,trim,glow),fist:buildKnuckleGuard(obj,wrapInk,trim,glow)}
  }
  for(const side of ['Right','Left']){
    boxingWraps[side].arm.visible=false
    boxingWraps[side].fist.visible=false
  }
  let lastFamily='单手剑'
  let lastKind=null
  const tmpTipW=V(),tmpBaseW=V(),tmpTipL=V(),tmpBaseL=V(),tmpDir=V(),tmpOuter=V(),tmpInner=V()
  const getBladeTipWorldPos=out=>{
    const target=out||new T.Vector3()
    obj.updateMatrixWorld(true)
    if(mount.visible){
      if(axe.visible)return axeTip.getWorldPosition(target)
      return tip.getWorldPosition(target)
    }
    const fist=bone('RightHandMiddle1')||bone('RightHand')
    if(fist)return fist.getWorldPosition(target)
    return obj.localToWorld(target.set(0,.7,.4))
  }
  const getBladeSample=(outBase,outTip)=>{
    const baseOut=outBase||new T.Vector3()
    const tipOut=outTip||new T.Vector3()
    obj.updateMatrixWorld(true)
    if(mount.visible){
      if(axe.visible){
        axeRoot.getWorldPosition(baseOut)
        axeTip.getWorldPosition(tipOut)
      }else{
        bladeRoot.getWorldPosition(baseOut)
        tip.getWorldPosition(tipOut)
      }
      return {base:baseOut,tip:tipOut,valid:true}
    }
    const rHand=bone('RightForeArm')||bone('RightHand')
    const rMid=bone('RightHandMiddle1')||bone('RightHand')
    if(rHand&&rMid){
      rHand.getWorldPosition(baseOut)
      rMid.getWorldPosition(tipOut)
    }else{
      obj.localToWorld(baseOut.set(0,.68,.12))
      obj.localToWorld(tipOut.set(0,.72,.45))
    }
    return {base:baseOut,tip:tipOut,valid:false}
  }
  const getWeaponSample=(family,side,outBase,outTip)=>{
    const fam=family||lastFamily
    if(fam==='拳击'){
      const baseOut=outBase||new T.Vector3()
      const tipOut=outTip||new T.Vector3()
      const s=side==='Left'?'Left':'Right'
      obj.updateMatrixWorld(true)
      const fore=bone(s+'ForeArm')||bone(s+'Hand')
      const mid=bone(s+'HandMiddle1')||bone(s+'Hand')
      if(fore&&mid){
        fore.getWorldPosition(baseOut)
        mid.getWorldPosition(tipOut)
        return {base:baseOut,tip:tipOut,valid:true}
      }
      obj.localToWorld(baseOut.set(0,.68,.12))
      obj.localToWorld(tipOut.set(0,.72,.45))
      return {base:baseOut,tip:tipOut,valid:false}
    }
    return getBladeSample(outBase,outTip)
  }
  const getStrikeLimbWorldPos=(arg0,arg1,arg2)=>{
    const hasFamily=typeof arg0==='string'
    const family=hasFamily?arg0:lastFamily
    const beatIndex=hasFamily?(arg1||0):(arg0||0)
    const target=(hasFamily?arg2:arg1)||new T.Vector3()
    if(family!=='拳击')return getBladeTipWorldPos(target)
    obj.updateMatrixWorld(true)
    if(lastKind==='mixLeap'&&beatIndex===0){
      const knee=bone('RightLeg')||bone('RightFoot')
      if(knee)return knee.getWorldPosition(target)
    }
    const side=beatIndex%2===1?'Left':'Right'
    const hand=bone(side+'Hand')
    const mid=bone(side+'HandMiddle1')||hand
    if(mid){
      mid.getWorldPosition(target)
      if(hand&&hand!==mid){
        hand.getWorldPosition(tmpBaseW)
        tmpDir.copy(target).sub(tmpBaseW)
        if(tmpDir.lengthSq()>1e-6)target.addScaledVector(tmpDir.normalize(),.08)
      }
      return target
    }
    return obj.localToWorld(target.set(0,.72,.48))
  }
  obj.userData.getBladeTipWorldPos=getBladeTipWorldPos
  obj.userData.getBladeSample=getBladeSample
  obj.userData.getWeaponSample=getWeaponSample
  obj.userData.getStrikeLimbWorldPos=getStrikeLimbWorldPos
  const swordCant=angle(V(0,0,1),-10)
  const guardCant=angle(V(0,0,1),-18)
  const thrustTilt=angle(V(1,0,0),78)
  const updater=(kind,t=0,source,id,carry=0,fxMode='normal')=>{
    const family=id?(moves[id]?moves[id][0]:id):'单手剑'
    lastFamily=family
    lastKind=kind||id||null
    const rolling=kind==='roll'
    const defending=kind==='guard'||kind==='deflectL'||kind==='deflectR'
    const reactive=kind==='shadowStep'||kind==='hitLight'||kind==='guardBreak'||kind==='deflectedRecoil'||kind==='deathFall'
    const attacking=Boolean(kind&&!rolling&&!defending&&!reactive)
    const inHand=Boolean(kind&&!rolling)
    const isBoxing=family==='拳击'
    mount.visible=!rolling&&!isBoxing
    blade.visible=family!=='巨斧'
    axe.visible=!blade.visible
    const heavy=family==='巨剑'
    const isAxe=family==='巨斧'
    greatExtra.visible=heavy
    if(heavy)blade.scale.set(1.78,1.32,1.35)
    else blade.scale.setScalar(.85)
    shield.visible=family==='剑盾'&&!rolling
    if(shield.visible){
      const hand=at('LeftHand'),elbow=at('LeftForeArm')
      const normal=at('LeftHandIndex1').sub(at('LeftHandPinky1')).cross(at('LeftHandMiddle1').sub(hand)).normalize()
      if(normal.dot(hand.clone().sub(at('Spine2')))<0)normal.negate()
      if(defending){
        const face=V(kind==='deflectL'?.44:kind==='deflectR'?-.32:.08,.12,1).normalize()
        normal.lerp(face,.78).normalize()
        shield.position.copy(hand).lerp(elbow,.22).addScaledVector(normal,.072)
      }else{
        shield.position.copy(hand).lerp(elbow,.3).addScaledVector(normal,.057)
      }
      shield.quaternion.setFromUnitVectors(V(0,1,0),normal)
    }
    const showWraps=isBoxing&&!rolling
    for(const side of ['Right','Left']){
      const w=boxingWraps[side]
      w.arm.visible=showWraps
      w.fist.visible=showWraps
      if(showWraps&&bone(side+'Hand')&&bone(side+'ForeArm')){
        const hand=at(side+'Hand'),elbow=at(side+'ForeArm')
        const foreDir=hand.clone().sub(elbow)
        if(foreDir.lengthSq()>1e-6){
          foreDir.normalize()
          w.arm.position.copy(hand).lerp(elbow,.34)
          w.arm.quaternion.setFromUnitVectors(V(0,1,0),foreDir)
        }
        const mid=bone(side+'HandMiddle1')?at(side+'HandMiddle1'):hand
        w.fist.position.copy(hand).lerp(mid,.68)
        if(bone(side+'HandIndex1')&&bone(side+'HandPinky1')){
          const across=at(side+'HandIndex1').sub(at(side+'HandPinky1')).normalize()
          const fwd=mid.clone().sub(hand)
          if(fwd.lengthSq()>1e-6){
            fwd.normalize()
            const norm=fwd.clone().cross(across)
            if(norm.lengthSq()>1e-6){
              norm.normalize()
              w.fist.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,fwd,norm))
            }
          }
        }
      }
    }
    const drawn=inHand||carry>.5
    mount.scale.setScalar(inHand?1:.08+.92*Math.abs(2*carry-1))
    if(drawn&&mount.visible){
      mount.position.copy(at('RightHandMiddle1')).lerp(at('RightHandThumb4'),.44)
      const a=(kind==='returnCut'?-1:1)*(ease(t,0,.3)-2*ease(t,.32,.56)+ease(t,.66,1))
      const useBasis=!attacking||kind==='execute'||kind==='tagSlash'||kind==='riposte'||source&&source!=='old'&&kind!=='tide'
      if(useBasis){
        const axis=at('RightHandIndex1').sub(at('RightHandPinky1')).normalize()
        if(heavy){
          const other=at('LeftHandMiddle1').lerp(at('LeftHandThumb4'),.45)
          const between=mount.position.clone().sub(other)
          if(between.length()>.025&&between.length()<.24){
            axis.copy(between.normalize())
            mount.position.lerp(other,.25)
          }
        }else if(isAxe){
          const other=at('LeftHandMiddle1').lerp(at('LeftHandThumb4'),.45)
          const between=mount.position.clone().sub(other)
          const span=between.length()
          if(span>.035&&span<.42){
            const dir=between.normalize()
            if(dir.dot(axis)<0)dir.negate()
            axis.copy(dir)
            mount.position.lerp(other,.22)
          }else{
            mount.position.addScaledVector(axis,-.018)
          }
        }else if(family==='单手剑'){
          mount.position.lerp(at('RightHand'),.16).addScaledVector(axis,.012)
        }
        const forward=at('RightHandMiddle1').sub(at('RightHand')).normalize()
        const lateral=forward.cross(axis)
        if(lateral.lengthSq()<1e-5)lateral.set(1,0,0).cross(axis)
        lateral.normalize()
        mount.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(lateral,axis,lateral.clone().cross(axis)))
        if(family==='单手剑')mount.quaternion.multiply(defending?guardCant:swordCant)
        if(kind==='execute'&&t<.42){
          const pierce=ease(t,.14,.28)*(1-ease(t,.34,.42))
          mount.quaternion.slerp(thrustTilt,pierce*.68)
        }
      }else if(kind==='tide'){
        mount.quaternion.copy(angle(V(1,0,0),62-85*ease(t,0,.29)+144*ease(t,.29,.56)-59*ease(t,.67,1)))
      }else{
        mount.quaternion.copy(angle(V(0,1,0),-a*76)).multiply(angle(V(1,0,0),78-a*28))
      }
    }else if(mount.visible){
      mount.position.copy(at('Spine2')).add(V(.12,.065,-.105))
      mount.rotation.set(0,0,2.54)
    }
    const deflectFlash=(kind==='deflectL'||kind==='deflectR')&&t>.04&&t<.46
    const trailActive=!isBoxing&&mount.visible&&(deflectFlash||attacking&&(
      kind==='riposte'?t>.06&&t<.62:
      kind==='execute'?t>.12&&t<.8:
      kind==='tagSlash'?t>.14&&t<.76:
      moves[kind]?moves[kind][4].some(beat=>Math.abs(t-beat)<.125):
      t>.2&&t<.74
    ))
    if(trailActive){
      const resolvedMode=fxMode&&fxMode!=='normal'?fxMode:deflectFlash?'deflect':kind==='riposte'?'riposte':kind==='tide'?'skill':kind==='execute'?'execute':kind==='tagSlash'?'tag':'normal'
      const style=trailModes[resolvedMode]||trailModes.normal
      if(resolvedMode==='normal'&&theme?.trailBody){
        trailUniforms.trailBody.value.setHex(theme.trailBody)
        trailUniforms.trailCore.value.setHex(theme.trailCore??style.core)
      }else{
        trailUniforms.trailBody.value.setHex(style.body)
        trailUniforms.trailCore.value.setHex(style.core)
      }
      trailUniforms.trailBoost.value=style.boost
      if(trail.length&&(t<trail[0].t||t-trail[0].t>.3))trail.length=0
      obj.updateMatrixWorld(true)
      const tipW=V(),baseW=V()
      if(axe.visible){
        axeTip.getWorldPosition(tipW)
        axeRoot.getWorldPosition(baseW)
      }else{
        tip.getWorldPosition(tipW)
        bladeRoot.getWorldPosition(baseW)
      }
      trail.unshift({tip:tipW,base:baseW,t})
      while(trail.length>12||trail.length>2&&t-trail.at(-1).t>.22)trail.pop()
      const n=trail.length
      if(n>=2){
        const famTrail=window.WeaponSpecs?.getFamily?.(family)?.trailScale??fallbackTrailScale[family]??1.2
        const qiScale=Math.max(1,famTrail*(style.extend/1.12))
        for(let i=0;i<=TRAIL_SEGS;i++){
          const f=i/TRAIL_SEGS
          const span=f*(n-1)
          const seg=Math.min(n-2,Math.floor(span))
          const u=span-seg
          const i0=Math.max(0,seg-1),i1=seg,i2=Math.min(n-1,seg+1),i3=Math.min(n-1,seg+2)
          catmullPoint(trail[i0].tip,trail[i1].tip,trail[i2].tip,trail[i3].tip,u,tmpTipW)
          catmullPoint(trail[i0].base,trail[i1].base,trail[i2].base,trail[i3].base,u,tmpBaseW)
          obj.worldToLocal(tmpTipL.copy(tmpTipW))
          obj.worldToLocal(tmpBaseL.copy(tmpBaseW))
          tmpDir.copy(tmpTipL).sub(tmpBaseL)
          const ext=1+(qiScale-1)*(1-f*.55)
          tmpOuter.copy(tmpBaseL).addScaledVector(tmpDir,ext)
          tmpInner.copy(tmpOuter).lerp(tmpBaseL,style.width*(1-f*.55))
          attr.setXYZ(i*2,tmpOuter.x,tmpOuter.y,tmpOuter.z)
          attr.setXYZ(i*2+1,tmpInner.x,tmpInner.y,tmpInner.z)
        }
        attr.needsUpdate=true
        ribbon.setDrawRange(0,TRAIL_SEGS*6)
        const fadeStart=kind==='riposte'?.42:kind==='execute'?.64:kind==='tagSlash'?.6:deflectFlash?.28:.56
        const fadeEnd=kind==='riposte'?.62:kind==='execute'?.8:kind==='tagSlash'?.76:deflectFlash?.46:.74
        wake.material.opacity=Math.min(1,style.boost)*(1-ease(t,fadeStart,fadeEnd))
      }
    }else trail.length=0
    wake.visible=trail.length>1
  }
  updater.getBladeTipWorldPos=getBladeTipWorldPos
  updater.getGuardPoint=out=>shield.visible?shield.getWorldPosition(out):null
  updater.getBladeSample=getBladeSample
  updater.getWeaponSample=getWeaponSample
  updater.getStrikeLimbWorldPos=getStrikeLimbWorldPos
  return updater
}
