(function(){
'use strict';
const D=window.G01VillaData,loader=new THREE.TextureLoader(),atlas=loader.load(D.atlas);
atlas.encoding=THREE.sRGBEncoding;atlas.anisotropy=4;
const decode=(s,T)=>{const b=atob(s),r=new Uint8Array(b.length);for(let i=0;i<b.length;i++)r[i]=b.charCodeAt(i);return new T(r.buffer)};
const meshes={};
for(const [k,a] of Object.entries(D.mesh)){
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(decode(a.p,Float32Array),3));g.setAttribute('normal',new THREE.BufferAttribute(decode(a.n,Float32Array),3));g.setAttribute('uv',new THREE.BufferAttribute(decode(a.uv,Float32Array),2));
 g.setIndex(new THREE.BufferAttribute(decode(a.i,Uint16Array),1));g.computeBoundingSphere();
 const m=new THREE.MeshStandardMaterial({map:atlas,roughness:k==='glass'?.41:k.startsWith('tile')?.69:.88,metalness:k==='bronze'?.22:0,side:THREE.DoubleSide});
 if(k==='glassPane'){m.transparent=true;m.opacity=.28;m.depthWrite=false;m.roughness=.19;}
 if(k==='glass'){m.emissiveMap=atlas;m.emissive.setHex(0xffaa61);m.emissiveIntensity=.19;}
 meshes[k]=[g,m];
}
window.G01VillaArt={make(){
 const rt=new THREE.Group(),parts={};
 for(const [k,[g,m]] of Object.entries(meshes)){
  const p=new THREE.Mesh(g,m);p.castShadow=k!=='glassPane';p.receiveShadow=k!=='glassPane';if(k==='glassPane')p.renderOrder=4;p.name=k;rt.add(p);parts[k]=p;
 }
 rt.name='G01 Lv3 panoramic alloy villa';
 return rt;
},tick(elapsed,night){meshes.glass[1].emissiveIntensity=(night?.49:.16)+.025*Math.sin(elapsed*1.9)},info(){return {glass:{opacity:meshes.glassPane[1].opacity,transparent:meshes.glassPane[1].transparent,depthWrite:meshes.glassPane[1].depthWrite},ready:!!atlas.image?.naturalWidth,triangles:Object.values(D.mesh).reduce((s,k)=>s+k.triangles,0)}}};
})();
