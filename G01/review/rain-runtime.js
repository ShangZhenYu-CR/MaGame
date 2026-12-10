(function(){
 'use strict';
 const a=window.G01RainData,map=new THREE.TextureLoader().load(a.atlas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
 const buckets={};
 function typed(s,T){const b=atob(s),n=new Uint8Array(b.length);for(let j=0;j<b.length;j++)n[j]=b.charCodeAt(j);return new T(n.buffer);}
 const buffer={};
 for(const [kind,r] of Object.entries(a.mesh)){
  const key=['metal','glass','water'].includes(kind)?kind:'surface';
  const tl=buffer[key]??(buffer[key]={p:[],n:[],u:[],i:[],tri:0});
  const offset=tl.p.length/3;
  for(const p of typed(r.p,Float32Array))tl.p.push(p);
  for(const n of typed(r.n,Float32Array))tl.n.push(n);
  for(const uv of typed(r.uv,Float32Array))tl.u.push(uv);
  for(const ii of typed(r.i,Uint16Array))tl.i.push(ii+offset);
  tl.tri+=r.triangles;
 }
 for(const [kind,r] of Object.entries(buffer)){
  const v=new THREE.BufferGeometry();
  v.setAttribute('position',new THREE.BufferAttribute(new Float32Array(r.p),3));
  v.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(r.n),3));
  v.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(r.u),2));
  v.setIndex(new THREE.BufferAttribute(new Uint16Array(r.i),1));v.computeBoundingSphere();
  const p={map,roughness:kind==='metal'?.59:kind==='glass'?.27:kind==='water'?.31:.86,metalness:kind==='metal'?.22:0,color:0xe8e5d9,side:THREE.DoubleSide};
  if(kind==='glass')Object.assign(p,{transparent:true,opacity:.27,depthWrite:false});
  if(kind==='water')Object.assign(p,{emissive:0x268192,emissiveIntensity:.14});
  buckets[kind]={v,m:new THREE.MeshStandardMaterial(p),triangles:r.tri};
 }
 function make(){
  const root=new THREE.Group();root.name='G01 Hand-painted Rain Collector';
  let water=null,anchor=null;
  for(const [k,d] of Object.entries(buckets)){
   const mesh=new THREE.Mesh(d.v,k==='water'?d.m.clone():d.m);
   mesh.name=k;mesh.castShadow=!['glass','water'].includes(k);mesh.receiveShadow=!['glass','water'].includes(k);
   if(k==='glass')mesh.renderOrder=4;
   if(k==='water'){
    water=mesh;
    anchor=new THREE.Group();anchor.position.y=a.waterY0;
    // Relocate the fixed glass liquid strip around its lower edge, not its centre.
    mesh.position.y=-a.waterY0;anchor.add(mesh);root.add(anchor);
   }else root.add(mesh);
  }
  const geo=new THREE.BufferGeometry(),pos=new THREE.BufferAttribute(new Float32Array(84),3);
  geo.setAttribute('position',pos);
  const drops=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0xb5ded2,transparent:true,opacity:.60,depthWrite:false}));
  drops.frustumCulled=false;drops.name='Local light rain streaks';root.add(drops);
  const state={wet:false,fill:.25,dropCount:0};
  let lastWeather='';
  function tick(time,weather){
   const wet=weather==='acid'||weather==='rain';
   const wave=.015*Math.sin(time*2.3),fill=(wet?.69:.28)+wave;
   anchor.scale.y=fill;
   if(lastWeather!==weather){water.material.color.setHex(weather==='acid'?0x9ac98f:0xa5e7e7);lastWeather=weather;}
   drops.visible=wet;
   if(wet){
    for(let i=0;i<14;i++){
     const x=(((i*.7861)%1)-.5)*.70,z=(((i*.46237)%1)-.5)*.72,phase=(time*1.16+i*.1192)%1;
     let y=.64+.60*(1-phase);
     pos.setXYZ(i*2,x+.022*phase,y,z+.014*phase);
     pos.setXYZ(i*2+1,x+.033+.022*phase,y+.126,z+.022+.014*phase);
    }
    pos.needsUpdate=true;
   }
   state.wet=wet;state.fill=fill;state.dropCount=wet?14:0;
  }
  return {root,tick,state:()=>state,dispose:()=>{water.material.dispose();drops.material.dispose();geo.dispose();}};
 }
 function info(){return {ready:map.image?.complete&&map.image.naturalWidth===512,triangles:Object.values(buckets).reduce((n,l)=>n+l.triangles,0)};}
 window.G01RainArt={make,info};
})();
