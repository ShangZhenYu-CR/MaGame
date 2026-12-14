function locomotion(root,clip,running,rest){
  const rig=root.clone(true)
  rig.scale.setScalar(1)
  rig.position.set(0,0,0)
  rig.quaternion.identity()
  rig.updateMatrixWorld(true)
  const bone=name=>rig.getObjectByName('mixamorig'+name)
  const hips=bone('Hips')
  let toeClear=.0127,footClear=.0752
  const bindLToe=bone('LeftToeBase'),bindRToe=bone('RightToeBase')
  const bindLFoot=bone('LeftFoot'),bindRFoot=bone('RightFoot')
  if(bindLToe&&bindRToe)toeClear=Math.max(.008,Math.min(bindLToe.getWorldPosition(V()).y,bindRToe.getWorldPosition(V()).y))
  if(bindLFoot&&bindRFoot)footClear=Math.max(.05,Math.min(bindLFoot.getWorldPosition(V()).y,bindRFoot.getWorldPosition(V()).y))
  const soleY=()=>{
    rig.updateMatrixWorld(true)
    let low=Infinity
    for(const s of ['Left','Right']){
      const toe=bone(s+'ToeBase'),foot=bone(s+'Foot')
      if(toe)low=Math.min(low,toe.getWorldPosition(V()).y-toeClear)
      if(foot)low=Math.min(low,foot.getWorldPosition(V()).y-footClear)
    }
    return Number.isFinite(low)?low:0
  }
  const mixer=new T.AnimationMixer(rig)
  mixer.clipAction(rest).play()
  const frames=running?48:90
  const times=Array.from({length:frames+1},(_,i)=>clip.duration*i/frames)
  const data=new Map()
  const rad=Math.PI/180
  const X=V(1,0,0),Y=V(0,1,0)
  const rotation=(axis,deg)=>new T.Quaternion().setFromAxisAngle(axis,deg*rad)
  const world=b=>b.getWorldQuaternion(new T.Quaternion())
  function record(b){
    if(!data.has(b.name))data.set(b.name,[])
    data.get(b.name).push(...b.quaternion.toArray())
  }
  function turn(b,q){
    b.quaternion.copy(world(b.parent).invert().multiply(q))
    record(b)
  }
  function aim(b,child,v){
    const q=world(b)
    const axis=child.position.clone().normalize().applyQuaternion(q)
    turn(b,q.premultiply(new T.Quaternion().setFromUnitVectors(axis,v.normalize())))
  }
  function stride(values,t){
    const x=t*values.length,i=Math.floor(x),u=x-i
    const at=k=>values[(i+k+values.length)%values.length]
    const a=at(-1),b=at(0),c=at(1),d=at(2)
    return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*b-3*c+d-a)))
  }
  const positions=[]
  const neutral=new Map()
  for(const time of times){
    for(const [b,q] of neutral)b.quaternion.copy(q)
    const t=time/clip.duration
    mixer.setTime(running?0:time)
    if(!time)rig.traverse(b=>{if(b.isBone)neutral.set(b,b.quaternion.clone())})
    const wave=Math.cos(2*Math.PI*t)
    const tilt=running?17+1.3*Math.sin(4*Math.PI*t):5
    const feet=['Left','Right'].map(s=>world(bone(s+'Foot')))
    const head=world(bone('Head'))
    const origin=hips.position.clone()
    if(running){
      origin.x+=.012*Math.sin(2*Math.PI*t)
      origin.y=stride([.497,.523,.518,.527,.497,.523,.518,.527],t)
      turn(hips,rotation(Y,5*wave).multiply(world(hips)))
    }
    const spine=bone('Spine')
    turn(spine,rotation(Y,running?-12*wave:0).multiply(rotation(X,tilt)).multiply(world(spine)))
    turn(bone('Head'),rotation(X,running?1:-2).multiply(head))
    for(const [i,s] of ['Left','Right'].entries()){
      const side=i===0?1:-1
      const phase=(t+i*.5)%1
      const upper=bone(s+'UpLeg'),knee=bone(s+'Leg'),foot=bone(s+'Foot')
      const thigh=running?stride([34,17,-4,-19,1,36,51,48],phase):5
      const shin=running?stride([-4,-19,-35,-55,-83,-76,-42,-9],phase):-6
      const pitch=running?stride([-5,0,11,45,66,47,16,0],phase):0
      const limb=(angle,x)=>V(side*x,-Math.cos(angle*rad),Math.sin(angle*rad))
      aim(upper,knee,limb(thigh,running?-.055:-.012))
      aim(knee,foot,limb(shin,running?-.035:.022))
      turn(foot,rotation(X,pitch).multiply(feet[i]))
      const collar=bone(s+'Shoulder'),arm=bone(s+'Arm'),elbow=bone(s+'ForeArm'),hand=bone(s+'Hand')
      const swing=running?stride([-40,-29,-14,1,6,-1,-19,-35],phase):-4
      const fore=running?swing+94-13*Math.cos(2*Math.PI*phase):11
      aim(collar,arm,V(side,-.34,running?-side*.17*wave:.025))
      aim(arm,elbow,limb(swing,running?.18:.245))
      aim(elbow,hand,limb(fore,running?-.24:.012))
      if(!running)aim(hand,bone(s+'HandMiddle1'),limb(7,-.06))
      if(running){
        const finger=name=>bone(s+'Hand'+name)
        const forward=limb(fore+2,-.24).normalize()
        const localAxis=finger('Middle1').position.clone().normalize()
        const aligned=world(hand)
        aligned.premultiply(new T.Quaternion().setFromUnitVectors(localAxis.applyQuaternion(aligned),forward))
        const knuckles=finger('Index1').position.clone().sub(finger('Pinky1').position)
        knuckles.applyQuaternion(aligned).projectOnPlane(forward).normalize()
        const across=forward.clone().cross(X).normalize()
        const roll=Math.atan2(forward.dot(knuckles.clone().cross(across)),knuckles.dot(across))
        turn(hand,aligned.premultiply(new T.Quaternion().setFromAxisAngle(forward,roll)))
        for(const name of ['Index','Middle','Ring','Pinky']){
          for(const [j,angle] of [39,28,12].entries()){
            const joint=finger(name+(j+1))
            turn(joint,rotation(across,-side*angle).multiply(world(joint)))
          }
        }
      }
    }
    hips.position.copy(origin)
    origin.y-=soleY()
    hips.position.copy(origin)
    positions.push(...origin.toArray())
  }
  const rawY=Array.from({length:frames},(_,i)=>positions[i*3+1])
  for(let i=0;i<frames;i++){
    const prev=rawY[(i-1+frames)%frames]
    const curr=rawY[i]
    const next=rawY[(i+1)%frames]
    positions[i*3+1]=.25*prev+.5*curr+.25*next
  }
  positions[frames*3+1]=positions[1]
  const tracks=rest.tracks.map(track=>{
    const [name,type]=track.name.split('.')
    if(name===hips.name&&type==='position')return new T.VectorKeyframeTrack(track.name,times,positions)
    if(type==='quaternion'&&data.has(name))return new T.QuaternionKeyframeTrack(track.name,times,data.get(name))
    if(!running)return track
    const size=track.getValueSize()
    return new track.constructor(track.name,[0],track.values.slice(0,size))
  })
  return new T.AnimationClip(clip.name,clip.duration,tracks)
}
