(function(){
 'use strict';
 const a=window.G01JadeData;
 function arr(s,T){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer);}
 const tex=new THREE.TextureLoader().load(a.atlas);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
 const items={};
 for(const [k,m] of Object.entries(a.mesh)){
  const g=new THREE.BufferGeometry();
  for(const [name,src,n] of [['position','p',3],['normal','n',3],['uv','uv',2]])g.setAttribute(name,new THREE.BufferAttribute(arr(m[src],Float32Array),n));
  g.setIndex(new THREE.BufferAttribute(arr(m.i,Uint16Array),1));g.computeBoundingSphere();
  const mat=new THREE.MeshStandardMaterial({map:tex,color:0xfcfef6,roughness:k==='jade'?.47:k==='gold'?.42:.77,metalness:k==='gold'?.46:0,
    emissive:k==='jade'?0x539884:0x000000,emissiveIntensity:k==='jade'?.13:0});
  items[k]={g,mat,triangles:m.triangles};
 }
 const mistMap=new THREE.TextureLoader().load('data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><defs><radialGradient id="g"><stop stop-color="#d2ffe7" stop-opacity=".72"/><stop offset=".52" stop-color="#9fe7cb" stop-opacity=".37"/><stop offset="1" stop-color="#96d8c3" stop-opacity="0"/></radialGradient></defs><ellipse cx="32" cy="32" rx="32" ry="29" fill="url(#g)"/></svg>'));mistMap.encoding=THREE.sRGBEncoding;
 function make(withMist=false){
  const o=new THREE.Group();o.name='G01 Jade Spring Flask';
  for(const [k,l] of Object.entries(items)){
   const m=new THREE.Mesh(l.g,l.mat);m.name=k;m.castShadow=true;m.receiveShadow=true;o.add(m);
  }
  const wisps=[];
  if(withMist)for(let i=0;i<4;i++){
   const s=new THREE.Sprite(new THREE.SpriteMaterial({map:mistMap,transparent:true,depthWrite:false,color:0xc6e9ce,opacity:.4}));
   s.name='Soft spring mist';s.renderOrder=2;o.add(s);wisps.push(s);
  }
  function tick(time,visibility){
   for(const [i,p] of wisps.entries()){
    const off=(time*.47+i*.238)%1,a=time+i*2.4;
    p.scale.set(.078+off*.137,.028+off*.055,1);
    p.position.set(Math.cos(a)*(.033+off*.055),.125+off*.26,Math.sin(a)*(.028+off*.06));
    p.material.opacity=.61*visibility*Math.sin(Math.PI*off);
   }
  }
  return {node:o,tick};
 }
 function state(){return {ready:tex.image?.complete&&tex.image.naturalWidth===512,triangles:Object.values(items).reduce((i,k)=>i+k.triangles,0),mistReady:!!mistMap.image?.complete};}
 window.G01Jade={make,state};
})();
