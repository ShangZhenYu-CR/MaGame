const chart=$('chart')
const ink=chart.getContext('2d')
const coast=document.createElement('canvas')
coast.width=chart.width
coast.height=chart.height
const paper=coast.getContext('2d')
const px=x=>250+5.7*x,pz=z=>151+5.7*z
const chartColors={
  coast:[0xdeb974,0x579b79,0x285e56],forest:[0xe9c988,0x96ad64,0x39694b],
  jungle:[0xcbbb77,0x498866,0x235443],ice:[0xc1edf6,0x8dc9df,0x567eb6],
  lava:[0xc2764d,0x78484c,0x442b3d],desert:[0xfece87,0xe3a158,0xae603a]
}
const [sand,grass,high]=chartColors[islandType].map(c=>new T.Color(c))
const mapPixels=paper.createImageData(500,300)
const seaBlue=new T.Color(0x0c374b),lagoon=new T.Color(islandType==='ice'?0x487fac:0x319899)
for(let j=0;j<300;j++){
  for(let i=0;i<500;i++){
    const x=(i-250)/5.7,z=(j-151)/5.7,d=terrain.shore(x,z)
    let color
    if(d<0){
      const tide=T.MathUtils.smoothstep(d,-5,0)
      color=seaBlue.clone().lerp(lagoon,tide*.78)
      if(d>-.31||Math.abs(d+1.32)<.081)color.lerp(new T.Color(0x99e2d9),d>-.31?.52:.14)
    }else{
      const h=height(x,z),slope=height(x+.22,z+.16)-h
      color=sand.clone().lerp(grass,T.MathUtils.smoothstep(d,.24,1.72))
      color.lerp(high,T.MathUtils.smoothstep(h,.66,3.4)*.75)
      color.multiplyScalar(1+Math.max(-.22,Math.min(.2,slope*.66))-.075*(h%.67<.088))
      if(terrain.trail(x,z)<.68)color.lerp(new T.Color(0xffdfa5),.8)
    }
    const k=4*(500*j+i)
    mapPixels.data[k]=color.r*255
    mapPixels.data[k+1]=color.g*255
    mapPixels.data[k+2]=color.b*255
    mapPixels.data[k+3]=255
  }
}
paper.putImageData(mapPixels,0,0)
for(const [x,z,r] of blocks){
  if(r<.2||terrain.trail(x,z)<1||Math.abs(x)>24&&r>1.65)continue
  const u=px(x),v=pz(z),size=Math.min(16,3.2+r*3.68)
  paper.fillStyle='rgba(13,45,54,.28)'
  paper.beginPath()
  paper.ellipse(u+2,v+1,size,size*.65,0,0,Math.PI*2)
  paper.fill()
  paper.fillStyle=r>1.34?'#445966':'#265955'
  paper.beginPath()
  paper.moveTo(u-size,v)
  paper.lineTo(u-size*.12,v-size*1.5)
  paper.lineTo(u+size,v)
  paper.closePath()
  paper.fill()
  paper.fillStyle=islandType==='ice'?'#dcf8ff':r>1.34?'#82a19a':'#7da65d'
  paper.beginPath()
  paper.moveTo(u-size,v)
  paper.lineTo(u-size*.12,v-size*1.5)
  paper.lineTo(u+.08*size,v-.19*size)
  paper.closePath()
  paper.fill()
}
for(const x of [-25,13]){
  const z=terrain.bridgeZ(x)
  paper.fillStyle='#93543c'
  paper.fillRect(px(x),pz(z)-7,69,14)
  paper.fillStyle='#ffd99d'
  for(let i=0;i<69;i+=6)paper.fillRect(px(x)+i,pz(z)-6,4,12)
}
paper.textAlign='center'
paper.font='bold 21px system-ui'
paper.lineWidth=5
paper.strokeStyle='#102f39'
paper.fillStyle='#fff5da'
for(const [name,x,z] of [[plan.sites[0],-31,west-7],[plan.sites[1],31,east-7],[plan.goal,0,-16],['木筏',0,23]]){
  paper.strokeText(name,px(x),pz(z))
  paper.fillText(name,px(x),pz(z))
}
function toggleChart(){
  const large=$('atlas').classList.toggle('large')
  $('mapToggle').textContent=large?'收起 ×':'展开 ↗'
}
$('mapToggle').onclick=toggleChart
chart.onclick=toggleChart
function drawChart(){
  ink.drawImage(coast,0,0)
  const p=player.position
  const region=p.x< -24?plan.sites[0]:p.x>24?plan.sites[1]:Math.abs(p.x)>13&&Math.abs(p.z-terrain.bridgeZ(p.x))<1.55?p.x<0?'悬索木桥':'潮汐石堤':p.z>11?'登陆沙滩':p.z> -5?zone.region:plan.goal
  const title=region+' · 探索 '+sites.filter(s=>s.done).length+'/2'
  if($('region').textContent!==title)$('region').textContent=title
  function mark(m,c,r){
    ink.beginPath()
    ink.arc(px(m.position.x),pz(m.position.z),r,0,Math.PI*2)
    ink.strokeStyle='#143544'
    ink.lineWidth=3
    ink.fillStyle=c
    ink.fill()
    ink.stroke()
  }
  for(const e of enemies)if(e.hp)mark(e.m,'#ff7253',e.king?8:5)
  for(const s of sites)mark(s.m,s.done?'#8bfbdb':'#ffcf54',9)
  if(!opened)mark(chest,'#ffcf54',7)
  ink.save()
  ink.translate(px(p.x),pz(p.z))
  ink.rotate(-yaw)
  ink.fillStyle='#fff9cd66'
  ink.beginPath()
  ink.moveTo(0,0)
  ink.arc(0,0,40,-2.18,-.96)
  ink.fill()
  ink.restore()
  ink.save()
  ink.translate(px(p.x),pz(p.z))
  ink.rotate(Math.PI-heroes[role].obj.rotation.y)
  ink.beginPath()
  ink.moveTo(0,-16)
  ink.lineTo(11,11)
  ink.lineTo(0,7)
  ink.lineTo(-11,11)
  ink.closePath()
  ink.fillStyle='#fff'
  ink.strokeStyle='#0e3144'
  ink.lineWidth=4
  ink.stroke()
  ink.fill()
  ink.restore()
}
