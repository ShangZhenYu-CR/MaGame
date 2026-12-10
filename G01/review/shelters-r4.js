(()=>{
"use strict";
const T=THREE,D=G01SheltersR4,V=(...p)=>new T.Vector3(...p);
const models=Object.fromEntries(Object.keys(D.models).map(k=>[k,G01BatchMakeR3(T,k,D)]));
const scene=new T.Scene();scene.background=new T.Color(0x31484e);scene.add(...Object.values(models));
const h=new T.HemisphereLight(0xe9effc,0xc6aa97,.75),sun=new T.DirectionalLight(0xffe1b6,.74);sun.position.set(5,7,5);scene.add(h,sun);
const ground=new T.Mesh(new T.BoxGeometry(9,.064,7),new T.MeshStandardMaterial({color:0x53666a}));ground.name='Island datum platform';ground.position.y=-.032;scene.add(ground);
const grid=new T.GridHelper(8,8,0xb0b4a0,0x768784);grid.position.y=.001;scene.add(grid);
const renderer=new T.WebGLRenderer({antialias:true});renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;renderer.setPixelRatio(Math.min(1.75,devicePixelRatio));document.body.append(renderer.domElement);
const cam=new T.OrthographicCamera(-1,1,1,-1,.1,90);
const markerMat=new T.MeshStandardMaterial({color:0xdab169}), marker=new T.Group();
const add=(g,x,y,z)=>{const m=new T.Mesh(g,markerMat);m.position.set(x,y,z);marker.add(m);};
add(new T.SphereGeometry(.123,16,12),0,1.677,0);
add(new T.CylinderGeometry(.16,.129,.57,16),0,1.228,0);
for(const s of [-1,1]){add(new T.CylinderGeometry(.051,.048,.55,10),s*.177,1.20,0);add(new T.CylinderGeometry(.078,.063,.85,12),s*.078,.482,0);add(new T.BoxGeometry(.135,.053,.215),s*.078,.0265,.025);}
scene.add(marker);
const C={
 shed:{h:4.7,a:.51,e:.47,p:V(0,1.02,0),c:'一级草棚｜2 × 2 格・1.90 × 1.90 × 2.35 m・1.85 m 檐口'},
 cabin:{h:8.3,a:.55,e:.37,p:V(0,2.70,0),c:'二级木屋｜4 × 3 格・3.80 × 2.80 × 5.80 m・1.00 × 2.10 m 主门'},
 section:{h:7.8,a:.61,e:.63,p:V(0,2.10,0),c:'二级木屋剖开｜沿橙线：进门、回转楼梯、二层、2.20 × 0.90 m 内凹露台'}
};
const points=D.models.cabin.route.map(p=>V(...p)), rDistances=[0];for(let i=1;i<points.length;i++)rDistances.push(rDistances[i-1]+points[i].distanceTo(points[i-1]));
scene.updateMatrixWorld(true);
const solidCabin=models.cabin.children.filter(o=>o.isMesh), rayFeet=new T.Raycaster(), down=V(0,-1,0), tmp=V(0,0,0);
const line=new T.Line(new T.BufferGeometry().setFromPoints(points.map(p=>p.clone().add(V(0,.068,0)))),new T.LineBasicMaterial({color:0xffba58,depthTest:false,transparent:true,opacity:.9}));line.renderOrder=20;scene.add(line);
let m='cabin',a,e,target,z,drag,T0=null,finished=false;
function mode(k,normal=true){
 m=k;let d=C[k];a=d.a;e=d.e;target=d.p.clone();z=d.h;models.shed.visible=k==='shed';models.cabin.visible=k!=='shed';line.visible=k==='section';
 for(const o of models.cabin.children){const r=o.userData.role;o.visible=k!=='section'||!['roof','facade','window','upper-face','door','wall','upper-wall','posts','chime'].includes(r);}
 if(normal){T0=null;finished=false;
  marker.rotation.set(0,0,0);
  if(k==='shed'){marker.position.set(.898,.187,0);marker.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,-1),V(-1,0,0),V(0,1,0)));}
  else marker.position.set(k==='cabin'?-2.34:.877,k==='cabin'?0:2.62,k==='cabin'?1.0:.89);
 }
 document.getElementById('caption').textContent=d.c;for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===k);
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>mode(b.dataset.mode);
document.querySelector('#walk').onclick=()=>{mode('section');T0=performance.now();marker.position.copy(points[0]);};
const can=renderer.domElement;
can.onpointerdown=p=>{drag=[p.clientX,p.clientY,a,e];can.setPointerCapture(p.pointerId);};can.onpointerup=can.onpointercancel=()=>drag=null;
can.onpointermove=p=>{if(drag){a=drag[2]+(drag[0]-p.clientX)*.007;e=Math.min(1.45,Math.max(.06,drag[3]+(p.clientY-drag[1])*.007));}};
can.onwheel=p=>{p.preventDefault();z=Math.max(2.3,Math.min(17,z*Math.exp(p.deltaY*.0009)));};
let sz=[];function draw(t){
 const w=innerWidth,h=innerHeight;if(w!==sz[0]||h!==sz[1]){sz=[w,h];renderer.setSize(w,h);}
 const aspect=w/h;cam.left=-z*.5*Math.max(aspect,1);cam.right=-cam.left;cam.top=z*.5*Math.max(1,1/aspect);cam.bottom=-cam.top;cam.updateProjectionMatrix();
 cam.position.copy(target).add(V(15*Math.sin(a)*Math.cos(e),15*Math.sin(e),15*Math.cos(a)*Math.cos(e)));cam.lookAt(target);
 if(T0!=null){const d=Math.min(rDistances.at(-1),(t-T0)*.00145);let i=1;while(i<rDistances.length-1&&rDistances[i]<d)i++;marker.position.copy(points[i-1]).lerp(points[i],Math.max(0,(d-rDistances[i-1])/(rDistances[i]-rDistances[i-1])));rayFeet.set(tmp.copy(marker.position).addScaledVector(down,-.185),down);rayFeet.far=.42;
 const at=rayFeet.intersectObjects([...solidCabin,ground],false)[0];if(at)marker.position.y=at.point.y;
 marker.rotation.set(0,Math.atan2(points[i].x-points[i-1].x,points[i].z-points[i-1].z),0);if(d>=rDistances.at(-1)){T0=null;finished=true;}}
 renderer.render(scene,cam);requestAnimationFrame(draw);
}
window.G01ShelterRoute={models,ground,marker,mode,state:()=>({mode:m,playing:T0!=null,finished})};mode('cabin');requestAnimationFrame(draw);
})();
