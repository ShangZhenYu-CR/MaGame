(function(){
 'use strict';
 const src=window.G01BeaconData,map=new THREE.TextureLoader().load(src.atlas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
 function dec(s,T){const b=atob(s),r=new Uint8Array(b.length);for(let j=0;j<b.length;j++)r[j]=b.charCodeAt(j);return new T(r.buffer);}
 const groups={};
 for(const [key,o] of Object.entries(src.mesh)){
  const n=['glass','lens','headMetal'].includes(key)?key:['iron','bronze','roof'].includes(key)?'metal':'painted',g=groups[n]??(groups[n]={p:[],n:[],u:[],i:[],tris:0}),at=g.p.length/3;
  for(const v of dec(o.p,Float32Array))g.p.push(v);
  for(const v of dec(o.n,Float32Array))g.n.push(v);
  for(const v of dec(o.uv,Float32Array))g.u.push(v);
  for(const v of dec(o.i,Uint16Array))g.i.push(at+v);
  g.tris+=o.triangles;
 }
 const ready=Object.entries(groups).map(([k,a])=>{
  const g=new THREE.BufferGeometry();
  for(const [name,src,n] of [['position','p',3],['normal','n',3],['uv','u',2]])g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(a[src]),n));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(a.i),1));
  if(k==='lens'||k==='headMetal')g.translate(-src.pivot[0],-src.pivot[1],-src.pivot[2]);
  g.computeBoundingSphere();
  const p={map,color:0xf8f0e5,roughness:['metal','headMetal'].includes(k)?.53:.86,metalness:['metal','headMetal'].includes(k)?.20:0,side:THREE.DoubleSide};
  if(k==='glass')Object.assign(p,{roughness:.34,transparent:true,opacity:.253,depthWrite:false,side:THREE.FrontSide});
  if(k==='lens')Object.assign(p,{roughness:.38,emissive:0xfbc078,emissiveIntensity:.15});
  return {name:k,g,tris:a.tris,mat:new THREE.MeshStandardMaterial(p)};
 });
 // Two open conical shells, each with continuous radial and distance falloff. No hard end cap.
 const L=3.8,outer=new THREE.ConeGeometry(.59,L,36,15,true);
 outer.rotateZ(Math.PI/2);outer.translate(src.tip+.006+L/2,0,0);
 const inner=outer.clone();inner.scale(1,.50,.50);
 const vert=`varying vec3 vP,vN,vV;
 void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 vp=modelViewMatrix*vec4(position,1.);vV=-vp.xyz;gl_Position=projectionMatrix*vp;}`;
 const frag=`uniform float strength,tip,extent;varying vec3 vP,vN,vV;
 void main(){float t=clamp((vP.x-tip)/extent,0.,1.);float len=pow(1.-t,1.17);
 float aperture=smoothstep(0.,.09,t);float radial=pow(abs(dot(normalize(vN),normalize(vV))),1.65);
 float a=strength*len*radial*aperture;gl_FragColor=vec4(mix(vec3(1.,.90,.56),vec3(.99,.76,.41),t*.46),a);}`;
 function make(){
   const root=new THREE.Group();root.name='G01 Saltwater Fog Beacon';
   const rotor=new THREE.Group();rotor.name='lighthouseHead';rotor.position.fromArray(src.pivot);root.add(rotor);
   let lens=null,power=0,mode='day';
   for(const a of ready){const m=new THREE.Mesh(a.g,a.name==='lens'?a.mat.clone():a.mat);m.name='Beacon '+a.name;
    m.castShadow=a.name!=='glass';m.receiveShadow=a.name!=='glass';if(a.name==='glass')m.renderOrder=4;
    if(a.name==='lens')lens=m;
    (a.name==='lens'||a.name==='headMetal'?rotor:root).add(m);
   }
   const light=new THREE.PointLight(0xffe2a5,.11,3.2);light.position.set(src.tip+.02,0,0);rotor.add(light);
   const beams=[outer,inner].map((g,i)=>{
    const m=new THREE.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{strength:{value:0},tip:{value:src.tip},extent:{value:L}},
     transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
    const o=new THREE.Mesh(g,m);o.renderOrder=6+i;o.name='Soft scanned cone '+i;o.visible=false;rotor.add(o);return o;
   });
   return {root,rotor,step(dt,night,misty){
    mode=misty?'mist':night?'night':'day';
    const target=misty?.68:night?.48:0;power+=Math.min(1,dt*7)*(target-power);
    const blend=misty&&!night?THREE.NormalBlending:THREE.AdditiveBlending;
    for(const [i,o] of beams.entries()){o.visible=power>.014;o.material.blending=blend;o.material.uniforms.strength.value=power*(i===0?.77:.48);}
    if(lens)lens.material.emissiveIntensity=.13+power*1.57;
    light.intensity=.11+power*1.46;
   },state:()=>({mode,power,angle:rotor.rotation.y,tip:src.tip,headY:rotor.position.y,cones:beams.filter(x=>x.visible).length})};
 }
 window.G01BeaconArt={make,info:()=>({ready:map.image?.complete&&map.image.naturalWidth===1024,triangles:ready.reduce((z,a)=>z+a.tris,0),glass:ready.some(x=>x.name==='glass'&&x.mat.transparent)})};
})();
