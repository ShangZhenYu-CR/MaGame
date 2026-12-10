(()=>{
"use strict";
const T=THREE,D=G01CoastalR6,V=(...a)=>new T.Vector3(...a);
const scene=new T.Scene();scene.background=new T.Color(0x2b444b);
scene.add(new T.HemisphereLight(0xe3f0fc,0xcbb594,.79));
const sun=new T.DirectionalLight(0xffe6be,.78);sun.position.set(5,9,5);scene.add(sun);
const netGroup=new T.Group(),farmGroup=new T.Group();scene.add(netGroup,farmGroup);
const G=Object.fromEntries(Object.keys(D.models).map(k=>[k,G01BatchMakeR3(T,k,D)]));
netGroup.add(G.salvageNet);farmGroup.add(G.planter,G.seed,G.grow,G.ripe);
function plate(group,x,y,z,w,h,d,color,alpha=1){
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,roughness:.84}));
 m.position.set(x,y,z);group.add(m);return m;
}
for(const x of [-.5,.5]){
 plate(netGroup,x,-.07,-.5,.984,.14,.984,0x637267);
 plate(netGroup,x,-.07,-1.5,.984,.14,.984,0x596a5d);
 for(let z=.5;z<2;z++)plate(netGroup,x,-.167,z,.985,.044,.985,0x68a4b3,.37);
}
const block=plate(netGroup,.5,-.069,.50,.987,.144,.987,0xaa7057,.85);block.renderOrder=8;block.visible=false;

function label(group,text,x,z,h=.15,w=1.82){
 const c=document.createElement('canvas');c.width=820;c.height=126;const n=c.getContext('2d');n.fillStyle='#162d33';n.fillRect(1,1,818,124);n.font='600 44px system-ui,sans-serif';n.textAlign='center';n.textBaseline='middle';n.fillStyle='#e8e3cb';n.fillText(text,410,63);
 const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const m=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false,transparent:true}));m.scale.set(w,w*.152,1);m.position.set(x,h,z);m.renderOrder=16;group.add(m);
}
plate(netGroup,-1.55,-.055,-.56,.58,.11,.58,0x617b78);
label(netGroup,'陆上 2×1 格',1.39,-1.63,.10,1.22);label(netGroup,'+Z 海向 · 网兜 1.20 m',0,1.83,-.08);
for(const [i,[key,n]] of Object.entries([['planter','裸箱 0.30 m'],['seed','幼苗 0.15 m'],['grow','生长 0.45 m'],['ripe','成熟 0.75 m']])){
 const x=(Number(i)-1.5)*1.51;G[key].position.x=x;
 plate(farmGroup,x,-.03,0,1.32,.059,1.55,0x526d67);
 label(farmGroup,n,x,.89,.09,1.35);
}
plate(farmGroup,-3.26,-.055,-.16,.57,.11,.57,0x617b78);
const marker=new T.Group(),mat=new T.MeshStandardMaterial({color:0xdab371});
function part(g,x,y,z){const m=new T.Mesh(g,mat);m.position.set(x,y,z);marker.add(m);}
part(new T.SphereGeometry(.122,14,10),0,1.678,0);
part(new T.CylinderGeometry(.15,.126,.60,16),0,1.231,0);
for(const s of [-1,1]){
 part(new T.CylinderGeometry(.053,.048,.54,10),s*.181,1.19,0);
 part(new T.CylinderGeometry(.073,.063,.847,12),s*.078,.481,0);
 part(new T.BoxGeometry(.132,.055,.222),s*.078,.0275,.019);
}
scene.add(marker);
const renderer=new T.WebGLRenderer({antialias:true});renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));document.body.append(renderer.domElement);
const cam=new T.OrthographicCamera(-1,1,1,-1,.08,75),panel=document.getElementById('status'),metric=document.getElementById('scale');
let mode='net',a,el,r,pos,blocked=false,drag;
function assess(){return !blocked;}
function view(k){
 mode=k;const farm=k==='farm';netGroup.visible=!farm;farmGroup.visible=farm;marker.position.set(farm?-3.26:-1.55,0,farm?-.16:-.56);
 pos=farm?V(-.30,.48,.02):V(-.31,.45,.22);
 a=farm?.12:.56;el=farm?.39:.55;r=farm?5:4.45;
 document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.mode===k));
 document.getElementById('block').hidden=farm;
 for(const o of G.salvageNet.children)o.visible=k!=='base'||o.userData.role==='land';
 update();
}
function update(){
 block.visible=blocked;const b=document.getElementById('block');b.setAttribute('aria-pressed',blocked);
 b.textContent=blocked?'清空外侧海格':'挡住外侧一格';
 panel.textContent=mode==='farm'?'木箱壁厚 0.05 m｜土面 0.275 m｜成熟总高 1.025 m':mode==='base'?'陆上 1.85 × 0.90 × 1.20 m｜柱距 1.65 m｜绞盘轴高 0.90 m':assess()?'可放置示意：沿岸两格完整，外侧 +Z 两格为开阔海域':'拒绝放置示意：+Z 外侧两格中有一格被挡，网兜保持位置供审片';
 metric.textContent=mode==='farm'?'作物高度由土面量，非整箱高度':'+Z 海向｜陆上尺寸与网兜伸出分别测量';
 panel.style.color=blocked&&mode!=='farm'?'#eeab8a':'#f0c98c';
}
for(const x of document.querySelectorAll('[data-mode]'))x.onclick=()=>view(x.dataset.mode);
document.getElementById('block').onclick=()=>{blocked=!blocked;update();};
const can=renderer.domElement;can.onpointerdown=e=>{drag=[e.clientX,e.clientY,a,el];can.setPointerCapture(e.pointerId);};can.onpointerup=can.onpointercancel=()=>drag=null;
can.onpointermove=e=>{if(drag){a=drag[2]+(drag[0]-e.clientX)*.007;el=Math.min(1.51,Math.max(.07,drag[3]+(e.clientY-drag[1])*.008));}};
can.onwheel=e=>{e.preventDefault();r=Math.min(11,Math.max(2.8,r*Math.exp(e.deltaY*.0009)));};
let w=0,h=0;function draw(){
 if(w!==innerWidth||h!==innerHeight){w=innerWidth;h=innerHeight;renderer.setSize(w,h);}
 const aspect=w/h;cam.left=-r*.5*Math.max(1,aspect);cam.right=-cam.left;cam.top=r*.5*Math.max(1,1/aspect);cam.bottom=-cam.top;cam.updateProjectionMatrix();
 cam.position.copy(pos).add(V(14*Math.sin(a)*Math.cos(el),14*Math.sin(el),14*Math.cos(a)*Math.cos(el)));cam.lookAt(pos);renderer.render(scene,cam);requestAnimationFrame(draw);
}
window.G01CoastalReview={state:()=>({mode,blocked,allowed:assess(),netMeshCount:G.salvageNet.children.filter(o=>o.isMesh&&o.visible&&o.userData.role==='net').length}),models:G};
view('net');requestAnimationFrame(draw);
})();
