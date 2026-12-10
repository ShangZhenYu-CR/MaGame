const models = [
 ['马楠','初始求生装','manan-base'],
 ['马楠','荒岛防风立领夹克','ee1cd448-a585-4a43-91ff-40a58764a8af'],
 ['马楠','海岛专业钓鱼佬套','53da28cf-42bd-42a0-adb9-dd2dc218906b'],
 ['马楠','防酸雨探险斗篷','7172a4eb-6e9c-4e29-9409-c872fa9006d5'],
 ['马楠','极地加厚防寒大衣','86523095-ebb5-4bb3-99fb-8f545525cea5'],
 ['马楠','炼体决武者劲装','928d9aec-a892-46d0-ae66-2403c22ec867'],
 ['马楠','海岛度假花衬衫','43b3900e-e9b3-45a7-957c-47b70c8f2ed7'],
 ['马楠','硬汉厨神围裙装','5b86cdec-ee0a-49bf-92ef-49ef7dc4d4e1'],
 ['马楠','深海海盗船长装','13d1b475-96e0-4201-91b7-173f8dde0ccc'],
 ['马楠','霸道岛主真丝睡袍','1d86506b-97d7-4632-a78b-729bec55218e'],
 ['马楠','海岛新郎礼服 · 中式','aed4447c-713f-41eb-8c83-257660553fb1'],
 ['马楠','海岛新郎礼服 · 白西装','0636e819-45ec-4fbe-89a5-3ca9c3183e6e'],
 ['马楠','仙龙御海道袍','307691d0-5955-459e-a357-13660f55c4f6'],
 ['马楠','海岛暗夜机能潮装','cb30511c-16c0-4bfa-83a1-e85eabca45d5'],
 ['马楠','星海龙王锦绣长袍','ee6786ba-5e76-431d-8ca9-1304578a9cf5'],
 ['蒋玲','素雅棉麻日常装','6f5a8242-57f3-4375-ac69-d33e11f1998a'],
 ['蒋玲','海风田园围裙装','010b9f17-c266-4645-af54-642e36cb30c2'],
 ['蒋玲','珊瑚采珠轻便装','0d33cb63-6321-441c-b867-9aff3806a1b4'],
 ['蒋玲','灵泉暖绒居家服','fbd83b6d-8027-421c-9ed2-8839239fd22c'],
 ['蒋玲','男友风宽大白衬衫','7a1dc8a0-974f-47a6-9076-02a5107b5c60'],
 ['蒋玲','热带海岛清凉比基尼','60ac0fd4-4e3b-4a6b-a5c4-24ce62e76997'],
 ['蒋玲','海岛女仆咖啡裙','93673680-7bd3-4938-9768-87c7973c81a5'],
 ['蒋玲','温柔海岛小护士装','cb9ef144-2e35-43f0-9e4a-86316f9a2a66'],
 ['蒋玲','元气网球百褶套','6526eaf7-63c1-4396-a8a1-2151cdf73d3a'],
 ['蒋玲','知性细框秘书套','15c93b2b-5fa4-4e93-9205-5019d84472d3'],
 ['蒋玲','月光真丝吊带睡裙','658e78ec-f0bd-4c50-992c-f206cd00a334'],
 ['蒋玲','潮汐轻纱人鱼礼服','5b61383d-e7de-40a5-8d87-ab580902ca9f'],
 ['蒋玲','暗红丝绒改良旗袍','97c73cbe-ccaf-430d-93b4-7471eb679e5c'],
 ['蒋玲','毛绒兔耳居家睡衣','b4243143-a2ae-4c3a-a6f1-cd203483d3b5'],
 ['蒋玲','深海女海盗船长装','fe573516-0818-48bb-9247-5160a2ef540b'],
 ['蒋玲','九尾灵狐海岛仙裙','bdc76a11-65a6-4872-8974-5f27c99c4825'],
 ['蒋玲','赤霞海岛嫁衣','e0a440c3-b5c2-40ff-9dd4-5c1d361bf3e9'],
 ['蒋玲','白金蕾丝海岛婚纱','jiangling-white-wedding'],
 ['蒋玲','孕期海岛裙','44e2a03b-ab63-4948-a640-4e55b7508713'],
 ['蒋玲','潮酷露肩运动套','b7db0d3d-6266-4854-b7e7-edad9a8e49fc'],
 ['蒋玲','甜酷绑带牛仔短装','996c04d6-8138-4537-9abe-26b2a5687325'],
 ['蒋玲','绯樱海岛温泉浴衣','88724559-66d3-40a4-a096-0700d4585995'],
 ['蒋玲','香槟真丝露肩睡袍','7bfc767c-b9ea-4ead-87c5-da72d65050ed'],
 ['蒋玲','流萤露背海岛裙','3d4bbd20-d5a1-41d7-8fb3-a6d1de928b4e'],
 ['蒋玲','黑天鹅蕾丝轻纱裙','f3871369-3bad-4368-a045-78a36a6a9d37'],
 ['蒋玲','星海鲛绡舞姬装','e0c1153c-ff5c-41cf-9895-277ed0f2a909']
];
const host = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
host.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#263f49');
scene.add(new THREE.HemisphereLight(0xffffff,0x657b88,1.3));
const light = new THREE.DirectionalLight(0xfff0d8,1.0);
light.position.set(3,6,4);
scene.add(light);
const camera = new THREE.PerspectiveCamera(35,1,.01,100);
camera.position.set(2.5,1.7,3.3);
const controls = new THREE.OrbitControls(camera,renderer.domElement);
controls.target.set(0,1,0);
controls.enableDamping = true;
const grid = new THREE.GridHelper(8,16,0x71909a,0x4b6670);
scene.add(grid);
const loader = new THREE.GLTFLoader();
let current, sequence = 0;
const list = document.getElementById('list');
for (const group of ['马楠','蒋玲']) {
 const title = document.createElement('h2');
 title.textContent = group;
 list.append(title);
 for (const model of models.filter(item => item[0] === group)) {
  const button = document.createElement('button');
  button.textContent = model[1];
  button.addEventListener('click', () => select(model,button));
  list.append(button);
 }
}
function select(model,button) {
 const id = ++sequence;
 document.querySelectorAll('aside button').forEach(item => item.classList.remove('active'));
 button.classList.add('active');
 document.getElementById('name').textContent = model[0]+' · '+model[1];
 document.getElementById('detail').textContent = '正在加载模型…';
 document.getElementById('error').textContent = '';
 loader.load('costumes/'+model[2]+'.glb', gltf => {
  if (id !== sequence) return;
  if (current) scene.remove(current);
  current = gltf.scene;
  const box = new THREE.Box3().setFromObject(current);
  const size = box.getSize(new THREE.Vector3());
  const factor = 1.8/size.y;
  current.scale.setScalar(factor);
  current.position.set(-(box.min.x+box.max.x)*factor/2,-box.min.y*factor,-(box.min.z+box.max.z)*factor/2);
  scene.add(current);
  let triangles = 0;
  current.traverse(o => {if(o.isMesh) triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count)/3;});
  document.getElementById('detail').textContent = '约 '+Math.round(triangles).toLocaleString()+' 个三角面 · 带纹理 · 静态模型，尚未绑定骨骼。画面按高度统一以便查看。';
 }, undefined, () => {if(id === sequence) document.getElementById('error').textContent = '模型加载失败，请刷新页面重试。';});
}
function resize() {camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);}
window.addEventListener('resize',resize);
resize();
select(models[0],list.querySelector('button'));
function render(){requestAnimationFrame(render);controls.update();renderer.render(scene,camera);}
render();
