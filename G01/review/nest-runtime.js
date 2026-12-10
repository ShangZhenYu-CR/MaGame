(function(){
 'use strict';
 const src=window.G01NestData,map=new THREE.TextureLoader().load(src.atlas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
 function dec(s,T){const b=atob(s),r=new Uint8Array(b.length);for(let j=0;j<b.length;j++)r[j]=b.charCodeAt(j);return new T(r.buffer);}
 const groups={};
 for(const [key,o] of Object.entries(src.mesh)){
  const n=key==='water'?'water':'painted',g=groups[n]??(groups[n]={p:[],n:[],u:[],i:[],tris:0}),at=g.p.length/3;
  for(const v of dec(o.p,Float32Array))g.p.push(v);
  for(const v of dec(o.n,Float32Array))g.n.push(v);
  for(const v of dec(o.uv,Float32Array))g.u.push(v);
  for(const v of dec(o.i,Uint16Array))g.i.push(at+v);
  g.tris+=o.triangles;
 }
 const ready=Object.entries(groups).map(([k,a])=>{
  const g=new THREE.BufferGeometry();
  for(const [name,src,n] of [['position','p',3],['normal','n',3],['uv','u',2]])g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(a[src]),n));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(a.i),1));g.computeBoundingSphere();
  return {name:k,g,tris:a.tris,mat:new THREE.MeshStandardMaterial({map,color:0xf5eee8,roughness:k==='water'?.38:.82,side:THREE.DoubleSide})};
 });
 window.G01NestArt={make(){
   const root=new THREE.Group();root.name='G01 Shell Pet Nest';
   for(const a of ready){const m=new THREE.Mesh(a.g,a.mat);m.name='Nest '+a.name;m.castShadow=a.name!=='water';m.receiveShadow=true;root.add(m);}
   return root;
 },info:()=>({ready:map.image?.complete&&map.image.naturalWidth===1024,triangles:ready.reduce((z,a)=>z+a.tris,0),draws:ready.length})};
})();
