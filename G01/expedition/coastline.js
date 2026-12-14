function tidePools(type){
  const data=islandMesh(),rand=islandRandom(zone.seed+777)
  const v=vegetation(data,rand,()=>0)
  const reef=type==='coast'||type==='jungle'
  const palette=type==='ice'?[0xc4e5ed,0x6baccd,0xd9faff]:type==='lava'?[0x393341,0x261f34,0x594553]:[0x63717b,0x7c8075,0x56616b]
  for(let i=0;i<1500;i++){
    const x=rand()*81-40.5,z=rand()*43-21.5
    const d=terrain.shore(x,z)
    if(d>-.13||d< -2.9||terrain.field(x,z)>-.12||Math.abs(x)<4&&z>15)continue
    if(Math.hypot(x,z)<14||Math.sin(.62*x+.73*z)<.1)continue
    const scale=.22+rand()*.96
    for(let j=0;j<5;j++){
      const u=x+Math.cos(j*2.4)*scale,w=z+Math.sin(j*2.4)*scale
      if(terrain.field(u,w)>0)continue
      const r=scale*(.23+.34*rand()),h=r*(.22+rand()*.94)
      data.setSurface(Finish.stone)
      v.stack([[u,-1.3,w,r*1.34,.26],[u,.026,w,r,.48],[u+.12*r,h*.72,w,r*.84,.79],[u+.16*r,h,w,r*.45,1.28]],6,palette[j%3],.54)
      if(reef&&j%2===0){
        data.setSurface(Finish.leaf)
        const coral=j===0?0xf87756:0xe8ae57
        const stem=V(u+r*.73,.005,w)
        for(let k=-1;k<2;k++){
          const tip=stem.clone().add(V(k*.12,.19+rand()*.18,.12*k))
          branch(v,stem,tip,.052,.029,coral,5)
          for(let s=-1;s<=1;s++){
            const node=tip.clone().add(V(.085*s,.111+rand()*.071,.024))
            branch(v,tip,node,.027,.012,coral,4)
          }
        }
      }
    }
  }
  const m=part(scene,natureGeometry(data),0xffffff,0,0,0)
  m.material.side=T.DoubleSide
  m.material.vertexColors=true
  paintedSurface(m.material)
}
function falls(x,z,base){
  const root=group(scene,x,base,z)
  const rand=islandRandom(6784)
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const h=1.25+rand()*5.38
      const r=.48+rand()*.48
      const u=s*(1.66+.6*rand()),w=-.62+rand()*1.04
      const column=part(root,new T.CylinderGeometry(r*.73,r,h+.22,7),0x38414a,u,h*.5,w)
      column.rotation.z=-s*.07
      coated(column,Finish.stone)
      coated(orb(root,0x72923e,u+s*.035*h,h+.097,w,r*.74,.17,r*.72),Finish.leaf)
    }
  }
  box(root,0x38434a,0,2.47,-.99,3.34,6.13,1.58)
  box(root,0x708640,0,5.48,-.86,3.41,.24,1.91)
  for(let j=0;j<28;j++){
    const u=rand()*3.58-1.79,w=rand()*1.27
    coated(orb(root,0xc2fafa,u,rand()*.25,w,.32,.17+rand()*.21,.39),Finish.crystal)
  }
  combineStatic(root)
  const verts=[],indices=[]
  for(let i=0;i<=38;i++){
    const u=i/38,s=(u-.5)*2.45
    const line=.069*Math.sin(i*4.7)+.042*Math.cos(i*2.8)
    for(let j=0;j<=18;j++){
      const t=j/18
      const y=5.67*(1-t*t)
      const w=-1.12+2.04*t+line+.38*Math.sin(Math.PI*t)+.091*Math.cos(s*9.)
      const k=verts.length/3
      verts.push(s*(1+.19*t*t),y,w)
      if(i&&j)indices.push(k-20,k-19,k,k-20,k,k-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const m=part(scene,geo,0xffffff,x,base,z,true)
  waterfallFinish(m.material)
}
function portFlags(root,color){
  for(const s of [-1,1]){
    const x=2.18*s
    coated(beam(root,V(x,-1,0),V(x,2.46,0),.078,0x804124),Finish.post)
    for(let j=0;j<3;j++)coated(box(root,0xdbb675,x,1.85+.08*j,0,.2,.061,.2),Finish.rope)
    coated(orb(root,0xe6aa40,x,2.51,0,.13),Finish.metal)
    const lamp=box(root,0xffb749,x,1.54,0,.31,.41,.31)
    lamp.material.emissive.setHex(0xa84808)
    for(const y of [1.32,1.76])coated(box(root,0x483437,x,y,0,.4,.07,.4),Finish.metal)
  }
  for(let i=-6;i<=6;i++){
    const x=i*.34,y=1.87+.094*x*x
    const a=V(x-.17,1.87+.094*(x-.17)**2,0),b=V(x+.17,1.87+.094*(x+.17)**2,0)
    coated(beam(root,a,b,.019,0xb98c54),Finish.rope)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute([-.135,0,0,.135,0,0,.041,-.36,.1],3))
    geo.computeVertexNormals()
    const cloth=part(root,geo,i%3===0?ivory:i%3===1?red:color,x,y,0)
    cloth.material.side=T.DoubleSide
    coated(cloth,Finish.cloth)
  }
  combineStatic(root)
}
