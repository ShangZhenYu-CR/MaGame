(function(){
 'use strict';
 function unpack(s,T){const r=atob(s),b=new Uint8Array(r.length);for(let i=0;i<r.length;i++)b[i]=r.charCodeAt(i);return new T(b.buffer);}
 const mats={};
 for(const [kind,a] of Object.entries(window.G01TreasureData)){
  const map=new THREE.TextureLoader().load(a.atlas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
  const groups={};
  for(const [sub,o] of Object.entries(a.mesh)){
   const g=new THREE.BufferGeometry();
   for(const [name,src,dim] of [['position','p',3],['normal','n',3],['uv','uv',2]])g.setAttribute(name,new THREE.BufferAttribute(unpack(o[src],Float32Array),dim));
   g.setIndex(new THREE.BufferAttribute(unpack(o.i,Uint16Array),1));g.computeBoundingSphere();
   const mat=new THREE.MeshPhysicalMaterial({map,color:0xffffff,
    roughness:sub==='pearl'?.31:sub==='ruby'?.38:.88,metalness:sub==='pearl'?.11:0,
    clearcoat:sub==='pearl'?.52:sub==='ruby'?.22:0,clearcoatRoughness:.34});
   if(sub==='pearl'){
    mat.color.setHex(0xf9e7ef);mat.emissive.setHex(0x504963);mat.emissiveIntensity=.12;
    mat.onBeforeCompile=s=>{
     s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float pearlFalloff = pow(1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0),1.65);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.83,.97,1.21),pearlFalloff*.44);`);
    };
   }
   if(sub==='ruby'){
    mat.color.setHex(0xf1d4d3);mat.transparent=true;mat.opacity=.87;mat.depthWrite=false;mat.emissive.setHex(0x8c2b39);mat.emissiveIntensity=.12;
    mat.onBeforeCompile=s=>{
     s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float angle=pow(1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0),1.8);
      diffuseColor.a=mix(.82,.99,angle);`);
    };
   }
   groups[sub]={g,mat,t:o.triangles};
  }
  mats[kind]={groups,map};
 }
 function make(k){const r=new THREE.Group();r.name='G01 Treasure: '+k;for(const [sub,o] of Object.entries(mats[k].groups)){
  const m=new THREE.Mesh(o.g,o.mat);m.name=sub;m.castShadow=sub!=='ruby';m.receiveShadow=sub!=='ruby';if(sub==='ruby')m.renderOrder=2;r.add(m);
 }return r;}
 function state(){return Object.fromEntries(Object.entries(mats).map(([k,o])=>[k,{ready:o.map.image?.complete&&o.map.image.naturalWidth===512,triangles:Object.values(o.groups).reduce((i,g)=>i+g.t,0)}]));}
 window.G01TreasureArt={make,state};
})();
