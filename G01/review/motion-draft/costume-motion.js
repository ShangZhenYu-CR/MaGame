const costumeSelect = document.getElementById('costume');
const actionSelect = document.getElementById('action');
const status = document.getElementById('status');
const playButton = document.getElementById('play');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202c30);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .01, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputEncoding = THREE.sRGBEncoding;
document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff,0x71817f,1.5));
const light = new THREE.DirectionalLight(0xffffff,1.1);
light.position.set(2,4,3);
scene.add(light);
const ground = new THREE.Mesh(new THREE.CircleGeometry(1.5,48),new THREE.MeshStandardMaterial({color:0x3d514d,roughness:1}));
ground.rotation.x=-Math.PI/2;
ground.position.y=-.004;
scene.add(ground);
const loader = new THREE.GLTFLoader();
const clock = new THREE.Clock();
let clips = [];
let labels = {};
let active = null;
let mixer = null;
let currentAction = null;
let partner = null;
let partnerMixer = null;
let propScene = null;
let propMixer = null;
let seating = null;
let partnerRequest = 0;
let playing = true;
let requestId = 0;
let azimuth = .4;
let elevation = .15;
let distance = 2.1;
let dragging = false;
let lastX = 0;
let lastY = 0;
const center = new THREE.Vector3(0,.52,0);
function updateCamera(){camera.position.set(center.x+distance*Math.sin(azimuth)*Math.cos(elevation),center.y+distance*Math.sin(elevation),center.z+distance*Math.cos(azimuth)*Math.cos(elevation));camera.lookAt(center);}
function startAction(){
 if(!active||!mixer||!clips.length)return;
 const partnerSerial=++partnerRequest;
 if(partner){scene.remove(partner.scene);partner=null;partnerMixer=null;}
 if(propScene){scene.remove(propScene);propScene=null;propMixer=null;}
 if(seating){scene.remove(seating);seating=null;}
 mixer.stopAllAction();
 const source=clips[Number(actionSelect.value)];
 const tracks=source.tracks.flatMap(track=>{
  const parsed=THREE.PropertyBinding.parseTrackName(track.name);
  if(parsed.propertyName==='morphTargetInfluences'){
   const mesh=active.scene.getObjectByName('CostumeMesh');
   if(!mesh || !mesh.morphTargetInfluences || mesh.morphTargetInfluences.length!==track.getValueSize())return [];
   const mapped=track.clone();
   mapped.name='CostumeMesh.morphTargetInfluences';
   return [mapped];
  }
  return THREE.PropertyBinding.findNode(active.scene,parsed.nodeName)?[track]:[];
 });
 if(!tracks.length){status.textContent='该动作没有匹配的骨骼轨道';return;}
 const clip=new THREE.AnimationClip(source.name,source.duration,tracks);
 currentAction=mixer.clipAction(clip);
 if(source.name==='Anim_CMN_Sea_Embark'){currentAction.setLoop(THREE.LoopOnce,1);currentAction.clampWhenFinished=true;}
 currentAction.reset().play();
 playing=true;
 playButton.textContent='暂停';
 status.textContent='已加载 '+tracks.length+' 条动作轨道；服装为初版权重';
 const match=source.name.match(/^(Anim_Duo_.*)_(MN|JL)$/);
 const propFiles={
  Anim_CMN_Turret_Load:'Adult-turret-load-interaction-draft-v2.glb',
  Anim_CMN_Sea_Embark:'Adult-embark-raft-draft-v1.glb',
  Anim_Duo_PullAshore:'Anim_Duo_PullAshore-export-test-v11.glb',
  Anim_Duo_Dinner:'Anim_Duo_Dinner-export-test-v10.glb',
  Anim_Duo_GoSleep:'Anim_Duo_GoSleep-export-test-v11.glb',
  Anim_Duo_TeaseSoup:'Anim_Duo_TeaseSoup-export-test-v16.glb',
  Anim_CMN_Act_EatDrink:'Anim_CMN_Act_EatDrink-export-test-v5.glb',
  Anim_CMN_Act_OpenChest:'Anim_CMN_OpenChest_Crit-export-test-v8.glb',
  Anim_JL_Baby_Cradle:'Anim_JL_Baby_Cradle-export-test-v2.glb',
  Anim_JL_Farm_Water:'Anim_JL_Farm_Water-export-test-v7.glb',
  Anim_JL_Farm_Harvest:'Harvest-props-draft-v1.glb',
  Anim_JL_Life_Cook:'Anim_JL_Life_Cook-export-test-v14.glb',
  Anim_JL_Life_Purifier:'Anim_JL_Life_Purifier-project-interaction-v18.glb',
  Anim_JL_Outfit_Glasses:'Anim_JL_Outfit_Glasses-export-test-v6.glb',
  Anim_JL_Outfit_Maid:'Anim_JL_Outfit_Maid-export-test-v4.glb',
  Anim_JL_Outfit_Nurse:'Anim_JL_Outfit_Nurse-export-test-v4.glb',
  Anim_JL_Outfit_Pirate:'Anim_JL_Outfit_Pirate-export-test-v2.glb',
  Anim_JL_Outfit_RobeMug:'Anim_JL_Outfit_RobeMug-export-test-v4.glb',
  Anim_MN_Combat_Bow:'Anim_MN_Combat_Bow-project-interaction-v19.glb',
  Anim_MN_Combat_Harpoon:'Anim_MN_Combat_Harpoon-project-interaction-v12.glb',
  Anim_MN_Cook_Chef:'Anim_MN_Cook_Chef-morph-export-test-v7.glb',
  Anim_MN_Craft_Build:'Anim_MN_Craft_Build-morph-export-test-v18.glb',
  Anim_MN_Outfit_Flex:'Anim_MN_Outfit_Flex-export-test-v8.glb',
  Anim_MN_Outfit_Wine:'Anim_MN_Outfit_Wine-export-test-v11.glb',
  Anim_MN_Story_Anchor:'Anim_MN_Story_Anchor-hook-v10.glb',
  Anim_MN_Fish_Cast:'Anim_MN_Fish_Cast-project-rod-test-v3.glb',
  Anim_MN_Fish_Wait:'Anim_MN_Fish_Wait-project-rod-test-v2.glb',
  Anim_MN_Fish_Pull:'Anim_MN_Fish_Pull-project-rod-test-v2.glb',
  Anim_MN_Fish_CritCatch:'Anim_MN_Fish_CritCatch-project-rod-props-test-v3.glb'
 };
 const propFile=propFiles[match?match[1]:source.name];
 if(propFile)loader.load(propFile,g=>{
  if(partnerSerial!==partnerRequest)return;
  g.scene.traverse(object=>{if(object.isSkinnedMesh||object.name==='PreviewGround')object.visible=false;});
  propScene=g.scene;
  scene.add(propScene);
  propMixer=new THREE.AnimationMixer(propScene);
  propMixer.clipAction(g.animations[0]).play();
  propMixer.setTime(currentAction.time);
 });
 if(match){
  if(match[1]==='Anim_Duo_Dinner'){
   seating=new THREE.Group();
   const wood=new THREE.MeshStandardMaterial({color:0x805a39,roughness:1});
   for(const x of [-.361,.361]){
    const seat=new THREE.Mesh(new THREE.BoxGeometry(.27,.025,.27),wood);
    seat.position.set(x,.245,0);
    seating.add(seat);
    for(const dx of [-.1,.1])for(const dz of [-.1,.1]){
     const leg=new THREE.Mesh(new THREE.BoxGeometry(.025,.24,.025),wood);
     leg.position.set(x+dx,.12,dz);
     seating.add(leg);
    }
   }
   scene.add(seating);
  }
  const otherRole=match[2]==='MN'?'JL':'MN';
  const otherClip=clips.find(item=>item.name===match[1]+'_'+otherRole);
  const partnerId=otherRole==='MN'?'manan-base':'6f5a8242-57f3-4375-ac69-d33e11f1998a';
  if(otherClip)loader.load('bound-costumes/'+partnerId+'.glb?foot=7',g=>{
   if(partnerSerial!==partnerRequest)return;
   partner=g;
   scene.add(g.scene);
   partnerMixer=new THREE.AnimationMixer(g.scene);
   const partnerTracks=otherClip.tracks.filter(track=>{
    const parsed=THREE.PropertyBinding.parseTrackName(track.name);
    return parsed.propertyName!=='morphTargetInfluences' && THREE.PropertyBinding.findNode(g.scene,parsed.nodeName);
   });
   partnerMixer.clipAction(new THREE.AnimationClip(otherClip.name,otherClip.duration,partnerTracks)).play();
   partnerMixer.setTime(currentAction.time);
   status.textContent=match[1]==='Anim_Duo_Dinner'?'双人动作已加载；凳子为检查用示意':'双人动作已加载；服装为初版权重';
  },undefined,()=>{if(partnerSerial===partnerRequest)status.textContent='双人动作的另一位角色加载失败';});
 }
}
function loadCostume(){
 const serial=++requestId;
 status.textContent='正在加载服装';
 loader.load('bound-costumes/'+costumeSelect.value+'.glb?foot=7',g=>{
  if(serial!==requestId)return;
  if(active){scene.remove(active.scene);if(mixer)mixer.stopAllAction();}
  active=g;
  scene.add(g.scene);
  mixer=new THREE.AnimationMixer(g.scene);
  mixer.addEventListener('finished',()=>{playing=false;playButton.textContent='重播';});
  startAction();
 },undefined,()=>{if(serial===requestId)status.textContent='服装加载失败';});
}
Promise.all([
 fetch('costume-motion-data.json').then(r=>r.json()),
 new Promise((resolve,reject)=>loader.load('Human-61-shared-clips-draft-v2.glb',resolve,undefined,reject))
]).then(([data,library])=>{
 labels=data.labels;
 [['PullAshore','拉上岸'],['RainShelter','共同避雨'],['Dinner','共进晚餐'],['GoSleep','一起睡觉'],['TeaseSoup','端汤互动'],['ListenBelly','听胎动']].forEach(([key,label])=>{
  labels['Anim_Duo_'+key+'_MN']=label+' · 马楠';
  labels['Anim_Duo_'+key+'_JL']=label+' · 蒋玲';
 });
 clips=library.animations;
 data.costumes.forEach(x=>costumeSelect.add(new Option(x.name,x.id)));
 clips.forEach((clip,i)=>actionSelect.add(new Option(labels[clip.name]||clip.name,i)));
 const base=data.costumes.findIndex(x=>x.id==='manan-base');
 if(base>=0)costumeSelect.selectedIndex=base;
 loadCostume();
}).catch(()=>{status.textContent='动作库加载失败';});
costumeSelect.addEventListener('change',loadCostume);
actionSelect.addEventListener('change',startAction);
playButton.addEventListener('click',()=>{if(!playing&&currentAction&&currentAction.time>=currentAction.getClip().duration){currentAction.reset().play();if(partnerMixer)partnerMixer.setTime(0);if(propMixer)propMixer.setTime(0);}playing=!playing;playButton.textContent=playing?'暂停':'播放';});
renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointerup',()=>{dragging=false;});
renderer.domElement.addEventListener('pointermove',e=>{if(!dragging)return;azimuth-=(e.clientX-lastX)*.008;elevation=Math.max(-1.3,Math.min(1.3,elevation+(e.clientY-lastY)*.008));lastX=e.clientX;lastY=e.clientY;updateCamera();});
renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();distance*=Math.exp(e.deltaY*.001);updateCamera();},{passive:false});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
updateCamera();
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(mixer&&playing){mixer.update(dt);if(partnerMixer)partnerMixer.update(dt);if(propMixer)propMixer.update(dt);}renderer.render(scene,camera);}
animate();
