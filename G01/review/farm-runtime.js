(function(){
 'use strict';
 const src=window.G01FarmData,map=new THREE.TextureLoader().load(src.atlas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
 const gsets={};
 function typed(v,T){const b=atob(v),a=new Uint8Array(b.length);for(let j=0;j<b.length;j++)a[j]=b.charCodeAt(j);return new T(a.buffer);}
 const baskets={};const bed=new Set(['wood','darkwood','soil']);
 for(const [k,o] of Object.entries(src.mesh)){
  const bucket=bed.has(k)?'bed':k==='iron'?'iron':'plants';
  const a=baskets[bucket]??(baskets[bucket]={p:[],n:[],u:[],i:[],tris:0});
  const off=a.p.length/3;
  for(const v of typed(o.p,Float32Array))a.p.push(v);
  for(const v of typed(o.n,Float32Array))a.n.push(v);
  for(const v of typed(o.uv,Float32Array))a.u.push(v);
  for(const v of typed(o.i,Uint16Array))a.i.push(v+off);
  a.tris+=o.triangles;
 }
 for(const [role,a] of Object.entries(baskets)){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(a.p),3));
  g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(a.n),3));
  g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(a.u),2));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(a.i),1));
  if(role==='plants')g.translate(0,-src.plantY,0);
  g.computeBoundingSphere();
  const color=role==='plants'?0xf0f5d9:0xe8dece;
  const mat=new THREE.MeshStandardMaterial({map,color,roughness:role==='iron'?.55:role==='plants'?.79:.89,metalness:role==='iron'?.27:0,side:THREE.DoubleSide});
  gsets[role]={g,mat,tris:a.tris};
 }
 function make(){
  const root=new THREE.Group();root.name='G01 Planted Raised Bed';
  const plants=new THREE.Group();plants.name='Actual leaves and fruit';plants.position.y=src.plantY;root.add(plants);
  for(const [key,r] of Object.entries(gsets)){
   const m=new THREE.Mesh(r.g,r.mat);m.name=key;m.receiveShadow=true;m.castShadow=true;
   (key==='plants'?plants:root).add(m);
  }
  function wind(t,phase=0){plants.rotation.x=.025*Math.sin(t*1.87+phase);plants.rotation.z=.037*Math.sin(t*1.56+phase*.83);}
  return {root,plants,wind,soilOnly:value=>{plants.visible=!value;}};
 }
 function state(){return {ready:map.image?.complete&&map.image.naturalWidth===1024,tris:Object.values(gsets).reduce((a,g)=>a+g.tris,0),drawGroups:Object.keys(gsets).length};}
 window.G01FarmArt={make,state};
})();
