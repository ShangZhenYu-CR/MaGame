(function(){
 'use strict';
 function typed(s,T){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer);}
 const assets={};
 for(const [name,a] of Object.entries(window.G01WaterData)){
  const tx=new THREE.TextureLoader().load(a.atlas);tx.encoding=THREE.sRGBEncoding;tx.anisotropy=4;
  const layers={};
  for(const [k,data] of Object.entries(a.mesh)){
   const g=new THREE.BufferGeometry();
   for(const [field,src,n] of [['position','p',3],['normal','n',3],['uv','uv',2]])g.setAttribute(field,new THREE.BufferAttribute(typed(data[src],Float32Array),n));
   g.setIndex(new THREE.BufferAttribute(typed(data.i,Uint16Array),1));g.computeBoundingSphere();
   const params={map:tx,color:0xffffff,roughness:k==='metal'?.45:.66,metalness:k==='metal'?.45:.0};
   if(k==='label'||k==='ticks')params.side=THREE.DoubleSide;
   if(k==='glass'||k==='blue')Object.assign(params,{transparent:true,opacity:k==='glass'?.35:.47,depthWrite:false,roughness:.30,emissive:k==='glass'?0x1e5463:0x1f5782,emissiveIntensity:.15});
   if(k==='liquid')Object.assign(params,{transparent:true,opacity:.91,depthWrite:false,roughness:.24,side:THREE.DoubleSide,emissive:name==='bottle'?0x3d9aab:0x317898,emissiveIntensity:.30});
   const m=new THREE.MeshStandardMaterial(params);
   if(k==='glass'||k==='blue'){
    const waterY=m.userData.waterY={value:0};
    m.onBeforeCompile=(s)=>{
     s.uniforms.uWaterY=waterY;
     s.vertexShader='varying float vHullHeight;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vHullHeight=position.y;');
     s.fragmentShader='varying float vHullHeight;uniform float uWaterY;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float p=dot(diffuseColor.rgb,vec3(.24,.63,.13));
      float wet=(1.0-smoothstep(uWaterY-.007,uWaterY+.003,vHullHeight))*step(.015,uWaterY);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.56,.88,1.06),wet*.68);
      diffuseColor.a=clamp(diffuseColor.a*mix(.64,1.57,smoothstep(.18,.78,p))+wet*.12,0.0,1.0);
      `);
    };
   }
   layers[k]={g,m,count:data.triangles};
  }
  assets[name]={layers,tx,range:a.water_range};
 }
 function make(name){
  const a=assets[name],root=new THREE.Group();root.name='G01 Fresh water | '+name;
  for(const [k,l] of Object.entries(a.layers)){
   const mesh=new THREE.Mesh(l.g,l.m);mesh.name=k;
   const clear=['glass','blue','liquid'].includes(k);mesh.castShadow=!clear;mesh.receiveShadow=!clear;
   if(k==='liquid')mesh.renderOrder=4;
   if(k==='glass'||k==='blue')mesh.renderOrder=5;
   root.add(mesh);
  }
  const li=root.getObjectByName('liquid'),shell=root.getObjectByName(name==='bottle'?'glass':'blue');let ratio=0,tilt=0;
  function water(fraction,time,shake=0){
   ratio=Math.min(1,Math.max(0,fraction||0));li.visible=ratio>.022;
   tilt=Math.sin(time*3.5)*(.017+.037*shake);
   li.rotation.set(tilt,0,Math.cos(time*2.9)*(.012+.029*shake));
   li.position.y=a.range[0]+(a.range[1]-a.range[0])*ratio;
   shell.material.userData.waterY.value=li.visible?li.position.y:0;
   const s=(name==='bottle'?.72:.84)+(name==='bottle'?.26:.19)*ratio;
   li.scale.set(s,1,s);
  }
  return {root,water,measure:()=>({level:li.position.y,ratio,tilt,visible:li.visible})};
 }
 function info(){return Object.fromEntries(Object.entries(assets).map(([k,a])=>[k,{ready:a.tx.image?.complete&&a.tx.image.naturalWidth===512,triangles:Object.values(a.layers).reduce((i,a)=>i+a.count,0)}]));}
 window.G01FreshWaterArt={make,info};
})();
