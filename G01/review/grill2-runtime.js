(function(){
 'use strict';
 const D=window.G01Grill2Data,load=u=>{const m=new THREE.TextureLoader().load(u);m.encoding=THREE.sRGBEncoding;return m;};
 const atlas=load(D.atlas),fireMap=load(window.G01CampData.fire);atlas.anisotropy=4;
 const decode=(s,T)=>{const b=atob(s),r=new Uint8Array(b.length);for(let i=0;i<b.length;i++)r[i]=b.charCodeAt(i);return new T(r.buffer);};
 const chunks={};
 for(const [key,a] of Object.entries(D.mesh)){
   const kind=['pot','leg','grate','iron','edge'].includes(key)?'iron':'wood-stone';
   const {P,N,U,I}=chunks[kind]??(chunks[kind]={P:[],N:[],U:[],I:[]});
   const j=P.length/3;
   for(const v of decode(a.p,Float32Array))P.push(v);for(const v of decode(a.n,Float32Array))N.push(v);
   for(const v of decode(a.uv,Float32Array))U.push(v);for(const v of decode(a.i,Uint16Array))I.push(j+v);
 }
 const parts=Object.entries(chunks).map(([kind,{P,N,U,I}])=>{
   const geo=new THREE.BufferGeometry();
   for(const [k,a,w] of [['position',P,3],['normal',N,3],['uv',U,2]])geo.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),w));
   geo.setIndex(new THREE.BufferAttribute(new Uint16Array(I),1));geo.computeBoundingSphere();
   const isMetal=kind==='iron';
   const mat=new THREE.MeshStandardMaterial({map:atlas,roughness:isMetal?.62:.83,metalness:isMetal?.22:0,side:THREE.DoubleSide});
   return {geo,mat,tris:I.length/3};
 });
 const flameGeo=new THREE.PlaneGeometry(1,1),sparkGeo=new THREE.PlaneGeometry(1,1);
 function make(){
   const root=new THREE.Group();root.name='Hand-painted Lv2 Iron tripod and grate';for(const {geo,mat} of parts){const m=new THREE.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;root.add(m);}
   const flames=[0,1].map(j=>{const g=new THREE.Mesh(flameGeo,new THREE.MeshBasicMaterial({map:fireMap,side:THREE.DoubleSide,transparent:true,depthWrite:false,alphaTest:.025,toneMapped:false}));g.rotation.y=.23+j*Math.PI/2;g.renderOrder=3+j;root.add(g);return g;});
   const sparks=new THREE.InstancedMesh(sparkGeo,new THREE.MeshBasicMaterial({color:0xffb854,transparent:true,opacity:.74,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}),9);sparks.frustumCulled=false;root.add(sparks);
   const tmp=new THREE.Object3D();
   function tick(t,night,camera){
    for(const [j,g] of flames.entries()){
     const h=(j?.245:.305)*(1+Math.sin(t*(j?7.2:5.9)+j)*.059);g.position.set((j?-.023:.006)+Math.sin(t*4.2+j)*.010,.112+h/2,j?.010:-.015);
     g.scale.set((j?.293:.362)*(1+Math.sin(t*8.5+j)*.043),h,1);g.rotation.z=Math.sin(t*3.5+j)*.10;g.material.opacity=j?.78:.98;
    }
    for(let i=0;i<sparks.count;i++){
     const q=(t*(.62+(i%3)*.12)+i*.217)%1;const w=(.010+(i%4)*.002)*Math.sin(q*Math.PI);
     tmp.position.set(Math.sin(i*3.4)*(.017+q*.110)+Math.sin(q*6+i)*.035,.17+q*(.28+i%4*.047),Math.cos(i*2.6)*(.025+q*.08));
     tmp.quaternion.copy(camera.quaternion);tmp.scale.set(w,w*(1.3+i%2),1);tmp.updateMatrix();sparks.setMatrixAt(i,tmp.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
   }
   return {root,tick};
 }
 window.G01Grill2Art={make,info:()=>({ready:atlas.image?.naturalWidth===1024&&fireMap.image?.naturalWidth===512,triangles:parts.reduce((s,p)=>s+p.tris,0)})};
})();
