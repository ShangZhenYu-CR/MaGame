function royalTomb(root){
  const body=group(root,0,0,-20)
  const lapis=0x1c455a
  const slab=(c,x,y,z,w,h,d)=>coated(box(body,c,x,y,z,w,h,d),Finish.stone)
  const trim=(x,y,z,w,h,d)=>coated(box(body,0xe6ad55,x,y,z,w,h,d),Finish.metal)
  slab(0x85472d,0,-4,0,42,7.9,37)
  for(let i=0;i<22;i++){
    const w=39-i*1.62,d=34-i*1.42,y=i*.84
    const c=[0xbf6e42,0xb8683c,0xc77c4a,0xb96537][i%4]
    slab(c,0,y,0,w,.88,d)
    slab(i%5===0?lapis:0xe89e5e,0,y+.36,0,w+.1,.16,d+.14)
    if(i%5===0)trim(0,y+.43,0,w+.14,.055,d+.18)
    for(const s of [-1,1]){
      for(let j=0;j<w/2-2.7;j+=2.25){
        const x=s*(w/2-.52-j-(i%2)*.8)
        slab(0x945332,x,y,d/2,.033,.68,.04)
      }
      if(i%5===0){
        for(let x=3;x<w/2-.5;x+=1.6)trim(s*x,y,d/2+.105,.28,.28,.08).rotation.z=.785
      }
    }
  }
  for(let i=0;i<66;i++){
    const z=18.78-i*.244,y=i*.28
    slab(0xd89050,0,y,z,4.1,.31,.65)
    for(const s of [-1,1]){
      slab(lapis,2.26*s,y-.39,z,.46,1.73,.66)
      trim(2.26*s,y+.49,z,.47,.07,.66)
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<8;i++){
      const z=17.8-i*.724
      slab(0x995431,s*7.7,i*.85,z,5.6-i*.33,.9,2.9)
      slab(0xf1b765,s*7.7,i*.85+.42,z,5.74-i*.33,.14,3)
    }
    slab(lapis,s*7.7,3.04,17.42,1.2,7,.33).rotation.x=-.69
    for(let j=0;j<3;j++)trim(s*7.7,2+j*.94,18.63-j*.78,.61,.61,.19).rotation.z=.785
    slab(lapis,1.93*s,19.29,0,.89,2.76,3.4)
    trim(1.93*s,20.46,0,1.22,.26,3.7)
  }
  slab(0x542c26,0,19.39,-.43,3.1,2.63,1)
  slab(lapis,0,20.89,0,5.62,.69,4.3)
  trim(0,21.29,0,5.8,.18,4.42)
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16
    trim(2.98*Math.sin(a),23.77+2.98*Math.cos(a),0,.16,i%2?.55:1.42,.26).rotation.z=-a
  }
  coated(part(body,new T.TorusGeometry(2.49,.22,6,48),gold,0,23.77,0),Finish.metal)
  const disc=orb(body,0xffc444,0,23.77,0,2.04,2.04,.3)
  disc.material.emissive.setHex(0xbd5311)
  coated(disc,Finish.crystal)
  combineStatic(body)
  for(const side of [-1,1]){
    const obelisk=group(root,side*3.68,0,0)
    islandMarker(obelisk,'desert',4.9)
    const cloth=group(root,side*3.68,0,0)
    for(let j=0;j<3;j++)box(cloth,0xaf6c3e,0,j*.23-.22,0,2.1-j*.34,.26,2.1-j*.34)
    for(const t of [-1,1])coated(box(cloth,0x176a81,t*.28,3,.44,.113,3.63,.086),Finish.cloth)
    combineStatic(cloth)
  }
}
function frostArch(root){
  const m=group(root)
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const h=6.6-i*.67,x=side*(3.66+i*.68),z=-i*.63
      const body=part(m,new T.CylinderGeometry(.68,1.02,h,5),0x509aba,x,h*.47,z)
      body.rotation.z=side*(.21-i*.126)
      coated(body,Finish.crystal)
      const tip=part(m,new T.ConeGeometry(.73,1.99,5),0xc7f4ff,x-side*h*.48*Math.sin(body.rotation.z),h*.97+.88,z)
      tip.rotation.z=body.rotation.z
      coated(tip,Finish.crystal)
    }
    for(let j=0;j<4;j++)box(m,0x87c2e4,side*3.65,.38*j,0,2.6-j*.36,.45,2.2-j*.26)
  }
  for(let j=-7;j<=7;j++){
    const a=j*.17,y=3.37+3.68*Math.cos(a),x=3.36*Math.sin(a)
    box(m,0x3f679a,x,y,0,.64,1.17,1.22).rotation.z=-a
    coated(box(m,0x92f6ff,x,y,.65,.57,.17,.13),Finish.crystal).rotation.z=-a
    const l=.34+.73*Math.abs(Math.sin(j*3.72+.8))
    const icicle=part(m,new T.ConeGeometry(.17,l,5),0xcaf7ff,x,y-.43-l*.5,.53)
    icicle.rotation.z=Math.PI
    coated(icicle,Finish.crystal)
  }
  const jewel=part(m,new T.OctahedronGeometry(.87),0xa8eaff,0,6.94,1.02)
  jewel.scale.y=1.58
  jewel.material.emissive.setHex(0x194068)
  coated(jewel,Finish.crystal)
  combineStatic(m)
}
function bellPavilion(root){
  const m=group(root)
  for(const x of [-3.68,3.68]){
    box(m,slate,x,.08,0,1.78,.68,2.35)
    for(const z of [-.72,.72]){
      coated(box(m,0x783d2c,x,3.27,z,.44,6.38,.45),Finish.timber)
      for(const y of [.66,1.17,4.42,5.83])coated(box(m,0xc38c4b,x,y,z,.55,.16,.57),Finish.metal)
    }
    for(let j=0;j<4;j++)coated(box(m,0x713426,x,4.87+j*.34,0,1.24+j*.49,.23,2.54),Finish.timber)
    for(let j=0;j<5;j++)coated(box(m,0x9f3424,x,3.92-j*.56,1,.74,.55,.052),Finish.cloth)
    coated(box(m,gold,x,2.78,1.042,.41,.41,.082),Finish.metal).rotation.z=.785
  }
  for(const z of [-1,1])coated(box(m,0x623120,0,5.37,z,10.44,.41,.37),Finish.timber)
  for(const s of [-1,1]){
    for(let i=-12;i<=12;i++){
      const x=i*.49,y=6.07+.027*x*x
      const tile=box(m,i%3?0x193c47:0x295158,x,y,s*1.26,.54,.16,2.95)
      tile.rotation.x=s*.38
      tile.rotation.z=.054*x
      coated(tile,Finish.stone)
      coated(box(m,0xc89244,x,y-.52,s*2.61,.54,.135,.16),Finish.metal).rotation.z=.054*x
    }
  }
  for(let i=0;i<2;i++)coated(drum(m,5.87+i*.65,.13,.13,1.37,0x593927),Finish.timber)
  for(const [y,t,b,h,c] of [[5,.41,.78,.41,0x966122],[4.25,.77,.91,1.15,0x6c4726],[3.51,.91,1.18,.39,0xa57534],[3.34,1.2,1.2,.13,0xe9b454]]){
    coated(drum(m,y,t,b,h,c),Finish.metal)
  }
  for(let i=0;i<14;i++){
    const a=i*.4488
    coated(orb(m,gold,.848*Math.sin(a),4.17,.848*Math.cos(a),.088),Finish.metal)
  }
  coated(orb(m,0x40281d,0,3.18,0,.23,.36,.23),Finish.timber)
  combineStatic(m)
}
function emberCourt(root){
  for(const s of [-1,1]){
    const pier=group(root,s*3.68,0,0)
    for(let i=0;i<7;i++){
      const y=i*.68,r=1.18-i*.091
      drum(pier,y,r-.09,r,.69,0x3e303b)
      coated(drum(pier,y+.32,r,r,.067,i%2?0xff4b17:0xaf7644),Finish.metal)
    }
    for(let j=0;j<7;j++){
      const a=j*.8976
      const spike=part(pier,new T.ConeGeometry(.23,1.88,5),0x2d2430,.74*Math.sin(a),4.89,.74*Math.cos(a))
      spike.rotation.set(.34*Math.cos(a),0,-.34*Math.sin(a))
    }
    const fire=part(pier,new T.OctahedronGeometry(.66),0xff6614,0,5.47,0)
    fire.scale.y=2.18
    fire.material.emissive.setHex(0xe83009)
    coated(fire,Finish.crystal)
    combineStatic(pier)
  }
  const crown=group(root,0,4.44,-1.72)
  for(let i=0;i<18;i++){
    const a=i*.349066
    const slab=box(crown,0x372333,2.43*Math.sin(a),2.43*Math.cos(a),0,.77,.73,1.1)
    slab.rotation.z=-a
    const mark=box(crown,0xff7f14,2.43*Math.sin(a),2.43*Math.cos(a),.57,.32,.32,.052)
    mark.rotation.z=.785-a
    mark.material.emissive.setHex(0xb32403)
  }
  for(let i=0;i<2;i++)coated(part(crown,new T.TorusGeometry(1.74+i*1.18,.053,5,48),0xff7523,0,0,0),Finish.crystal)
  for(const s of [-1,1])coated(beam(crown,V(s*2,-1.4,0),V(s*3.68,-3.4,1.7),.21,gold),Finish.metal)
  const stone=part(crown,new T.OctahedronGeometry(.99),0xf13609,0,0,0)
  stone.material.emissive.setHex(0xdf2908)
  coated(stone,Finish.crystal)
  combineStatic(crown)
}
