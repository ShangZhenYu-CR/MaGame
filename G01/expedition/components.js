const gold=0xffc75b,stone=0x88989c
const red=0xb84129,ivory=0xffe9be,slate=0x20445b
function group(parent,x=0,y=0,z=0){
  const obj=new T.Group()
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
function part(parent,geometry,color,x,y,z,basic=false){
  const material=basic?new T.MeshBasicMaterial({color,side:T.DoubleSide}):new T.MeshStandardMaterial({color,flatShading:true})
  const m=new T.Mesh(geometry,material)
  m.position.set(x,y,z)
  m.castShadow=m.receiveShadow=!basic
  parent.add(m)
  return m
}
const box=(p,c,x,y,z,w,h,d)=>part(p,new T.BoxGeometry(w,h,d),c,x,y,z)
function orb(p,c,x,y,z,w,h=w,d=w){
  const m=part(p,new T.IcosahedronGeometry(1,1),c,x,y,z)
  m.scale.set(w,h,d)
  return m
}
function ring(p,c,r){
  const m=part(p,new T.RingGeometry(r*.93,r,64),c,0,.14,0,true)
  m.rotation.x=-Math.PI/2
  return m
}

function beam(parent,a,b,r,color){
  const mid=a.clone().lerp(b,.5)
  const mesh=part(parent,new T.CylinderGeometry(r,r,a.distanceTo(b),6),color,mid.x,mid.y,mid.z)
  mesh.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())
  return mesh
}
function drum(parent,y,top,bottom,h,c){
  return part(parent,new T.CylinderGeometry(top,bottom,h,12),c,0,y,0)
}
function pennant(parent,x,y,z,size,color){
  const cloth=new T.BufferGeometry()
  cloth.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,-.54,0,1,-.32,.16,.88,-.12,.1,0,0,0,1,-.32,.16],3))
  cloth.computeVertexNormals()
  const flag=part(parent,cloth,color,x,y,z)
  flag.userData.finish=Finish.cloth
  flag.material.side=T.DoubleSide
  flag.scale.setScalar(size)
}

function softenBoard(mesh){
  const {width,height,depth}=mesh.geometry.parameters
  const r=Math.min(width,height,depth,.48)*.14
  const geo=new T.BoxGeometry(width,height,depth,3,3,3)
  const pos=geo.attributes.position
  const limit=V(width,height,depth).multiplyScalar(.5).addScalar(-r)
  for(let i=0;i<pos.count;i++){
    const p=V().fromBufferAttribute(pos,i)
    const center=V()
    for(const k of ['x','y','z']){
      center[k]=Math.sign(p[k])*limit[k]
      if(Math.abs(p[k])<limit[k])p[k]=center[k]
    }
    p.sub(center).setLength(r).add(center)
    pos.setXYZ(i,p.x,p.y,p.z)
  }
  mesh.geometry.dispose()
  mesh.geometry=geo
}
function combineStatic(root,base=Finish.stone){
  const batches=new Map()
  for(const mesh of root.children){
    const material=mesh.material
    const key=material.side+'-'+material.emissive.getHex()
    if(!batches.has(key))batches.set(key,{material,positions:[],colors:[],indices:[],surfaces:[]})
    const batch=batches.get(key)
    const tint=material.color.clone().convertSRGBToLinear().toArray()
    if(mesh.geometry.type==='BoxGeometry'&&mesh.geometry.parameters.width>.34)softenBoard(mesh)
    mesh.updateMatrix()
    const geo=mesh.geometry.applyMatrix4(mesh.matrix)
    const offset=batch.positions.length/3
    const pos=geo.attributes.position
    batch.positions.push(...pos.array)
    const id=mesh.userData.finish??base
    for(let i=0;i<pos.count;i++){
      batch.colors.push(...tint)
      batch.surfaces.push(id)
    }
    const count=geo.index?geo.index.count:pos.count
    for(let i=0;i<count;i++)batch.indices.push(offset+(geo.index?geo.index.getX(i):i))
    geo.dispose()
    if(batch.material!==material)material.dispose()
  }
  root.clear()
  for(const batch of batches.values()){
    const mat=batch.material
    paintedSurface(mat,true,base===Finish.deck)
    mat.vertexColors=true
    mat.color.setHex(0xffffff)
    const m=new T.Mesh(bevelGeometry(natureGeometry(batch)),mat)
    m.castShadow=m.receiveShadow=true
    root.add(m)
  }
}
function ruinPillar(pillar,h){
  box(pillar,stone,0,.27,0,1.52,.56,1.52)
  part(pillar,new T.CylinderGeometry(.47,.62,h,8),0x9fa69c,0,h/2+.38,0)
  for(const k of [.58,h+.24])coated(part(pillar,new T.CylinderGeometry(.65,.66,.16,8),gold,0,k,0),Finish.metal)
  box(pillar,stone,0,h+.55,0,1.44,.46,1.44)
  coated(box(pillar,0x77a737,0,h+.83,0,1.48,.15,1.48),Finish.leaf)
  const banner=box(pillar,0xb93120,0,h*.74+.5,.62,.68,h*.53,.055)
  banner.userData.finish=Finish.cloth
  coated(box(pillar,gold,0,banner.position.y,.66,.34,.34,.06),Finish.metal).rotation.z=.785
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4
    const relief=box(pillar,0x667a7c,.517*Math.sin(a),h*.5+.38,.517*Math.cos(a),.14,h*.58,.055)
    relief.rotation.order="YXZ"
    relief.rotation.y=a
    relief.rotation.x=-Math.atan(.139/h)
    coated(box(pillar,gold,.69*Math.sin(a),h+.52,.69*Math.cos(a),.18,.18,.11),Finish.metal).rotation.set(0,a,.785)
  }
  for(let i=0;i<3;i++)coated(box(pillar,gold,0,banner.position.y-h*.19+i*.06,.657,.61,.028,.018),Finish.metal)
  combineStatic(pillar)
}
function ropeBridge(root,deck){
  const boards=[0xb99a7e,0xad9482,0xba9c81,0xb59980,0xb29986,0xaa8d76,0xb79879]
  for(let i=0;i<30;i++){
    const x=5.8-i*.4
    const plank=box(root,boards[i%boards.length],x,deck(x)-.09,0,.387,.18,2.85+.11*Math.sin(i*9))
    for(const side of [-1,1]){
      coated(box(root,0x472f27,x,deck(x)+.005,side*1.12,.071,.021,.071),Finish.metal)
    }
    plank.rotation.z=Math.atan((deck(x+.2)-deck(x-.2))/.4)
  }
  for(const s of [-1,1]){
    let last
    for(let i=0;i<=6;i++){
      const x=6-i*2,y=deck(x),z=0+s*1.38
      coated(box(root,0xa38670,x,y-.16,z,.17,2.24,.17),Finish.post)
      for(const dy of [.08,.67,.74,.81])coated(box(root,dy<.3?0x41464a:0xb49b78,x,y+dy,z,.214,.06,.214),dy<.3?Finish.metal:Finish.rope)
      coated(box(root,0xa78655,x,y+.94,z,.215,.05,.215),Finish.metal)
      const top=V(x,y+.78,z)
      if(last){
        const mid=top.clone().lerp(last,.5)
        mid.y-=.19
        coated(beam(root,last.clone().setY(last.y-.43),mid.clone().setY(mid.y-.34),.024,0x997f63),Finish.rope)
        coated(beam(root,mid.clone().setY(mid.y-.34),top.clone().setY(top.y-.43),.024,0x997f63),Finish.rope)
        coated(beam(root,mid,mid.clone().setY(mid.y-.34),.022,0x9b8465),Finish.rope)
        coated(beam(root,last,mid,.04,0xb49a78),Finish.rope)
        coated(beam(root,mid,top,.04,0xb49a78),Finish.rope)
      }
      last=top
      if(i%3===0)coated(orb(root,0xb28d55,x,y+1.02,z,.14),Finish.metal)
    }
  }
  combineStatic(root,Finish.deck)
}
function paving(root,deck){
  const random=islandRandom(407)
  const seeds=[]
  for(let i=0;i<20;i++){
    for(let j=0;j<5;j++){
      seeds.push(new T.Vector2(-6+(i+.18+.64*random())*.6,-1.25+(j+.18+.64*random())*.5))
    }
  }
  const shades=[0xbab7a3,0xb3b1a1,0xc5bda5,0xadafa1,0xc4c1ac,0xb3afa0]
  for(const seed of seeds){
    let poly=[[-6,-1.25],[-6,1.25],[6,1.25],[6,-1.25]].map(([x,z])=>new T.Vector2(x,z))
    for(const other of seeds){
      if(other===seed||other.distanceToSquared(seed)>3)continue
      const axis=other.clone().sub(seed)
      const limit=(other.lengthSq()-seed.lengthSq())*.5
      const clipped=[]
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length]
        const da=a.dot(axis)-limit,db=b.dot(axis)-limit
        if(da<=0)clipped.push(a)
        if((da<=0)!==(db<=0))clipped.push(a.clone().lerp(b,da/(da-db)))
      }
      poly=clipped
    }
    const corners=[]
    for(let i=0;i<poly.length;i++){
      const p=poly[i]
      for(const side of [-1,1]){
        const q=poly[(i+side+poly.length)%poly.length]
        corners.push(p.clone().lerp(q,Math.min(.26,(.018+.033*random())/p.distanceTo(q))))
      }
    }
    const positions=[],indices=[],n=corners.length
    const level=.003+random()*.009
    for(let i=0;i<n;i++){
      const corner=corners[i],inset=.08+.087*random()
      for(const [t,h] of [[.022,-.084],[.022,-.022],[inset,level]]){
        const p=corner.clone().lerp(seed,t)
        positions.push(p.x,deck(p.x)+h,p.y)
      }
      const a=i*3,b=(i+1)%n*3
      for(let k=0;k<2;k++)indices.push(a+k,b+k,b+k+1,a+k,b+k+1,a+k+1)
      indices.push(n*3,a+2,b+2)
    }
    positions.push(seed.x,deck(seed.x)+level+.006,seed.y)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setIndex(indices)
    coated(part(root,geo,shades[Math.floor(random()*shades.length)],0,0,0),Finish.paving)
  }
}
function stoneBridge(root,deck){
  paving(root,deck)
  for(let i=0;i<15;i++){
    const x=-5.6+i*.8
    for(const side of [-1,1]){
      const slab=box(root,0x59594f,x,deck(x)-.499,side*.72,.8,.94,1.44)
      slab.rotation.z=(deck(x+.4)-deck(x-.4))/.8
      box(root,0x455f68,x,deck(x)-.22,side*1.4,.78,.16,.19)
      box(root,0xc7bc9e,x,deck(x)+.015,side*1.35,.79,.155,.24)
      if(i%4===1){
        coated(box(root,0x344f60,x,1.15,side*1.42,.45,.12,.44),Finish.metal)
        coated(part(root,new T.OctahedronGeometry(.19),0x5ae7d1,x,1.49,side*1.42),Finish.crystal)
        box(root,0x536873,x,.64,0+side*1.42,.35,1.28,.35)
        coated(box(root,0xefbc68,x,1.29,0+side*1.42,.42,.11,.42),Finish.metal)
      }
    }
  }
  combineStatic(root)
}
function lighthouse(tower){
  coated(drum(tower,-.3,1.85,2,1.5,slate),Finish.metal)
  for(let i=0;i<5;i++)drum(tower,1.14+i*1.42,1.42-i*.12,1.54-i*.12,1.425,i%2?red:ivory)
  coated(drum(tower,7.6,1.59,1.13,.4,slate),Finish.metal)
  coated(drum(tower,7.85,1.62,1.62,.14,gold),Finish.metal)
  coated(drum(tower,8.57,.91,.91,1.34,0xffc450),Finish.crystal).material.emissive.setHex(0xff9924)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    coated(box(tower,slate,1.49*Math.cos(a),8.26,1.49*Math.sin(a),.07,.74,.07),Finish.metal)
    if(i%2===0)box(tower,slate,.93*Math.cos(a),8.58,.93*Math.sin(a),.12,1.42,.12)
  }
  coated(part(tower,new T.TorusGeometry(1.49,.046,5,24),slate,0,8.62,0),Finish.metal).rotation.x=Math.PI/2
  coated(drum(tower,9.24,1.21,1.26,.18,slate),Finish.metal)
  drum(tower,9.86,.05,1.25,1.13,red)
  coated(drum(tower,10.8,.045,.045,1.35,gold),Finish.metal)
  pennant(tower,0,11.44,0,1.5,red)
  coated(box(tower,slate,0,1.29,1.4,.89,1.74,.31),Finish.metal)
  for(let i=0;i<4;i++)coated(box(tower,slate,0,2.68+i*1.32,1.32-i*.11,.39,.63,.18),Finish.metal)
  for(let i=0;i<5;i++){
    const r=1.56-i*.12
    coated(drum(tower,.46+i*1.42,r,r+.03,.09,0xe6c491),Finish.metal)
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a)
    coated(beam(tower,V(dx*.99,6.85,dz*.99),V(dx*1.52,7.65,dz*1.52),.068,slate),Finish.metal)
    beam(tower,V(dx*1.23,9.31,dz*1.23),V(0,10.44,0),.035,0x893423)
    if(i%3===0){
      const rim=coated(part(tower,new T.TorusGeometry(.29,.063,6,22),gold,dx*1.34,3.31,dz*1.34),Finish.metal)
      rim.rotation.y=Math.PI/2-a
      coated(orb(tower,slate,dx*1.31,3.31,dz*1.31,.29),Finish.metal)
    }
  }
  for(let i=-2;i<=2;i++)coated(box(tower,0x634c3e,i*.148,1.17,1.58,.133,1.42,.075),Finish.post)
  for(const y of [.71,1.56])coated(box(tower,slate,0,y,1.637,.77,.081,.043),Finish.metal)
  coated(box(tower,slate,0,2.16,1.59,1.32,.13,.78),Finish.metal).rotation.x=.18
  coated(orb(tower,gold,.21,1.14,1.65,.063),Finish.metal)
  for(let i=0;i<3;i++)box(tower,0x76838a,0,.34-i*.127,1.85+i*.26,1.35,.18,.31)
  combineStatic(tower)
}
function shipwreck(wreck){
  for(let i=-4;i<=4;i++){
    const x=i*.84,w=1.26-.047*i*i,h=1.32+.055*i*i
    for(const s of [-1,1]){
      coated(beam(wreck,V(x,-.44,0),V(x,h,s*w),.107,0x514039),Finish.post)
      if(s===1&&i<0&&i> -4)continue
      for(let j=0;j<4;j++){
        const board=box(wreck,j===3?0x844327:0x94522c,x,(j+.5)*h/4,s*w*(.43+.15*j),.88,h/4-.015,.133)
        board.rotation.x=s*.32
        board.rotation.y=s*.108*i
      }
    }
  }
  coated(beam(wreck,V(.8,-.4,0),V(.8,7.1,0),.14,0x584337),Finish.post)
  coated(beam(wreck,V(-2,5.9,0),V(3.5,5.9,0),.09,0x634b3d),Finish.rail)
  for(const x of [-3.25,3.25])coated(beam(wreck,V(x,2,0),V(.8,6.85,0),.024,0xb49869),Finish.rope)
  pennant(wreck,.8,7.05,0,1.8,0xf46632)
  for(let i=0;i<18;i++){
    const data=islandMesh()
    for(let j=0;j<=7;j++){
      const t=j/7
      for(let k=0;k<2;k++){
        const f=(i+k)/18
        const tear=j===7?.62*Math.sin(32*f)**8+(i%5===0?.51:0):0
        const p=V(-1.9+5.1*f+t*.33,5.88-t*(3.12+.52*Math.sin(Math.PI*f))+tear,.1+Math.sin(t*2.65)*(.51+.17*Math.sin(f*35)))
        const id=data.point(p,0xffffff)
        if(j&&k)data.quad(id-3,id-2,id,id-1)
      }
    }
    const sail=part(wreck,natureGeometry(data),[1,2,15,16].includes(i)?0x21688a:ivory,0,0,0)
    sail.userData.finish=Finish.cloth
    sail.material.side=T.DoubleSide
  }
  for(const s of [-1,1]){
    for(let i=-4;i<4;i++){
      const edge=j=>V(j*.84,1.36+.055*j*j,s*(1.26-.047*j*j))
      if(s<0||i>=0)beam(wreck,edge(i),edge(i+1),.083,0xc88e48)
    }
    for(const i of [0,1,2,3]){
      const p=V(i*.84,.89+.034*i*i,s*(1.07-.04*i*i))
      const hole=coated(part(wreck,new T.TorusGeometry(.142,.032,5,16),gold,...p.toArray()),Finish.metal)
      hole.rotation.y=s*.1*i
      orb(wreck,0x203443,p.x,p.y,p.z,.144,.144,.048)
    }
  }
  for(let i=0;i<8;i++)box(wreck,0x80422a,-2.91+i*.83,.52,0,.79,.13,1.44)
  for(let i=0;i<4;i++)coated(beam(wreck,V(.8,5.66+i*.067,0),V(.8,5.72+i*.067,0),.18,0xe4b971),Finish.rope)
  combineStatic(wreck,Finish.timber)
}
