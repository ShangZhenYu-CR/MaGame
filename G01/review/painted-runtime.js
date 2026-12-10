(function () {
  'use strict';
  const models = window.G01PaintedData || {};
  function unpack(encoded, Type) {
    const raw = atob(encoded);
    const bytes = new Uint8Array(raw.length);
    for (let i=0; i<raw.length; i++) bytes[i]=raw.charCodeAt(i);
    return new Type(bytes.buffer);
  }
  function createModel(author, key) {
    const src = models[key];
    if (!src) return null;
    const tex = new THREE.TextureLoader().load(src.atlas);
    tex.encoding=THREE.sRGBEncoding; tex.flipY=true;
    tex.anisotropy=4;
    const parent=new THREE.Group();
    parent.name=key;
    parent.userData.asset=key;
    parent.userData.uvBaked=true;
    for (const role of Object.keys(src.data)) {
      const d=src.data[role];
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(unpack(d.p,Float32Array),3));
      g.setAttribute('normal',new THREE.BufferAttribute(unpack(d.n,Float32Array),3));
      g.setAttribute('uv',new THREE.BufferAttribute(unpack(d.uv,Float32Array),2));
      g.setIndex(new THREE.BufferAttribute(unpack(d.i,Uint16Array),1));
      g.computeBoundingBox(); g.computeBoundingSphere();
      const mat=role==='glass'
        ? new THREE.MeshPhongMaterial({color:0xbce9e9, map:tex, shininess:85, specular:0xc7edf0, transparent:true, opacity:.27, depthWrite:false, side:THREE.FrontSide})
        : new THREE.MeshStandardMaterial({color:role==='opaque'?0xe0dfda:0xdde5e5,map:tex,roughness:.81,metalness:.02,...(role==='glow'?{emissive:0x137478,emissiveIntensity:.21}:{})});
      const m=new THREE.Mesh(g,mat);
      m.name=key+' '+role;
      m.castShadow=role==='opaque'; m.receiveShadow=role!=='glass';
      if(role==='glass')m.renderOrder=5;
      parent.add(m);
    }
    const anchors={};
    for(const label of Object.keys(src.anchors)) {
      const node=new THREE.Object3D();
      node.name=label;
      node.position.fromArray(src.anchors[label]);
      parent.add(node);
      anchors[label.split(' | ')[0]]=node;
    }
    parent.userData.anchors=anchors;
    parent.userData.map=tex;
    return parent;
  }
  function mount(gameOpts) {
    const {purifierGroup,rodGroup,author,legacyPurifier,legacyRod,hand,stage,waterDisc,waterDrop,steamPuffs}=gameOpts;
    if(Object.keys(models).length!==8)throw new Error('G01 painted asset pack incomplete');
    const purifiers=Array.from({length:3},(_,i)=>createModel(author,'purifier'+(i+1)));
    const rods=Array.from({length:5},(_,i)=>createModel(author,'rod'+(i+1)));
    purifierGroup.add(...purifiers);
    rodGroup.position.set(0,0,0);
    hand.add(rodGroup);
    rodGroup.add(...rods);
    legacyPurifier.forEach(o=>o.visible=false);
    legacyRod.visible=false;
    const fillMat=new THREE.MeshPhongMaterial({color:0x8ad9df,shininess:72,specular:0xc0ffff,transparent:true,opacity:.58,depthWrite:false});
    const pFill=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,20,1),fillMat);
    pFill.name='Dynamic clean-water volume';
    pFill.renderOrder=4;
    purifierGroup.add(pFill);
    waterDisc.visible=false;
    const wakeQ=new THREE.Quaternion(), handQ=new THREE.Quaternion(), pivotQ=new THREE.Quaternion(), e=new THREE.Euler();
    const localFX=new THREE.Vector3(), lineTip=new THREE.Vector3();
    let curP=-1, curR=-1, previewP=0, previewR=0;
    function setVisible(p,r) {
      const pp=previewP||Math.max(1,Math.min(3,Number(p)||1));
      const rr=previewR||Math.max(1,Math.min(5,(Number(r)||0)+1));
      if(pp!==curP){curP=pp;purifiers.forEach((o,i)=>o.visible=i+1===pp);}
      if(rr!==curR){curR=rr;rods.forEach((o,i)=>o.visible=i+1===rr);}
    }
    function stepFX(ratio, elapsed) {
      const p=purifiers[curP-1], g=p.userData.anchors;
      // Tier 1 manual catch jar, tier 3 clear reservoir. The opaque steam cabinet
      // has a vent and outlet but no fabricated exterior fill level.
      let base=curP===1?.215:.395, travel=curP===1?.208:.68;
      const height=Math.max(.006,ratio*travel);
      let radius=curP===1 ? .135 + Math.min(.010,height*.08):.142;
      pFill.visible=curP!==2;
      pFill.position.set(curP===1?.025:.186,base+height*.5,curP===1?0:.056);
      pFill.scale.set(radius,height,radius);
      const dropPhase=(elapsed*1.15)%1;
      let outlet=g['Drip emitter']||g['Draw water'];
      waterDrop.visible=curP===1&&dropPhase<.86;
      if(outlet&&waterDrop.visible){
        localFX.copy(outlet.position); localFX.y-=.005+dropPhase*dropPhase*.058;
        waterDrop.position.copy(localFX); waterDrop.scale.set(.33,.42,.33);
      }
      const vent=g['Steam FX'];
      for(const o of steamPuffs){
        o.mesh.visible=curP===2&&!!vent;
        if(!o.mesh.visible)continue;
        const t=(elapsed*.42+o.offset)%1;
        o.mesh.position.set(vent.position.x+Math.sin(t*5+o.offset*6)*.043,vent.position.y+t*.49,vent.position.z+Math.cos(t*4)*.035);
        o.mesh.scale.setScalar(.45+t*.83);o.mesh.material.opacity=Math.sin(t*Math.PI)*.33;
      }
    }
    function pose(swing, asleep) {
      rodGroup.visible=!asleep;
      // Anchor rides the actual skinned rig; only replace its orientation relative
      // to the deck, so arm pitch cannot double the existing cast pitch.
      hand.getWorldQuaternion(handQ).invert();stage.getWorldQuaternion(wakeQ);
      pivotQ.setFromEuler(e.set(.28+swing*.50,-.08,-.03,'YXZ'));
      rodGroup.quaternion.copy(handQ.multiply(wakeQ).multiply(pivotQ));
    }
    function tip(out) {
      const a=rods[curR-1].userData.anchors['Line attachment'];
      a.getWorldPosition(lineTip);return out.copy(lineTip);
    }
    function preview(p,r){previewP=p;previewR=r;}
    function snapshot(){return {purifier:curP,rod:curR,rodNode:rods[curR-1],purifierNode:purifiers[curP-1],textures:[...purifiers,...rods].map(o=>!!o.userData.map.image?.complete&&o.userData.map.image.naturalWidth>0)}}
    return {setVisible,stepFX,pose,tip,preview,snapshot};
  }
  window.G01PaintedRuntime={mount};
})();
