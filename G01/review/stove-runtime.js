(function(){
'use strict';
const D=window.G01StoveData;
const loader=new THREE.TextureLoader(), atlas=loader.load(D.atlas),flame=loader.load(window.G01CampData.fire);
atlas.encoding=flame.encoding=THREE.sRGBEncoding;atlas.anisotropy=4;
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
const mat=new THREE.MeshStandardMaterial({map:atlas,roughness:.86,metalness:0,side:THREE.DoubleSide});
const plane=new THREE.PlaneGeometry(1,1);
const smokeVert=`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const smokeFrag=`varying vec2 v;uniform float alpha,phase;
 float puff(vec2 p,vec2 c,vec2 s){vec2 t=(p-c)*s;return exp(-dot(t,t)*2.6);}
 void main(){vec2 p=v-.5; float a=puff(p,vec2(-.145,.083),vec2(4.1,3.5))*.64 +puff(p,vec2(.09,.115),vec2(3.62,4.25))*.51+puff(p,vec2(.015,-.12),vec2(3.82,4.7))*.53;
 float frame=1.0-smoothstep(.30,.49,max(abs(p.x),abs(p.y)));float wisps=.84+.16*sin(p.x*19.+p.y*28.+phase);
 vec3 cool=mix(vec3(.82,.83,.79),vec3(.66,.73,.75),smoothstep(-.35,.42,p.y));
 gl_FragColor=vec4(cool,a*frame*alpha*wisps);}
`;
function make(){
 const root=new THREE.Group();root.name='G01 Lv3 basalt twin hearth';
 const base=new THREE.Mesh(geom,mat);base.castShadow=base.receiveShadow=true;root.add(base);
 const fires=[],warm=[],smoke=[];
 for(let i=0;i<2;i++){
  const x=i?.20:-.20;
  const light=new THREE.PointLight(0xff8c4d,0,1.13,1.88);light.position.set(x,.285,.306);
  root.add(light);warm.push(light);
  for(let j=0;j<2;j++){
   const f=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map:flame,transparent:true,depthWrite:false,side:THREE.DoubleSide,alphaTest:.04,toneMapped:false}));
   f.position.x=x;f.rotation.y=.12+j*1.5;f.renderOrder=8+j;root.add(f);fires.push({f,i,j,x});
  }
 }
 for(let i=0;i<5;i++){
  const m=new THREE.ShaderMaterial({uniforms:{alpha:{value:0},phase:{value:0}},vertexShader:smokeVert,fragmentShader:smokeFrag,transparent:true,depthWrite:false,toneMapped:false});
  const o=new THREE.Mesh(plane,m);o.renderOrder=14+i;root.add(o);smoke.push(o);
 }
 let rnd=0;
 return {root,tick(t,night,camera){
  rnd=t;
  for(const {f,i,j,x} of fires){
   const h=(j?.24:.265)*(1+Math.sin(t*(j?8.2:6.0)+i*2+j)*.076);
   f.position.set(x+Math.sin(t*5.6+i)*.010,.145+h*.5,.161+j*.015);
   f.scale.set((j?.242:.267)*(1+Math.sin(t*9+i+j)*.068),h,1);f.rotation.z=.068*Math.sin(t*4+i*1.7);f.material.opacity=j?.72:.98;
  }
  warm.forEach((o,i)=>{o.intensity=(night?1.5:.61)+.15*Math.sin(t*9.1+i*2)+.08*Math.cos(t*13.2+i);});
  smoke.forEach((o,i)=>{
    const q=(t*.48+i*.2)%1,w=.15+q*.225;
    o.position.set(-.25+.068*q+.032*Math.sin(q*4.2+i)*q,1.481+q*.50,-.226+.078*q);
    o.scale.set(w,w*.94,1);o.quaternion.copy(camera.quaternion);o.rotateZ(Math.sin(t*.62+i)*.26);
    o.material.uniforms.alpha.value=(night?.39:.49)*Math.pow(Math.sin(q*Math.PI),.71)*(1-q*.40);
    o.material.uniforms.phase.value=t*2.2+i;
  });
 },state:()=>({flames:fires.length,smoke:smoke.length,fireboxes:warm.length,t:rnd,smokeAnchor:[-.25,1.481,-.226]})};
}
window.G01StoveArt={make,info:()=>({ready:atlas.image?.naturalWidth===1024&&flame.image?.naturalWidth===512,triangles:I.length/3})};
})();
