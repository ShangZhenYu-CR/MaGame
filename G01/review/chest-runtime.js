(function(){
'use strict';
const data=window.G01ChestData;
if(!data||data.length!==6)throw new Error('Chest art pack incomplete');
const types=['wood','iron','copper','gold','abyss','temple'];
function unpack(s,T){const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new T(a.buffer);}
const shared=data.map((a,k)=>{
 const tex=new THREE.TextureLoader().load(a.atlas);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;tex.flipY=true;
 const mat=new THREE.MeshStandardMaterial({map:tex,color:0xdedbd5,roughness:k===0?.88:k===1?.69:.61,metalness:k===0?0:.07});
 const gg={};
 for(const [key,d] of Object.entries(a.data)){
 const g=gg[key]=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(unpack(d.p,Float32Array),3));
 g.setAttribute('normal',new THREE.BufferAttribute(unpack(d.n,Float32Array),3));
 g.setAttribute('uv',new THREE.BufferAttribute(unpack(d.uv,Float32Array),2));
 g.setIndex(new THREE.BufferAttribute(unpack(d.i,Uint16Array),1));
 if(key==='lid')g.translate(-a.hinge[0],-a.hinge[1],-a.hinge[2]);
 g.computeBoundingSphere();
 }
 return {tex,mat,gg,pivot:a.hinge,triangles:a.triangles};
});
function instance(i){
 const a=shared[i],rt=new THREE.Group(),lid=new THREE.Group();
 rt.name='Chest artwork '+types[i];lid.name='Independent lid hinge';lid.position.fromArray(a.pivot);
 for(const key of ['body','lid']){
  const m=new THREE.Mesh(a.gg[key],a.mat);m.name=key;m.castShadow=true;m.receiveShadow=true;
  (key==='body'?rt:lid).add(m);
 }
 rt.add(lid);rt.userData.lid=lid;return rt;
}
function mount(parent){
 const m=shared.map((_,i)=>instance(i));m.forEach(x=>parent.add(x));
 const glows=[0x000000,0x58d490,0x4eb9ff,0xc98dff,0xffcb63,0xff526f];
 const seam=new THREE.Mesh(new THREE.BoxGeometry(1,.012,.016),new THREE.MeshBasicMaterial({transparent:true,opacity:.63,depthWrite:false}));parent.add(seam);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.42,.006,5,48),new THREE.MeshBasicMaterial({transparent:true,opacity:.64,depthWrite:false}));ring.rotation.x=Math.PI/2;parent.add(ring);
 const cart=new THREE.BufferGeometry();cart.setAttribute('position',new THREE.BufferAttribute(new Float32Array(27),3));
 const flare=new THREE.Points(cart,new THREE.PointsMaterial({size:.044,color:0xffce7c,transparent:true,opacity:.78,depthWrite:false}));flare.frustumCulled=false;parent.add(flare);
 let owned=0, preview=-1, shown=-1, until=0, start=0, opened=null, amount=0, liveOpened=0;
 function count(bag){let t=0;for(let i=0;i<6;i++)if((bag?.[types[i]]||0)>0)t=i;owned=t;}
 function inspect(i){preview=i;}
 function open(i,real){
  start=performance.now();until=start+1400;opened=i;
  if(real)liveOpened++;
 }
 function step(elapsed){
  const now=performance.now(),active=opened!==null&&now<until;
  const n=active?opened:(preview>=0?preview:owned);
  if(n!==shown){m.forEach((x,i)=>x.visible=i===n);shown=n;}
  const t=active?(now-start)/1400:0;
  amount=active?Math.min(1,t*6)*Math.min(1,(1-t)*5):0;
  const x=m[n];x.position.y=n===5?.08+Math.sin(elapsed*2.0)*.017:0;
  x.userData.lid.rotation.x=-amount*1.02;
  const dims=data[n].dims_X_Y_Z_m;
  seam.visible=n===1||n===2;seam.material.color.setHex(glows[n]);seam.position.set(0,shared[n].pivot[1]+.004,dims[2]*.492);seam.scale.x=dims[0]*.55;
  ring.visible=n===4||n===5;ring.material.color.setHex(glows[n]);ring.position.y=n===5?.052:.031;ring.scale.setScalar(1+Math.sin(elapsed*2.5)*.067);
  flare.visible=n>=3;flare.material.color.setHex(glows[n]);
  if(n>=3){const a=cart.attributes.position;for(let j=0;j<a.count;j++){const z=(elapsed*.57+j*.127)%1,ang=j*2.399+elapsed*.27,r=n===5?.10:(.23+.10*z);a.setXYZ(j,Math.cos(ang)*r,((n===5?.38:.20)+z*(n===5?.87:.39)),Math.sin(ang)*r*.70);}a.needsUpdate=true;}
 }
 const state=()=>({index:shown,lid:amount,liveOpened,owned,preview,textures:shared.map(v=>!!v.tex.image?.complete&&v.tex.image.naturalWidth>0),rootVisible:m.map(x=>x.visible)});
 return {count,inspect,open,step,state};
}
window.G01Chests={mount,instance};
})();
