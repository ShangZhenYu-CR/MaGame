function groundFinish(material,type){
  const compile=material.onBeforeCompile
  const terrainPaint={
    forest:`
      float leaf=smoothstep(.67,.83,grit.g)*smoothstep(.34,.6,grit.r);
      paint=mix(paint,vec3(.55,.19,.023),leaf*.46);
      paint*=.85+.23*smoothstep(.22,.47,grit.r+.13*grit.g);
    `,
    jungle:`
      paint*=mix(vec3(.59,.71,.83),vec3(1.06,1.09,.96),smoothstep(.25,.74,grit.r+.11*grit.g));
    `,
    ice:`
      vec2 frost=p.xz*.17+vec2(grit.r,grit.g)*.028;
      float vein=abs(texture2D(islandPigment,frost).r-.54);
      float fissure=(1.-smoothstep(.001,.018,vein))*smoothstep(.24,.77,grit.r);
      paint*=mix(vec3(.35,.67,.91),vec3(.93,.99,1.),smoothstep(.14,.68,grit.r));
      paint*=1.-.42*fissure;
      paint+=.19*smoothstep(.91,.99,grit.b);
    `,
    desert:`
      float ripple=sin(14.*p.z+3.*p.x+5.*grit.r+sin(p.x*2.)+.7*grit.g);
      paint*=1.+(.068*ripple+.066*smoothstep(.68,.92,ripple))*smoothstep(.23,.73,grit.r)*nearPaint;
      paint*=mix(vec3(1.02,.85,.74),vec3(1.,1.06,1.09),grit.r);
    `,
    lava:`
      vec2 f=p.xz+grit.rg*.22;
      float fissure=abs(texture2D(islandPigment,f*.078).r-.49);
      float heat=smoothstep(.33,.92,id)*smoothstep(.21,.61,grit.r);
      float seam=1.-smoothstep(.003,.027,fissure);
      float redGlow=exp(-14.*fissure);
      paint*=.58+.61*smoothstep(.25,.64,grit.r*.72+grit.g*.28);
      paint+=heat*(vec3(.86,.155,.009)*seam+vec3(.5,.034,.003)*redGlow)*(.87+.13*sin(weatherTime*2.+p.x));
    `
  }
  if(type==='coast')return
  material.customProgramCacheKey=()=>'terrain-'+type
  material.onBeforeCompile=shader=>{
    compile(shader)
    shader.uniforms.weatherTime=meadowTime
    shader.fragmentShader='uniform float weatherTime;\n'+shader.fragmentShader.replace('paint*=mix(sand,turf,id);','paint*=mix(sand,turf,id);'+terrainPaint[type])
  }
}
function localDetails(type,terrain,plan){
  const rand=islandRandom(zone.seed+876)
  const data=islandMesh(),v=vegetation(data,rand,height)
  const {sin,cos}=Math
  for(const [u,w,a,b] of plan.pools){
    for(let i=0;i<70;i++){
      const theta=rand()*6.28,r=.68+rand()*.42
      const x=u+a*r*cos(theta),z=w+b*r*sin(theta)
      const d=terrain.shore(x,z)
      if(type==='ice'){
        if(d>-.21||i%3)continue
        data.setSurface(Finish.stone)
        const size=.14+rand()*.51
        v.stack([[x,-.2,z,size,.57],[x,.047,z,size,1],[x,.105,z,size*.83,1.12]],6,0xb1e4f1,.48)
      }else if(type==='jungle'||type==='forest'){
        if(d>0){
          data.setSurface(Finish.leaf)
          const base=V(x,height(x,z)-.06,z)
          for(let j=0;j<8;j++)v.blade(base,2.4*j,.13+rand()*.29,.42+rand()*.61,.24,.056,0x578333,4)
        }else if(i%2){
          const size=.12+rand()*.22
          data.setSurface(Finish.leaf)
          v.stack([[x,.023,z,size,.49],[x,.039,z,size*.99,1]],10,i%3?0x508b3e:0x9eaf38,.19)
          if(i%5===0)for(let j=0;j<10;j++)v.blade(V(x,.045,z),j*2.4,.13,.16,.074,.046,j%2?0xff9aaf:0xfff3c6,4)
        }
      }
    }
  }
  if(type==='desert'){
    for(const [x,z] of [[-6.6,-5.5],[-2.4,-5.8],[-7.7,-2],[-1.3,.7]]){
      if(terrain.shore(x,z)<.28||terrain.trail(x,z)<1.3)continue
      v.palm(x,z,3.3+rand()*2)
      blocks.push([x,z,.32])
    }
  }
  if(type==='forest'||type==='jungle'){
    for(let i=0;i<440;i++){
      const x=rand()*27-13.5,z=rand()*25-11
      if(terrain.trail(x,z)>2.2||terrain.shore(x,z)<1)continue
      const root=V(x,height(x,z)+.021,z)
      data.setSurface(Finish.leaf)
      v.blade(root,rand()*6.28,.07+.17*rand(),.07,.071,.053,i%3?0xbd6224:0xf4b638,3)
    }
  }
  if(data.indices.length){
    const m=part(scene,natureGeometry(data),0xffffff,0,0,0)
    m.material.vertexColors=true
    m.material.side=T.DoubleSide
    paintedSurface(m.material)
  }
  if(type==='lava')caldera()
}
function caldera(){
  const root=group(scene,0,0,2)
  const rand=islandRandom(663)
  const count=57,points=[],colors=[],indices=[]
  const layers=[[4.52,-.39,.51],[4.29,.88,.62],[3.66,1.61,.75],[3.82,1.86,.94],[3.14,2.11,.82],[2.87,3.15,.92],[2.52,3.55,1.21],[2.07,3.68,1.5],[1.41,2.95,1.6]]
  const stride=layers.length
  for(let i=0;i<count;i++){
    const a=6.283185*i/count
    const j=i*stride,k=((i+1)%count)*stride
    const radius=.96+.06*Math.cos(a*5)+.08*rand()
    const lift=.26*Math.sin(3*a)+.18*Math.cos(7*a)+.26*rand()
    for(const [d,y,c] of layers){
      const r=d*radius+.14*rand()
      points.push(r*Math.cos(a),y+lift+.19*rand(),r*Math.sin(a))
      colors.push(...new T.Color(0x41303c).convertSRGBToLinear().multiplyScalar(c).toArray())
    }
    for(let l=0;l<stride-1;l++)indices.push(j+l,j+l+1,k+l+1,j+l,k+l+1,k+l)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const wall=part(root,geo,0xffffff,0,0,0)
  wall.material.vertexColors=true
  wall.material.side=T.DoubleSide
  wall.material.onBeforeCompile=shader=>{
    shader.uniforms.clock=meadowTime
    shader.uniforms.rockNoise={value:islandPigment}
    shader.vertexShader='varying vec3 conePos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nconePos=position;')
    shader.fragmentShader='varying vec3 conePos;uniform sampler2D rockNoise;uniform float clock;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      vec3 p=conePos;
      vec2 uv=vec2(p.x-.43*p.z,p.y+.33*p.z);
      vec4 n=texture2D(rockNoise,uv*.128);
      float a=atan(p.x,p.z)+.24*(n.r-.5)+.066*(n.g-.5);
      float stream=abs(sin(a*4.+.34*sin(3.*a)));
      float crust=texture2D(rockNoise,vec2(sin(a)*.36,p.y*.174+clock*.059)).g;
      float spread=.09+.16*n.r+.059*crust;
      float core=1.-smoothstep(spread*.58,spread,stream);
      float heat=max(core,.73*(1.-smoothstep(.0,.022,abs(n.r-.5)))*smoothstep(.3,.77,n.g));
      heat=max(heat,smoothstep(3.42,4.22,p.y+.37*n.g));
      diffuseColor.rgb*=.43+.67*n.r+.38*n.g+.25*n.b;
      totalEmissiveRadiance+=vec3(1.,.063,.004)*heat*(.69+.51*crust);
      totalEmissiveRadiance+=vec3(.82,.38,.01)*smoothstep(.43,.76,heat*crust);
      totalEmissiveRadiance+=vec3(.36,.018,.001)*exp(-4.9*stream);
    `)
  }
  const pool=part(root,new T.CircleGeometry(1.89,32),0xff8c1e,0,3.34,0,true)
  pool.rotation.x=-Math.PI/2
  const glow=new T.PointLight(0xff4d12,2.1,10)
  glow.position.y=4.22
  root.add(glow)
}
