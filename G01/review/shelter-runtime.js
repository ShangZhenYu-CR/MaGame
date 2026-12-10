(function(){
'use strict';
const D=window.G01HutData;
const loader=new THREE.TextureLoader(), atlas=loader.load(D.atlas);
atlas.encoding=THREE.sRGBEncoding;atlas.anisotropy=4;
const decode=(s,T)=>{const b=atob(s),r=new Uint8Array(b.length);for(let i=0;i<b.length;i++)r[i]=b.charCodeAt(i);return new T(r.buffer);};
const P=[],N=[],U=[],I=[];
for(const a of Object.values(D.mesh)){
 const add=P.length/3;
 for(const v of decode(a.p,Float32Array))P.push(v);
 for(const v of decode(a.n,Float32Array))N.push(v);
 for(const v of decode(a.uv,Float32Array))U.push(v);
 for(const v of decode(a.i,Uint16Array))I.push(v+add);
}
const geom=new THREE.BufferGeometry();
for(const [k,arr,w] of [['position',P,3],['normal',N,3],['uv',U,2]])geom.setAttribute(k,new THREE.BufferAttribute(new Float32Array(arr),w));
geom.setIndex(new THREE.BufferAttribute((P.length/3>65535?new Uint32Array(I):new Uint16Array(I)),1));geom.computeBoundingSphere();
const mat=new THREE.MeshStandardMaterial({map:atlas,roughness:.88,metalness:0,side:THREE.DoubleSide});
window.G01HutArt={make(){const mesh=new THREE.Mesh(geom,mat);mesh.castShadow=mesh.receiveShadow=true;mesh.name='G01 hand-painted dry-palm shelter';return mesh;},info(){return {ready:!!atlas.image?.naturalWidth,triangles:I.length/3}}};
})();
