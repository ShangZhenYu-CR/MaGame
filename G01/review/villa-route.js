(()=>{
'use strict';
const T=THREE,D=window.G01VillaRoute;
window.G01VillaV12=D;
const model=G01ReviewVillaModel(T), scene=new T.Scene();
scene.background=new T.Color(0x354e52);
scene.add(model);
const light=new T.HemisphereLight(0xe9f8fb,0xb4a196,.76), sun=new T.DirectionalLight(0xffe3c3,.77);
sun.position.set(6,10,8);scene.add(light,sun);
const b=new T.Mesh(new T.BoxGeometry(8,.12,7),new T.MeshStandardMaterial({color:0x455d60}));b.position.y=-.067;scene.add(b);
const grid=new T.GridHelper(8,8,0xa4bdaf,0x688582);grid.position.set(0,-.004,0);scene.add(grid);
const renderer=new T.WebGLRenderer({antialias:true});renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));document.body.append(renderer.domElement);
const cam=new T.OrthographicCamera(-1,1,1,-1,.1,80);
const more={
 whole:[.70,.48,10.2,new T.Vector3(0,2.65,0),'占地 6 × 5 格｜外轮廓 5.80 × 4.80 × 6.80 m'],
 ground:[.83,.92,9.4,new T.Vector3(0,.48,0),'首层：双滑门净口 1.80 × 2.25 m；右侧及前侧连续敞廊。'],
 upper:[-.58,.48,10.0,new T.Vector3(-.32,2.45,-.45),'楼梯：踏深 0.235 m｜转台 0.93 m｜首跑踏高 0.169 m｜二层踏高 0.142 m。'],
 roof:[.40,.92,9.4,new T.Vector3(0,5.50,0),'屋顶观景台：平台标高 5.60 m，栏杆 1.20 m。']
};
let mode='whole',az,el,zoom,c,started=0,routeShow=false,drag;
const runner=new T.Group(), bronze=new T.MeshStandardMaterial({color:0xe8a951}),shade=new T.MeshStandardMaterial({color:0xe1a048});
const add=(g,x,y,z,m)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);runner.add(o);};
add(new T.SphereGeometry(.126,16,12),0,1.674,0,bronze);
add(new T.CylinderGeometry(.17,.128,.61,16),0,1.24,0,bronze);
for(const s of [-1,1]){
 add(new T.CylinderGeometry(.058,.054,.59,12),s*.19,1.19,0,shade);
 add(new T.CylinderGeometry(.079,.062,.88,12),s*.083,.49,0,bronze);
 add(new T.BoxGeometry(.132,.078,.228),s*.083,.039,.029,shade);
}
scene.add(runner);runner.visible=false;
const r=(x,y,z)=>[x,y,z], foot=[[2.35,0,-1.93],[2.35,0,1.90],[0,0,1.90],[0,0,1.00],[-2.11,0,.97]], bed=[[-.32,3.05,.99],[-.32,3.05,-.65],[.36,3.05,-.65],[-.32,3.05,-.65],[-.32,3.05,.99]], end=[[-1.04,5.60,1.10],[.38,5.60,1.17],[.43,5.60,1.95]];
const path=[...foot,...D.routes[0].slice(1),...bed,...D.routes[1],...end], pts=path.map(p=>new T.Vector3(...p)), distances=[0];
for(let i=1;i<pts.length;i++)distances.push(distances[i-1]+pts[i].distanceTo(pts[i-1]));
const routeLine=new T.Line(new T.BufferGeometry().setFromPoints(pts.map(p=>p.clone().add(new T.Vector3(0,.10,0)))),new T.LineBasicMaterial({color:0xf4bd65,depthTest:false,transparent:true,opacity:.9}));routeLine.renderOrder=20;scene.add(routeLine);
function view(k){ mode=k;[az,el,zoom,c]=more[k];document.querySelector('#reading').textContent=more[k][4];document.querySelectorAll('[data-view]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.view===k));for(const o of model.children){const top=o.geometry.boundingBox??(o.geometry.computeBoundingBox(),o.geometry.boundingBox);let n=o.name;o.visible=k==='whole'||(k==='ground'?o.position.y+top.min.y<2.89&&!/roof|upper|^L2 |^Bedroom|^Terrace|^Stargazing/i.test(n):k==='upper'?!/roof|^Terrace|^Stargazing|^Observatory|^Telescope|^Bedroom roof/i.test(n):true);}runner.visible=routeShow;routeLine.visible=routeShow;const cut=k==='ground'?pts.slice(0,foot.length):k==='upper'?pts.slice(foot.length-1,-end.length):k==='roof'?pts.slice(-end.length-1):pts;routeLine.geometry.dispose();routeLine.geometry=new T.BufferGeometry().setFromPoints(cut.map(p=>p.clone().add(new T.Vector3(0,.09,0))));routeLine.geometry.computeBoundingSphere();}
document.querySelectorAll('[data-view]').forEach(e=>e.onclick=()=>{routeShow=e.dataset.view!=='whole';started=0;runner.position.set(...(e.dataset.view==='roof'?end[0]:e.dataset.view==='upper'?[0,3.05,1.0]:foot[1]));view(e.dataset.view);});
document.querySelector('#play').onclick=()=>{routeShow=true;view('ground');started=performance.now();};
renderer.domElement.onpointerdown=e=>{drag=[e.clientX,e.clientY,az,el];renderer.domElement.setPointerCapture(e.pointerId);};
renderer.domElement.onpointerup=renderer.domElement.onpointercancel=()=>drag=null;
renderer.domElement.onpointermove=e=>{if(drag){az=drag[2]-(e.clientX-drag[0])*.007;el=Math.max(.07,Math.min(1.52,drag[3]+(e.clientY-drag[1])*.008));}};
renderer.domElement.onwheel=e=>{e.preventDefault();zoom=Math.max(3,Math.min(20,zoom*Math.exp(e.deltaY*.001)));};
let W=0,H=0;function draw(t){
 if(W!==innerWidth||H!==innerHeight){W=innerWidth;H=innerHeight;renderer.setSize(W,H);}
 const a=W/H;cam.left=-zoom/2*Math.max(a,1);cam.right=-cam.left;cam.top=zoom/2*Math.max(1,1/a);cam.bottom=-cam.top;cam.updateProjectionMatrix();
 cam.position.set(c.x+14*Math.sin(az)*Math.cos(el),c.y+14*Math.sin(el),c.z+14*Math.cos(az)*Math.cos(el));cam.lookAt(c);
 if(started){
   const d=Math.min((t-started)*.00185,distances.at(-1));let i=1;while(i<distances.length-1&&distances[i]<d)i++;
   const q=pts[i],p=pts[i-1];runner.position.lerpVectors(p,q,Math.max(0,(d-distances[i-1])/(distances[i]-distances[i-1])));
   runner.rotation.y=Math.atan2(q.x-p.x,q.z-p.z);
   if(runner.position.y>2.9&&mode==='ground')view('upper');
   if(runner.position.y>5.5&&mode!=='roof')view('roof');
   if(d>=distances.at(-1))started=0;
 }
 renderer.render(scene,cam);requestAnimationFrame(draw);
}
window.routeReview={scene,model,path,runner,state:()=>({mode,routeShow,playing:!!started}),view};view('whole');requestAnimationFrame(draw);
})();
