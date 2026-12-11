const scene = new THREE.Scene();
scene.background = new THREE.Color(0x294650);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .1, 100);
camera.position.set(3.3, 3.4, 4.8);
camera.lookAt(0, .2, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd8f5ff, 0x39576a, 1.25));
const sun = new THREE.DirectionalLight(0xffefd2, 1.25);
sun.position.set(-3, 5, 4);
sun.castShadow = true;
scene.add(sun);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: 0x288eaa, roughness: .32, metalness: .08 }));
sea.rotation.x = -Math.PI / 2;
sea.position.y = .12;
sea.receiveShadow = true;
scene.add(sea);
const tile = new THREE.Group();
tile.position.set(0, .22, 0);
const sand = new THREE.Mesh(new THREE.BoxGeometry(1.64, .22, 1.64), new THREE.MeshStandardMaterial({ color: 0xf4dca1, roughness: .93 }));
sand.castShadow = true;
sand.receiveShadow = true;
tile.add(sand);
const shell = new THREE.Mesh(new THREE.SphereGeometry(.11, 7, 6), new THREE.MeshStandardMaterial({ color: 0xf3b5a4, roughness: .8 }));
shell.scale.set(1.2, .5, 1);
shell.position.set(.35, .14, .25);
tile.add(shell);
const cracks = new THREE.Group();
for (const points of [ [[-.58,.113,-.55],[-.32,.114,-.28],[-.4,.115,-.06],[-.13,.115,.13],[-.1,.115,.42]], [[-.32,.114,-.28],[-.02,.115,-.32],[.13,.115,-.47]], [[-.13,.115,.13],[.15,.115,.19],[.3,.115,.41]], [[.15,.115,.19],[.31,.115,.04],[.55,.115,.12]] ]) {
 const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({color:0x69503c}));
 cracks.add(line);
}
tile.add(cracks);
scene.add(tile);
const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xd4f8ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const ring = new THREE.Mesh(new THREE.RingGeometry(.48,.53,48), ringMaterial);
ring.rotation.x = -Math.PI / 2;
ring.position.y = .135;
scene.add(ring);
const dropletMaterial = new THREE.MeshStandardMaterial({ color: 0xcaf5ff, transparent: true, opacity: 0 });
const droplets = new THREE.Group();
for (let i = 0; i < 12; i++) {
 const d = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), dropletMaterial);
 d.userData.angle = i * Math.PI / 6;
 droplets.add(d);
}
scene.add(droplets);
const packageGroup = new THREE.Group();
const wood = new THREE.MeshStandardMaterial({ color: 0x9b673a, roughness: .9 });
const band = new THREE.MeshStandardMaterial({ color: 0x5d462d, roughness: .9 });
const box = new THREE.Mesh(new THREE.BoxGeometry(.36,.32,.36),wood);
const strap1 = new THREE.Mesh(new THREE.BoxGeometry(.38,.34,.04),band);
const strap2 = new THREE.Mesh(new THREE.BoxGeometry(.04,.34,.38),band);
packageGroup.add(box,strap1,strap2);
packageGroup.position.set(0,.56,0);
scene.add(packageGroup);
const clips = makeTileAnimations(THREE, tile.position, tile.quaternion);
const mixer = new THREE.AnimationMixer(tile);
let mode = 'normal';
let clock = new THREE.Clock();
let elapsed = 0;
function play(next) {
 mode = next;
 elapsed = 0;
 mixer.stopAllAction();
 tile.position.set(0,.22,0);
 tile.quaternion.identity();
 const action = mixer.clipAction(clips[next]);
 action.reset();
 if (next === 'sink') { action.setLoop(THREE.LoopOnce,1); action.clampWhenFinished = true; }
 else action.setLoop(THREE.LoopRepeat, Infinity);
 action.play();
 cracks.visible = next === 'damaged' || next === 'sink';
 ringMaterial.opacity = 0;
 dropletMaterial.opacity = 0;
 packageGroup.visible = next === 'sink';
 packageGroup.scale.setScalar(1);
 packageGroup.position.y = .56;
 document.getElementById('status').textContent = ({normal:'循环：轻微浮动',damaged:'循环：裂纹与抖动',sink:'单次：下沉、水花和设施打包示意'})[next];
}
for (const button of document.querySelectorAll('button[data-action]')) button.addEventListener('click', () => play(button.dataset.action));
play('normal');
function render() {
 requestAnimationFrame(render);
 const dt = Math.min(clock.getDelta(), .05);
 elapsed += dt;
 mixer.update(dt);
 if (mode === 'sink') {
  const u = THREE.MathUtils.clamp((elapsed - .25) / 1.3,0,1);
  const bump = Math.sin(Math.PI * u);
  ring.scale.setScalar(.7 + u * 2.5);
  ringMaterial.opacity = .75 * (1 - u) * (u > 0 ? 1 : 0);
  dropletMaterial.opacity = .9 * bump;
  for (const d of droplets.children) {
   const r = .55 + .8 * u;
   d.position.set(Math.cos(d.userData.angle) * r, .15 + .55 * bump, Math.sin(d.userData.angle) * r);
  }
  const packing = THREE.MathUtils.clamp(elapsed / .65,0,1);
  packageGroup.scale.setScalar(1 - packing);
  packageGroup.position.y = .56 + .35 * packing;
  packageGroup.visible = packing < 1;
 }
 renderer.render(scene,camera);
}
render();
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight); });
