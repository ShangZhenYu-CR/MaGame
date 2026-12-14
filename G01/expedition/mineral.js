function shardField(v,type,x,z,size){
  const {rand,mesh,height}=v
  const frozen=type==='ice',phase=rand()*6.283
  const base=height(x,z)
  const h=size*(.48+.23*rand())
  function crystal(cx,cz,rise,r,a){
    const n=5+Math.floor(rand()*3),slope=.33+rand()*.54
    const y=height(cx,cz)
    const offset=rand()*6,lean=.08+rand()*.37
    const sections=[[-.37,1.08,.45],[.14,1.04,.54],[.53,.88,.8],[.86,.72,1.08],[1,.45,1.39]]
    const start=mesh.positions.length/3
    mesh.setSurface(Finish.crystal)
    const c=rand()<.5?0x60b6d4:0x7bc5e5
    for(let i=0;i<n;i++){
      const theta=offset+6.283*(i+rand()*.15)/n
      const bias=.88+.24*rand()
      for(let j=0;j<sections.length;j++){
        const [b,w,k]=sections[j],d=w*r*bias
        const t=b+(j===3?-.27*rand():0)
        const u=cx+d*Math.cos(theta)+Math.cos(a)*lean*rise*t
        const wZ=cz+d*Math.sin(theta)+Math.sin(a)*lean*rise*t
        const py=y+rise*t+slope*d*Math.cos(theta+offset)*t
        mesh.point(V(u,py,wZ),j===4?0xd5f6ff:c,k*(.92+.12*rand()))
      }
    }
    for(let i=0;i<n;i++){
      const ia=start+5*i,ib=start+5*((i+1)%n)
      for(let j=0;j<4;j++)mesh.quad(ia+j,ia+j+1,ib+j+1,ib+j)
      if(i>1)mesh.indices.push(start+4,ia+4,ia-1)
    }
  }
  function basalt(cx,cz,rise,r,a){
    const n=6
    const k=rand()*.43+.29
    const warm=rand()>.3
    const rotation=rand()*6.28
    const rows=[[-.45,1.18,.3],[.14,1.1,.58],[k-.031,.99,.78],[k,.93,1],[k+.017,.95,1],[k+.056,1,.73],[.94,.91,.88],[1,.74,1.08]]
    const start=mesh.positions.length/3
    mesh.setSurface(Finish.stone)
    for(let i=0;i<n;i++){
      const theta=rotation+i*1.0472,scale=.92+rand()*.15
      const fault=(rand()-.5)*.35
      for(let j=0;j<rows.length;j++){
        const [b,w,l]=rows[j],d=r*w*scale
        const t=b+(j>1&&j<6?fault:0)
        const py=base+rise*t+.21*d*Math.sin(theta)*t
        const p=V(cx+d*Math.cos(theta)+.22*r*t*Math.cos(a),py,cz+d*Math.sin(theta)+.22*r*t*Math.sin(a))
        const glowing=warm&&(j===3||j===4)
        mesh.point(p,glowing?0xff5808:j===7?0x5e4652:0x302737,l)
      }
    }
    for(let i=0;i<n;i++){
      const ia=start+i*8,ib=start+((i+1)%n)*8
      for(let j=0;j<7;j++)mesh.quad(ia+j,ia+j+1,ib+j+1,ib+j)
      if(i>1)mesh.indices.push(start+7,ia+7,ia-1)
    }
  }
  for(let i=0;i<13;i++){
    const a=phase+2.4*i,d=i===0?0:.16*h+rand()*.18*h
    const u=x+d*Math.cos(a),w=z+d*Math.sin(a)
    const r=h*(i===0?.23:i<6?.102+rand()*.083:.043+.046*rand())
    const rise=h*(i===0?1:i<6?.33+.48*rand():.1+.22*rand())
    if(frozen)crystal(u,w,rise,r,a)
    else basalt(u,w,rise,r,a)
  }
}
function floweringCactus(v,x,z,size){
  const {mesh,rand,height,blade}=v
  const y=height(x,z),h=size*.41
  const phase=rand()*Math.PI
  function stem(cx,cz,base,len,r){
    const color=rand()<.5?0x328565:0x5c9947
    mesh.setSurface(Finish.leaf)
    const root=mesh.positions.length/3
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,d=i%2?r*.83:r
      const dx=d*Math.cos(a),dz=d*Math.sin(a)
      for(const [b,w,k] of [[0,.81,.48],[.18,1,.74],[.77,1,.93],[.93,.84,1.1],[1,.23,1.29]]){
        mesh.point(V(cx+w*dx,base+b*len,cz+w*dz),color,(i%2?.79:1.1)*k)
      }
      if(i%4===0){
        for(let j=1;j<=5;j++){
          const py=base+len*(.11+j*.14)
          const p=V(cx+dx,py,cz+dz)
          mesh.point(p,0xffda86,1)
          mesh.point(p.clone().add(V(.18*dx,.12*r,.18*dz)),0xffd36e,1)
          mesh.point(p.clone().add(V(.08*dz,-r*.11,-.08*dx)),0xcc9841,.78)
          const end=mesh.positions.length/3
          mesh.indices.push(end-3,end-2,end-1)
        }
      }
    }
    let ia=root
    for(let i=0;i<24;i++){
      const ib=i===23?root:ia+5+(i%4===0?15:0)
      for(let j=0;j<4;j++)mesh.quad(ia+j,ia+j+1,ib+j+1,ib+j)
      if(i>0&&i<23)mesh.indices.push(root+4,ib+4,ia+4)
      ia=ib
    }
    const bud=V(cx,base+len-.04*r,cz)
    for(let i=0;i<11;i++)blade(bud,i*2.4,r*(i<6?.89:.51),r*(i<6?.82:1.1),.21*r,.29*r,i<6?0xff423c:0xffad18,4)
  }
  stem(x,z,y-.17,h+.17,h*.093)
  for(let j=0;j<2;j++){
    const a=phase+j*3.14,l=h*(.21+.092*rand()),dx=l*Math.cos(a),dz=l*Math.sin(a)
    const b=y+h*(.29+j*.19)
    const p=V(x+dx,b+.1*h,z+dz)
    branch(v,V(x,b,z),p,.068*h,.062*h,0x327356,10)
    stem(p.x,p.z,p.y-.04*h,h*(.22+rand()*.17),.064*h)
  }
}
