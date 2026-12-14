function branch(v,from,to,r0,r1,color,n=6){
  const {mesh,rand}=v
  const axis=to.clone().sub(from).normalize()
  const u=axis.clone().cross(Math.abs(axis.y)>.95?V(1,0,0):V(0,1,0)).normalize()
  const w=axis.clone().cross(u)
  const base=mesh.positions.length/3
  for(let i=0;i<n;i++){
    const a=i*6.283185/n
    const dir=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w,Math.sin(a))
    const lit=.78+dir.y*.24+.1*rand()
    mesh.point(from.clone().addScaledVector(dir,r0),color,lit*.78)
    mesh.point(to.clone().addScaledVector(dir,r1),color,lit*1.16)
    const j=base+2*i,k=base+2*((i+1)%n)
    mesh.quad(j,k,k+1,j+1)
  }
}
function leafFan(v,p,a,r,color,sag,tip){
  const {mesh,rand}=v
  const dir=V(Math.cos(a),0,Math.sin(a)),right=V(-dir.z,0,dir.x)
  const spine=p.clone().addScaledVector(dir,.54*r)
  spine.y+=tip*r
  const center=mesh.point(spine,color,.84)
  const count=12
  for(let i=0;i<count;i++){
    const theta=6.283185*i/count
    const length=.56+.51*Math.cos(theta)
    const spread=(i%2?.84:1.13)*(.88+.24*rand())
    const q=p.clone().addScaledVector(dir,length*r*spread).addScaledVector(right,.34*r*Math.sin(theta)*spread)
    q.y+=r*(tip*.52-sag*length+.11*rand())
    const edge=mesh.point(q,color,.55+length*.39+.14*rand())
    mesh.indices.push(center,center+1+(i+1)%count,edge)
  }
}
function canopySpray(v,o,a,r,c,needle){
  const {mesh}=v
  const along=V(Math.cos(a),0,Math.sin(a)),side=V(-along.z,0,along.x)
  const at=(d,w,h)=>o.clone().addScaledVector(along,d*r).addScaledVector(side,w*r).addScaledVector(V(0,1,0),h*r)
  const count=needle?9:7
  for(let j=0;j<count;j++){
    const d=j/count,s=j%2?1:-1
    const q=.7+.3*Math.sin(a*53+j*1.74)
    const spread=s*(.52-.26*d)*q
    const w=needle?.072:.129
    const y=(needle?-.29:-.18)*d
    const base=mesh.point(at(d*.77,0,y),c,.64+d*.24)
    const ridge=mesh.point(at(d*.77+.21,spread*.5,y+.11*q),c,1.07+d*.24)
    const tip=mesh.point(at(d*.77+.45,spread,y-.21*q),c,.84+d*.24)
    const l=mesh.point(at(d*.77+.21-w,spread*.5+s*w,y),c,.72+d*.29)
    const b=mesh.point(at(d*.77+.21+w,spread*.5-s*w,y+.01),c,.93+d*.21)
    if(s>0)mesh.indices.push(base,l,ridge,l,tip,ridge,tip,b,ridge,b,base,ridge)
    else mesh.indices.push(base,ridge,l,l,ridge,tip,tip,ridge,b,b,ridge,base)
  }
}

function woodland(v,type,x,z,h){
  const {rand,mesh,height,blade}=v
  const wet=type==='jungle',phase=rand()*6.28
  const origin=V(x,height(x,z)-.15,z)
  const lumber=wet?0x765034:0x624037
  const pos=(a,d,b)=>origin.clone().add(V(h*d*Math.cos(a),h*b,h*d*Math.sin(a)))
  mesh.setSurface(Finish.bark)
  const bend=pos(phase,.039,.42),high=pos(phase,.015,.81)
  branch(v,origin,bend,h*.073,h*.04,lumber,10)
  branch(v,bend,high,h*.04,h*.018,lumber,8)
  for(let i=0;i<7;i++){
    const a=i*2.4+phase
    const foot=pos(a,wet?.09:.055,.06)
    branch(v,pos(a,.012,.16+.18*rand()),foot,.032*h,.034*h,lumber)
    branch(v,foot,pos(a,wet?.18:.11,-.065),.035*h,.008*h,lumber)
  }
  if(!wet){
    const gold=phase<2.4
    const shades=gold?[0x944122,0xc06326,0xdf8d25,0xffbf39,0xffda61]:[0x103939,0x1e5143,0x24624b,0x38845c,0x7ca748]
    branch(v,high,pos(phase,.01,1),h*.021,.005*h,lumber)
    for(let j=0;j<10;j++){
      const b=.246+.078*j,r=.07+(1-b)*.24
      const center=b<.42?origin.clone().lerp(bend,b/.42):bend.clone().lerp(high,(b-.42)/.39)
      mesh.setSurface(Finish.leaf)
      const radius=h*r
      v.stack([[center.x,center.y-.19*radius,center.z,radius*.56,.49],
        [center.x,center.y,center.z,radius*.81,.74],
        [center.x,center.y+h*.129,center.z,radius*.22,1.08]],11,shades[Math.floor(j/2)],.54)
      for(let i=0;i<9-j*.4;i++){
        const a=i*2.4+j*1.17+phase,len=h*r*(.73+.47*rand())
        const base=center.clone()
        base.y+=(rand()-.5)*h*.074
        const c=shades[Math.floor(j/2)]
        leafFan(v,base,a,len,c,.26,.13)
        for(const s of [-1,1]){
          const end=base.clone().add(V(Math.cos(a)*len*.42,-.068*len,Math.sin(a)*len*.42))
          canopySpray(v,end,a+s*.49,len*(.66+.12*Math.sin(i+j)),c,true)
        }
      }
    }
    return
  }
  for(let i=0;i<10;i++){
    const a=phase+i*2.4,b=.53+i*.045
    const fork=pos(a,.109,.73*b),crown=pos(a,.29-.022*i,b)
    mesh.setSurface(Finish.bark)
    branch(v,bend.clone().lerp(origin,.22*rand()),fork,.031*h,.022*h,lumber)
    branch(v,fork,crown,.022*h,.009*h,lumber)
    mesh.setSurface(Finish.leaf)
    const c=[0x0d5743,0x187653,0x329340,0x70ac37,0xa4c93c][Math.floor(i/2)]
    for(let j=0;j<4;j++){
      const l=a+j*2.4,d=j?.09*h:0
      const u=crown.x+d*Math.cos(l),w=crown.z+d*Math.sin(l),y=crown.y+h*rand()*.05
      const r=h*(.094+rand()*.058)
      v.stack([[u,y-r*.43,w,r*.55,.38],[u,y,w,r,.8],[u,y+r*.46,w,r*.71,1.1],[u,y+r*.59,w,r*.32,1.22]],8,c,.45)
      for(let k=0;k<6;k++){
        const az=l+k*1.047
        leafFan(v,V(u,y+.12*r,w),az,r*1.32,c,.29,.18)
        const tuft=V(u+.55*r*Math.cos(az),y+r*(.32+.15*Math.sin(k+l)),w+.55*r*Math.sin(az))
        canopySpray(v,tuft,az,r*.91,c,false)
      }
    }
    for(let j=0;j<2;j++){
      const len=h*(.15+rand()*.34)
      let last=crown.clone()
      for(let k=1;k<=6;k++){
        const next=crown.clone().add(V(.11*Math.sin(k*.83+j),-len*k/6,.09*Math.cos(k+j)))
        branch(v,last,next,.021,.015,0x31542e,4)
        blade(next,a+k*2.4,.18,.06,.17,.056,c,3)
        last=next
      }
    }
  }
}
function scatterUnderstory(v,type,shore,trail,free){
  const {mesh,rand,height,blade,stack}=v
  const cold=type==='ice',ash=type==='lava',dry=type==='desert'
  const palette={
    coast:[0x278654,0x94bc3b,0xff7d32],forest:[0x476932,0x9e8e2e,0xd14422],
    jungle:[0x116347,0x59ae31,0xf24326],ice:[0x528fbe,0xaad9ec,0xeafcff],
    desert:[0x307269,0x839740,0xfb6533],lava:[0x472f46,0x9b3644,0xff6024]
  }[type]
  for(let i=0;i<1300;i++){
    const x=rand()*77-38.5,z=rand()*37-18.5
    const d=shore(x,z),road=trail(x,z)
    if(d<.38||road<.94||!free(x,z,.06))continue
    const y=height(x,z),phase=6.28*rand()
    const r=(.14+rand()*.55)*Math.min(1,road*.6)
    if(i%3===0||road<1.62||cold||ash||d<1.1){
      mesh.setSurface(Finish.stone)
      const color=cold?0xb8e1ef:ash?0x463845:dry?0xbc7047:d<1.1?0xb0997d:0x767368
      for(let j=0;j<4;j++){
        const a=phase+j*2.4,u=x+.51*r*Math.cos(a),w=z+.51*r*Math.sin(a),b=height(u,w)
        const s=r*(.12+.29*rand()),k=(cold||ash)&&j===0?2.6:.4+rand()*.53
        stack([[u,b-s*.6,w,s*.85,.5],[u,b+s*.23,w,s,.89],[u+.27*s,b+s*k,w,s*(k>2?.14:.69),1.24]],5,color,.43)
      }
      if(!ash||i%4)continue
    }
    mesh.setSurface(Finish.leaf)
    const root=V(x,y-.045,z)
    for(let j=0;j<11;j++){
      const a=phase+2.4*j,size=r*(.58+.55*rand()),t=j/11
      blade(root,a,size*(1-t*.72),size*(.83+t*.56),size*(dry?.19:.63)*(1-t),size*(dry?.114:.15),palette[j%2],4)
    }
    if(i%4===0){
      const top=root.clone()
      top.y+=1.29*r
      branch(v,root,top,.016,.009,palette[0],4)
      for(let j=0;j<7;j++)blade(top,j*.898,.22*r,.22*r,.12*r,.078*r,palette[2],3)
    }
  }
}
function edgeGroves(v,type,shore,trail,blocks,bridgeZ){
  const {rand,height,mesh,stack}=v
  const wet=type==='jungle'
  const trunks=blocks.filter(b=>b[2]===.45)
  for(const [cx,cz] of trunks){
    for(let i=0;i<7;i++){
      const a=rand()*6.28,r=1.35+rand()*2.34
      const x=cx+r*Math.sin(a),z=cz+r*Math.cos(a)
      if(shore(x,z)<.87||trail(x,z)<2.17||Math.hypot(x,z+9)<5)continue
      if(Math.abs(x)>20&&Math.abs(Math.abs(x)-32)<4.7&&z>bridgeZ(x)-5)continue
      if(blocks.some(([u,w,k])=>Math.hypot(x-u,z-w)<k+.97))continue
      const y=height(x,z),tall=i<3
      const h=tall?2.8+rand()*2.74:.52+rand()*.55
      if(tall){
        mesh.setSurface(Finish.bark)
        stack([[x,y-.33,z,.067*h,.52],[x,y+.24*h,z,.039*h,.79],[x+.12,y+.82*h,z,.021*h,1]],6,0x624024)
        blocks.push([x,z,.21])
      }
      mesh.setSurface(Finish.leaf)
      const rust=rand()<.42&&!wet
      const color=rust?[0x9e4719,0xd9801c,0xf2b93a]:wet?[0x0d5546,0x217d44,0x65a934]:[0x17443a,0x366d42,0x649833]
      if(tall&&!wet){
        for(let k=0;k<5;k++){
          const b=y+h*(.27+.13*k),w=h*(.245-.028*k)
          stack([[x,b,z,w*.6,.52],[x,b+.027*h,z,w,.78],[x+.056,b+.23*h,z,w*.14,1.2]],10,color[Math.floor(k/2)],.58)
          for(let j=0;j<8;j++){
            canopySpray(v,V(x,b+.083*h,z),j*.785+k,w*1.21,color[Math.floor(k/2)],true)
          }
        }
      }else{
        for(let j=0;j<7;j++){
          const span=h*(tall?.23:.57)
          const u=x+span*.88*Math.sin(j*2.4),w=z+span*.88*Math.cos(j*2.4),b=y+h*(.34+.075*j)
          const radius=span*(.67+.51*rand())
          stack([[u,b-.72*radius,w,radius*.49,.38],[u,b,w,radius,.76],[u,b+.45*radius,w,.63*radius,1.13],[u,b+.59*radius,w,.26*radius,1.21]],7,color[Math.floor(j/3)],.48)
          for(let k=0;k<4;k++)leafFan(v,V(u,b+radius*.25,w),k*1.57+j,radius*1.24,color[Math.floor(j/3)],.35,.12)
        }
      }
    }
  }
}
