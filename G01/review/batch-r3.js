"use strict";
window.G01BatchMakeR3=(T,key,modelData)=>{
  const D=modelData||window.G01BatchR3, g=new T.Group(), rotary=new T.Group();
  rotary.name='Rotation pivot · optic';g.add(rotary);g.userData.previewRotary=rotary.name;
  const mats=Object.fromEntries(Object.entries(D.palette).map(([n,[c,a=1,e=0]])=>[n,new T.MeshStandardMaterial({color:c,roughness:n==='glass'?.22:.77,metalness:/iron|bronze/.test(n)?.18:0,transparent:a<1,opacity:a,depthWrite:a===1,side:a<1?T.DoubleSide:T.FrontSide,emissive:e?c:0,emissiveIntensity:e})]));
  for(const p of D.models[key].parts){
   let geo=new T.BufferGeometry();const ids=[];
   geo.setAttribute('position',new T.Float32BufferAttribute(p.v.flat(),3));
   for(const face of p.f)for(let i=1;i+1<face.length;i++)ids.push(face[0],face[i],face[i+1]);
   geo.setIndex(ids);if(p.cast==="peg")geo=geo.toNonIndexed();geo.computeVertexNormals();geo.computeBoundingBox();
   let mat=mats[p.m];if(p.cast==="cropLeaf"){mat=mat.clone();mat.side=T.DoubleSide;}const m=new T.Mesh(geo,mat);m.name=p.n;m.userData.role=p.cast;
   if(m.material.transparent)m.renderOrder=p.m==='glass'?5:4;
   (p.cast==='rot'?rotary:g).add(m);
  }return g;
};
