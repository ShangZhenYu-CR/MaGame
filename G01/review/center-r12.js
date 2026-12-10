'use strict';
(()=>{
const T=THREE,D=window.G01RitualR12,host=document.querySelector('#stage'),note=document.querySelector('#reading');
const renderer=new T.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;host.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x172a36);
scene.add(new T.HemisphereLight(0xe0f4ff,0x7f8885,1));const sun=new T.DirectionalLight(0xffeed5,.9);sun.position.set(4,7,5);scene.add(sun);
const cam=new T.PerspectiveCamera(39,1,.01,100),center=new T.Vector3();
const groups={spring:G01BatchMakeR3(T,'spring',D),treasure:G01BatchMakeR3(T,'treasure',D)};Object.values(groups).forEach(g=>{g.traverse(o=>{if(o.isMesh&&o.name.startsWith('Artifact / true conch aperture'))o.material.side=T.DoubleSide;});scene.add(g);});
const cells=[];
for(let z=-1;z<=1;z++)for(let x=-1;x<=1;x++){
 const m=new T.Mesh(new T.BoxGeometry(.978,.085,.978),new T.MeshStandardMaterial({color:0x5d6453,roughness:.89}));
 m.position.set(x,-.045,z);scene.add(m);cells.push({x,z,mesh:m});
}
const outline=new T.GridHelper(3,3,0x92a7aa,0x81939a);outline.position.y=.0015;scene.add(outline);
const marker=new T.Group();const m=new T.MeshStandardMaterial({color:0xfab763,roughness:.8});
function c(ra,rb,h,x,y,z=0){const k=new T.Mesh(new T.CylinderGeometry(ra,rb,h,12),m);k.position.set(x,y,z);marker.add(k);}
c(.165,.124,.47,0,1.13);c(.061,.057,.47,-.232,1.13);c(.061,.057,.47,.232,1.13);c(.070,.056,.71,-.105,.378);c(.070,.056,.71,.105,.378);
const head=new T.Mesh(new T.SphereGeometry(.137,16,12),m);head.position.y=1.663;marker.add(head);
const feet=new T.Mesh(new T.BoxGeometry(.375,.064,.20),m);feet.position.y=.032;marker.add(feet);marker.position.set(-1.83,0,.22);scene.add(marker);
const preview=new T.Group();scene.add(preview);
const line=(pts,col,thick,opacity)=>new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.max(16,pts.length*2),thick,8,false),new T.MeshBasicMaterial({color:col,transparent:opacity<1,opacity,depthWrite:opacity>=1}));
const springFX=new T.Group(),altarFX=new T.Group();preview.add(springFX,altarFX);
for(let j=0;j<4;j++){const ang=j*Math.PI/2,pts=[];for(let i=0;i<=24;i++){const t=i/24,d=1.31-.50*t;pts.push(new T.Vector3(Math.cos(ang)*d,.484-.128*t*t,Math.sin(ang)*d));}
 springFX.add(line(pts,0x9af1ff,.015,.66));}
for(let j=0;j<3;j++){const pts=[];for(let i=0;i<=70;i++){const t=i/70,a=(j*2.1)+t*Math.PI*2.65,r=.84-.38*t;pts.push(new T.Vector3(Math.cos(a)*r,.945+t*1.02,Math.sin(a)*r));}altarFX.add(line(pts,0x56c7e5,.016,.57));}
for(let k=0;k<14;k++){const a=k*2*Math.PI/14;const o=new T.Mesh(new T.OctahedronGeometry(.042),new T.MeshBasicMaterial({color:0xf8c867}));o.position.set(.816*Math.cos(a),2.17,.816*Math.sin(a));altarFX.add(o);}
let current='spring',view='shape',matched=true,az=.45,polar=1.06,dist=6.3,drag=null,dirty=true;
function update(){
 for(const [id,g] of Object.entries(groups)){g.visible=id===current&&view!=='grid';g.getObjectByName('Rotation pivot · optic').rotation.y=0;}
 springFX.visible=view==='fx'&&current==='spring';altarFX.visible=view==='fx'&&current==='treasure';marker.visible=view!=='grid';
 for(const a of cells){const special=!a.x&&!a.z;a.mesh.material.color.set(special?(matched?(current==='spring'?0x41aab3:0xc49b53):0x654954):0x5d6453);}
 for(const b of document.querySelectorAll('[data-asset]'))b.setAttribute('aria-pressed',b.dataset.asset===current);
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===view);
 const name=current==='spring'?'灵泉泉眼':'远古祭坛';
 note.textContent=matched?'中心格：'+name+'，周围为 8 格普通陆地（规则示意）':'中心格换为普通陆地：不符合 '+name+' 的规则示意';
 if(view==='fx')note.textContent+=' · 已开启独立演出预览';
 fit();
}
function fit(){az=view==='grid'?0:.45;polar=view==='grid'?.012:1.02;center.set(-.22,view==='grid'?0:current==='spring'?.86:1.30,0);const A=Math.max(.25,host.clientWidth/Math.max(1,host.clientHeight));dist=(view==='grid'?5.15:6.95)*Math.max(1,.99/A);dirty=true;}
document.querySelectorAll('[data-asset]').forEach(b=>b.onclick=()=>{current=b.dataset.asset;matched=true;update();});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;update();});
document.querySelector('#change').onclick=()=>{matched=!matched;update();};document.querySelector('#fit').onclick=fit;
const el=renderer.domElement;el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];};
el.onpointermove=e=>{if(!drag||view==='grid')return;az-=(e.clientX-drag[0])*.009;polar=Math.min(1.46,Math.max(.17,polar+(e.clientY-drag[1])*.006));drag=[e.clientX,e.clientY];dirty=true;};el.onpointerup=el.onpointercancel=()=>{drag=null;};
el.addEventListener('wheel',e=>{e.preventDefault();dist=Math.max(3,Math.min(24,dist*Math.exp(e.deltaY*.001)));dirty=true;},{passive:false});
new ResizeObserver(()=>{renderer.setSize(host.clientWidth,host.clientHeight,false);cam.aspect=host.clientWidth/host.clientHeight;cam.updateProjectionMatrix();fit();}).observe(host);
function render(t){
 if(view==='fx'){const n=groups[current].getObjectByName('Rotation pivot · optic');n.rotation.y=t*.00065;if(altarFX.visible)altarFX.rotation.y=t*.00072;dirty=true;}
 if(dirty){cam.position.set(center.x+dist*Math.sin(polar)*Math.sin(az),center.y+dist*Math.cos(polar),center.z+dist*Math.sin(polar)*Math.cos(az));cam.lookAt(center);renderer.render(scene,cam);dirty=false;}requestAnimationFrame(render);
}
window.G01CenterReview={state:()=>({current,view,matched,cellCount:cells.length,plain:cells.filter(x=>x.x||x.z).length,rot:groups[current].getObjectByName('Rotation pivot · optic').rotation.y,modelVisible:groups[current].visible,fx:springFX.visible||altarFX.visible})};update();requestAnimationFrame(render);
})();
