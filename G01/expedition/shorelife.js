function tideGem(root,type){
  const colors={
    ice:[0x2d67ab,0x7c8cff],lava:[0x5d287d,0xff7032],forest:[0x14677a,0x64f6c2],
    jungle:[0x187482,0x98ed5a],coast:[0x1462ac,0x48edff],desert:[0x005784,0x1fe6cd]
  }
  const [shade,light]=colors[type]
  for(let i=0;i<7;i++){
    const a=i*2.4,r=.24+Math.sin(i*14)*.066
    const rock=orb(root,i%2?slate:0x485968,r*Math.sin(a),.064,r*Math.cos(a),.19,.124,.162)
    coated(rock,Finish.stone)
  }
  for(const i of [0,-1,1]){
    const h=i?i<0?.58:.7:1.11
    const geo=new T.CylinderGeometry(.156,.115,h*.64,5)
    const crystal=part(root,geo,shade,i*.216,.13+h*.32,0)
    crystal.rotation.z=-i*.44
    coated(crystal,Finish.crystal)
    const cap=part(root,new T.ConeGeometry(.158,h*.35,5),light,i*(.216+h*.207),.13+h*(i?.764:.815),0)
    cap.rotation.z=-i*.44
    cap.material.emissive.setHex(light).multiplyScalar(.31)
    coated(cap,Finish.crystal)
  }
  combineStatic(root)
}
function tideKeeper(shell,type,king,spring=false){
  const palettes={
    coast:[0xd83a22,0xffb142],forest:[0xbf4826,0xffc14b],jungle:[0x0d7666,0xb2d642],
    ice:[0x4163a6,0x78e7ef],desert:[0x9c3a24,0xfab437],lava:[0x492b45,0xff6412]
  }
  const [c,accent]=spring?[0x196296,0x71ffdf]:palettes[type]||palettes.coast
  const carapace=king?0x412755:c
  const body=group(shell)
  const spot=(parent,color,x,y,z,w,h,d)=>coated(orb(parent,color,x,y,z,w,h,d),Finish.shell)
  const horn=(parent,x,y,z,r,h,tilt,color)=>{
    const m=part(parent,new T.ConeGeometry(r,h,7),color,x,y,z)
    m.rotation.z=tilt
    coated(m,Finish.shell)
  }
  spot(body,0x422535,0,.41,.005,.73,.277,.58)
  spot(body,carapace,0,.594,-.044,.778,.417,.63)
  spot(body,0xffce84,0,.413,.369,.558,.212,.265)
  for(let i=0;i<3;i++)spot(body,i===2?accent:carapace,0,.68+i*.092,-.325+i*.023,.62-.12*i,.148,.319)
  spot(body,0x3e2026,0,.468,.626,.127,.042,.018)
  let leftClaw=null,rightClaw=null
  for(const s of [-1,1]){
    spot(body,carapace,s*.248,.826,.362,.209,.222,.186)
    spot(body,0xfff4c7,s*.238,.833,.448,.164,.169,.125)
    spot(body,0x212039,s*.22,.829,.544,.094,.123,.056)
    spot(body,0xfffcf3,s*.22-.024,.874,.598,.034,.034,.014)
    spot(body,accent,s*.418,.635,.476,.068,.039,.032)
    for(let j=0;j<3;j++){
      const x=s*(.546+.081*j)
      horn(body,x,.764-.045*j,.13-.184*j,.132,.33,-s*(.77+.23*j),j===0?accent:carapace)
    }
    const sx=s*.48,sy=.49,sz=.17
    const clawPivot=group(shell,sx,sy,sz)
    const arm=beam(clawPivot,V(0,0,0),V(s*.87-sx,.476-sy,.446-sz),.12,c)
    coated(arm,Finish.shell)
    spot(clawPivot,carapace,s*.929-sx,.526-sy,.507-sz,.295,.272,.31)
    spot(clawPivot,accent,s*.93-sx,.372-sy,.597-sz,.225,.111,.214)
    for(const j of [-1,1]){
      const claw=spot(clawPivot,j===1?c:accent,s*(.939+.135*j)-sx,.719-sy,.685-sz,.123,.285,.147)
      claw.rotation.z=-s*j*.39
      horn(clawPivot,s*(.98+.169*j)-sx,.972-sy,.711-sz,.097,.22,s*j*.47,ivory)
    }
    combineStatic(clawPivot,Finish.shell)
    const tipNode=group(clawPivot,s*.98-sx,.972-sy,.711-sz)
    if(s>0){
      leftClaw=clawPivot
      leftClaw.userData.tip=tipNode
    }else{
      rightClaw=clawPivot
      rightClaw.userData.tip=tipNode
    }
    for(let i=0;i<3;i++)spot(body,accent,s*(.52-i*.09),.801+i*.039,.066-i*.107,.051,.037,.056)
    if(king)horn(body,s*.397,1.096,-.13,.141,.52,-s*.33,gold)
  }
  if(king){
    horn(body,0,1.24,-.14,.204,.56,0,gold)
    const seal=part(body,new T.OctahedronGeometry(.124),accent,0,1.168,.037)
    coated(seal,Finish.crystal)
  }
  if(spring){
    for(const side of [-1,1])horn(body,side*.42,1,-.23,.122,.61,-side*.34,accent)
    for(let i=0;i<3;i++)spot(body,i===1?0xbafff5:0x38d8e6,(i-1)*.18,1.02+Number(i===1)*.09,-.12,.104,.156,.107)
  }
  combineStatic(body,Finish.shell)
  const legs=[]
  for(const s of [-1,1]){
    for(let i=-1;i<=1;i++){
      const leg=group(shell,s*.59,.285,i*.29-.15)
      const knee=V(s*(.37-.061*Math.abs(i)),.106,i*.129)
      const tip=V(s*.533,-.29,i*.25)
      coated(beam(leg,V(0,.045,0),knee,.084,c),Finish.shell)
      coated(orb(leg,accent,knee.x,knee.y,knee.z,.097),Finish.shell)
      coated(beam(leg,knee,tip,.066,carapace),Finish.shell)
      combineStatic(leg,Finish.shell)
      legs.push(leg)
    }
  }
  const shadowMat=(()=>{
    if(typeof document!=='undefined'){
      const cv=document.createElement('canvas')
      cv.width=cv.height=64
      const g=cv.getContext('2d')
      if(g){
        const grad=g.createRadialGradient(32,32,4,32,32,31)
        grad.addColorStop(0,'rgba(8,14,22,0.52)')
        grad.addColorStop(.55,'rgba(8,14,22,0.28)')
        grad.addColorStop(1,'rgba(8,14,22,0)')
        g.fillStyle=grad
        g.fillRect(0,0,64,64)
        const tex=new T.CanvasTexture(cv)
        return new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false})
      }
    }
    return new T.MeshBasicMaterial({color:0x080e16,transparent:true,opacity:.32,depthWrite:false})
  })()
  const shadowDisc=new T.Mesh(new T.PlaneGeometry(2.25,2.05),shadowMat)
  shadowDisc.rotation.x=-Math.PI/2
  shadowDisc.position.set(0,.03,0)
  shadowDisc.castShadow=false
  shadowDisc.receiveShadow=false
  shadowDisc.userData.noAfterimage=true
  shadowDisc.userData.isVfx=true
  shell.add(shadowDisc)
  const flashMats=[]
  const collectMats=node=>{
    if(!node)return
    node.traverse(m=>{
      if(m.isMesh&&m.material&&m.material.emissive){
        flashMats.push({mat:m.material,base:m.material.emissive.clone()})
      }
    })
  }
  collectMats(body)
  collectMats(leftClaw)
  collectMats(rightClaw)
  const flashTint=new T.Color(0xffe8b0)
  const _tipA=new T.Vector3()
  const _tipB=new T.Vector3()
  const setHitFlash=intensity=>{
    const f=T.MathUtils.clamp(intensity||0,0,1)
    for(const item of flashMats){
      item.mat.emissive.copy(item.base).lerp(flashTint,f)
    }
  }
  const getClawTipWorldPos=(hand,out)=>{
    const dst=out||new T.Vector3()
    shell.updateMatrixWorld(true)
    const lt=leftClaw?.userData?.tip
    const rt=rightClaw?.userData?.tip
    if(hand==='left'&&lt)return lt.getWorldPosition(dst)
    if(hand==='right'&&rt)return rt.getWorldPosition(dst)
    if(lt&&rt){
      lt.getWorldPosition(_tipA)
      rt.getWorldPosition(_tipB)
      return dst.copy(_tipA).lerp(_tipB,.5)
    }
    return shell.getWorldPosition(dst)
  }
  shell.userData.rig={body,leftClaw,rightClaw,legs,setHitFlash,getClawTipWorldPos}
  return legs
}
