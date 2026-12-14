const layerMix={value:new THREE.Vector2(0,1)}
const tileLoader=new THREE.TextureLoader()
const tileNames=['rock','timber','canvas','rope','brass']
const tileMaps=Object.fromEntries(tileNames.map(name=>[name,{value:null}]))
const tilesReady=Promise.all(tileNames.map(async name=>{
  const map=await tileLoader.loadAsync('materials/'+name+'.webp')
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.anisotropy=4
  tileMaps[name].value=map
})).then(()=>{layerMix.value.x=1})

function bakeIslandUV(geo){
  const {position,finishId}=geo.attributes
  const primary=new Float32Array(position.count*2)
  const secondary=new Float32Array(position.count*2)
  const a=new THREE.Vector3(),b=a.clone(),c=a.clone(),n=a.clone()
  for(let i=0;i<position.count;i+=3){
    a.fromBufferAttribute(position,i)
    b.fromBufferAttribute(position,i+1)
    c.fromBufferAttribute(position,i+2)
    THREE.Triangle.getNormal(a,b,c,n)
    const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z)
    const id=finishId.getX(i)
    const horizontal=ay>Math.max(ax,az)
    const end=ax>az
    const size=id===Finish.basalt?2.65:id===Finish.metal?.54:id===Finish.rope?.24:id===Finish.cloth?.82:1.48
    for(let j=i;j<i+3;j++){
      const x=position.getX(j),y=position.getY(j),z=position.getZ(j)
      let u=horizontal?x:end?z:x,v=horizontal?z:y
      if(((id===Finish.bark||id===Finish.post)&&!horizontal)||(id===Finish.deck&&(horizontal||end))){
        const swap=u
        u=v
        v=swap
      }
      primary[j*2]=u/size
      primary[j*2+1]=v/size
      secondary[j*2]=.63*x+.42*z-.23*y
      secondary[j*2+1]=.81*y-.38*z+.22*x
    }
  }
  geo.setAttribute('uv',new THREE.BufferAttribute(primary,2))
  geo.setAttribute('uv2',new THREE.BufferAttribute(secondary,2))
}

function layeredFinish(shader){
  for(const name of Object.keys(tileMaps)){
    shader.uniforms[name+'Tile']=tileMaps[name]
  }
  shader.uniforms.layerMix=layerMix
  const fields='varying vec4 islandUV;\n'
  shader.vertexShader=fields+'attribute vec2 uv2;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    islandUV=vec4(uv,uv2);
  `)
  shader.fragmentShader=fields+`
    uniform sampler2D islandPigment;
    uniform sampler2D rockTile,timberTile,brassTile,ropeTile,canvasTile;
    uniform vec2 layerMix;
    vec3 tiledColor(float id,vec2 st,bool bridgeDeck){
      vec3 sampleColor;
      bool darkTimber=id>13.5||bridgeDeck;
      if(darkTimber){
        vec2 local=st*1.48;
        float board=floor(local.y*2.5);
        float seed=fract(sin(board*31.19+3.7)*419.1);

        float along=local.x+seed*3.;
        float crossGrain=fract(local.y*2.5);
        vec4 wash=texture2D(islandPigment,vec2(along*.19,seed+.13*crossGrain));
        vec4 brush=texture2D(islandPigment,vec2(along*.38,local.y*1.7));
        float t=crossGrain+.085*(wash.r-.5)+.045*(brush.g-.5);
        float turn=smoothstep(.13,.24,fract(seed*7.)*.6+local.x*.33);
        float edge=.42+.23*fract(seed*13.)+.079*turn+.05*(wash.g-.5);
        float width=max(.012,fwidth(t));
        float lightPlane=smoothstep(.06,.24,t)*(1.-smoothstep(edge-.14,edge,t));
        float cool=smoothstep(.21,.74,wash.r*.65+.35*smoothstep(-1.3,1.3,local.x));
        vec3 tone=mix(vec3(1.04,.98,.91),vec3(.85,.94,1.09),cool);
        tone*=.92+.24*lightPlane+.12*(wash.g-.5);
        float cut=1.-smoothstep(.006,.025+width,abs(t-edge));
        float glint=1.-smoothstep(.003,.017+width,abs(t-edge-.038));
        tone+=(.095*glint-.31*cut)*smoothstep(.27,.57,brush.r);
        float wave=t+.016*sin(4.3*along+7.*t)+.01*(brush.r-.5);
        float detail=1.-smoothstep(.022,.064,fwidth(wave));
        vec3 fiber=texture2D(timberTile,vec2(along*.43,wave*.91+seed)).rgb;
        float fine=texture2D(timberTile,vec2(along*.64,wave*2.13+seed)).g;
        tone*=1.+.23*(fiber.g-.5)+.14*detail*(fine-.5)+.065*(brush.g-.5);
        float strand=wave*8.+.35*sin(12.*wave+along)+.18*brush.b;
        float dist=abs(fract(strand)-.5);
        float ink=1.-smoothstep(.007,.039+width*3.,dist);
        tone*=1.-.16*detail*ink*smoothstep(.35,.69,brush.g);
        float fork=wave-edge+.115*smoothstep(-.68,.38,local.x+seed-.5);
        float taper=1.-smoothstep(.12,.65,abs(local.x+seed-.5));
        tone*=1.-.23*taper*(1.-smoothstep(.002,.006+.48*width,abs(fork)));
        vec2 pin=vec2(local.x-1.9*(seed-.5),t-.19-.58*fract(seed*9.));
        tone*=1.-.32*(1.-smoothstep(.013,.054,length(pin*vec2(1.,.46))))*step(.64,seed);
        return tone;
      }
      if(id>3.5&&id<6.5)sampleColor=texture2D(timberTile,st).rgb/vec3(.9095,.572,.209);
      else if(abs(id-7.)<.4)sampleColor=texture2D(brassTile,st).rgb/vec3(.855,.628,.209);
      else if(abs(id-8.)<.4)sampleColor=texture2D(canvasTile,st).rgb/vec3(.931,.873,.786);
      else if(id>12.5)sampleColor=texture2D(ropeTile,st).rgb/vec3(.804,.571,.254);
      else if(abs(id-2.)<.4||id>10.5)sampleColor=texture2D(rockTile,st).rgb/vec3(.740,.675,.602);
      else return vec3(1.);
      float luma=dot(sampleColor,vec3(.27,.61,.12));
      return clamp(mix(vec3(luma),sampleColor,.34),.46,1.55);
    }
  `+shader.fragmentShader.replace('uniform sampler2D islandPigment;','').replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    bool bridgeDeck=false;
    #ifdef WEATHERED_BRIDGE
      bridgeDeck=abs(id-6.)<.4;
    #endif
    vec3 baseTile=tiledColor(id,islandUV.xy,bridgeDeck);
    float density=abs(id-11.)<.4?1.46:1.12;
    #ifdef WEATHERED_BRIDGE
      if(id<13.5&&abs(id-6.)>.4){
        baseTile=mix(vec3(dot(baseTile,vec3(.27,.61,.12))),baseTile,.32);
        density=.82;
      }
    #endif
    diffuseColor.rgb*=mix(vec3(1.),pow(baseTile,vec3(density)),layerMix.x);
    vec4 dryBrush=texture2D(islandPigment,islandUV.zw);
    vec4 bristle=texture2D(islandPigment,islandUV.zw*vec2(.58,2.84)+.046*dryBrush.rg);
    float strokeMask=smoothstep(.28,.67,dot(dryBrush,vec4(.34,.26,.09,.03))+.28*bristle.g);
  `)
}
