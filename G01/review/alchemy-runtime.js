(function(){
 'use strict';
 const src=window.G01AlchemyData,map=new THREE.TextureLoader().load(src.atlas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
 function dec(s,T){const b=atob(s),r=new Uint8Array(b.length);for(let j=0;j<b.length;j++)r[j]=b.charCodeAt(j);return new T(r.buffer);}
 const groups={},glass=['violetglass','greenglass'],bubble=['violetbubble','mintbubble'];
 for(const [key,o] of Object.entries(src.mesh)){
  const n=glass.includes(key)||bubble.includes(key)?key:['brass','iron'].includes(key)?'metal':'painted',g=groups[n]??(groups[n]={p:[],n:[],u:[],i:[],tris:0}),at=g.p.length/3;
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
  const p={map,color:0xfff2e8,roughness:k==='metal'?.51:.82,metalness:k==='metal'?.25:0,side:THREE.DoubleSide};
  if(glass.includes(k))Object.assign(p,{roughness:.30,transparent:true,opacity:k==='violetglass'?.38:.41,depthWrite:false,side:THREE.FrontSide,emissive:0x494049,emissiveIntensity:.13});
  if(bubble.includes(k))Object.assign(p,{roughness:.39,emissive:k==='violetbubble'?0xb593e0:0xb4dc8a,emissiveIntensity:.55});
  return {name:k,g,tris:a.tris,mat:new THREE.MeshStandardMaterial(p)};
 });
 window.G01AlchemyArt={make(){
   const root=new THREE.Group();root.name='G01 Distillation Workshop';const animated=[];
   for(const a of ready){const m=new THREE.Mesh(a.g,a.mat);m.name='Distillation '+a.name;m.castShadow=!glass.includes(a.name)&&!bubble.includes(a.name);m.receiveShadow=!glass.includes(a.name);root.add(m);
    if(glass.includes(a.name))m.renderOrder=3;
    if(bubble.includes(a.name))animated.push(m);
   }
   return {root,step(t){for(const [i,m] of animated.entries())m.position.y=.009*Math.sin(t*3.2+i*1.8)+.005*Math.sin(t*5.3+i);},state:()=>animated.map(m=>m.position.y)};
 },info:()=>({ready:map.image?.complete&&map.image.naturalWidth===1024,triangles:ready.reduce((z,a)=>z+a.tris,0),draws:ready.length,glass:ready.filter(x=>x.mat.transparent).map(x=>x.mat.opacity)})};
})();
