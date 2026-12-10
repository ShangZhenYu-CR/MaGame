(function(){
'use strict';
function ar(s,T){const raw=atob(s), a=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i);return new T(a.buffer);}
const assets={};
for(const [name,src] of Object.entries(window.G01EncounterData)){
 const tex=new THREE.TextureLoader().load(src.atlas);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
 const gg={};
 for(const [kind,a] of Object.entries(src.mesh)){
  const g=new THREE.BufferGeometry();
  for(const [n,p,l] of [['position','p',3],['normal','n',3],['uv','uv',2]])g.setAttribute(n,new THREE.BufferAttribute(ar(a[p],Float32Array),l));
  g.setIndex(new THREE.BufferAttribute(ar(a.i,Uint16Array),1));g.computeBoundingSphere();
  const param={map:tex,color:0xffffff,roughness:kind==='iron'?.65:.87,metalness:kind==='iron'?.19:0};
  if(kind==='glass')Object.assign(param,{transparent:true,opacity:.42,depthWrite:false,roughness:.23,color:0xe6fff4,emissive:0x265e4f,emissiveIntensity:.23});
  if(kind==='eye')Object.assign(param,{emissive:0xaa183c,emissiveIntensity:.8});
  if(kind==='seal')Object.assign(param,{emissive:0x372044,emissiveIntensity:.19,transparent:true,opacity:.88,depthWrite:false});
  const m=new THREE.MeshStandardMaterial(param);
  if(kind==='glass'){
   m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float paintLuma=dot(diffuseColor.rgb,vec3(.28,.56,.16));
      diffuseColor.a*=mix(.52,1.56,smoothstep(.17,.74,paintLuma));`);
   };
  }
  gg[kind]={g,m,tris:a.triangles};
 }
 assets[name]={tex,gg};
}
function make(name){
 const a=assets[name],root=new THREE.Group(),object=new THREE.Group();
 root.name='Painted sea encounter | '+name;
 for(const [tag,d] of Object.entries(a.gg)){
  const m=new THREE.Mesh(d.g,d.m);m.name=tag;m.castShadow=tag!=='glass';m.receiveShadow=tag!=='glass';if(tag==='glass')m.renderOrder=3;
  object.add(m);if(tag==='eye')root.userData.eyes=m.material;
 }
 if(name==='bottle'){
  // Art dimensions remain in meters. Tilt to float low on the existing wave.
  object.position.set(-.045,-.018,0);object.rotation.z=-.77;
  object.scale.setScalar(1.17);
 }
 root.add(object);
 if(name==='bottle'){
  const hoop=new THREE.Mesh(new THREE.RingGeometry(.24,.248,48),new THREE.MeshBasicMaterial({color:0xaff5d6,transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide}));
  hoop.name='Pulse on water';hoop.rotation.x=-Math.PI/2;hoop.position.set(.09,-.07,0);root.add(hoop);root.userData.hoop=hoop;
 }else{
  const tm=new THREE.CanvasTexture((()=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
   const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(31,33,1,31,33,30);
   grad.addColorStop(0,'rgba(63,31,75,0.84)');grad.addColorStop(.48,'rgba(55,21,73,0.37)');grad.addColorStop(1,'rgba(39,17,68,0)');
   ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);return canvas;
  })());tm.encoding=THREE.sRGBEncoding;
  const smoke=[];for(let j=0;j<6;j++){
   const t=new THREE.Sprite(new THREE.SpriteMaterial({map:tm,depthWrite:false,transparent:true,color:0x8b5faa}));
   t.name='Faint purple smoke';root.add(t);smoke.push(t);
  }
  root.userData.smoke=smoke;
 }
 return root;
}
function state(){return Object.fromEntries(Object.entries(assets).map(([k,a])=>[k,{loaded:!!a.tex.image?.complete&&a.tex.image.naturalWidth===512,groups:Object.keys(a.gg),triangles:Object.values(a.gg).reduce((t,a)=>t+a.tris,0)}]));}
function tick(root,t){
 const u=root.userData;
 if(u.hoop){const p=(t*.55)%1;u.hoop.scale.setScalar(.74+p*.76);u.hoop.material.opacity=.38*(1-p);}
 if(u.eyes)u.eyes.emissiveIntensity=.43+.44*Math.pow(Math.max(0,Math.sin(2.1*t)),3);
 if(u.smoke)for(const [i,sp] of u.smoke.entries()){
  const p=(t*.46+i/6)%1,w=Math.sin(1.15*t+i*.84);
  sp.position.set((i%3-1)*.14+.13*p*w,.47+p*.37,.17-.15*p-.07*(i%2));sp.scale.setScalar(.065+.24*p);
  sp.material.opacity=.64*Math.sin(p*Math.PI)*(.57+.40*i/5);sp.material.rotation=w*.75;
 }
}
window.G01EncounterArt={make,state,tick};
})();
