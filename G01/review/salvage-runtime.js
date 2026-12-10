(function(){
 'use strict';
 const U=(s,T)=>{const rr=atob(s),a=new Uint8Array(rr.length);for(let i=0;i<a.length;i++)a[i]=rr.charCodeAt(i);return new T(a.buffer);};
 const assets={};
 for(const [kind,a] of Object.entries(window.G01SalvageData)){
  const g=new THREE.BufferGeometry(),raw={p:[],n:[],uv:[],i:[]};let off=0;
  for(const d of Object.values(a.mesh)){
   const p=U(d.p,Float32Array),n=U(d.n,Float32Array),uv=U(d.uv,Float32Array),ix=U(d.i,Uint16Array);
   for(const q of p)raw.p.push(q);for(const q of n)raw.n.push(q);for(const q of uv)raw.uv.push(q);
   for(const q of ix)raw.i.push(q+off);off+=p.length/3;
  }
  if(off>65535)throw new Error('Salvage exceeds index range');
  for(const [n,k,len] of [['position','p',3],['normal','n',3],['uv','uv',2]])g.setAttribute(n,new THREE.BufferAttribute(new Float32Array(raw[k]),len));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw.i),1));g.computeBoundingSphere();
  const t=new THREE.TextureLoader().load(a.atlas);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;
  const m=new THREE.MeshStandardMaterial({map:t,roughness:kind==='iron'?.46:kind==='stone'?.94:.87,metalness:kind==='iron'?.30:0,color:kind==='iron'?0xf8fbff:0xeeeae1});
  assets[kind]={g,m,t,tris:raw.i.length/3};
 }
 function model(k){const a=assets[k],m=new THREE.Mesh(a.g,a.m);m.castShadow=true;m.receiveShadow=true;m.name='G01 Painted Salvage / '+k;return m;}
 function state(){return Object.fromEntries(Object.entries(assets).map(([k,v])=>[k,{texture:v.t.image?.complete&&v.t.image.naturalWidth===512,triangles:v.tris}]));}
 window.G01Salvage={model,state};
})();
