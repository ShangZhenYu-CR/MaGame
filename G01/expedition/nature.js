function islandRandom(seed){
  let state=seed
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  return rand
}
function islandMesh(){
  const T=THREE
  const positions=[],colors=[],indices=[],surfaces=[]
  let surface=Finish.stone
  function point(p,c,k=1){
    surfaces.push(surface)
    positions.push(...p.toArray())
    colors.push(...new T.Color(c).convertSRGBToLinear().multiplyScalar(k).toArray())
    return positions.length/3-1
  }
  function quad(a,b,c,d){
    indices.push(a,b,c,a,c,d)
  }
  return {positions,colors,indices,point,quad,surfaces,setSurface(id){surface=id}}
}
function vegetation(mesh,rand,height){
  const T=THREE,V=(...a)=>new T.Vector3(...a),tau=Math.PI*2
  const {sin,cos}=Math
  const {positions,indices,point,quad}=mesh
  const pick=a=>a[Math.floor(rand()*a.length)]
  function stack(rows,n,c,rough=0){
    const rotation=rand()*tau,radii=Array.from({length:n},()=>1+rough*(rand()-.5))
    let last
    for(const [x,y,z,r,tone] of rows){
      const start=positions.length/3
      for(let i=0;i<n;i++){
        const a=i*tau/n+rotation,l=r*radii[i]
        point(V(x+cos(a)*l,y,z+sin(a)*l),c,tone*(.91+.12*rand()))
        if(last!==undefined){
          const j=(i+1)%n
          quad(last+i,start+i,start+j,last+j)
        }
      }
      last=start
    }
    for(let i=1;i<n-1;i++)indices.push(last,last+i+1,last+i)
  }
  function rock(x,z,r,h,moss=false,tint){
    const y=height(x,z),u=x+r*(rand()-.5)*.75
    const col=tint??pick([0x393f47,0x333c45,0x404549,0x2e343c])

    const slope=(rand()-.5)*.32
    function outcrop(cx,cz,radius,rise,dx,dz,main){
      mesh.setSurface(Finish.basalt)
      const sides=main?10:5+Math.floor(rand()*3)
      const phase=rand()*tau
      const cuts=2+Math.floor(rand()*(rise>2?4:3))
      const spans=Array.from({length:cuts+1},()=>.55+rand())
      const total=spans.reduce((a,b)=>a+b)
      const tilt=main?slope:(rand()-.5)*.72
      const cross=main?0:(rand()-.5)*.58
      const lip=main?.59:.43+rand()*.33
      const bevel=Math.min(.125,radius/rise*(.12+rand()*.24))
      const rings=[{t:-.52*radius/rise,w:1.09,k:.46,shift:0}]
      let t=0
      for(let j=0;j<cuts;j++){
        t+=spans[j]/total*(1-bevel)
        const shift=.24*Math.min(spans[j],spans[j+1])/total
        const shelf=rand()<.38
        const w=1.11-.31*t+rand()*.16
        const bank=rand()*tau
        const k=.62+.39*t
        rings.push({t,w,k,shift,bank})
        if(shelf)rings.push({t:t+shift*.63,w,k,shift,bank,shelf:true})
      }
      rings.push({t:1-bevel,w:lip+.16,k:1.03,shift:0},{t:1,w:lip,k:1.24,shift:0})
      const start=positions.length/3,stride=rings.length
      for(let i=0;i<sides;i++){
        const a=phase+tau*(i+.19*rand())/sides
        const shape=.95+.19*rand()+.078*cos(3*a)
        const cutNoise=rand()-.5
        for(const row of rings){
          const f=row.shift?row.t+row.shift*(sin(a+row.bank)+cutNoise*.56):row.t
          const ledge=row.shelf?Math.max(0,.38+.62*cos(a-row.bank)):0
          const width=radius*(row.w-.19*ledge)*shape*(1+.056*sin(a*2+f*7))
          const rx=cos(a)*width,rz=sin(a)*width*.89
          const lift=(tilt*rx+cross*rz)*Math.max(0,f)
          point(V(cx+dx*f+rx,y+rise*f+lift,cz+dz*f+rz),col,(row.k+.08*ledge)*(.97+.05*cos(a)))
        }
        const base=start+i*stride,next=start+(i+1)%sides*stride
        for(let j=0;j<stride-1;j++)quad(base+j,base+j+1,next+j+1,next+j)
        if(i>1)indices.push(start+stride-1,base+stride-1,base-1)
      }
    }
    outcrop(x,z,r,h,u-x,0,true)
    if(moss){
      mesh.setSurface(Finish.leaf)
      for(let i=0;i<10;i++){
        const a=i*2.4,d=i===0?0:r*(.19+.29*rand())
        const px=u+d*cos(a),pz=z+d*sin(a)*.76
        const py=y+h+slope*(px-u),w=i===0?r*.34:r*(.11+rand()*.17)
        stack([[px,py-w*.42,pz,w,.48],[px,py+.065*w,pz,w,.92],[px,py+.22*w,pz,w*.67,1.26]],7,pick([0x739740,0x89ad40,0x9ab94d]),.38)
        if(i%3===0)for(let j=0;j<5;j++)blade(V(px,py+.1*w,pz),j*2.4,w*.54,w*.96,w*rand()*.64,w*.09,0xb6d455,3)
      }
    }
    if(h>2.6){
      const count=8+Math.floor(rand()*5),angle=rand()*tau
      for(let i=0;i<count;i++){
        const a=angle+(i+rand()*.36)*tau/count
        const spread=.79+rand()*.25
        const dx=r*cos(a)*spread,dz=r*sin(a)*spread
        const rise=h*(.31+rand()*.6)
        const w=r*(.21+rand()*.23)
        const lean=.06+rand()*.29
        outcrop(x+dx,z+dz,w,rise,(u-x)*rise/h-dx*lean+w*(rand()-.5),-dz*lean+w*(rand()-.5),false)
      }
    }
    return y+h
  }
  function blade(base,a,l,lift,drop,w,c,segments){
    const dir=V(cos(a),0,sin(a)),side=V(-dir.z,0,dir.x)
    let last
    for(let i=0;i<=segments;i++){
      const t=i/segments
      const center=base.clone().addScaledVector(dir,l*t)
      center.y+=lift*t-drop*t*t
      const width=w*(.035+sin(Math.PI*t)**.72)*(segments>5&&i%3===1?.47:1)
      const mid=point(center,c,.66+.62*t)
      for(const sign of [-1,1]){
        const p=center.clone().addScaledVector(side,sign*width).addScaledVector(dir,width*.43)
        p.y-=width*.55
        const edge=point(p,c,(.44+.7*t)*(sign===1?.8:1))
        if(i){
          const prev=last+edge-mid
          if(sign===1)quad(last,prev,edge,mid)
          else quad(last,mid,edge,prev)
        }
      }
      last=mid
    }
  }
  function palm(x,z,h){
    const y=height(x,z),a=rand()*tau
    const rows=[]
    for(let i=0;i<23;i++){
      const t=i/23
      for(const [dt,f,tone] of [[0,1,.61],[.16,1.12,1.21],[.94,1,.91]]){
        const v=t+dt/23,bend=h*(v*.37-v*v*.17)
        const radius=h*(.022+.016*(1-v)+.033*Math.exp(-24*v)+.014*v**14)
        rows.push([x+cos(a)*bend,y-.13+h*v,z+sin(a)*bend,radius*f,tone])
      }
    }
    mesh.setSurface(Finish.bark)
    stack(rows,9,0xb07953,.1)
    mesh.setSurface(Finish.leaf)
    const [u,v,w]=rows.at(-1),top=V(u,v,w)
    for(let i=0;i<16;i++){
      const angle=a+i*2.4,dir=V(cos(angle),0,sin(angle)),side=V(-dir.z,0,dir.x)
      const tier=i/15,len=h*(.55-.27*tier**3)*(.86+.27*rand())
      const c=pick(tier>.68?[0x94c945,0xaacb37]:tier>.3?[0x51a939,0x70b833]:[0x19865b,0x288349])
      const curl=.52+.18*rand()
      const at=t=>{
        const p=top.clone().addScaledVector(dir,len*t)
        p.y+=h*t*(.27+.41*tier-curl*t*(1-.47*tier))
        return p
      }
      for(let j=0;j<12;j++){
        const t=j/12,b=at(t),e=at(t+1/12)
        const width=h*.092*(.1+sin(Math.PI*t)**.65)
        for(const s of [-1,1]){
          const tip=at(t+.14).addScaledVector(side,s*width*(.85+.22*rand()))
          tip.y-=width*.54
          const end=tip.clone().addScaledVector(dir,len*(rand()>.22?.082:.026))
          end.y+=e.y-b.y
          const shade=.57+t*.51+(s>0?.09:0)
          quad(point(b,c,shade*1.23),point(e,c,shade*1.3),point(end,c,shade),point(tip,c,shade*.81))
        }
      }
    }
    for(let i=0;i<6;i++){
      const px=u+h*.042*cos(i*2.4),pz=w+h*.042*sin(i*2.4),py=v-h*(.025+.04*rand())
      stack([[px,py-h*.032,pz,h*.015,.48],[px,py,pz,h*.031,1],[px,py+h*.032,pz,h*.012,1.25]],8,0xd99535)
    }
  }
  function tuft(bloom,flower=0xfff8dc){
    const count=bloom?10:13
    for(let i=0;i<count;i++){
      const a=i*2.4+rand()*.5,d=Math.sqrt(rand())*1.25
      const root=V(d*cos(a),0,d*sin(a))
      const h=(1.96-.56*d)*(.58+.62*rand())
      const drift=V(.12+.47*cos(a),0,.47*sin(a))
      const side=V(-sin(a),0,cos(a)).multiplyScalar(.062+.062*rand())
      const mid=root.clone().addScaledVector(drift,.28)
      mid.y=h*.59
      const tip=root.clone().addScaledVector(drift,.89)
      tip.y=h
      const foot=bloom?0x356328:0xb9ca9c
      const leaf=bloom?0x81b53b:0xdaedcc
      const light=bloom?0xc7dd5a:0xfffacd
      const left=point(root.clone().sub(side),foot,.68)
      const right=point(root.clone().add(side),foot,.68)
      const u=point(mid.clone().addScaledVector(side,.79),leaf)
      const v=point(mid.clone().addScaledVector(side,-.79),leaf)
      quad(left,right,u,v)
      indices.push(v,u,point(tip,light,1.14))
    }
    if(!bloom)return
    for(let i=0;i<3;i++){
      const a=i*2.4+rand()*.35,x=.84*cos(a),z=.84*sin(a),y=1.52+rand()*.76
      stack([[x*.52,0,z*.52,.026,.51],[x,y,z,.018,1]],3,0x749633)
      const center=V(x,y,z),size=.31+rand()*.14
      const tilt=V(.56*cos(a),1,.56*sin(a)).normalize()
      const east=V(-sin(a),0,cos(a)),north=V().crossVectors(tilt,east)
      for(let j=0;j<5;j++){
        const f=j*tau/5
        const petal=(t,w,h,k)=>point(center.clone()
          .addScaledVector(east,size*(t*cos(f)-w*sin(f)))
          .addScaledVector(north,size*(t*sin(f)+w*cos(f)))
          .addScaledVector(tilt,size*h),flower,k)
        const base=petal(.09,0,0,.62),l=petal(.64,-.38,.26,1)
        const r=petal(.64,.38,.26,1),tip=petal(1,0,.33,1.12)
        const fold=petal(.65,0,.12,.93)
        indices.push(base,l,fold,l,tip,fold,tip,r,fold,r,base,fold)
      }
      stack([[x,y-.025,z,.103,.67],[x,y+.087,z,.057,1.18]],6,0xffaa22)
    }
  }
  return {palm,rock,tuft,mesh,blade,stack,rand,height}
}
function natureGeometry(data){
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(data.colors,3))
  geo.setAttribute('finishId',new THREE.Float32BufferAttribute(data.surfaces,1))
  geo.setIndex(data.indices)
  geo.computeVertexNormals()
  return geo
}
const meadowTime={value:0}
function meadowLight(material){
  material.onBeforeCompile=shader=>{
    shader.uniforms.meadowTime=meadowTime
    shader.uniforms.bladeMap={value:islandPigment}
    shader.vertexShader='varying vec3 bladePoint;uniform float meadowTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bladePoint=position;
      #ifdef USE_INSTANCING
        vec2 anchor=instanceMatrix[3].xz;
        float wave=sin(dot(anchor,vec2(1.14,.59))-meadowTime*2.3);
        float ripple=sin(dot(anchor,vec2(3.4,-1.3))-meadowTime*3.7);
        vec2 wind=vec2(.14,.048)*(.6+wave+.28*ripple)*position.y*position.y;
        transformed.xz+=vec2(dot(instanceMatrix[0].xz,wind),dot(instanceMatrix[2].xz,wind))/length(instanceMatrix[0].xz);
      #endif
    `)
    shader.fragmentShader='varying vec3 bladePoint; uniform sampler2D bladeMap;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 strip=vec2(bladePoint.x+.57*bladePoint.z,bladePoint.y);
      vec4 silk=texture2D(bladeMap,strip*vec2(.68,.115));
      float closeup=1.-smoothstep(2.,12.,length(vViewPosition));
      diffuseColor.rgb*=1.+closeup*(.28*(silk.r-.5)+.17*(silk.g-.5));
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.83));
    `)
  }
}
function scatterGrass(parent,patches,seed){
  const T=THREE,pose=new T.Object3D()
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
  meadowLight(material)
  const cells=new Map()
  const shapes=patches.map((batch,index)=>{
    const data=islandMesh()
    vegetation(data,islandRandom(seed+index),()=>0).tuft(index>=5,[0xfff9de,0xffc443,0xb5b0ff][index-5])
    for(const item of batch){
      const key=Math.floor(item[0]/9)*32+Math.floor(item[2]/9)
      if(!cells.has(key))cells.set(key,Array.from({length:4},()=>[]))
      cells.get(key)[Math.max(0,index-4)].push(item)
    }
    return natureGeometry(data)
  })
  for(const [key,variants] of cells){
    variants.forEach((batch,variant)=>{
      if(!batch.length)return
      const shape=shapes[variant?variant+4:Math.abs(key)%5]
      const grass=new T.InstancedMesh(shape,material,batch.length)
      const bounds=new T.Box3()
      batch.forEach(([x,y,z,s,a,c],i)=>{
        pose.position.set(x,y,z)
        bounds.expandByPoint(pose.position)
        pose.rotation.y=a
        pose.scale.setScalar(s)
        pose.updateMatrix()
        grass.setMatrixAt(i,pose.matrix)
        grass.setColorAt(i,new T.Color(variant?0xffffff:c).convertSRGBToLinear())
      })
      grass.receiveShadow=true
      grass.userData.bounds=bounds.expandByScalar(.9)
      parent.add(grass)
    })
  }
}

