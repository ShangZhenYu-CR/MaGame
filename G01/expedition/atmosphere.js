function shoreAtlas(shore){
  const w=1024,h=512,pixels=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++){
      const x=(i+.5-w*.5)/10,z=(j+.5-h*.5)/10
      const d=Math.max(0,Math.min(1,(2-shore(x,z))/16))
      const k=(j*w+i)*4
      pixels[k]=Math.floor(d*255)
      pixels[k+1]=Math.round((d*255-pixels[k])*255)
      pixels[k+3]=255
    }
  }
  const map=new T.DataTexture(pixels,w,h,T.RGBAFormat)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
function islandSky(plan,type){
  const [top,rim,cloud]=plan.sky.map(c=>new T.Color(c).convertSRGBToLinear())
  const dome=new T.Mesh(new T.SphereGeometry(115,36,20),new T.ShaderMaterial({
    uniforms:{top:{value:top},rim:{value:rim},cloud:{value:cloud},clock:meadowTime,noiseMap:{value:islandPigment}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform vec3 top,rim,cloud;
      uniform sampler2D noiseMap;
      uniform float clock;
      void main(){
        vec3 v=normalize(ray);
        float h=max(v.y,0.);
        vec3 sky=mix(rim,top,smoothstep(.01,.79,h));
        vec2 q=v.xz/(h+.115)*.085+clock*vec2(.0014,.00042);
        vec4 n=texture2D(noiseMap,q);
        float form=n.r*.69+n.g*.22+n.b*.09;
        float light=texture2D(noiseMap,q+vec2(.003,.008)).r;
        vec3 sheet=mix(rim*.77,cloud,.38+.62*smoothstep(.28,.79,light));
        sheet+=.26*(1.-smoothstep(.58,.64,form));
        sky=mix(sky,sheet,smoothstep(.535,.578,form)*smoothstep(.014,.16,h));
        float glow=max(0.,dot(v,normalize(vec3(-.48,.46,.77))));
        sky+=vec3(1.,.83,.54)*(.26*pow(glow,16.)+.62*pow(glow,198.)+smoothstep(.9981,.9984,glow));
        gl_FragColor=vec4(sky,1.);
        #include <encodings_fragment>
      }`,
    depthWrite:false,side:T.BackSide
  }))
  dome.frustumCulled=false
  dome.renderOrder=-10
  scene.add(dome)
  const rand=islandRandom(zone.seed+144)
  const data=islandMesh(),v=vegetation(data,rand,()=>-.7)
  const sand=type==='desert',ice=type==='ice',lava=type==='lava'
  const green=!sand&&!ice&&!lava
  const stoneColor=sand?0xae6744:ice?0x609bb7:lava?0x492e42:0x37536b
  for(let i=0;i<13;i++){
    const a=i*2.4+.24,r=74+rand()*14,x=r*Math.cos(a),z=r*Math.sin(a)
    if(Math.abs(x)<16&&z>0)continue
    const summit=(ice?31:lava?25:sand?15:21)*(.45+.66*rand())
    for(let j=-4;j<=4;j++){
      const u=x+5*j*Math.sin(a),w=z-5*j*Math.cos(a)
      const k=summit*(1-Math.abs(j)*.17)*(.74+.4*rand())
      const radius=5+rand()*6,lean=(rand()-.5)*radius
      const cap=sand?.58:lava?.25:.06
      data.setSurface(Finish.stone)
      v.stack([[u,-2,w,radius*1.7,.42],[u,k*.19,w,radius*1.15,.64],
        [u+lean*.5,k*.43,w,radius*.81,.79],[u+lean,k*.8,w,radius*(cap+.19),.9],
        [u+lean,k,w,radius*cap,1.13]],9,stoneColor,.55)
      if(ice)v.stack([[u+lean,k*.68,w,radius*.39,.83],[u+lean,k*.9,w,radius*.215,1],[u+lean,k*1.09,w,.07,1.32]],8,0xd6f6ff,.63)
      if(lava)v.stack([[u+lean,k*.95,w,radius*.3,.9],[u+lean,k*1.01,w,radius*.23,1.35]],9,0xff7043,.46)
    }
  }
  for(let i=0;i<10;i++){
    const a=i*.628+.18,r=47+rand()*11
    const x=r*Math.sin(a),z=r*Math.cos(a)
    if(Math.abs(z)<15||Math.abs(x)<15)continue
    const h=3+rand()*6
    for(let j=-3;j<=3;j++){
      const u=x+j*2.28*Math.cos(a),w=z-j*2.28*Math.sin(a)
      const k=h*(1-.22*Math.abs(j)),b=2.8+rand()
      data.setSurface(Finish.stone)
      v.stack([[u,-1,w,b*1.58,.47],[u,k*.54,w,b,.68],[u,k*.94,w,b*.83,.9],[u,k,w,b*.72,1]],8,stoneColor,.32)
      if(green){
        v.stack([[u,k*.94,w,b*.86,.76],[u,k+.21,w,b*.69,1.18]],9,0x63924a,.23)
        for(let m=0;m<8;m++){
          const tx=u+rand()*3-1.5,tz=w+rand()*3-1.5,t=1.5+rand()*3
          v.stack([[tx,k,tz,.17,.46],[tx,k+t*.72,tz,.084,.8]],4,0x4c3934)
          const pine=type==='forest'
          v.stack([[tx,k+t*.35,tz,.65,.6],[tx,k+t*.55,tz,1.04,.78],[tx,k+t,tz,pine?.04:.74,1.11]],6,pine&&rand()<.32?0xc68736:0x287453,.48)
        }
      }else if(ice){
        v.stack([[u,k*.78,w,b,.67],[u+.4,k+2,w,1.48,1],[u+1,k+4+rand()*7,w,.06,1.25]],6,0x9ae6fa,.36)
      }else{
        if(sand&&Math.abs(j)>1){
          const high=k+1.4+rand()*2
          v.stack([[u,k-.2,w,2,.57],[u,high,w,1.45,.96],[u,high+.26,w,1.53,1.08]],4,stoneColor,.18)
          continue
        }
        const t=k+(sand?j===0?9:4:3)+rand()*4
        v.stack([[u,k-.5,w,1,.57],[u,t,w,.68,1],[u,t+1.54,w,.01,1.32]],sand?4:7,stoneColor,.1)
        v.stack([[u,t-.4,w,.99,.81],[u,t,w,.97,1.2]],8,sand?0xffcf69:0xff643b)
      }
    }
  }
  const vista=part(scene,natureGeometry(data),0xffffff,0,0,0)
  vista.material.vertexColors=true
  vista.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 coastPoint=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
      vec4 n=texture2D(vistaNoise,coastPoint.xy*.023+coastPoint.z*.009);
      diffuseColor.rgb*=.58+.6*n.r+.24*n.g;
      diffuseColor.rgb=mix(diffuseColor.rgb,fogColor*.57,.32);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
      float haze=smoothstep(32.,128.,length(vViewPosition));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.19+.74*haze);
    `)
    shader.uniforms.vistaNoise={value:islandPigment}
    shader.fragmentShader='uniform sampler2D vistaNoise;\n'+shader.fragmentShader
  }
  vista.castShadow=false
  vista.receiveShadow=false
  const snow=type==='ice',embers=type==='lava'
  const count=snow?1800:480
  const points=new T.BufferGeometry(),coords=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    coords[i*3]=rand()*48-24
    coords[i*3+1]=rand()*15
    coords[i*3+2]=rand()*44-22
  }
  points.setAttribute('position',new T.BufferAttribute(coords,3))
  const dust=new T.Points(points,new T.ShaderMaterial({
    uniforms:{clock:meadowTime,tint:{value:new T.Color(plan.air).convertSRGBToLinear()},speed:{value:snow?-1.32:embers?1.28:type==='forest'?-.64:.16}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,speed;
      varying float alpha;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+clock*speed,15.);
        p.x+=sin(clock*.81+p.z)*.65+cameraPosition.x;
        p.z+=cos(clock*.65+p.x)*.48+cameraPosition.z;
        vec4 v=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(36./max(1.,-v.z),1.,7.);
        alpha=smoothstep(1.,4.,-v.z)*(1.-smoothstep(11.,23.,-v.z))*smoothstep(.3,1.4,p.y)*(.47+.34*sin(clock*2.+position.x));
      }`,
    fragmentShader:`
      varying float alpha;
      uniform vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.26,.5,length(gl_PointCoord-.5))));
        #include <encodings_fragment>
      }`
  }))
  dust.frustumCulled=false
  scene.add(dust)
}
