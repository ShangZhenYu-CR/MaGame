(function(){
 'use strict';
 const a=window.G01SeaNetData,tex=new THREE.TextureLoader().load(a.atlas);
 tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
 const map={};
 function cv(s,T){const r=atob(s),u=new Uint8Array(r.length);for(let i=0;i<r.length;i++)u[i]=r.charCodeAt(i);return new T(u.buffer);}
 const buckets={};
 for(const [kind,r] of Object.entries(a.mesh)){
  const use=kind.startsWith('spin_')?kind==='spin_iron'?'spin_iron':'spin_body':kind==='net'?'net':kind==='iron'?'iron':'body';
  const m=buckets[use]??(buckets[use]={p:[],n:[],uv:[],idx:[],tr:0});const ix=m.p.length/3;
  for(const x of cv(r.p,Float32Array))m.p.push(x);
  for(const x of cv(r.n,Float32Array))m.n.push(x);
  for(const x of cv(r.uv,Float32Array))m.uv.push(x);
  for(const x of cv(r.i,Uint16Array))m.idx.push(x+ix);
  m.tr+=r.triangles;
 }
 for(const [k,a0] of Object.entries(buckets)){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(a0.p),3));
  g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(a0.n),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(a0.uv),2));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(a0.idx),1));
  if(k.startsWith('spin_'))g.translate(-a.pivot[0],-a.pivot[1],-a.pivot[2]);
  g.computeBoundingSphere();
  const iron=k.includes('iron');
  const m=new THREE.MeshStandardMaterial({map:tex,color:k==='net'?0xede8d0:0xeae2d4,roughness:iron?.54:.86,metalness:iron?.27:0});
  if(k==='net')m.onBeforeCompile=s=>{
   s.vertexShader='varying float vCordY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCordY=position.y;');
   s.fragmentShader='varying float vCordY;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float wet=1.0-smoothstep(.032,.245,vCordY);
    diffuseColor.rgb*=mix(vec3(1.0),vec3(.56,.78,.80),wet*.75);`);
  };
  map[k]={g,m,tr:a0.tr};
 }
 function make(){
  const root=new THREE.Group();root.name='G01 Painted Shallow-Sea Net';
  const spool=new THREE.Group();spool.name='Real reel pivot';spool.position.fromArray(a.pivot);root.add(spool);
  for(const [k,V] of Object.entries(map)){
   const m=new THREE.Mesh(V.g,V.m);m.name=k;m.castShadow=k!=='net';m.receiveShadow=true;
   (k.startsWith('spin_')?spool:root).add(m);
  }
  const catchWood=window.G01Salvage.model('wood');catchWood.scale.setScalar(.51);catchWood.rotation.y=.47;root.add(catchWood);
  catchWood.visible=false;
  let reveal=-Infinity,total=0, turnBase=0;
  function addCatch(t){reveal=t;total++;turnBase=spool.rotation.z;}
  function tick(t,preview=false){
   const age=preview?(t*.65)%2.4:t-reveal;
   const exposed=preview||age>=0&&age<2.4;
   const u=preview?((t*.65)%2.4)/2.4:Math.max(0,Math.min(1,age/2.4));
   if(exposed){
    const lift=Math.sin(Math.PI*u);
    catchWood.position.set(a.basin[0]-.12+.18*lift, a.basin[1]+.066+.20*lift,-a.basin[2]-.093);
    catchWood.rotation.z=-.19*lift;catchWood.rotation.y=.47+u*.33;
   }
   catchWood.visible=exposed;
   spool.rotation.z=turnBase-1.22*Math.sin(Math.PI*u*.5)+Math.sin(t*1.85)*.072;
  }
  return {root,tick,addCatch,state:()=>({total,liftShowing:catchWood.visible,angle:spool.rotation.z,parts:Object.keys(map).length})};
 }
 const info=()=>({ready:tex.image?.complete&&tex.image.naturalWidth===512,triangles:Object.values(map).reduce((s,g)=>s+g.tr,0),dockY:a.dockY});
 window.G01SeaNet={make,info};
})();
