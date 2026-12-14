function buildIsland(seed,type){
  const zone=archipelago[type],plan=voyagePlans[type]
  const green=['coast','forest','jungle'].includes(type)
  const {sin,cos,hypot,max,min,abs}=Math
  const rand=islandRandom(seed)
  const pick=a=>a[Math.floor(rand()*a.length)]
  const phase=rand()*6.28
  const mesh=islandMesh()
  const {positions,colors,indices,point,quad}=mesh
  const blocks=[]
  const summit={coast:.98,jungle:1.36,forest:2.84,desert:1.83,ice:2.34,lava:2.6}[type]
  const smooth=THREE.MathUtils.smoothstep
  const trail=routeNetwork(plan)
  const bridgeZ=x=>plan.bridges[Number(x>0)]
  const landing=x=>bridgeZ(x)+(x<0?-1:1)
  function shore(x,z){
    const a=abs(x),side=bridgeZ(x),b=z-landing(x)
    const angle=Math.atan2(z,x)
    const irregular=1.04*sin(angle*5+phase)+.68*sin(angle*8-phase)+.27*sin(1.3*x+.84*z)
    let main=17.6-hypot(x,z*.865)+irregular
    main=max(main,3.1-hypot(x,z-16),2.7-hypot(a-13,z-side))
    for(const [u,v,w,h] of plan.pools){
      const pool=(hypot((x-u)/w,(z-v)/h)-1)*min(w,h)+.17*sin(2*x+z)
      main=min(main,pool)
    }
    const isle=8.6-hypot((a-30)*.99,b*.85)+.57*sin(.79*b+x*.53)+.26*sin(x*1.48-b)
    const channel=abs(a-19)-2.7+.6*sin(.64*z+phase)
    return min(max(main,isle),channel)
  }
  function crossing(x,z){
    return min(abs(x)-13,25-abs(x),1.45-abs(z-bridgeZ(x)))
  }
  function field(x,z){
    return max(shore(x,z),crossing(x,z))
  }
  function deck(x){
    const t=(abs(x)-13)/12
    return x<0?.58+.44*sin(Math.PI*t):.55+.13*sin(Math.PI*t)
  }
  function ground(x,z,d=shore(x,z)){
    if(d<0)return d*.44
    const side=bridgeZ(x)
    let rise=0
    if(abs(x)>20){
      rise=(x<0?2.45:1.15)*smooth(abs(x),24.6,31)
    }else{
      for(const [u,v,w,h,k] of plan.ridges){
        rise+=k*(1-smooth(((x-u)/w)**2+((z-v)/h)**2,0,1.8))
      }
      if(type==='desert')rise+=.63*(.5+.5*sin(.79*x+.21*z+.74*sin(.53*z)))**2
    }
    const base=.56+.09*sin(x*.66+z*.3)+.065*cos(z*.86)
    const plaza=1-smooth(hypot(x,z+9.7),3.7,6.3)

    let h=min(d*.32,base)+rise*smooth(d,.6,4.75)
    h=THREE.MathUtils.lerp(h,summit,plaza*smooth(d,0,1.8))
    if(abs(x)>24){
      const pad=1-smooth(hypot(abs(x)-32,z-side+3),2.9,5.1)
      h=THREE.MathUtils.lerp(h,x<0?3:1.7,pad*smooth(d,0,2))
    }
    const approach=smooth(abs(x),10,13)*(1-smooth(abs(x),25,27))*(1-smooth(abs(z-side),1.48,3))
    return THREE.MathUtils.lerp(h,deck(x)-.055,approach*smooth(d,0,1.5))
  }
  function height(x,z){
    return crossing(x,z)>=0?deck(x):ground(x,z)
  }
  function meadow(x,z){
    return .5+.22*sin(x*1.26+sin(z*1.9))+.15*cos(z*1.57+x*.6)+.08*sin(x*3.2-z*2.3)
  }
  const palette=zone.soil||[0xffdf9b,0xabcc53,0x428851,0xeabc75]
  const [beach,mid,dark,path]=palette.map(c=>new THREE.Color(c))
  const N=344
  for(let j=0;j<=192;j++)for(let i=0;i<=N;i++){
    const x=i*.25-43,z=j*.25-24,d=shore(x,z),h=ground(x,z,d)
    const grass=smooth(d+.15*sin(x*5+z),.84,2.9)
    const road=1-smooth(trail(x,z)+.18*cos(z*4+x)+.15*sin(3*x),.92,1.98)
    const c=beach.clone().lerp(mid.clone().lerp(dark,.13+.74*meadow(x,z)),grass)
    c.lerp(path,.86*road*smooth(d,0,1.85))
    mesh.setSurface(Finish.sand+grass*(1-road))
    const a=point(new THREE.Vector3(x,h,z),c,.98+.038*rand()+.026*cos(x*5+z))
    if(i&&j&&d>-.95){
      const b=a-N-1
      quad(b-1,a-1,a,b)
    }
  }
  const flora=vegetation(mesh,islandRandom(seed+320),height)
  const free=(x,z,gap)=>blocks.every(([u,v,r])=>hypot(u-x,v-z)>r+gap)
  for(const [x,z,h,r] of plan.cliffs){
    if(type!=='lava'||x!==0)flora.rock(x,z,r,h,green,zone.rock)
    blocks.push([x,z,type==='lava'&&x===0?4.35:r*.97])
  }
  if(type==='desert'){
    mesh.setSurface(Finish.stone)
    for(let i=-2;i<=2;i++){
      const u=i*2.87
      flora.stack([[u,-3,-17,5,.38],[u,.28,-17,4.74,.76],[u,1.52,-17,4.61,1.05]],9,0x925337,.18)
    }
  }
  const samples=type==='jungle'?540:type==='forest'?480:250
  for(let i=0;i<samples;i++){
    const x=rand()*78-39,z=rand()*39-19
    if(shore(x,z)<1||trail(x,z)<2.65||hypot(abs(x)-32,z-bridgeZ(x)+3)<5)continue
    if(hypot(x,z+8)<5||hypot(x,z-16)<4||abs(z-bridgeZ(x))<2.5&&abs(x)>11)continue
    if(abs(x)>20&&z>bridgeZ(x)-2&&abs(abs(x)-32+.17*(z-bridgeZ(x)+3))<4.65)continue
    if(abs(x)<4.7&&z< -4.5)continue
    if(type==='desert'&&z< -10&&abs(x)<8)continue
    if(!free(x,z,1.56))continue
    const tree=rand()<.68
    if(tree){
      if(type==='coast')flora.palm(x,z,4.4+rand()*4.4)
      else biomeProp(flora,type,x,z,3.6+rand()*5.3)
      blocks.push([x,z,green?.45:type==='desert'?.62:1.03])
    }else{
      const r=.54+rand()*1.12
      flora.rock(x,z,r,r*(.68+rand()*1.45),green,zone.rock)
      blocks.push([x,z,r])
    }
  }
  if(type==='forest'||type==='jungle')edgeGroves(flora,type,shore,trail,blocks,bridgeZ)
  scatterUnderstory(flora,type,shore,trail,free)
  for(const side of [-1,1]){
    const z=bridgeZ(side)-3
    const y=height(side*32,z)
    if(type==='coast'||type==='ice'&&side===1)continue
    mesh.setSurface(Finish.stone)
    flora.stack([[side*32,y-3.7,z,3.74,.43],[side*32,y-.32,z,3.52,.74],[side*32,y-.02,z,3.24,1]],12,zone.rock,.08)
  }
  const patches=Array.from({length:8},()=>[])
  function plant(x,z,variant){
    const edge=trail(x,z)-1.48+.15*sin(x*4+z)
    if(edge<0||shore(x,z)<1.32||hypot(abs(x)-32,z-bridgeZ(x)+3)<3.8)return
    const density=meadow(x,z)
    const bloom=variant>=5
    if(!bloom&&rand()>.36+.87*density)return
    const rim=smooth(edge,0,1.1)
    const scale=bloom?.182+.065*rand():(.093+.145*density+.075*rand())*(.49+.51*rim)
    const tint=type==='coast'?pick([0x68a340,0x8ab548,0xa6c555]):pick([palette[1],palette[2]])
    patches[variant].push([x,height(x,z)-.049,z,scale,rand()*6.28+phase,tint])
  }
  if(green){
    for(let i=0;i<48000;i++)plant(rand()*78-39,rand()*40-20,Math.floor(rand()*5))
    for(let i=0;i<400;i++){
      const cx=rand()*76-38,cz=rand()*38-19
      const variant=pick([5,5,5,6,6,7])
      const count=3+Math.floor(rand()*6)
      for(let j=0;j<count;j++){
        const a=j*2.4+rand()*.4,r=.34*Math.sqrt(j)
        plant(cx+r*cos(a),cz+r*sin(a),variant)
      }
    }
  }
  return {positions,indices,colors,surfaces:mesh.surfaces,patches,height,field,blocks,deck,shore,trail,bridgeZ}
}
