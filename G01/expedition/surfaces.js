const Finish={sand:0,turf:1,stone:2,leaf:3,bark:4,timber:5,deck:6,metal:7,cloth:8,crystal:9,shell:10,basalt:11,paving:12,rope:13,post:14,rail:15}

function coated(mesh,id){
  mesh.userData.finish=id
  return mesh
}

function finishPart(mesh,id){
  const geo=mesh.geometry
  geo.setAttribute('finishId',new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(id),1))
  mesh.material.color.convertSRGBToLinear()
  const edged=id!==Finish.shell&&id!==Finish.leaf
  if(edged)mesh.geometry=bevelGeometry(geo)
  paintedSurface(mesh.material,edged)
  return mesh
}

function brushTile(){
  const size=512,pixels=new Uint8Array(size*size*4)
  let state=137
  for(let channel=0;channel<4;channel++){
    const n=[8,32,128,512][channel]
    const grid=Float32Array.from({length:n*n},()=>{
      state=Math.imul(state,1664525)+1013904223>>>0
      return state/4294967296
    })
    const read=(x,y)=>grid[(y%n)*n+x%n]
    const blend=t=>t*t*(3-2*t)
    for(let j=0;j<size;j++){
      const v=j*n/size,y=Math.floor(v),b=blend(v-y)
      for(let i=0;i<size;i++){
        const u=i*n/size,x=Math.floor(u),a=blend(u-x)
        const lo=read(x,y)*(1-a)+read(x+1,y)*a
        const hi=read(x,y+1)*(1-a)+read(x+1,y+1)*a
        pixels[(j*size+i)*4+channel]=255*(lo*(1-b)+hi*b)
      }
    }
  }
  const tex=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat)
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=THREE.LinearMipmapLinearFilter
  tex.magFilter=THREE.LinearFilter
  tex.needsUpdate=true
  return tex
}
const islandPigment=brushTile()
function bevelGeometry(source){
  if(!source.index)source.setIndex(Array.from({length:source.attributes.position.count},(_,i)=>i))
  const part={kind:'rock',v:source.attributes.position.array,i:Array.from(source.index.array)}
  const flat=islandEdges([part])(part,source)
  bakeIslandUV(flat)
  source.dispose()
  return flat
}

function paintedSurface(material,edged=false,bridge=false){
  material.customProgramCacheKey=()=>bridge?'island-bridge':edged?'island-bevel':'island-finish'
  material.onBeforeCompile=shader=>{
    shader.uniforms.islandPigment={value:islandPigment}
    if(bridge)shader.fragmentShader='#define WEATHERED_BRIDGE\n'+shader.fragmentShader
    if(edged){
      const bands='varying vec4 borderDistance; varying vec4 borderBend;\n'
      shader.vertexShader=bands+'attribute vec4 edgeDistance; attribute vec4 edgeBend;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        borderDistance=edgeDistance;
        borderBend=edgeBend;
      `)
      shader.fragmentShader=bands+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float basalt=1.-step(.4,abs(id-11.));
        float slab=1.-step(.4,abs(id-12.));
        float rockEdge=1.-step(.4,abs(id-2.))+basalt;
        float goldEdge=1.-step(.4,abs(id-7.));
        float frame=step(13.5,id);
        float woodEdge=step(3.5,id)*(1.-step(6.5,id))+frame;
        float gemEdge=1.-step(.4,abs(id-9.));
        float brushWidth=dot(vec4(rockEdge,woodEdge,goldEdge,gemEdge),vec4(.034,.018,.012,.009));
        float pressure=strokeMask;
        brushWidth+=slab*.016+basalt*.032;
        float width=max(.0001,brushWidth*(.39+pressure*1.16));
        vec4 span=max(fwidth(borderDistance),vec4(.00001));
        vec4 aa=min(.51*span,vec4(width));
        vec4 cut=borderBend*(1.-smoothstep(vec4(width*.19)-aa,vec4(width)+aa,borderDistance));
        cut*=min(vec4(1.),vec4(width*1.75)/span);
        float raised=max(0.,max(max(cut.x,cut.y),max(cut.z,cut.w)));
        float inset=max(0.,-min(min(cut.x,cut.y),min(cut.z,cut.w)));
        vec3 faceDir=normalize(cross(dFdx(brush.xyz),dFdy(brush.xyz)));
        float exposure=smoothstep(-.25,.75,faceDir.y);
        float wear=layerMix.y*raised*(.06+.94*pressure)*step(.001,brushWidth);
        wear*=mix(1.,.44+.35*exposure,rockEdge);
        wear*=mix(1.,.25+.75*smoothstep(.02,.56,faceDir.y),basalt);
        wear*=1.-slab*.62;
        wear*=mix(1.,.48,1.-step(.4,abs(id-4.)));
        diffuseColor.rgb*=1.-.47*inset*step(.001,brushWidth)*layerMix.y;
        vec3 wornTone=mix(vec3(.74,.74,.65),vec3(.98,.57,.24),woodEdge);
        wornTone=mix(wornTone,diffuseColor.rgb*1.62+vec3(.092,.103,.104),basalt);
        wornTone=mix(wornTone,vec3(1.,.87,.44),goldEdge);
        wornTone=mix(wornTone,vec3(.64,1.,1.),gemEdge);
        #ifdef WEATHERED_BRIDGE
          wornTone=mix(vec3(.385,.284,.196),vec3(.68,.54,.33),goldEdge);
          wear*=.72;
        #endif
        wornTone=mix(wornTone,diffuseColor.rgb*1.52+vec3(.064,.047,.035),frame);
        diffuseColor.rgb=mix(diffuseColor.rgb,max(diffuseColor.rgb,wornTone),wear*.77);
        roughnessFactor=max(.18,roughnessFactor-.32*wear);
      `).replace('#include <lights_physical_fragment>',`
        vec4 activeEdges=max(cut,vec4(0.));
        vec2 gradient=vec2(dot(dFdx(borderDistance),activeEdges),dot(dFdy(borderDistance),activeEdges));
        vec3 slope=cross(dFdy(-vViewPosition),normal)*gradient.x+cross(normal,dFdx(-vViewPosition))*gradient.y;
        if(basalt>.5)normal=normalize(mix(normal,mat3(viewMatrix)*normalize(rockNormal),.67));
        normal=normalize(normal-.46*wear*slope/max(length(slope),.000001));
        #include <lights_physical_fragment>
      `).replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb+=wear*wornTone*(.08+.19*goldEdge);
        #include <tonemapping_fragment>
      `)
    }
    shader.vertexShader='attribute float finishId; varying vec3 rockNormal; varying vec4 brush;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      brush=vec4(position,finishId);
      rockNormal=mat3(modelMatrix)*normal;
    `)
    shader.fragmentShader='varying vec3 rockNormal; varying vec4 brush; uniform sampler2D islandPigment;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=brush.xyz;
      float id=brush.w;
      vec2 q=vec2(p.x-.57*p.z,p.y+.38*p.z+.17*p.x);
      vec4 dab=texture2D(islandPigment,q*.21);
      float wash=dot(dab,vec4(.42,.34,.18,.06));
      float nearPaint=1.-smoothstep(7.,24.,length(vViewPosition));
      vec3 paint=diffuseColor.rgb;
      if(id<1.5){
        vec4 grit=texture2D(islandPigment,p.xz*.32);
        float sand=.94+.13*grit.r+.056*(grit.g-.5)+.055*(grit.b-.5);
        sand-=.13*smoothstep(.87,.98,grit.b)*nearPaint;
        float turf=.79+.24*grit.r+.16*grit.g+.08*grit.b;
        paint*=mix(sand,turf,id);
      }else if(id<2.5){
        vec4 vein=texture2D(islandPigment,vec2(q.x*.23,(p.y+.14*q.x)*.73)+.067*dab.rg);
        float plane=smoothstep(.35,.68,wash*.65+vein.g*.35);
        paint*=mix(vec3(.71,.78,.91),vec3(1.14,1.10,1.01),plane);
        paint*=.90+.16*vein.r+.055*vein.b;
        float seam=abs(vein.r+.11*dab.g-.52);
        paint*=1.-.24*(1.-smoothstep(.004,.021,seam))*smoothstep(.53,.72,dab.r)*nearPaint;
        paint+=vec3(.10,.09,.065)*smoothstep(.74,.90,vein.b)*smoothstep(.4,.7,dab.g);
      }else if(id<3.5){
        paint*=mix(vec3(.55,.78,.84),vec3(1.27,1.16,.78),smoothstep(.24,.72,wash));
        paint+=vec3(.06,.064,.013)*smoothstep(.67,.85,dab.b);
      }else if(id<6.5){
        paint*=.83+.28*wash;
      }else if(id<7.5){
        paint*=.69+.49*wash+.17*dab.b;
        paint=mix(paint,vec3(.096,.19,.17),.44*smoothstep(.71,.88,dab.r)*dab.g);
      }else if(id<8.5){
        vec4 weave=texture2D(islandPigment,q*vec2(1.65,.32));
        paint*=.69+.32*weave.r+.19*dab.g+.15*weave.b;
        paint*=1.-.21*smoothstep(.68,.91,dab.r);
      }else if(id<9.5){
        paint=mix(paint*vec3(.14,.09,.39),paint*1.02,smoothstep(-.18,.29,p.y+.23*p.x));
        paint+=vec3(.24,.31,.36)*smoothstep(.64,.74,wash);
      }else if(id>13.5){
        paint*=.93+.14*wash;
      }else if(id>12.5){
        paint*=.78+.32*wash;
      }else if(id>11.5){
        vec4 chalk=texture2D(islandPigment,p.xz*.65);
        float mottling=dot(chalk,vec4(.46,.33,.17,.04));
        float up=abs(normalize(cross(dFdx(p),dFdy(p))).y);
        paint*=mix(vec3(.75,.77,.78),vec3(1.13,1.09,1.02),smoothstep(.21,.76,mottling));
        paint*=.64+.36*smoothstep(.18,.83,up);
        paint+=vec3(.11,.088,.048)*smoothstep(.42,.82,up)*(1.-smoothstep(.84,1.,up));
      }else if(id>10.5){
        vec4 strata=texture2D(islandPigment,vec2(q.x*.16,(p.y+.19*q.x)*.46)+.038*dab.rg);
        float value=smoothstep(.22,.75,.58*wash+.42*strata.r);
        vec3 stoneN=normalize(rockNormal);
        float sky=smoothstep(-.32,.91,dot(stoneN,normalize(vec3(-.46,1.,.32)))+.2*(value-.5));
        paint*=mix(vec3(.41,.69,1.14),vec3(1.34,1.48,1.51),sky);
        paint+=mix(vec3(.002,.009,.024),vec3(.098,.131,.13),sky*sky)*(.64+.62*value);
        paint*=.83+.24*strata.g+.12*dab.b;
        paint*=1.-.24*(1.-smoothstep(.006,.023,abs(strata.r+.06*dab.g-.47)))*smoothstep(.41,.67,dab.r);
      }else{
        paint*=mix(vec3(.65,.38,.49),vec3(1.35,1.18,.96),smoothstep(-.79,.88,p.y));
        paint=mix(paint,vec3(1.,.76,.39),.45*smoothstep(.72,.84,dab.g)*smoothstep(.08,.49,p.y));
      }
      diffuseColor.rgb=paint;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(abs(id-7.)<.4)roughnessFactor=.28+.19*dab.g;
      if(id>8.5&&id<10.5)roughnessFactor=.29;
    `).replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
      float edge=1.-abs(dot(normal,normalize(vViewPosition)));
      if(abs(id-7.)<.4){
        float band=reflect(-normalize(vViewPosition),normal).y;
        outgoingLight+=vec3(1.,.84,.51)*(.25*edge*edge+.36*smoothstep(.68,.86,band));
      }
      if(abs(id-9.)<.4)outgoingLight+=vec3(.39,.77,.92)*(.04+.57*edge*edge*edge);
      if(abs(id-2.)<.4)outgoingLight+=vec3(.095,.094,.081)*pow(edge,3.)*dab.g;
      gl_FragColor = vec4( outgoingLight, diffuseColor.a );
    `)
    if(edged)layeredFinish(shader)
  }
}

function waterfallFinish(material){
  material.onBeforeCompile=shader=>{
    shader.uniforms.flowTime=meadowTime
    shader.uniforms.pigmentMap={value:islandPigment}
    shader.vertexShader='varying vec3 streamPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      streamPoint=(modelMatrix*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader='varying vec3 streamPoint;uniform float flowTime;uniform sampler2D pigmentMap;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 flow=vec2(streamPoint.x*.68,(streamPoint.y+flowTime*3.5)*.072);
      vec4 foam=texture2D(pigmentMap,flow);
      float froth=1.-smoothstep(.63,1.65,streamPoint.y-.38*foam.g);
      diffuseColor.rgb=mix(vec3(.055,.49,.68),vec3(.75,1.,.97),clamp(froth+smoothstep(.3,.93,foam.r*.62+foam.g*.38),0.,1.));
    `)
  }
}
