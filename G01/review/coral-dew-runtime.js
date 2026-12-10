(function(){
 'use strict';
 const data=window.G01CoralDewData,tex=new THREE.TextureLoader().load(data.atlas);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
 function af(s,T){const b=atob(s),x=new Uint8Array(b.length);for(let i=0;i<b.length;i++)x[i]=b.charCodeAt(i);return new T(x.buffer);}
 const set={};
 for(const [k,a] of Object.entries(data.mesh)){
  const g=new THREE.BufferGeometry();
  for(const [n,p,s] of [['position','p',3],['normal','n',3],['uv','uv',2]])g.setAttribute(n,new THREE.BufferAttribute(af(a[p],Float32Array),s));
  g.setIndex(new THREE.BufferAttribute(af(a.i,Uint16Array),1));g.computeBoundingSphere();
  const mat=new THREE.MeshStandardMaterial({map:tex,color:0xffffff,
   roughness:k==='glass'?.24:k==='copper'?.48:.62,metalness:k==='copper'?.32:0});
  if(k==='glass')Object.assign(mat,{transparent:true,depthWrite:false,opacity:.30,emissive:new THREE.Color(0x225c6b),emissiveIntensity:.15});
  if(k==='essence')Object.assign(mat,{transparent:true,depthWrite:false,opacity:.97,color:new THREE.Color(0xffbdac),emissive:new THREE.Color(0xcf4933),emissiveIntensity:.25});
  if(k==='shell')mat.side=THREE.DoubleSide;
  if(k==='glass')mat.onBeforeCompile=(s)=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float tintBrightness=dot(diffuseColor.rgb,vec3(.28,.60,.12));
      diffuseColor.a*=mix(.64,1.55,smoothstep(.23,.76,tintBrightness));`);
  };
  set[k]={g,mat,t:a.triangles};
 }
 function make(){
  const root=new THREE.Group();root.name='G01 Coral Dew Bottle';
  for(const [k,o] of Object.entries(set)){
   const mesh=new THREE.Mesh(o.g,o.mat);
   mesh.name=k;mesh.castShadow=!['glass','essence'].includes(k);
   mesh.receiveShadow=!['glass','essence'].includes(k);
   if(k==='glass')mesh.renderOrder=5;else if(k==='essence')mesh.renderOrder=4;
   root.add(mesh);
  }
  return root;
 }
 const state=()=>({ready:tex.image?.complete&&tex.image.naturalWidth===512,triangles:Object.values(set).reduce((t,o)=>t+o.t,0)});
 window.G01CoralDew={make,state};
})();
