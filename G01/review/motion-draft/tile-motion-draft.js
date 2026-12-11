function makeTileAnimations(THREE, position, quaternion) {
  const frameCount = 90;
  const times = [];
  const gentlePosition = [];
  const gentleRotation = [];
  const damagedPosition = [];
  const damagedRotation = [];
  const sinkPosition = [];
  const sinkRotation = [];
  const base = quaternion.clone();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  function rotation(out, x, z) {
    q.setFromEuler(euler.set(x, 0, z));
    const v = base.clone().multiply(q);
    out.push(v.x, v.y, v.z, v.w);
  }
  for (let i = 0; i <= frameCount; i++) {
    const t = i / 30;
    const phase = 2 * Math.PI * i / frameCount;
    times.push(t);
    gentlePosition.push(position.x, position.y + .016 * Math.sin(phase), position.z);
    rotation(gentleRotation, .012 * Math.sin(phase), .009 * Math.sin(phase + .4));
    damagedPosition.push(position.x, position.y + .012 * Math.sin(phase) + .003 * Math.sin(phase * 9), position.z);
    rotation(damagedRotation, .018 * Math.sin(phase) + .008 * Math.sin(phase * 7), .012 * Math.sin(phase + .4) + .006 * Math.sin(phase * 11));
    const u = Math.min(t / 1.8, 1);
    const fall = u * u * (3 - 2 * u);
    sinkPosition.push(position.x, position.y - 1.2 * fall, position.z);
    rotation(sinkRotation, .18 * fall, -.11 * fall);
  }
  function clip(name, p, q) {
    return new THREE.AnimationClip(name, 3, [
      new THREE.VectorKeyframeTrack('.position', times, p),
      new THREE.QuaternionKeyframeTrack('.quaternion', times, q)
    ]);
  }
  return {
    normal: clip('Tile_Wave', gentlePosition, gentleRotation),
    damaged: clip('Tile_Damaged', damagedPosition, damagedRotation),
    sink: clip('Tile_Sink', sinkPosition, sinkRotation)
  };
}
if (typeof module !== 'undefined') module.exports = { makeTileAnimations };
