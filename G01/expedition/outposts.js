const sites=[]
for(const [side,build] of [[-1,ropeBridge],[1,stoneBridge]]){
  const bridge=group(scene,side*19,0,terrain.bridgeZ(side))
  build(bridge,offset=>terrain.deck(side*19+offset))
  if(islandType==='coast'||islandType==='desert'){
    const flags=group(scene,side*12.49,.99,terrain.bridgeZ(side))
    flags.rotation.y=Math.PI/2
    portFlags(flags,islandType==='coast'?0x107883:0x236785)
    for(const dz of [-2.18,2.18])blocks.push([side*12.49,flags.position.z+dz,.12])
  }
}
const west=plan.bridges[0],east=plan.bridges[1]
const tower=group(scene,-32,height(-32,west-3),west-3)
const wreck=group(scene,32,height(32,east-3),east-3)
for(const [index,root] of [tower,wreck].entries()){
  const kind=outpostTypes[islandType][index]
  const {x,z}=root.position
  if(kind==='tower'){
    lighthouse(root)
    blocks.push([x,z,1.7])
  }else if(kind==='wreck'){
    root.rotation.y=-.34
    root.rotation.z=-.16
    shipwreck(root)
    for(const dx of [-2,0,2])blocks.push([x+dx,z+dx*.35,1.04])
  }else{
    buildLandmark(root,kind)
    blocks.push([x,z,2.39])
  }
}
for(const [x,z,name,label] of [[-31,west,plan.sites[0],islandType==='coast'?'点亮航灯':'唤醒地标'],[31,east,plan.sites[1],'探索遗址']]){
  const m=group(scene,x,height(x,z),z)
  finishPart(drum(m,.17,.55,.73,.38,slate),Finish.stone)
  finishPart(drum(m,.4,.55,.55,.09,gold),Finish.metal)
  const gem=finishPart(part(m,new T.OctahedronGeometry(.38),0xffe78d,0,1.15,0),Finish.crystal)
  const halo=ring(m,0xffdc79,.92)
  sites.push({m,gem,halo,name,label,done:false})
}
function visitSite(site){
  site.done=true
  site.gem.visible=site.halo.visible=false
  loot+=4
  if(islandType==='coast'&&site===sites[0])beacon.visible=true
  pulse(site.m.position,2.6,0xffed92)
  show(site.name+'　灵晶 +4',2.5)
  hud()
}
const beacon=group(tower,0,8.58,0)
beacon.visible=false
const lightCone=part(beacon,new T.ConeGeometry(2.4,17,18,1,true),0xffeca3,8.5,0,0,true)
lightCone.rotation.z=Math.PI/2
lightCone.material.transparent=true
lightCone.material.opacity=.12
lightCone.material.depthWrite=false
function updateSites(){
  if(islandType==='forest')tower.userData.rotor.rotation.z=time*.36
  beacon.rotation.y=time*.76
  for(const site of sites){
    site.gem.rotation.y=time*1.4
    site.gem.position.y=1.12+.09*Math.sin(time*2.4)
  }
}
