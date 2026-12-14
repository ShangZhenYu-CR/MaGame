function buildLandmark(root,kind){
  const wood=0x794939,oak=0xa36a43,trim=0xe2b36b,roof=0x20505c
  const block=(c,x,y,z,w,h,d,id=Finish.stone)=>coated(box(root,c,x,y,z,w,h,d),id)
  const plank=(c,x,y,z,w,h,d)=>block(c,x,y,z,w,h,d,Finish.timber)
  const pole=(a,b,r,c=wood)=>coated(beam(root,V(...a),V(...b),r,c),Finish.timber)
  const band=(y,a,b,h,c,id=Finish.stone)=>coated(drum(root,y,a,b,h,c),id)
  function lantern(x,y,z,c=0xffc360){
    for(const t of [-1,1])block(wood,x,y+t*.25,z,.48,.09,.48,Finish.metal)
    const lit=block(c,x,y,z,.33,.48,.33,Finish.crystal)
    lit.material.emissive.setHex(c).multiplyScalar(.36)
    for(const side of [-1,1])pole([x+side*.17,y-.23,z+.17],[x+side*.17,y+.23,z+.17],.032)
  }
  function hut(y,color){
    for(let j=0;j<9;j++)plank(j%3?oak:wood,0,y+.13+j*.24,0,3.44,.24,2.7)
    for(const s of [-1,1]){
      for(const t of [-1,1])plank(wood,s*1.64,y+1.13,t*1.36,.19,2.45,.19)
      plank(0x251e29,s*1.07,y+1.19,1.37,.82,.87,.09)
      block(0xffb340,s*1.07,y+1.19,1.43,.67,.72,.06,Finish.crystal)
      plank(wood,s*1.07,y+1.19,1.48,.06,.74,.05)
      plank(wood,s*1.07,y+1.19,1.48,.7,.06,.05)
      plank(trim,s*1.07,y+.72,1.44,.94,.12,.24)
      for(let i=0;i<7;i++){
        const x=s*(i+.5)*.31,dy=3.56-i*.224
        block(i%2?color:new T.Color(color).multiplyScalar(.83),x,y+dy,0,.48,.14,3.83,Finish.timber).rotation.z=-s*.61
        plank(trim,x,y+dy-.055,1.94,.42,.13,.13).rotation.z=-s*.61
      }
      for(let j=0;j<6;j++)plank(wood,0,y+2.24+j*.21,s*1.34,3.45-j*.54,.228,.11)
    }
    plank(wood,0,y+3.71,0,.21,.16,4.14)
    block(0x322532,0,y+.88,1.4,1.03,1.76,.15)
    for(let i=-2;i<=2;i++)plank(i%2?0x704538:0x865739,i*.174,y+.82,1.5,.165,1.59,.1)
    for(const b of [.32,1.36])plank(wood,0,y+b,1.56,.93,.09,.06)
    lantern(0,y+2.16,1.73)
  }
  if(kind==='treehouse'||kind==='lodge'){
    const tree=kind==='treehouse',y=tree?3.35:.52
    if(tree){
      band(2.77,.38,.82,6.2,wood,Finish.bark)
      for(let j=0;j<9;j++){
        const a=j*2.4,x=Math.sin(a),z=Math.cos(a)
        pole([0,.85,0],[x*2.45,y-.1,z*2.45],.15)
        pole([0,4.2,0],[x*2.75,6.6+j*.23,z*2.75],.19)
      }
      for(const s of [-1,1])pole([s*.36,0,2.54],[s*.36,y,2.1],.053)
      for(let i=0;i<12;i++)plank(trim,0,.17+i*.284,2.54-i*.037,.87,.09,.1)
    }else{
      block(slate,0,.11,0,4.94,.7,4)
      block(slate,1.13,3.53,-.66,.63,2,.56)
      block(stone,1.13,4.51,-.66,.77,.19,.71)
    }
    for(let j=-6;j<=6;j++)plank(oak,j*.4,y-.13,0,.39,.24,4.34)
    for(const s of [-1,1]){
      for(const t of [-2,0,2])plank(wood,s*2.46,y+.44,t,.14,1.03,.14)
      plank(trim,s*2.46,y+.94,0,.17,.12,4.24)
    }
    hut(y,tree?0x3a7649:0x8d3629)
  }else if(kind==='mill'){
    band(2.22,1.3,1.96,4.9,0xdec196)
    for(const y of [.35,2.3,4.44])band(y,2.08-y*.14,2.08-y*.14,.21,wood,Finish.timber)
    band(5.61,.19,1.8,2.1,0x934332,Finish.timber)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      pole([1.92*Math.cos(a),0,1.92*Math.sin(a)],[1.35*Math.cos(a),4.58,1.35*Math.sin(a)],.091)
    }
    const rotor=group(root,0,4.45,2.01)
    rotor.name='windmill-sails'
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+.52
      const vane=(u,v,y)=>[u*Math.cos(a)-v*Math.sin(a),4.45+u*Math.sin(a)+v*Math.cos(a),y]
      const start=root.children.length
      pole(vane(.09,0,2.01),vane(3.4,0,2.01),.077)
      pole(vane(.94,.73,2),vane(3.41,.73,2),.047)
      for(let j=0;j<7;j++){
        const u=1.08+j*.36
        block(j===5?red:ivory,...vane(u,.37,2),.344,.67,.062,Finish.cloth).rotation.z=a
      }
      for(const piece of root.children.slice(start)){
        piece.position.sub(rotor.position)
        rotor.add(piece)
      }
    }
    root.remove(rotor)
    combineStatic(rotor)
    root.userData.rotor=rotor
    pole([0,4.45,1],[0,4.45,2.28],.34)
    lantern(0,1.7,1.84)
  }else if(kind==='temple'||kind==='shrine'||kind==='orrery'){
    const sun=kind==='temple',ice=kind==='orrery'
    const c=sun?0xb46b39:ice?0x476895:0x37675c
    const glow=sun?0xff9e16:ice?0x87faff:0x9aff8b
    for(let j=0;j<4;j++)band(j*.23,2.67-j*.24,2.77-j*.23,.27,c)
    for(let i=0;i<8;i++){
      const a=i*Math.PI*.25
      const x=2.08*Math.cos(a),z=2.08*Math.sin(a),h=2.97-1.85*Math.sin(a)
      block(c,x,h/2,z,.52,h,.52).rotation.y=-a
      block(trim,x,h,z,.68,.15,.68,Finish.metal).rotation.y=-a
      block(glow,x,h+.31,z,.39,.48,.39,Finish.crystal).rotation.y=-a
    }
    for(let j=0;j<3;j++){
      const hoop=part(root,new T.TorusGeometry(1.24+j*.33,.065,6,48),j===1?glow:trim,0,3.18,0)
      hoop.rotation.set(ice?j*.72:0,ice?j*.45:0,0)
      coated(hoop,j===1?Finish.crystal:Finish.metal)
    }
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      block(trim,1.9*Math.sin(a),3.18+1.9*Math.cos(a),0,.17,i%2?.39:.92,.21,Finish.metal).rotation.z=-a
    }
    const core=part(root,new T.OctahedronGeometry(.77),glow,0,3.18,0)
    core.material.emissive.setHex(glow).multiplyScalar(.55)
    coated(core,Finish.crystal)
  }else if(kind==='tent'){
    for(const s of [-1,1]){
      pole([0,3,s*1.77],[0,0,s*1.77],.084)
      pole([s*2.6,0,-1.78],[s*2.6,2,-1.78],.068)
      pole([s*2.6,0,1.78],[s*2.6,2,1.78],.068)
      for(let j=0;j<9;j++){
        const c=j%3?ivory:0xb5442c
        block(c,s*1.39,2.42,(j-4)*.46,3.08,.094,.47,Finish.cloth).rotation.z=-s*.382
        block(c,s*2.81,1.65,(j-4)*.46,.11,.51,.47,Finish.cloth)
      }
      lantern(s*2.52,1.47,1.8)
      for(let j=0;j<4;j++)plank(oak,s*(.97+j*.34),.54,.77,.33,.96,.89)
    }
    pole([0,3,-2.31],[0,3,2.31],.11)
    block(roof,0,1,-1.79,5.18,1.97,.08,Finish.cloth)
    block(red,0,.04,0,3.3,.09,4.39,Finish.cloth)
  }else if(kind==='kiln'||kind==='mine'){
    const mine=kind==='mine'
    for(let j=0;j<8;j++){
      const r=2.28-j*.15
      band(j*.62,r-.12,r,.59,0x403641)
      band(j*.62+.31,r,r,.084,j%2?0xf7581c:0xb07741,Finish.metal)
    }
    for(const s of [-1,1]){
      pole([s*1.71,0,1.64],[s*1.42,3.21,1.64],.19)
      for(let i=0;i<3;i++)block(trim,s*1.54,.57+i*.87,1.64,.41,.14,.43,Finish.metal)
    }
    plank(wood,0,3.22,1.64,4.19,.32,.33)
    block(0x231c29,0,.94,2.26,2.12,2.18,.26)
    for(let j=-2;j<=2;j++){
      const glow=block(mine?0x9873ff:0xff5219,j*.36,.78,2.42,.23,1.39,.16,Finish.crystal)
      glow.material.emissive.setHex(mine?0x321860:0xe63306)
    }
    if(mine){
      pole([-1.22,4.46,0],[3.35,6,0],.13)
      pole([3.23,5.94,0],[3.23,2,0],.038)
      lantern(3.23,1.86,0,0xb687ff)
    }else band(4.94,.54,1.09,.37,0xff6815,Finish.crystal)
  }
  combineStatic(root)
  if(kind==='treehouse'){
    const data=islandMesh(),rand=islandRandom(741)
    const v=vegetation(data,rand,()=>0)
    for(let j=0;j<9;j++){
      const a=j*2.4
      const crown=V(Math.sin(a)*2.75,6.6+j*.23,Math.cos(a)*2.75)
      for(let k=0;k<9;k++){
        const az=k*2.4+a,r=1.07+rand()*.62
        const x=crown.x*.82+1.1*Math.cos(az),z=crown.z*.82+1.1*Math.sin(az)
        const y=crown.y+rand()*.82
        const c=[0x0d573f,0x2b8447,0x6aa632,0x99be42][Math.min(3,Math.floor((y-6.6)*1.5))]
        data.setSurface(Finish.leaf)
        v.stack([[x,y-.49,z,.43*r,.57],[x,y,z,r,.78],[x,y+.49,z,r*.72,1],[x,y+.78,z,.24*r,1.2]],8,c,.54)
        for(let i=0;i<11;i++){
          const angle=az+i*.571
          canopySpray(v,V(x+r*.55*Math.cos(angle),y+.37,z+r*.55*Math.sin(angle)),angle,r*.82,c,false)
        }
      }
      if(Math.cos(a)>.6)continue
      let p=crown
      for(let i=1;i<12;i++){
        const q=crown.clone().add(V(.13*Math.sin(i*.6),-i*.35,.15*Math.cos(i*.8)))
        branch(v,p,q,.034,.025,0x456b29,5)
        canopySpray(v,q,i*2.4,.33,0x69ac32,false)
        p=q
      }
    }
    const leaves=part(root,natureGeometry(data),0xffffff,0,0,0)
    leaves.material.vertexColors=true
    leaves.material.side=T.DoubleSide
    paintedSurface(leaves.material,false)
  }
  if(kind==='mill')root.add(root.userData.rotor)
}
const outpostTypes={
  coast:['tower','wreck'],forest:['mill','lodge'],jungle:['treehouse','shrine'],
  desert:['temple','tent'],ice:['wreck','orrery'],lava:['kiln','mine']
}
const buildingNames={
  treehouse:'榕冠树屋',lodge:'林间木屋',mill:'山脊风车',temple:'日轮神殿',tent:'绿洲驿站',
  orrery:'极光观星台',shrine:'萤火祭坛',kiln:'熔炉哨塔',mine:'黑曜矿场'
}
function sanctuary(root,type){
  if(type==='desert')return royalTomb(root)
  if(type==='ice')return frostArch(root)
  if(type==='lava')return emberCourt(root)
  if(type==='forest')return bellPavilion(root)
  const wood=type==='jungle'
  const c=archipelago[type].rock??stone
  const accent=wood?0x76df91:gold
  const roof=wood?0x653a28:c
  for(const s of [-1,1]){
    const p=group(root,s*3.68,0,0)
    if(type==='coast')ruinPillar(p,5.2)
    else islandMarker(p,type,5.3)
    const side=group(root,s*3.68,0,0)
    for(let i=0;i<3;i++)box(side,c,0,.24-i*.32,0,1.9+i*.32,.37,2+i*.24)
    for(const t of [-1,1]){
      const brace=beam(side,V(0,3.54,t*.36),V(-s*2.02,5.56,t*.36),.185,roof)
      coated(brace,wood?Finish.timber:Finish.stone)
    }
    combineStatic(side)
  }
  const head=group(root,0,5.76,0)
  for(let i=0;i<3;i++){
    const span=wood?10-i*.92:8.7+i*.39
    const beam=box(head,i===1?accent:roof,0,i*.29,0,span,i===1?.12:.48,1.25+i*.17)
    coated(beam,i===1?Finish.metal:wood?Finish.timber:Finish.stone)
  }
  if(wood){
    for(let i=-6;i<=6;i++){
      const y=1+.012*i*i
      coated(box(head,0x28574c,i*.8,y,0,.88,.3,2.34),Finish.timber).rotation.z=i*.03
    }
  }
  if(wood){
    for(let i=0;i<19;i++){
      const x=4.75*Math.sin(i*2.4),length=.74+.67*Math.cos(2.81*i)
      const origin=V(x,1.14,1.14)
      let prev=origin
      for(let j=1;j<=5;j++){
        const next=origin.clone().add(V(.089*Math.sin(i+j),-length*j*.31,.09*j))
        coated(beam(head,prev,next,.028,0x467732),Finish.leaf)
        const leaf=orb(head,0x4d922f,next.x+.085*(j%2?1:-1),next.y,next.z,.094,.2,.053)
        leaf.rotation.z=j%2?.67:-.67
        coated(leaf,Finish.leaf)
        prev=next
      }
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const z=.87,x=s*(1.33+j*.74)
      coated(box(head,accent,x,.36,z,.27,.27,.07),Finish.metal).rotation.z=.785
    }
    const cloth=box(head,wood?0x19594b:red,3.64*s,-1.43,.77,.8,2.88,.06)
    coated(cloth,Finish.cloth)
    coated(box(head,gold,3.64*s,-1.58,.82,.39,.39,.045),Finish.metal).rotation.z=.785
    for(let j=0;j<3;j++)coated(box(head,gold,3.64*s,-2.71+j*.107,.82,.78,.047,.04),Finish.metal)
  }

  coated(part(head,new T.TorusGeometry(1.07,.112,6,32),gold,0,.59,1),Finish.metal)
  const gem=part(head,new T.OctahedronGeometry(.81),accent,0,.59,1.1)
  gem.material.emissive.setHex(accent).multiplyScalar(.46)
  coated(gem,Finish.crystal)
  combineStatic(head)
}
