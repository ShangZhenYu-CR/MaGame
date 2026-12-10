(function(){
 'use strict';
 const src=window.G01FeederData,map=new THREE.TextureLoader().load(src.atlas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
 function ty(s,T){const b=atob(s),r=new Uint8Array(b.length);for(let i=0;i<b.length;i++)r[i]=b.charCodeAt(i);return new T(r.buffer);}
 const groups={},ret={};
 for(const [k,o] of Object.entries(src.mesh)){
  const key=['glass','iron','bell'].includes(k)?k:'painted';
  const a=groups[key]??(groups[key]={p:[],n:[],u:[],i:[],tris:0});
  const start=a.p.length/3;
  for(const v of ty(o.p,Float32Array))a.p.push(v);
  for(const v of ty(o.n,Float32Array))a.n.push(v);
  for(const v of ty(o.uv,Float32Array))a.u.push(v);
  for(const v of ty(o.i,Uint16Array))a.i.push(v+start);
  a.tris+=o.triangles;
 }
 for(const [name,a] of Object.entries(groups)){
  const g=new THREE.BufferGeometry();
  for(const [name,src,n] of [['position','p',3],['normal','n',3],['uv','u',2]])g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(a[src]),n));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(a.i),1));
  if(name==='bell')g.translate(-src.bell[0],-src.bell[1],-src.bell[2]);
  g.computeBoundingSphere();
  const p={map,color:0xf3e9da,roughness:name==='glass'?.29:name==='bell'?.41:.74,metalness:name==='iron'?.24:name==='bell'?.39:0,side:THREE.DoubleSide};
  if(name==='glass')Object.assign(p,{transparent:true,opacity:.26,depthWrite:false,emissive:0x2d615f,emissiveIntensity:.148,side:THREE.FrontSide});
  ret[name]={g,mat:new THREE.MeshStandardMaterial(p),tris:a.tris};
 }
 const pelletShape=new THREE.IcosahedronGeometry(.015,0);
 const pelletMat=new THREE.MeshStandardMaterial({color:0xd99f60,roughness:.76});
 function make(){
  const r=new THREE.Group();r.name='G01 Hanging Hopper Feeder';
  const bell=new THREE.Group();bell.name='Small bell suspension';bell.position.fromArray(src.bell);r.add(bell);
  for(const [k,a] of Object.entries(ret)){
   const m=new THREE.Mesh(a.g,a.mat);m.name=k;m.castShadow=k!=='glass';m.receiveShadow=k!=='glass';
   if(k==='glass')m.renderOrder=3;
   (k==='bell'?bell:r).add(m);
  }
  const path=src.food.map(v=>new THREE.Vector3(...v));
  const grain=[0,1,2].map(i=>{const o=new THREE.Mesh(pelletShape,pelletMat);o.visible=false;o.name='Visible falling feed '+i;r.add(o);return o;});
  let time=-Infinity,total=0;
  function begin(t){time=t;total++;}
  function step(t,preview=false){
   const u=preview?(t%1.8):t-time;
   const swing=u>=0&&u<.75?Math.sin(u*30)*(.75-u)*.34:Math.sin(t*2.3)*.018;
   bell.rotation.x=swing;
   for(const [i,m] of grain.entries()){
    const f=(u-i*.10)/.64;
    m.visible=f>=0&&f<=1;
    if(!m.visible)continue;
    const l=f*(path.length-1),j=Math.min(path.length-2,Math.floor(l)),f0=l-j;
    m.position.lerpVectors(path[j],path[j+1],f0);m.position.x+=(i-1)*.018;
    m.rotation.z=f*6+i;
   }
  }
  return {root:r,step,begin,state:()=>({events:total,falling:grain.filter(x=>x.visible).length,bell:bell.rotation.x})};
 }
 const info=()=>({ready:map.image?.complete&&map.image.naturalWidth===768,triangles:Object.values(ret).reduce((r,a)=>r+a.tris,0)});
 window.G01FeederArt={make,info};
})();
