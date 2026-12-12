/* G01 presentation only. Game rules, save schema and authoritative positions stay in index.html. */
(() => {
  'use strict';
  const T = window.THREE;
  const data = Object.create(null);
  const qs = new URLSearchParams(location.search);
  const enabled = !qs.has('legacyArt');
  const templates = new Map(), props = new WeakMap(), actors = new WeakMap(), assets = new Map();
  const BLUEPRINT = '20261212a';
  const groups={
 'manual-filter-r28':{purifier:'purifier1'}, 'steam-filter-r29':{steam:'purifier2'}, 'solar-filter-r30':{solar:'purifier3'},
 'campfire-r31':{camp:'grill1'}, 'tripod-grill-r32':{tripod:'grill2'}, 'batch-r3':{stove:'grill3',lighthouse:'lighthouse'},
 'fixtures-r5':{bench:'workbench',rain:'rain_collector'}, 'coastal-r6':{salvageNet:'net',ripe:'farm_box'},
 'forge-alchemy-r7':{alchemy:'alchemy'}, 'feeder-nest-r8':{feeder:'auto_feeder',nest:'pet_nest'},
 'warehouse-rack-r9':{warehouse:'warehouse',rack:'chest_rack'}, 'woodstore-signal-r10':{mast:'tower'},
 'shelters-r4':{shed:'shelter1',cabin:'shelter2'}, 'manor-r15':{manor:'shelter3'},
 'habitat-r13':{lagoon:'pool1',palace:'pool3'}, 'nursery-r14':{nest:'coralNest'},
 'ritual-r12':{spring:'spirit_pool',treasure:'treasure_altar'},
 'breakwater-r11':{timber:'fence1',stone:'fence2',alloy:'fence3'},
 'chests-r16':{drift:'chest'}, 'chests-r17':{gilt:'goldbox'}, 'encounters-r18':{bottle:'bottle',black:'darkbox'},
 'driftwood-tile-r36':{tile:'driftwood'}, 'soil-tile-r37':{tile:'soil'}, 'sand-tile-r38':{tile:'sand'},
 'blacksoil-tile-r39':{tile:'blacksoil'}, 'basalt-tile-r40':{tile:'volcano'},
 'salvage-r20':{wood:'salvageWood',stone:'salvageStone',iron:'salvageIron'},
 'carbon-rod-r33':{carbon:'rod3'},'mithril-rod-r34':{mithril:'rod4'},'dragon-rod-r35':{dragon:'rod5'}
};

  const binding = Object.create(null), scripts = new Map(), requestedProps = new WeakMap();
  const globals = {
    'manual-filter-r28':'G01FilterR28','steam-filter-r29':'G01SteamR29','solar-filter-r30':'G01_SOLAR_R30',
    'campfire-r31':'G01_CAMP_R31','tripod-grill-r32':'G01_TRIPOD_R32','batch-r3':'G01BatchR3',
    'fixtures-r5':'G01FixturesR5','coastal-r6':'G01CoastalR6','forge-alchemy-r7':'G01ForgeAlchemyR7',
    'feeder-nest-r8':'G01FeederNestR8','warehouse-rack-r9':'G01StorageR9','woodstore-signal-r10':'G01LandingR10',
    'shelters-r4':'G01SheltersR4','manor-r15':'G01ManorR15','habitat-r13':'G01HabitatR13','nursery-r14':'G01NurseryR14',
    'ritual-r12':'G01RitualR12','breakwater-r11':'G01BreakwaterR11','chests-r16':'G01ChestR16',
    'chests-r17':'G01ChestR17','encounters-r18':'G01EncounterR18','driftwood-tile-r36':'G01_DRIFT_R36',
    'soil-tile-r37':'G01_SOIL_R37','sand-tile-r38':'G01_SAND_R38','blacksoil-tile-r39':'G01_BLACKSOIL_R39',
    'basalt-tile-r40':'G01_BASALT_R40','salvage-r20':'G01SalvageR20','carbon-rod-r33':'G01_CARBON_R33',
    'mithril-rod-r34':'G01_MITHRIL_R34','dragon-rod-r35':'G01_DRAGON_R35'
  };
  Object.entries(groups).forEach(([file, entries])=>{
    for(const [key,id] of Object.entries(entries))binding[id]={file,key};
  });
  binding.cookPot={file:'tripod-grill-r32',key:'tripod'};
  binding.dinnerStool={file:'fixtures-r5',key:'bench'};
  function readProp(id) {
    if(data[id])return data[id];
    const ref=binding[id];
    if(!ref)return null;
    const source=window[globals[ref.file]], model=source && (source.models||source)[ref.key];
    if(!model?.parts || !source.palette)return null;
    const buffers=Object.create(null),meta={};
    for(const p of model.parts){
      if(id==='cookPot' && !/^(Cast pot |Pot rolled lip$)/i.test(p.n))continue;
      if(id==='dinnerStool' && !/^(Workbench foot|Table long mortise rail|Table transverse stretcher|Low central brace|Operation plate plank segment)/.test(p.n))continue;
      if(!source.palette[p.m] || !p.v?.length || !p.f?.length)continue;
      const tidal=id==='net' ? p.cast==='catch' ? 'cargo'
        : p.cast==='net' && !/^(Tension spar|Net corner collar|Support cable|Full rough hemp mouth rim)/.test(p.n)
          ? 'mesh' : null : null;
      const waterSide=id==='net' && (p.cast==='net'||p.cast==='catch');
      const alpha=source.palette[p.m][1]??1;
      const homeBottle=id==='tower' && ['Bottles / green-blue drifting-message flask 0',
        'Bottles / separate cork 0','Bottles / rolled message silhouette 0'].includes(p.n);
      const feederFish=id==='auto_feeder' && /^Feed \/ example (small fish|fork tail)$/.test(p.n);
      const cabinLeaf=id==='shelter2' && /^(Open main door plank |Door pull$)/.test(p.n);
      const waterKind=id==='purifier1' && p.n==='Jar / removable static water volume' ? 'jar'
        : id==='purifier3' && p.n==='Tank · separate freshwater volume' ? 'tank'
        : id==='purifier3' && p.n==='Waterline · thin lip' ? 'rim' : null;
      const key=(alpha<1?p.m+':'+p.n:p.m)+(feederFish?':feeder-fish':'')+(waterKind?':water-'+waterKind:'')+(cabinLeaf?':cabin-leaf':'')+(tidal?':tide-'+tidal:waterSide?':tide-fixed':homeBottle?':trade-home':'');
      const group=buffers[key]??={c:source.palette[p.m],v:[],i:[],double:false,tidal,waterSide,homeBottle,cabinLeaf,waterKind,feederFish,
        cropMaterial:id==='farm_box' && /^crop/.test(p.cast||'') ? p.m : null};
      const start=group.v.length/3;
      for(const v of p.v)group.v.push(...v);
      for(const f of p.f)for(let i=1;i<f.length-1;i++)group.i.push(start+f[0],start+f[i],start+f[i+1]);
      if(p.cast==='cropLeaf')group.double=true;
      if(/^rod[345]$/.test(id) && /butt grip/i.test(p.n))
        meta.grip=p.v.reduce((a,v)=>a.map((x,i)=>x+v[i]/p.v.length),[0,0,0]);
      if(/^rod[345]$/.test(id) && /composite blank|alloy blank|sculpted shaft/i.test(p.n)){
        const max=p.v.reduce((m,v)=>Math.max(m,v[2]),-Infinity), end=p.v.filter(v=>v[2]>=max-.008);
        if(end.length)meta.tip=end.reduce((a,v)=>a.map((x,i)=>x+v[i]/end.length),[0,0,0]);
      }
    }
    const parts=Object.values(buffers);
    return parts.length ? data[id]={parts,meta} : null;
  }
  function loadProp(id) {
    const ref=binding[id];
    if(!ref || !enabled) return Promise.resolve(null);
    if(window[globals[ref.file]])return Promise.resolve(readProp(id));
    if(!scripts.has(ref.file)){
      const loading=new Promise(resolve=>{
        const script=document.createElement('script');
        script.src='review/'+ref.file+'-data.js?v='+BLUEPRINT;
        script.onload=()=>resolve(true);
        script.onerror=()=>resolve(false);
        document.head.append(script);
      });
      scripts.set(ref.file,loading);
    }
    return scripts.get(ref.file).then(ok=>ok?readProp(id):null);
  }
  function template(id) {
    if (!enabled || !readProp(id)) return null;
    if (templates.has(id)) return templates.get(id);
    const g = new T.Group();
    for (const part of data[id].parts) {
      const [color, opacity = 1, emission = 0] = part.c;
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(part.v, 3));
      geometry.setIndex(part.i);
      geometry.computeVertexNormals();
      if(part.tidal){
        // Reference v3: z-only movement, two complementary morphs, ±35 mm.
        // Reuse the phase on the actual r6 geometry; all hard attachments stay fixed.
        const dz=new Float32Array(part.v.length);
        for(let i=1;i<part.v.length;i+=3){
          dz[i+1]=.035*(part.tidal==='cargo'?1:1-T.MathUtils.smoothstep(part.v[i],-.35,.056));
        }
        geometry.morphAttributes.position=[new T.BufferAttribute(dz,3)];
        geometry.morphTargetsRelative=true;
      }
      const material = new T.MeshStandardMaterial({
        morphTargets:!!part.tidal,
        color: new T.Color(color).convertSRGBToLinear(),
        roughness: opacity < 1 ? 0.32 : 0.84,
        emissive: emission ? new T.Color(color).convertSRGBToLinear() : 0, emissiveIntensity: emission,
        transparent: opacity < 1, opacity, depthWrite: opacity === 1,
        side: opacity < 1 || part.double ? T.DoubleSide : T.FrontSide
      });
      const mesh = new T.Mesh(geometry, material);
      mesh.castShadow = opacity === 1;
      mesh.receiveShadow = true;
      if(part.tidal)mesh.name='G01TidalNet:'+part.tidal;
      if(part.waterSide)mesh.userData.netWaterSide=true;
      if(part.homeBottle)mesh.userData.tradeHomeBottle=true;
      if(part.waterKind)mesh.name='G01PurifierWater:'+part.waterKind;
      if(part.feederFish){
        let pile=g.getObjectByName('G01FeederFish');
        if(!pile){pile=new T.Group();pile.name='G01FeederFish';pile.position.set(0,.418,.237);g.add(pile);}
        mesh.position.copy(pile.position).negate();pile.add(mesh);
      }else if(part.cabinLeaf){
        let hinge=g.getObjectByName('G01CabinDoor');
        if(!hinge){
          hinge=new T.Group();hinge.name='G01CabinDoor';hinge.position.set(1.446,0,.545);
          g.add(hinge);
        }
        mesh.position.copy(hinge.position).negate();hinge.add(mesh);
      }else if(part.cropMaterial){
        mesh.userData.cropMaterial=part.cropMaterial;
        let plants=g.getObjectByName('G01FarmCrop');
        if(!plants){
          plants=new T.Group();
          plants.name='G01FarmCrop';
          plants.position.y=.275; // authored root/soil seam
          g.add(plants);
        }
        mesh.position.y=-plants.position.y;
        plants.add(mesh);
      }else g.add(mesh);
    }
    g.userData.g01Model = id;
    templates.set(id, g);
    return g;
  }

  function prop(group, id, opts = {}) {
    if (!group || !enabled) return null;
    const previousRequest=requestedProps.get(group);
    if(binding[id] && !readProp(id)){
      if(previousRequest?.id===id)return null;
      const request={id}; requestedProps.set(group,request);
      loadProp(id).then(data=>{
        if(data && requestedProps.get(group)===request && group.parent)prop(group,id,opts);
      });
      return null;
    }
    requestedProps.set(group,{id});
    const last = props.get(group);
    if (last && last.id === id) {
      // Original game callbacks can turn old tiers/parts back on.
      last.hidden.forEach(o => { o.visible = false; });
      return last.mesh;
    }
    if (last) {
      group.remove(last.mesh);
      last.hidden.forEach(o => { o.visible = o.userData.g01OldVisible; delete o.userData.g01OldVisible; });
      props.delete(group);
    }
    // A cloned special building can contain the local model and hidden procedural parts.
    for (const o of [...group.children]) {
      if (o.userData.g01Model) group.remove(o);
      else if (Object.hasOwn(o.userData, 'g01OldVisible')) {
        o.visible = o.userData.g01OldVisible; delete o.userData.g01OldVisible;
      }
    }
    const base = template(id);
    if (!base) return null;
    const mesh = base.clone(true);
    mesh.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
    mesh.scale.set(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
    mesh.rotation.y = opts.yaw ?? 0;
    const hidden = group.children.filter(o => !(opts.keep || []).includes(o));
    hidden.forEach(o => { o.userData.g01OldVisible = o.visible; o.visible = false; });
    group.add(mesh);
    props.set(group, { id, hidden, mesh });
    if(id==='farm_box')applyFarmCrop(group,mesh);
    return mesh;
  }

  // Different crop phases share the approved r6 planter mesh. Tint only
  // the vegetation materials; cache immutable variants, not per-box clones.
  const cropPalette={
    wheat:null,
    vegetable:{plant0:0x649742,plant1:0x84a44b,plant2:0x426e3a,bud:0xd4774a},
    cotton:{plant0:0x72906e,plant1:0x849f70,plant2:0x4d6e52,bud:0xe1d5ba},
    herb:{plant0:0x549a7a,plant1:0x74ae87,plant2:0x357459,bud:0xa683d2},
    fruit:{plant0:0x578748,plant1:0x759d55,plant2:0x385c36,bud:0xb94d5c}
  };
  const cropMaterials=new WeakMap(), activeCrops=new Set();
  function cropMaterial(base,crop,part){
    const tint=cropPalette[crop]?.[part];
    if(tint==null)return base;
    let shades=cropMaterials.get(base);
    if(!shades){shades=new Map();cropMaterials.set(base,shades);}
    if(!shades.has(tint)){
      const material=base.clone();
      material.color.set(tint).convertSRGBToLinear();
      if(material.emissiveIntensity)material.emissive.copy(material.color);
      shades.set(tint,material);
    }
    return shades.get(tint);
  }
  function applyFarmCrop(group,mesh){
    const crop=group.userData.g01Crop || 'wheat';
    const plants=mesh?.getObjectByName('G01FarmCrop');
    const source=template('farm_box')?.getObjectByName('G01FarmCrop');
    if(!plants||!source)return;
    plants.userData.crop=crop;
    plants.children.forEach((part,i)=>{
      part.material=cropMaterial(source.children[i].material,crop,part.userData.cropMaterial);
    });
    if(group.userData.g01CropCue && performance.now()-group.userData.g01CropCue<1500){
      plants.scale.y=.30;
      activeCrops.add(group);
    }
  }
  function setFarmCrop(group,crop,changed=false){
    if(!enabled || !group || !Object.hasOwn(cropPalette,crop))return;
    group.userData.g01Crop=crop;
    group.userData.g01CropCue=changed ? performance.now() : 0;
    applyFarmCrop(group,props.get(group)?.mesh);
  }
  function tickFarmCrops(dt){
    for(const group of activeCrops){
      const plants=props.get(group)?.mesh.getObjectByName('G01FarmCrop');
      if(!group.parent || !plants || !group.userData.g01CropCue){
        if(plants)plants.scale.y=1;
        activeCrops.delete(group);
        continue;
      }
      plants.scale.y=Math.min(1,plants.scale.y+dt*1.32);
      if(plants.scale.y===1){activeCrops.delete(group);group.userData.g01CropCue=0;}
    }
  }
  const P = 'review/motion-draft/';
  const bound = P + 'bound-costumes/';
  const BASE = { manan: 'manan-base', jiangling: '6f5a8242-57f3-4375-ac69-d33e11f1998a' };
  const outfits = {
    manan: {
      jacket:'ee1cd448-a585-4a43-91ff-40a58764a8af', cloak:'7172a4eb-6e9c-4e29-9409-c872fa9006d5', polar:'86523095-ebb5-4bb3-99fb-8f545525cea5',
      warrior:'928d9aec-a892-46d0-ae66-2403c22ec867', fisher:'53da28cf-42bd-42a0-adb9-dd2dc218906b', captain:'13d1b475-96e0-4201-91b7-173f8dde0ccc',
      chef:'5b86cdec-ee0a-49bf-92ef-49ef7dc4d4e1', techwear:'cb30511c-16c0-4bfa-83a1-e85eabca45d5', hawaiian:'43b3900e-e9b3-45a7-957c-47b70c8f2ed7',
      nightrobe:'ee6786ba-5e76-431d-8ca9-1304578a9cf5', dao:'307691d0-5955-459e-a357-13660f55c4f6', robe:'1d86506b-97d7-4632-a78b-729bec55218e',
      groom:'0636e819-45ec-4fbe-89a5-3ca9c3183e6e', groomTraditional:'aed4447c-713f-41eb-8c83-257660553fb1'
    },
    jiangling: {
      apron:'010b9f17-c266-4645-af54-642e36cb30c2', coral:'0d33cb63-6321-441c-b867-9aff3806a1b4', secretary:'15c93b2b-5fa4-4e93-9205-5019d84472d3',
      firefly:'3d4bbd20-d5a1-41d7-8fb3-a6d1de928b4e', tide:'5b61383d-e7de-40a5-8d87-ab580902ca9f', bikini:'60ac0fd4-4e3b-4a6b-a5c4-24ce62e76997',
      tennis:'6526eaf7-63c1-4396-a8a1-2151cdf73d3a', silk:'658e78ec-f0bd-4c50-992c-f206cd00a334', shirt:'7a1dc8a0-974f-47a6-9076-02a5107b5c60',
      champagne:'7bfc767c-b9ea-4ead-87c5-da72d65050ed', onsen:'88724559-66d3-40a4-a096-0700d4585995', maid:'93673680-7bd3-4938-9768-87c7973c81a5',
      qipao:'97c73cbe-ccaf-430d-93b4-7471eb679e5c', denim:'996c04d6-8138-4537-9abe-26b2a5687325', rabbit:'b4243143-a2ae-4c3a-a6f1-cd203483d3b5',
      sport:'b7db0d3d-6266-4854-b7e7-edad9a8e49fc', fox:'bdc76a11-65a6-4872-8974-5f27c99c4825', nurse:'cb9ef144-2e35-43f0-9e4a-86316f9a2a66',
      dancer:'e0c1153c-ff5c-41cf-9895-277ed0f2a909', swan:'f3871369-3bad-4368-a045-78a36a6a9d37', warm:'fbd83b6d-8027-421c-9ed2-8839239fd22c',
      pirate:'fe573516-0818-48bb-9247-5160a2ef540b', wedding:'e0a440c3-b5c2-40ff-9dd4-5c1d361bf3e9',whiteWedding:'jiangling-white-wedding',
      maternity:'44e2a03b-ab63-4948-a640-4e55b7508713'
    }
  };
  const species = {
    mermaid: P + 'Mermaid-stage1-rigged-motion-draft-v4.glb',
    kid1: P + 'Kid1-rigged-motion-draft-v1.glb', kid2:P + 'Kid2-rigged-motion-draft-v3.glb',
    kid3: P + 'Kid3-rigged-motion-draft-v2.glb', turtle:'assets-live/turtle-v5.glb',
    gull:P + 'Gull-rigged-motion-draft-v2.glb', octopus:P + 'Octopus-rigged-motion-draft-v4.glb'
  };
  const fishing = [
    'Anim_MN_Fish_Cast-project-rod-test-v3.glb',
    'Anim_MN_Fish_Wait-project-rod-test-v2.glb',
    'Anim_MN_Fish_Pull-project-rod-test-v2.glb',
    'Anim_MN_Fish_CritCatch-project-rod-props-test-v3.glb'
  ];
  const load = path => {
    if (!assets.has(path)) {
      const pending = new Promise((resolve, reject) => {
        if (!T.GLTFLoader) return reject(new Error('GLTFLoader not available'));
        const loader=new T.GLTFLoader();
        if(path.includes('shared-clips') || path.includes('/Anim_MN_Fish_')){
          // Drop unused preview skin/scene artifacts before decode, not the live skeleton or rod.
          loader.register(parser=>({name:'G01GameClipFilter',beforeRoot(){
            const doc=parser.json;
            doc.nodes.forEach(node=>{
              if(node.name!=='PreviewFishingRod'){delete node.mesh;delete node.skin;}
            });
            doc.animations.forEach(clip=>{
              clip.channels=clip.channels.filter(c=>c.target.path!=='weights');
            });
          }}));
        }
        loader.load(path+'?v='+BLUEPRINT,resolve,undefined,reject);
      });
      assets.set(path,pending);
      pending.catch(()=>{if(assets.get(path)===pending)assets.delete(path);});
    }
    return assets.get(path);
  };
  const hasNode = (root, track) => {
    const p = T.PropertyBinding.parseTrackName(track.name);
    if (p.propertyName === 'morphTargetInfluences') return false;
    return !!T.PropertyBinding.findNode(root,p.nodeName);
  };
  function cloneGltf(gltf) {
    const copy=gltf.scene.clone(true);
    const from=new Map(), to=new Map();
    const pair=(source, target)=>{
      from.set(target,source);to.set(source,target);
      source.children.forEach((node,i)=>pair(node,target.children[i]));
    };
    pair(gltf.scene,copy);
    copy.traverse(node=>{
      if(!node.isSkinnedMesh)return;
      const original=from.get(node);
      node.skeleton=original.skeleton.clone();
      node.skeleton.bones=original.skeleton.bones.map(b=>to.get(b));
      node.bind(node.skeleton,original.bindMatrix);
    });
    return copy;
  }
  function play(a, clip, loop = true, fade = .15) {
    if (!clip) return null;
    const old = a.current;
    const action = a.mixer.clipAction(clip);
    if (old === action && loop) return action;
    if (old && old !== action) {
      if (fade) old.fadeOut(fade); else old.stop();
    }
    action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    action.setLoop(loop ? T.LoopRepeat : T.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    if (old && old !== action && fade) action.fadeIn(fade);
    action.play();
    a.current = action;
    a.mesh.userData.g01Clip = clip.name;
    return action;
  }
  function actor(root, role, outfit, height, clipName, dt, opts = {}) {
    if (!enabled || !root || !root.visible || !role) return null;
    const human = !!BASE[role];
    const costume = human ? (outfits[role][outfit] || BASE[role]) : role;
    const path = human ? bound + costume + '.glb' : species[role];
    const idle = human ? 'Anim_CMN_Idle_Normal' : undefined;
    let a = actors.get(root);
    if (!a) {
      a={ key:null, slot:new T.Group(), legacy:root.children.filter(o=>!opts.keep?.includes(o)), token:0, current:null,
        clips:new Map(), root };
      a.slot.name = 'G01LiveActor';
      root.add(a.slot); actors.set(root,a);
    }
    if (a.key !== path) {
      a.key = path;
      const mark = ++a.token;
      const library = human ? load(P + 'Human-61-shared-clips-draft-v2.glb') : Promise.resolve(null);
      Promise.all([load(path),library]).then(([g,lib])=>{
        if(mark!==a.token || !root.parent) return;
        const mesh = cloneGltf(g);
        if (!mesh.getObjectByProperty('isSkinnedMesh',true)) throw Error('Skinned mesh missing');
        const box = new T.Box3().setFromObject(mesh);
        const modelHeight = box.max.y - box.min.y;
        if (!(modelHeight > 0 && Number.isFinite(modelHeight))) throw Error('Invalid bounds');
        mesh.name='G01Actor:'+costume;
        mesh.userData.g01Model=path;
        mesh.traverse(o=>{
          if(o.isMesh){
            o.frustumCulled=false;
            o.castShadow=true; o.receiveShadow=false;
            // With Three r128 the glTF's skinned normals are reliable with the standard material.
          }
        });
        if(a.mesh){a.mixer.stopAllAction();a.mixer.uncacheRoot(a.mesh);}
        a.slot.clear(); a.slot.add(mesh);
        a.slot.rotation.y=opts.yaw ?? 0;
        // The shared human armature is in a normalized metre tall pose. Do not resize based on hats or dress hems.
        const scale=human ? height : (opts.exactScale ?? height/modelHeight);
        a.slot.scale.setScalar(scale);
        a.slot.position.y=(opts.originY ?? 0) - (human || opts.rootPivot ? 0 : box.min.y)*scale;
        a.mesh=mesh; a.mixer=new T.AnimationMixer(mesh); a.current=null; a.fishClips=new Map();
        a.clips=new Map((lib||g).animations.map(clip=>{
          const tracks=clip.tracks.filter(track=>hasNode(mesh,track) &&
            !(role==='gull' && clip.name==='Anim_Gull_Perch_Preen' && /^GullRig\.position$/.test(track.name)) &&
            (!human || !/^(Armature|CostumeMesh)\./.test(track.name)) &&
            (!human || !/Hips\.position$/.test(track.name) || !/^Anim_CMN_Move_/.test(clip.name)));
          return [clip.name,new T.AnimationClip(clip.name,clip.duration,tracks)];
        }));
        if(!a.clips.size || ![...a.clips.values()].some(c=>c.tracks.length)) throw Error('No matching animation tracks');
        a.legacy.forEach(o=>{o.visible=false;});
      }).catch(()=>{
        if(mark===a.token && !a.mesh && human && costume!==BASE[role]) {
          // The same user selection can keep a visible base model if an optional costume is unavailable.
          a.key=null;
          outfits[role][outfit]=BASE[role];
        }
      });
    }
    if (!a.mesh) return null;
    a.slot.visible=true;
    a.legacy.forEach(o=>{o.visible=false;});
    if (!opts.external) {
      const clip= a.clips.get(clipName) || a.clips.get(idle) || a.clips.values().next().value;
      if(clip && clip.tracks.length) play(a,clip,true);
      a.mixer.update(dt);
    }
    return a;
  }

  function resetActor(root) {
    const a=actors.get(root);
    if(!a)return;
    if(a.mesh){a.slot.visible=false;a.legacy.forEach(o=>{o.visible=true;});}
  }
  const fishingByRoot = new WeakMap();
  let stagedFishing=null, fishingRequest=null, retryFishingAt=0;
  const playableRods = new Map();
  function loadGameRod(id) {
    if (!/^rod[12]$/.test(id)) return binding[id] ? loadProp(id) : Promise.resolve(null);
    if (!playableRods.has(id)) {
      const blueprint = load('assets-live/rod-'+id.at(-1)+'.glb').then(g=>{
        const gripNode=g.scene.getObjectByName('RodGrip'), tipNode=g.scene.getObjectByName('RodTip');
        if(!gripNode || !tipNode)throw new Error('Fishing rig anchors missing: '+id);
        const grip=gripNode.getWorldPosition(new T.Vector3()).toArray();
        const tip=tipNode.getWorldPosition(new T.Vector3()).toArray();
        g.scene.userData.g01Model=id;
        g.scene.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;}});
        data[id]={meta:{grip,tip}};
        templates.set(id,g.scene);
        return g.scene;
      }).catch(()=>{playableRods.delete(id);return null;});
      playableRods.set(id,blueprint);
    }
    return playableRods.get(id);
  }
  function fishingState(root) {
    let f=fishingByRoot.get(root);
    if(!f){f={rodRig:null,pending:null,phase:'wait',played:false,special:null,specialAction:null};fishingByRoot.set(root,f);}
    return f;
  }
  function preloadFishing(){
    if(!enabled || stagedFishing || fishingRequest || Date.now()<retryFishingAt)return;
    fishingRequest=Promise.all(fishing.map(p=>load(P+p))).then(all=>{stagedFishing=all;})
      .catch(()=>{retryFishingAt=Date.now()+5000;}).finally(()=>{fishingRequest=null;});
  }
  function hideFishing(root){
    const f=fishingByRoot.get(root);
    if(f?.rodRig)f.rodRig.slot.visible=false;
  }
  const tip=new T.Vector3(), grip=new T.Vector3(), wrist=new T.Vector3(), rodAxis=new T.Vector3(0,1,0);
  const fishHand = a => a.mesh.getObjectByName('mixamorigRightHand') || a.mesh.getObjectByName('mixamorig:RightHand');
  let cabinSource=null,cabinRequest=null,cabinRetryAt=0;
  const cabinWakeByRoot=new WeakMap();
  function preloadCabinWake(){
    if(!enabled || cabinRequest || Date.now()<cabinRetryAt)return;
    cabinRequest=load('assets-live/manan-wake-exit-v2-motion.glb').then(g=>{cabinSource=g;},
      ()=>{cabinRequest=null;cabinRetryAt=Date.now()+30000;});
  }
  function cabinDoor(root){
    const art=props.get(root)?.mesh;
    return art?.userData.g01Model==='shelter2' ? art.getObjectByName('G01CabinDoor') : null;
  }
  function stopCabinWake(root){
    const q=cabinWakeByRoot.get(root);
    if(!q)return;
    q.door.rotation.y=0;
    q.action?.stop();
    if(q.a.current===q.action)q.a.current=null;
    cabinWakeByRoot.delete(root);
    q.onEnd?.();
  }
  function startCabinWake(root,a,door,onEnd,route){
    const f=fishingState(root), source=cabinSource?.animations[0];
    if(!source || !door || f.special || f.pending || f.phase!=='wait' || !a?.mesh ||
        a.current?.getClip().name!=='Anim_CMN_Act_SleepLie')return false;
    const channels=source.tracks;
    const find=(name,prop)=>channels.find(t=>t.name===name+'.'+prop);
    const rootPos=find('Preview_MaNan_Rig','position'), hinge=find('PreviewSoupHinge','quaternion');
    const tracks=channels.filter(t=>!/^Preview/.test(t.name) && hasNode(a.mesh,t));
    const rig=name=>a.mesh.getObjectByName('mixamorig'+name)||a.mesh.getObjectByName('mixamorig:'+name);
    const nodes=['RightArm','RightForeArm','RightHand','RightHandMiddle1'].map(rig);
    if(!rootPos || !hinge || tracks.length<150 || nodes.some(o=>!o))return false;
    if(a.cabinWakeMotion?.mesh!==a.mesh)
      a.cabinWakeMotion={mesh:a.mesh,clip:new T.AnimationClip(source.name,source.duration,tracks)};
    const clip=a.cabinWakeMotion.clip;
    const action=play(a,clip,false,0);
    cabinWakeByRoot.set(root,{door,a,mesh:a.mesh,action,move:rootPos.createInterpolant(),
      swing:hinge.createInterpolant(),nodes,onEnd,route,next:0,phase:'exit'});
    return true;
  }
  function cabinWakeInfo(root){
    const q=cabinWakeByRoot.get(root);
    return q?{phase:q.phase,t:q.t,angle:q.door.rotation.y,gap:q.gap}:null;
  }
  function tickCabinWake(root,a,dt){
    const q=cabinWakeByRoot.get(root);
    if(!q)return false;
    const anchor=q.door.parent;
    if(!anchor?.parent?.visible || q.mesh!==a.mesh){stopCabinWake(root);return false;}
    const stage=(x,y,z)=>root.parent.worldToLocal(anchor.localToWorld(new T.Vector3(x,y,z)));
    if(q.phase==='exit'){
      a.mixer.update(dt);
      const t=q.t=q.action.time, p=q.move.evaluate(t);
      const h=new T.Quaternion().fromArray(q.swing.evaluate(t));
      const pushAngle=2*Math.atan2(h.y,h.w);
      q.door.rotation.y=Math.PI/2-pushAngle;
      // Shoe soles in the source lie ~0.02 m above normalized actor origin.
      root.position.copy(stage(.92-p[0],.004,.625-(p[2]-.45)));
      const dir=stage(.92-p[0],.004,.80-(p[2]-.45)).sub(root.position);
      // The source performs a short backward step past the jamb.
      root.rotation.set(0,Math.atan2(-dir.x,-dir.z),0);
      const rightGrip=q.nodes[3];
      const target=q.door.localToWorld(new T.Vector3(-.039,1.037,-.830));
      const weight=T.MathUtils.smoothstep(t,.025,.12)*(1-T.MathUtils.smoothstep(t,.18,.27));
      alignHarvestHand(T,...q.nodes,target,weight);
      if(weight>.92)q.gap=rightGrip.getWorldPosition(new T.Vector3()).distanceTo(target);
      if(!q.action.isRunning()){
        q.door.rotation.y=0;
        q.phase='return';q.position=root.position.clone();
        q.onEnd?.();q.onEnd=null;
      }
    }else{
      const next=q.route[q.next];
      if(!next){stopCabinWake(root);return false;}
      const delta=next.clone().sub(q.position);
      const step=1.65*dt;
      if(delta.length()<=step){q.position.copy(next);q.next++;}
      else q.position.addScaledVector(delta.normalize(),step);
      root.position.copy(q.position);
      if(Math.hypot(delta.x,delta.z)>.001)root.rotation.y=Math.atan2(delta.x,delta.z);
      presentIdle(a,'Anim_CMN_Move_Walk',dt);
    }
    return true;
  }
  const wakeStretch='Anim_MN_Wake_Lazy', wakeBlend=.36;
  function stopWakeBlend(f){
    if(f.wakePrevious){f.wakePrevious.stop();f.wakePrevious=null;}
  }
  function queueWakeStretch(root,actorState){
    const f=fishingState(root);
    if(!enabled || f.special || f.pending || f.phase!=='wait' ||
       !actorState?.clips.get(wakeStretch)?.tracks.length ||
       actorState.current?.getClip().name!=='Anim_CMN_Act_SleepLie')return false;
    f.special=wakeStretch;
    f.specialAction=null;
    return true;
  }
  function getWakeStretchTime(root){
    const f=fishingByRoot.get(root);
    return f?.special===wakeStretch ? (f.specialAction?.time||0) : null;
  }
  function cancelWakeStretch(root){
    const f=fishingByRoot.get(root);
    if(f?.special!==wakeStretch)return;
    stopWakeBlend(f);
    f.special=null;f.specialAction=null;f.phase='wait';f.played=false;
  }
  function queueFish(root, critical, automatic=false) {
    const f=fishingState(root);
    if(automatic && (cookByActor.has(root) || cabinWakeByRoot.has(root) || f.special || f.pending || f.phase!=='wait'))return;
    stopCabinWake(root);
    clearFishSoup(root);
    stopWakeBlend(f);
    f.special=null; f.pending=critical?'crit':'cast';
    preloadFishing();
  }
  function queueHumanAction(root, clipName) {
    const f=fishingState(root);
    stopCabinWake(root);
    stopWakeBlend(f);
    f.pending=null; f.special=clipName; f.specialAction=null;
  }
  function resetFishing(root){
    const f=fishingState(root);
    stopCabinWake(root);
    hideFishing(root);
    stopWakeBlend(f);
    Object.assign(f,{pending:null,special:null,specialAction:null,phase:'wait',played:false});
  }
  function getFish(root, actorState, dt, tier, sleep) {
    preloadFishing();
    if(!actorState) return null;
    const a=actorState, f=fishingState(root);
    let rodRig=f.rodRig;
    a.slot.visible=true;
    if(sleep){
      stopCabinWake(root);
      cancelWakeStretch(root);
      if(rodRig)rodRig.slot.visible=false;
      f.pending=null; f.phase='wait'; f.played=false;
      const clip=a.clips.get('Anim_CMN_Act_SleepLie');
      play(a,clip,true); a.mixer.update(dt); return null;
    }
    if(tickCabinWake(root,a,dt)){hideFishing(root);return false;}
    if(f.special){
      if(rodRig)rodRig.slot.visible=false;
      const clip=a.clips.get(f.special);
      if(clip && clip.tracks.length){
        if(!f.specialAction||!a.mixer.existingAction(clip)){
          const wake=f.special===wakeStretch;
          if(wake && a.current?.getClip().name==='Anim_CMN_Act_SleepLie')f.wakePrevious=a.current;
          f.specialAction=play(a,clip,false,f.wakePrevious?wakeBlend:0);
        }
        a.mixer.update(dt);
        if(f.wakePrevious && f.specialAction.time>=wakeBlend)stopWakeBlend(f);
        if(f.specialAction.time>=f.specialAction.getClip().duration-.005){f.special=null;f.phase='wait';f.played=false;}
        return false;
      }
      stopWakeBlend(f);
      f.special=null;
    }
    if(!stagedFishing){
      play(a,a.clips.get('Anim_CMN_Idle_Normal'),true); a.mixer.update(dt); return null;
    }
    if(!rodRig){
      const slot=new T.Group(); slot.name='G01FishingProp'; (fishHand(a)||a.slot).add(slot);
      f.rodRig=rodRig={slot, tier:-1, normal:null, instance:null, clips:new Map()};
    } else if(rodRig.slot.parent!==(fishHand(a)||a.slot)) (fishHand(a)||a.slot).add(rodRig.slot);
    rodRig.slot.visible=true;
    if(f.pending){f.phase=f.pending;f.pending=null;f.played=false;}
    const n={cast:0,wait:1,pull:2,crit:3}[f.phase];
    const g=stagedFishing[n];
    if(!f.played || rodRig.g!==g || rodRig.actor!==a.mesh){
      f.played=true;
      if(rodRig.instance){rodRig.mixer.stopAllAction();rodRig.slot.remove(rodRig.instance);rodRig.anchor.material.dispose();}
      const clip=g.animations[0];
      const source=g.scene.getObjectByName('PreviewFishingRod');
      if(!source || !fishHand(a))return null;
      // The handoff rod is already a direct child of RightHand. Keep its authored
      // local transform on the live skeleton; no extra preview character or prop.
      const anchor=source.clone(false);
      anchor.material=source.material.clone();
      const instance=new T.Group(); instance.add(anchor);
      anchor.geometry.computeBoundingBox();
      const bounds=anchor.geometry.boundingBox;
      let selectedTip=new T.Vector3();
      const positions=anchor.geometry.attributes.position;
      let k=0;
      for(let i=0;i<positions.count;i++) if(positions.getY(i)>bounds.max.y-.012){
        selectedTip.x+=positions.getX(i);selectedTip.y+=positions.getY(i);selectedTip.z+=positions.getZ(i);k++;
      }
      if(!k)return null;
      selectedTip.multiplyScalar(1/k);
      rodRig.slot.add(instance);
      const mixer=new T.AnimationMixer(instance);
      const visualTracks=clip.tracks.filter(t=>t.name.startsWith(anchor.name+'.'));
      const propClip=new T.AnimationClip(clip.name,clip.duration,visualTracks);
      mixer.clipAction(propClip).setLoop(f.phase==='wait'?T.LoopRepeat:T.LoopOnce,f.phase==='wait'?Infinity:1).play();
      if(!a.fishClips.has(clip.name))a.fishClips.set(clip.name,new T.AnimationClip(clip.name,
        clip.duration,clip.tracks.filter(t=>hasNode(a.mesh,t)&&!/^CostumeMesh/.test(t.name))));
      const bodyClip=a.fishClips.get(clip.name);
      play(a,bodyClip,f.phase==='wait',0);
      Object.assign(rodRig,{g,instance,mixer,anchor,end:selectedTip,actor:a.mesh,tier:-1});
    }
    const r=rodRig;
    if(r.tier!==tier){
      if(r.upgrade)r.anchor.remove(r.upgrade);
      const id='rod'+(tier+1), model=templates.get(id) || template(id);
      r.upgrade=null;
      if(model && data[id].meta.tip && data[id].meta.grip){
        // Artist rod meshes are in metres. The prop anchor is in normalized armature units.
        const next=model.clone(true);
        const p=new T.Vector3(...data[id].meta.grip).multiplyScalar(1/1.8);
        next.scale.setScalar(1/1.8);
        const shaft=new T.Vector3(...data[id].meta.tip).sub(new T.Vector3(...data[id].meta.grip)).normalize();
        next.quaternion.setFromUnitVectors(shaft,rodAxis);
        const hand=fishHand(a);
        const middle=a.mesh.getObjectByName('mixamorigRightHandMiddle1') || a.mesh.getObjectByName('mixamorig:RightHandMiddle1');
        hand.getWorldPosition(wrist);
        if(middle)middle.getWorldPosition(grip).lerp(wrist,.38);else grip.copy(wrist);
        r.anchor.updateWorldMatrix(true,false);
        r.anchor.worldToLocal(grip);
        next.position.copy(grip).sub(p.applyQuaternion(next.quaternion));
        r.anchor.add(next);
        r.upgrade=next;
        r.endUpgrade=new T.Vector3(...data[id].meta.tip);
      }
      // Keep the transform/children active, hide only the handoff prop surface for upgraded rods.
      r.anchor.material.visible=!r.upgrade;
      r.tier=tier;
      if(!model)loadGameRod(id).then(x=>{if(x && r.tier===tier)r.tier=-1;});
    }
    a.mixer.update(dt);
    r.mixer.update(dt);
    const lineAnchor=r.upgrade||r.anchor;
    // Refresh the hand and rod transform before reading the line anchor.
    lineAnchor.updateWorldMatrix(true,false);
    const end=lineAnchor.localToWorld(tip.copy(r.upgrade?r.endUpgrade:r.end));
    if(f.phase!=='wait' && a.current && a.current.time>=a.current.getClip().duration-.005){
      f.phase=f.phase==='cast'?'pull':'wait'; f.played=false;
    }
    return end;
  }
  const chestTiers=new Set(['wood','iron','copper','gold','abyss','temple']);
  const chestEvents=new WeakMap();
  function clearChestOpening(group){
    const e=chestEvents.get(group);
    if(!e)return;
    if(e.instance){
      e.mixer.stopAllAction();
      if(e.instance.parent)e.instance.parent.remove(e.instance);
      group.visible=e.wasVisible;
    }
    chestEvents.delete(group);
  }
  function queueChestOpening(group, tier, actorRoot){
    clearChestOpening(group);
    if(!enabled || !chestTiers.has(tier) || !group.parent)return;
    const useLegacyMotion=()=>queueHumanAction(actorRoot,'Anim_CMN_Act_OpenChest');
    const event={tier};
    chestEvents.set(group,event);
    load(P+'Anim_Env_Chest_'+tier+'-synchronized-v1.glb').then(g=>{
      if(chestEvents.get(group)!==event || !group.parent || !group.parent.visible)return;
      const clip=g.animations.find(c=>c.name==='Anim_Chest_Open_'+tier);
      if(!clip){useLegacyMotion();chestEvents.delete(group);return;}
      const chest=g.scene.clone(true);
      chest.position.copy(group.position);
      chest.rotation.copy(group.rotation);
      chest.name='G01OpeningChest';
      chest.userData.g01OpenTier=tier;
      // Anchor the chest on the existing deck point; do not bake the floating transport motion in.
      const bounds=new T.Box3().setFromObject(chest);
      chest.position.y+=group.position.y-bounds.min.y;
      const mixer=new T.AnimationMixer(chest);
      const action=mixer.clipAction(clip).setLoop(T.LoopOnce,1);
      action.clampWhenFinished=true;
      action.play();
      Object.assign(event,{instance:chest,mixer,action,wasVisible:group.visible,hold:0});
      group.parent.add(chest);
      group.visible=false;
      queueHumanAction(actorRoot,'Anim_CMN_Act_OpenChest');
    }).catch(()=>{
      if(chestEvents.get(group)===event){chestEvents.delete(group);useLegacyMotion();}
    });
  }
  function tickChestOpening(group,dt){
    const event=chestEvents.get(group);
    if(!event?.instance)return null;
    event.mixer.update(dt);
    if(!event.action.isRunning()){
      event.hold+=dt;
      if(event.hold>.32){clearChestOpening(group);return null;}
    }
    return event;
  }
  // A learning event is keyed by child ID in the game, not by the visual
  // object; feeding can rebuild that object immediately upon a stage change.
  function preloadChildWater(){
    if(!enabled)return null;
    return load(P+'Kid3-new-water-draft-v2.glb');
  }
  function clearChildWater(a){
    const job=a?.childWater;
    if(!job)return;
    if(job.action){
      job.action.stop();
      if(a.current===job.action)a.current=null;

    }
    if(job.prop)job.prop.visible=false;
    a.childWater=null;
  }
  function bindChildWater(a,source){
    const clip=source.animations.find(c=>c.name==='Anim_KID3_Water');
    const grip=source.scene.getObjectByName('WaterCanGrip');
    const fromArm=source.scene.getObjectByName('Forearm_R');
    const toArm=a.mesh.getObjectByName('Forearm_R');
    if(!clip || !grip || !fromArm || !toArm)return null;
    // glTF keeps the real handle and pivot. Copy it to the active forearm
    // socket, so the can follows curls instead of floating near the child.
    const prop=grip.clone(true);
    const ratio=fromArm.position.length()>1e-5
      ? T.MathUtils.clamp(toArm.position.length()/fromArm.position.length(),.55,1.15) : 1;
    prop.position.multiplyScalar(ratio);
    toArm.add(prop);
    prop.traverse(node=>{if(node.isMesh){node.castShadow=true;node.frustumCulled=false;}});
    const tracks=[];
    for(const track of clip.tracks){
      const p=T.PropertyBinding.parseTrackName(track.name);
      const rest=source.scene.getObjectByName(p.nodeName);
      const dst=a.mesh.getObjectByName(p.nodeName);
      if(!rest || !dst || p.nodeName==='KID3_Rig')continue;
      if(p.nodeName==='WaterCanTilt'){tracks.push(track.clone());continue;}
      // Keep each stage's native limb lengths. Only transfer angular pose
      // deltas; don't write the older child's absolute translations/scales.
      if(p.propertyName==='quaternion'){
        const rtn=track.clone(), q=new T.Quaternion(), inv=rest.quaternion.clone().invert(), base=dst.quaternion.clone();
        for(let j=0;j<rtn.values.length;j+=4)q.fromArray(track.values,j).premultiply(inv).premultiply(base).normalize().toArray(rtn.values,j);
        tracks.push(rtn);
      }
    }
    if(tracks.length<7){toArm.remove(prop);return null;}
    return {prop,motion:new T.AnimationClip('Anim_KID3_Water',clip.duration,tracks)};
  }
  function preloadChildBook(){
    if(!enabled)return null;
    return load(P+'Kid2-new-play-book-draft-v5.glb');
  }
  function bindChildBook(a,source){
    const clip=source.animations.find(c=>c.name==='Anim_KID2_Play');
    const original=source.scene.getObjectByName('PictureBook');
    if(!clip || !original || !a.mesh.getObjectByName('KID2_Rig'))return null;
    const prop=original.clone(true);
    a.mesh.add(prop);
    prop.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;}});
    // Exact match to the live toddler's bind rig. Retain authored book
    // open/close and torso positions without substituting the preview skin.
    const tracks=clip.tracks.filter(t=>hasNode(a.mesh,t) && !/^KID2_Rig\./.test(t.name));
    if(tracks.length<7){a.mesh.remove(prop);return null;}
    return {prop,motion:new T.AnimationClip('Anim_KID2_ReadPictureBook',clip.duration,tracks)};
  }
  function preloadChildRod(){
    if(!enabled)return null;
    return load(P+'Kid3-new-fish-draft-v2.glb');
  }
  function bindChildRod(a,source){
    const clip=source.animations.find(c=>c.name==='Anim_KID3_FishLearn');
    const original=source.scene.getObjectByName('ProjectMiniRod'), wrist=a.mesh.getObjectByName('Forearm_R');
    if(!clip || !original || !wrist || !a.mesh.getObjectByName('KID3_Rig'))return null;
    const prop=original.clone(true);
    wrist.add(prop);
    prop.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;}});
    // Identical school-aged rig, keep the newer author forearm socket.
    // This is a learning motion, not a new fishing/salvage transaction.
    const tracks=clip.tracks.filter(t=>hasNode(a.mesh,t) && !/^KID3_Rig\./.test(t.name));
    if(tracks.length<7){wrist.remove(prop);return null;}
    return {prop,motion:new T.AnimationClip('Anim_KID3_PracticeMiniRod',clip.duration,tracks)};
  }
  function presentChildAction(a,event,idle,dt){
    if(!a)return;
    if(event && !event.done && (event.started || Date.now()<event.expires)){
      if(a.childWater?.event!==event){
        clearChildWater(a);
        const job=a.childWater={event,action:null,prop:null,motion:null};
        const pose=a.mesh;
        const book=event.kind==='book', rod=event.kind==='rod';
        const slot=book?'childBookRig':rod?'childRodRig':'childWaterRig';
        (book?preloadChildBook():rod?preloadChildRod():preloadChildWater())?.then(source=>{
          if(a.mesh!==pose || a.childWater!==job || event.done || (!event.started && Date.now()>=event.expires) || !a.root.parent)return;
          const cached=a[slot];
          // Restore bind pose only for the first binding. Reuse the same
          // actions/track bindings rather than removing them in a mixer tick.
          if(!cached || cached.mesh!==pose){
            a.mixer.stopAllAction(); a.current=null;
            const built=book?bindChildBook(a,source):rod?bindChildRod(a,source):bindChildWater(a,source);
            if(!built){event.done=true;return;}
            a[slot]={...built,mesh:pose};
          }
          Object.assign(job,a[slot]);
          job.prop.visible=true;
          job.action=play(a,job.motion,false,0);
          job.action.time=Math.min(event.time||0,job.motion.duration-.05);
          event.started=true;
        }).catch(()=>{event.done=true;});
      }
      const job=a.childWater;
      if(job?.action){
        a.mixer.update(dt);
        event.time=job.action.time;
        if(!job.action.isRunning()){event.done=true;clearChildWater(a);}
        return;
      }
    }else if(a.childWater)clearChildWater(a);
    play(a,a.clips.get(idle) || a.clips.values().next().value,true,0);
    a.mixer.update(dt);
  }
  // Safe first cook pose: the front grate on the Lv3 art supports this
  // real pot at the hand-authored tasting height, unlike the lower Lv2 bowl.
  const cookByActor = new WeakMap(), cookByStation=new WeakMap();
  const cookLocal = new T.Vector3();
  const cookYaw = new T.Quaternion(), cookParentYaw=new T.Quaternion();
  function queueFishSoup(grill,root,role='jiangling'){
    if(!enabled || cookByActor.has(root) || cookByStation.has(grill))return;
    const job={grill,role,expires:Date.now()+20000};
    cookByActor.set(root,job);cookByStation.set(grill,job);
    Promise.all([load(role==='manan'?'assets-live/manan-chef-v7.glb':P+'Anim_JL_Life_Cook-export-test-v14.glb'),loadProp('cookPot')]).then(([source,pot])=>{
      if(cookByActor.get(root)!==job)return;
      if(!pot){clearFishSoup(root);return;}
      job.source=source;
    }).catch(()=>{if(cookByActor.get(root)===job)clearFishSoup(root);});
  }
  function canStageChef(root){
    const f=fishingState(root);
    return !cabinWakeByRoot.has(root) && !f.pending && !f.special && f.phase==='wait';
  }
  function fishSoupInfo(root){return cookByActor.get(root) || null;}
  function clearFishSoup(root){
    const job=cookByActor.get(root);
    if(!job)return;
    if(job.action){
      job.action.stop();
      if(job.a.current===job.action)job.a.current=null;
    }
    for(const o of job.handProps || [])o.visible=false;
    if(job.pot?.parent)job.pot.parent.remove(job.pot);
    cookByActor.delete(root);
    if(cookByStation.get(job.grill)===job)cookByStation.delete(job.grill);
    if(job.role==='manan' && job.a)fishingState(root).played=false;
  }
  function presentFishSoup(root,a,dt,routeToStove){
    const job=cookByActor.get(root);
    if(!job)return false;
    const anchor=props.get(job.grill)?.mesh;
    if(Date.now()>=job.expires || !job.grill.visible || (anchor && anchor.userData.g01Model!=='grill3')
       || (job.a && job.a.mesh!==job.mesh) || (job.pot && job.pot.parent!==anchor)){
      clearFishSoup(root);return false;
    }
    if(!a || !job.source || !anchor)return false;
    anchor.updateWorldMatrix(true,false);
    const toLocal=(x,z)=>root.parent.worldToLocal(anchor.localToWorld(new T.Vector3(x,0,z)));
    if(!job.route){
      const x=job.role==='manan'?.165:.092, z=job.role==='manan'?.724:.680;
      const goal=toLocal(x,z), entry=toLocal(x,1.55);
      const planned=routeToStove(root.position.clone(),goal,entry);
      if(!planned?.length){clearFishSoup(root);return false;}
      job.route=planned;
      job.waypoint=0;
      job.location=root.position.clone();
      job.startPose=job.location.clone();
      job.anchor=anchor;
      job.anchorPosition=job.grill.position.clone();
      job.anchorYaw=job.grill.rotation.y;
      job.expires=Date.now()+100000;
    }
    if(job.anchor!==anchor || job.anchorYaw!==job.grill.rotation.y || !job.anchorPosition.equals(job.grill.position)){
      clearFishSoup(root);return false;
    }
    if(job.waypoint<job.route.length){
      const next=job.route[job.waypoint], delta=cookLocal.copy(next).sub(job.location);
      root.rotation.set(0,Math.atan2(delta.x,delta.z),0);
      const step=1.68*dt;
      if(delta.length()<=step){job.location.copy(next);job.waypoint++;}
      else job.location.addScaledVector(delta.normalize(),step);
      root.position.copy(job.location);
      presentIdle(a,'Anim_CMN_Move_Walk',dt);
      if(job.waypoint<job.route.length)return true;
    }
    if(job.returning){clearFishSoup(root);return true;}
    if(!job.action){
      const name=job.role==='manan'?'Anim_MN_Cook_Chef':'Anim_JL_Life_Cook';
      const clip=job.source.animations.find(c=>c.name===name);
      const kin=clip?.tracks.filter(t=>hasNode(a.mesh,t)&&!/^Armature[.]/.test(t.name));
      if(!kin || kin.length<20){clearFishSoup(root);return false;}
      if(a.cookRig?.mesh!==a.mesh){
        const specs=(job.role==='manan'?['PreviewSpoon']:['PreviewFish','PreviewSpoon','PreviewSpoonBowl']).map(name=>{
          const prop=job.source.scene.getObjectByName(name);
          const bone=prop?.parent && (a.mesh.getObjectByName(prop.parent.name)||a.mesh.getObjectByName(prop.parent.name.replace(':','')));
          return {prop,bone};
        });
        if(specs.some(x=>!x.bone)){clearFishSoup(root);return false;}
        const handProps=specs.map(({prop,bone})=>{const o=prop.clone(true);bone.add(o);return o;});
        a.cookRig={mesh:a.mesh,motion:new T.AnimationClip(clip.name,clip.duration,kin),handProps};
      }
      const pot=template('cookPot').clone(true);
      pot.name='G01FishSoupPot';
      pot.position.set(.197,.871-.407,.206);
      anchor.add(pot);
      const {handProps,motion}=a.cookRig;
      handProps.forEach(o=>{o.visible=true;});
      Object.assign(job,{a,mesh:a.mesh,handProps,pot,action:play(a,motion,false,0)});
    }
    root.position.copy(job.location);
    anchor.getWorldQuaternion(cookYaw);
    root.parent.getWorldQuaternion(cookParentYaw).invert();
    root.quaternion.copy(cookParentYaw.multiply(cookYaw)).multiply(new T.Quaternion(0,1,0,0));
    a.mixer.update(dt);
    if(!job.action.isRunning()){
      job.handProps.forEach(o=>{o.visible=false;});
      if(job.pot?.parent)job.pot.parent.remove(job.pot);
      job.pot=null;
      job.action.stop();
      if(a.current===job.action)a.current=null;
      job.action=null;
      job.returning=true;
      job.route=job.route.slice(0,-1).reverse().concat(job.startPose);
      job.waypoint=0;
    }
    return true;
  }

  const waterServiceByActor = new WeakMap();
  function queueWaterService(purifier,root){
    if(!enabled || waterServiceByActor.has(root))return;
    const job={purifier,expires:Date.now()+12000};
    waterServiceByActor.set(root,job);
    load(P+'Anim_JL_Life_Purifier-project-interaction-v18.glb')
      .then(g=>{job.source=g;}).catch(()=>waterServiceByActor.delete(root));
  }
  function clearWaterService(root){
    const job=waterServiceByActor.get(root);
    if(!job)return;
    if(job.action){
      job.action.stop();

      if(job.a.current===job.action)job.a.current=null;
      job.a.slot.scale.setScalar(job.baseScale);
    }
    if(job.props?.parent)job.props.parent.remove(job.props);
    waterServiceByActor.delete(root);
  }
  function presentWaterService(root,actorState,dt){
    const job=waterServiceByActor.get(root), a=actorState;
    if(!job)return false;
    if(Date.now()>=job.expires || (job.a && job.a.mesh!==job.actorMesh)){
      clearWaterService(root);return false;
    }
    if(!a || !job.source)return false;
    const anchor=job.purifier.children.find(x=>x.visible && x.userData.g01Model==='purifier2');
    const reference=job.source.scene.getObjectByName('RealPurifier_Staging');
    if(!anchor || !reference)return false;
    if(!job.action){
      const clip=job.source.animations.find(c=>c.name==='Anim_JL_Life_Purifier');
      if(!clip){clearWaterService(root);return false;}
      const props=new T.Group();
      props.name='G01PurifierService';
      for(const o of job.source.scene.children)if(o.name.startsWith('Preview'))props.add(o.clone(true));
      props.matrixAutoUpdate=false;
      reference.updateMatrix();
      props.matrix.copy(reference.matrix).invert();
      anchor.add(props);
      const body=clip.tracks.filter(t=>hasNode(a.mesh,t)&&!/^Armature[.]/.test(t.name));
      if(body.length<20){anchor.remove(props);clearWaterService(root);return false;}
      if(a.waterServiceMotion?.mesh!==a.mesh){
        a.waterServiceMotion={mesh:a.mesh,clip:new T.AnimationClip(clip.name,clip.duration,body)};
      }
      const motion=a.waterServiceMotion.clip;
      const mixer=new T.AnimationMixer(props);
      const propClip=new T.AnimationClip(clip.name,clip.duration,clip.tracks.filter(t=>hasNode(props,t)));
      const propAction=mixer.clipAction(propClip).setLoop(T.LoopOnce,1);
      propAction.clampWhenFinished=true;
      propAction.play();
      Object.assign(job,{props,mixer,motion,action:play(a,motion,false,0),actorMesh:a.mesh,a,baseScale:a.slot.scale.x});
    }
    if(job.props.parent!==anchor){clearWaterService(root);return false;}
    // Both the performer and the bottle/tap use the same authored scene
    // frame, measured from the visible boiler, not the old splash VFX.
    anchor.updateWorldMatrix(true,false);
    root.parent.updateWorldMatrix(true,false);
    const framed=new T.Matrix4().copy(root.parent.matrixWorld).invert().multiply(anchor.matrixWorld).multiply(job.props.matrix);
    const scale=new T.Vector3();
    framed.decompose(root.position,root.quaternion,scale);
    a.slot.scale.copy(scale);
    a.mixer.update(dt);
    job.mixer.update(dt);
    if(!job.action.isRunning()){clearWaterService(root);}
    return true;
  }
  function startFeeder(a,station) {
    const original=a?.clips.get('Anim_JL_Life_FeedPet'), dish=station.getObjectByName('G01FeederFish');
    if(!a?.mesh || !original || !dish)return null;
    const joint=n=>a.mesh.getObjectByName('mixamorig'+n);
    const arm=joint('RightArm'), elbow=joint('RightForeArm'), hand=joint('RightHand');
    const thumb=joint('RightHandThumb2'), index=joint('RightHandIndex3');
    if(!arm || !elbow || !hand || !thumb || !index)return null;
    const clip=original, action=play(a,clip,false,0), fish=dish.clone(true);
    fish.name='G01FeederHeldFish';station.add(fish);fish.visible=false;
    return {a,mesh:a.mesh,clip,action,arm,elbow,hand,thumb,index,fish,dish,station};
  }
  function feedArm(q,target) {
    const p=n=>n.getWorldPosition(new T.Vector3()), hr=q.hand.getWorldQuaternion(new T.Quaternion());
    const A=p(q.arm),B=p(q.elbow),C=p(q.hand);
    const u=B.distanceTo(A),v=C.distanceTo(B),dir=target.clone().sub(A),distance=dir.length();
    if(distance<.02 || u<.01 || v<.01)return;
    dir.multiplyScalar(1/distance);
    const d=T.MathUtils.clamp(distance,Math.abs(u-v)+.004,u+v-.004);
    const d1=(d*d+u*u-v*v)/(2*d), out=B.clone().sub(A);
    out.addScaledVector(dir,-out.dot(dir));
    if(out.lengthSq()<1e-6)return;
    out.normalize();
    const nextB=A.clone().addScaledVector(dir,d1).addScaledVector(out,Math.sqrt(Math.max(0,u*u-d1*d1)));
    const nextC=A.clone().addScaledVector(dir,d);
    const turn=(joint,child,w)=>{
      const from=p(child).sub(p(joint)).normalize(),to=w.clone().sub(p(joint)).normalize();
      const world=joint.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromUnitVectors(from,to));
      joint.quaternion.copy(joint.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
      joint.updateMatrixWorld(true);
    };
    turn(q.arm,q.elbow,nextB);turn(q.elbow,q.hand,nextC);
    q.hand.quaternion.copy(q.hand.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(hr));
    q.hand.updateMatrixWorld(true);
  }
  function sampleFeeder(q,t) {
    if(q.a.mesh!==q.mesh)return false;
    q.action.time=Math.min(t,q.clip.duration-.001);q.a.mixer.update(0);
    q.mesh.updateWorldMatrix(true,true);
    // The draft reaches toward the ground. Ease the upper chest away from the
    // raised feeder before solving the right arm, without moving either foot.
    const chest=q.mesh.getObjectByName('mixamorigSpine1');
    if(chest){
      const ease=T.MathUtils.smoothstep(t,.89,1.16)*(1-T.MathUtils.smoothstep(t,1.55,1.86));
      const side=new T.Vector3(1,0,0).applyQuaternion(q.a.root.getWorldQuaternion(new T.Quaternion()));
      const lift=new T.Quaternion().setFromAxisAngle(side,-.30*ease);
      const world=chest.getWorldQuaternion(new T.Quaternion()).premultiply(lift);
      chest.quaternion.copy(chest.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
      chest.updateMatrixWorld(true);
    }
    const at=n=>n.getWorldPosition(new T.Vector3()), pinch=()=>at(q.thumb).lerp(at(q.index),.55);
    const grip=pinch(), landing=q.dish.getWorldPosition(new T.Vector3());
    const place=landing.clone();place.y+=.064;
    if(t>.86 && t<1.75){
      const amt=T.MathUtils.smoothstep(t,.86,1.033)*(1-T.MathUtils.smoothstep(t,1.35,1.75));
      const lift=t<1.17 ? 0 : .17*T.MathUtils.smoothstep(t,1.17,1.50);
      const delta=place.clone().add(new T.Vector3(0,lift,0)).sub(grip);
      feedArm(q,at(q.hand).addScaledVector(delta,amt));
    }
    q.grip=pinch();q.dropGap=q.grip.distanceTo(place);
    q.fish.visible=t>.31 && t<1.29;
    q.dish.visible=t>=1.29;
    if(q.fish.visible){
      const pos=t<1.13?q.grip.clone().add(new T.Vector3(0,-.027,0)):
        q.release?.clone().lerp(landing,T.MathUtils.smoothstep(t,1.13,1.29)) || landing.clone();
      if(t<1.13)q.release=pos.clone();
      q.fish.position.copy(q.station.worldToLocal(pos));
    }
    return true;
  }
  function stopFeeder(q){
    if(!q)return;
    q.fish.parent?.remove(q.fish);q.dish.visible=true;q.action.stop();
    if(q.a.current===q.action)q.a.current=null;
  }
  const preloadTea = () => load('assets-live/jiangling-teacup-v4.glb');
  function startTea(a, source, outfit) {
    const id=outfits.jiangling[outfit] || BASE.jiangling;
    if(a?.mesh?.userData.g01Model!==bound+id+'.glb')return null;
    const prop=source?.scene.getObjectByName('PreviewMug')?.clone(true);
    const skeleton=a.mesh.getObjectByName('Armature'), original=source?.animations[0];
    if(!skeleton || !original || !prop)return null;
    const bones=original.tracks.filter(t=>!t.name.startsWith('PreviewMug') && hasNode(a.mesh,t));
    if(bones.length<190)return null;
    skeleton.add(prop);
    prop.traverse(o=>{if(o.isMesh){o.castShadow=!o.name.startsWith('PreviewMugSteam');o.frustumCulled=false;}});
    const tracks=original.tracks.filter(t=>t.name.startsWith('PreviewMug') && hasNode(prop,t));
    if(tracks.length!==7){skeleton.remove(prop);return null;}
    if(a.teaBody?.mesh!==a.mesh)a.teaBody={mesh:a.mesh,clip:new T.AnimationClip(original.name,original.duration,bones)};
    const clip=a.teaBody.clip, propMixer=new T.AnimationMixer(prop);
    const propAction=propMixer.clipAction(new T.AnimationClip('G01TeaProp',original.duration,tracks));
    propAction.setLoop(T.LoopOnce,1);propAction.clampWhenFinished=true;propAction.play();
    return {a,mesh:a.mesh,mixer:a.mixer,prop,clip,action:play(a,clip,false,0),propMixer,propAction};
  }
  function sampleTea(q,t) {
    if(q.a.mesh!==q.mesh)return false;
    q.action.time=q.propAction.time=Math.min(t,q.clip.duration-.001);
    q.mixer.update(0);q.propMixer.update(0);
    return true;
  }
  function stopTea(q) {
    if(!q)return;
    q.action.stop();
    q.propAction.stop();
    q.prop.parent?.remove(q.prop);
    if(q.a.current===q.action)q.a.current=null;
  }
  // The role clips have already been resolved to two different live
  // armatures by actor(). Sample both at one presentation time.
  function preloadRescueJiangling(outfit){
    if(!enabled)return;
    load(bound+(outfits.jiangling[outfit]||BASE.jiangling)+'.glb').catch(()=>{});
    loadProp('sand');
  }
  function startCabinEntry(a,role){
    const clip=a?.clips.get('Anim_Duo_GoSleep_'+role);
    if(!clip?.tracks.length)return null;
    return {mesh:a.mesh,a,clip,action:play(a,clip,false,0)};
  }
  function sampleCabinEntry(q,t){
    if(!q || q.a.mesh!==q.mesh)return false;
    q.action.time=Math.min(t,q.clip.duration-.002);
    q.a.mixer.update(0);return true;
  }
  function finishCabinEntry(q){
    if(!q)return;
    q.action.stop();if(q.a.current===q.action)q.a.current=null;
  }
  function startRescuePair(mn,jl,scene='PullAshore'){
    const lead=mn?.clips.get('Anim_Duo_'+scene+'_MN');
    const guest=jl?.clips.get('Anim_Duo_'+scene+'_JL');
    if(!lead?.tracks.length || !guest?.tracks.length)return null;
    const mainAction=play(mn,lead,false,0), guestAction=play(jl,guest,false,0);
    return {mn,jl,mainAction,guestAction,mnMesh:mn.mesh,jlMesh:jl.mesh};
  }
  function sampleRescuePair(pair,time){
    if(pair.mn.mesh!==pair.mnMesh || pair.jl.mesh!==pair.jlMesh)return false;
    pair.mainAction.time=time;
    pair.guestAction.time=time;
    pair.mn.mixer.update(0);
    pair.jl.mixer.update(0);
    return true;
  }
  function finishRescuePair(pair){
    if(!pair)return;
    for(const [a,action,mesh] of [[pair.mn,pair.mainAction,pair.mnMesh],[pair.jl,pair.guestAction,pair.jlMesh]]){
      if(a.mesh!==mesh)continue;
      action.stop();
      if(a.current===action)a.current=null;
    }
  }
  function preloadDinnerCups(){
    if(enabled)return Promise.all([load('assets-live/dinner-cups-v10.glb'),loadProp('dinnerStool')]).then(([cups,stools])=>stools?cups:null);
  }
  function startDinnerPair(mn,jl,source){
    const clips=source?.animations[0], originals=['MN','JL'].map(role=>source?.scene.getObjectByName('PreviewDinnerCup_'+role));
    const stool=template('dinnerStool');
    if(!clips || originals.some(o=>!o?.isMesh) || !stool || !mn || !jl)return null;
    const pair=startRescuePair(mn,jl,'Dinner');
    if(!pair)return null;
    pair.seats=[mn,jl].map((a,i)=>{
      const seat=stool.clone(true);
      seat.name='G01FeastSeat';
      seat.scale.set(.24, i ? .55 : .59, .47);
      seat.position.z=-.075;
      a.root.add(seat);
      return seat;
    });
    pair.cups=originals.map((cup,i)=>{
      const a=[mn,jl][i], group=new T.Group();
      group.name='G01FeastCupHolder';
      group.scale.setScalar(a.slot.scale.x);
      const mesh=cup.clone(true);
      mesh.name=cup.name;
      mesh.castShadow=true;
      group.add(mesh);
      a.root.add(group);
      const mixer=new T.AnimationMixer(group);
      const motion=new T.AnimationClip(clips.name,clips.duration,clips.tracks.filter(t=>hasNode(group,t)));
      const action=mixer.clipAction(motion).setLoop(T.LoopOnce,1);
      action.clampWhenFinished=true;
      action.play();
      return {group,mixer,action};
    });
    return pair;
  }
  function sampleDinnerPair(pair,time){
    if(!sampleRescuePair(pair,time))return false;
    for(const {mixer,action} of pair.cups){
      action.time=time;
      mixer.update(0);
    }
    return true;
  }
  function finishDinnerPair(pair){
    if(!pair)return;
    finishRescuePair(pair);
    for(const seat of pair.seats)if(seat.parent)seat.parent.remove(seat);
    for(const {group,mixer} of pair.cups){
      mixer.stopAllAction();
      if(group.parent)group.parent.remove(group);
    }
  }
  // Solve only the temporary on-screen reach: keep the original elbow side and palm
  // orientation.  The caller resamples the native pose before each frame.
  function alignHarvestHand(T, upper, lower, hand, grip, contact, weight) {
    if (!weight || !upper || !lower || !hand || !grip) return false;
    const vector=()=>new T.Vector3(), quaternion=()=>new T.Quaternion();
    const s=upper.getWorldPosition(vector()), e=lower.getWorldPosition(vector());
    const w=hand.getWorldPosition(vector()), f=grip.getWorldPosition(vector());
    const handRotation=hand.getWorldQuaternion(quaternion());
    const a=s.distanceTo(e), b=e.distanceTo(w);
    if(Math.min(a,b)<1e-4)return false;
    const wrist=w.clone().addScaledVector(contact.clone().sub(f),weight);
    const swing=wrist.clone().sub(s), distance=swing.length();
    if(distance<1e-4)return false;
    swing.multiplyScalar(1/distance);
    const d=T.MathUtils.clamp(distance,Math.abs(a-b)+1e-5,a+b-1e-5);
    const pole=e.clone().sub(s);
    pole.addScaledVector(swing,-pole.dot(swing));
    if(pole.lengthSq()<1e-6)return false;
    pole.normalize();
    const along=(a*a-b*b+d*d)/(2*d), side=Math.sqrt(Math.max(0,a*a-along*along));
    const desiredElbow=s.clone().addScaledVector(swing,along).addScaledVector(pole,side);
    const desiredWrist=s.clone().addScaledVector(swing,d);
    function aim(bone,from,to){
      const delta=quaternion().setFromUnitVectors(from.normalize(),to.normalize());
      const rotated=delta.multiply(bone.getWorldQuaternion(quaternion()));
      bone.quaternion.copy(bone.parent.getWorldQuaternion(quaternion()).invert().multiply(rotated));
      bone.updateWorldMatrix(false,true);
    }
    aim(upper,e.clone().sub(s),desiredElbow.clone().sub(s));
    const movedW=hand.getWorldPosition(vector()), movedE=lower.getWorldPosition(vector());
    aim(lower,movedW.sub(movedE),desiredWrist.sub(movedE));
    hand.quaternion.copy(hand.parent.getWorldQuaternion(quaternion()).invert().multiply(handRotation));
    hand.updateWorldMatrix(false,true);
    return true;
  }
  function preloadFarmHarvest(){
    return enabled ? load(P+'Harvest-props-draft-v1.glb') : null;
  }
  function startFarmHarvest(a,source,ground){
    const motion=a?.clips.get('Anim_JL_Farm_Harvest');
    if(!motion)return null;
    const node=k=>a.mesh.getObjectByName('mixamorig'+k)||a.mesh.getObjectByName('mixamorig:'+k);
    const [upper,lower,hand,grip]=['RightArm','RightForeArm','RightHand','RightHandMiddle1'].map(node);
    if(!grip || !hand || !upper || !lower)return null;
    const props=source.scene.clone(true);
    props.name='G01FarmHarvestProps';
    props.scale.setScalar(a.slot.scale.x);
    a.root.add(props);
    props.traverse(o=>{if(o.isMesh)o.castShadow=true;});
    const fruit=props.getObjectByName('PreviewHarvest'), weed=props.getObjectByName('PreviewWeedRoot');
    const plants=props.children.filter(p=>/^PreviewPlant/.test(p.name));
    const basket=props.getObjectByName('PreviewBasket');
    if(!fruit || !weed || !basket || !plants.length){
      a.root.remove(props);return null;
    }
    basket.position.y-=.005; // Source basket sole starts five normalized millimetres up.
    const lift=(node,x,y)=>{
      const group=new T.Group();
      group.position.set(x,y,0);props.add(group);group.add(node);
      return group;
    };
    const rise=ground/a.slot.scale.x;
    const fruitLift=lift(fruit,.10,rise);
    lift(weed,.13,rise);
    const mixer=new T.AnimationMixer(props), actions=source.animations.map(c=>{
      const act=mixer.clipAction(c).setLoop(T.LoopOnce,1);
      act.clampWhenFinished=true;act.play();return act;
    });
    for(const plant of plants){plant.position.y+=rise;plant.position.x+=.10;}
    return {a,mesh:a.mesh,props,basket,mixer,actions,fruit,fruitLift,weed,upper,lower,hand,grip,rise,
      action:play(a,motion,false,0),duration:motion.duration};
  }
  function sampleFarmHarvest(job,t){
    if(job.a.mesh!==job.mesh)return false;
    job.action.time=t;job.a.mixer.update(0);
    for(const act of job.actions)act.time=Math.min(t+1/30,act.getClip().duration);
    job.mixer.update(0);
    // The render-only offsets lift the plant but never the basket. Tracks
    // overwrite the source transforms above on each sample before offsets.
    const atPlant=1-T.MathUtils.smoothstep(t,.83,.98);
    job.fruitLift.position.set(.10*atPlant,job.rise*atPlant,0);
    const envelope=(a,b,c,d)=>T.MathUtils.smoothstep(t,a,b)*(1-T.MathUtils.smoothstep(t,c,d));
    const weedWeight=envelope(.31,.48,.53,.68), fruitWeight=envelope(.61,.72,.90,1.0);
    if(weedWeight>0 || fruitWeight>0){
      const target=weedWeight>fruitWeight
        ? job.weed.localToWorld(new T.Vector3(0,.095,0))
        : job.fruit.getWorldPosition(new T.Vector3());
      alignHarvestHand(T,job.upper,job.lower,job.hand,job.grip,target,Math.max(weedWeight,fruitWeight));
    }
    return true;
  }
  function stopFarmHarvest(job){
    if(!job)return;
    job.mixer.stopAllAction();
    job.props.parent?.remove(job.props);
    if(job.a.mesh===job.mesh){
      job.action.stop();
      if(job.a.current===job.action)job.a.current=null;
    }
  }
  function preloadFarmWater(){
    return enabled ? load('assets-live/farm-water-v7.glb') : null;
  }
  function startFarmWater(a,source){
    const clip=a?.clips.get('Anim_JL_Farm_Water');
    const hand=a?.mesh.getObjectByName('mixamorigRightHand') || a?.mesh.getObjectByName('mixamorig:RightHand');
    const original=source.scene.getObjectByName('PreviewWaterCanRoot');
    const motion=source.animations[0];
    if(!clip || !hand || !original || !motion)return null;
    if(a.farmRig?.mesh!==a.mesh){
      const prop=original.clone(true), rose=prop.getObjectByName('PreviewWaterCanRose');
      if(!rose)return null;
      hand.add(prop);
      prop.traverse(o=>{if(o.isMesh)o.castShadow=true;});
      a.farmRig={mesh:a.mesh,prop,rose,mixer:new T.AnimationMixer(prop)};
    }
    const {prop,rose,mixer}=a.farmRig;
    const propAction=mixer.clipAction(motion).setLoop(T.LoopOnce,1);
    propAction.reset().play();
    propAction.clampWhenFinished=true;
    prop.visible=true;
    return {a,mesh:a.mesh,prop,rose,mixer,propAction,action:play(a,clip,false,0),duration:clip.duration};
  }
  function sampleFarmWater(job,t){
    if(job.a.mesh!==job.mesh)return false;
    job.action.time=t; job.a.mixer.update(0);
    job.propAction.time=Math.min(t,job.propAction.getClip().duration);
    job.mixer.update(0);
    return true;
  }
  function stopFarmWater(job){
    if(!job)return;
    job.prop.visible=false;
    job.propAction.stop();
    if(job.a.mesh===job.mesh){
      job.action.stop();
      if(job.a.current===job.action)job.a.current=null;
    }
  }
  function preloadBabyCradle(){
    if(enabled)return load('assets-live/cradle-v2.glb');
  }
  function startBabyCradle(adult,baby,source){
    const clip=adult?.clips.get('Anim_JL_Baby_Cradle');
    const sleep=baby?.clips.get('Anim_KID1_Sleep');
    const original=source?.scene.getObjectByName('CradleStage');
    const rock=source?.animations[0];
    if(!clip?.tracks.length || !sleep?.tracks.length || !original || !rock?.tracks.length || !baby.root.parent)return null;
    const mount=new T.Group(), crib=original.clone(true);
    mount.name='G01BabyCradle';
    mount.scale.setScalar(adult.slot.scale.x);
    mount.add(crib);
    adult.root.add(mount);
    crib.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    const mixer=new T.AnimationMixer(crib);
    const rockAction=mixer.clipAction(rock).setLoop(T.LoopOnce,1);
    rockAction.clampWhenFinished=true;
    rockAction.play();
    const old=baby.root;
    const home={parent:old.parent,p:old.position.clone(),r:old.quaternion.clone(),scale:old.scale.clone(),
      slotP:baby.slot.position.clone(),slotScale:baby.slot.scale.clone()};
    crib.add(old);
    // Seat the current skinned back against the pillow (the source frame is .281).
    old.position.set(0,.277,.005);
    old.quaternion.identity();
    old.scale.setScalar(1);
    baby.slot.position.set(0,0,0);
    baby.slot.scale.setScalar(1);
    return {adult,baby,mount,crib,mixer,rockAction,home,adultMesh:adult.mesh,babyMesh:baby.mesh,
      action:play(adult,clip,false,0),sleep:play(baby,sleep,false,0),duration:rock.duration};
  }
  function sampleBabyCradle(job,t){
    if(job.adult.mesh!==job.adultMesh || job.baby.mesh!==job.babyMesh)return false;
    job.action.time=t; job.adult.mixer.update(0);
    job.sleep.time=t; job.baby.mixer.update(0);
    job.rockAction.time=t; job.mixer.update(0);
    return true;
  }
  function finishBabyCradle(job){
    if(!job)return;
    const {baby,adult,home}=job;
    for(const [a,animated,mesh] of [[adult,job.action,job.adultMesh],[baby,job.sleep,job.babyMesh]]){
      if(a.mesh!==mesh)continue;
      animated.stop();
      if(a.current===animated)a.current=null;
    }
    baby.root.parent?.remove(baby.root);
    if(home.parent.parent){home.parent.add(baby.root);}
    baby.root.position.copy(home.p);
    baby.root.quaternion.copy(home.r);
    baby.root.scale.copy(home.scale);
    if(baby.mesh===job.babyMesh){
      baby.slot.position.copy(home.slotP); baby.slot.scale.copy(home.slotScale);
    }
    job.mixer.stopAllAction();
    job.mount.parent?.remove(job.mount);
  }
  const nestVisuals=new WeakMap();
  const hatchKinds=new Set(['blue','iris','gold','jade','feather','pink']);
  const loadHatch=kind=>load(P+'Anim_Hatch_'+kind+'-draft-v1.glb');
  function releaseNestShell(s){
    if(s.instance){
      s.mixer?.stopAllAction();
      s.instance.parent?.remove(s.instance);
    }
    s.instance=null;
    s.mixer=null;
    s.phase=null;
  }
  function stopNestShell(root){
    const s=nestVisuals.get(root);
    if(!s)return;
    releaseNestShell(s);
    nestVisuals.delete(root);
  }
  function presentNestShell(root,kind,phase,dt){
    if(!enabled || !root?.visible || !hatchKinds.has(kind)){stopNestShell(root);return null;}
    let s=nestVisuals.get(root);
    if(!s || s.kind!==kind){
      stopNestShell(root);
      s={kind,phase:null};
      nestVisuals.set(root,s);
      loadHatch(kind).then(g=>{if(nestVisuals.get(root)===s)s.source=g;}).catch(()=>{
        if(nestVisuals.get(root)===s)s.failed=true;
      });
    }
    if(s.failed)return 'failed';
    const anchor=root.children.find(o=>o.visible&&o.userData.g01Model==='coralNest');
    if(!s.source || !anchor)return null;
    if(s.instance && s.instance.parent!==anchor)releaseNestShell(s);
    if(!s.instance){
      s.instance=s.source.scene.clone(true);
      s.instance.name='G01CoralNestShell:'+kind;
      // The middle r14 well's actual concave seating surface is Y .293.
      s.instance.position.set(0,.293,.11);
      s.instance.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      anchor.add(s.instance);
      s.mixer=new T.AnimationMixer(s.instance);
    }
    if(s.phase!==phase){
      s.mixer.stopAllAction();
      s.phase=phase;
      s.time=0;
      const clip=s.source.animations.find(c=>c.name===('Anim_Hatch_'+(phase==='reveal'?'Pulse':'PreHatchWobble')+'_'+kind));
      if(clip && phase!=='holding'){
        const a=s.mixer.clipAction(clip);
        a.setLoop(phase==='ready'?T.LoopRepeat:T.LoopOnce,phase==='ready'?Infinity:1);
        a.clampWhenFinished=phase==='reveal';
        a.play();
      }
    }
    s.mixer.update(dt);
    s.time+=dt;
    s.instance.userData.g01Incubation=phase;
    if(phase==='reveal' && s.time>=2.4){
      stopNestShell(root);
      return 'complete';
    }
    return 'visible';
  }
  let carrierSource=null, carrierRequest=null, carrierRetryAt=0;
  function preloadCarrierGull(){
    if(!enabled || carrierRequest || Date.now()<carrierRetryAt)return;
    carrierRequest=load(P+'Gull-new-mail-draft-v2.glb').then(g=>{carrierSource=g;},()=>{carrierRequest=null; carrierRetryAt=Date.now()+30000;});
  }
  function createCarrierGull(tower,chooseDirection){
    if(!carrierSource)return null;
    const anchor=props.get(tower)?.mesh;
    const clip=carrierSource.animations.find(c=>c.name==='Anim_Gull_Mail_FlyOff_WithLetter');
    if(!anchor || !clip)return null;
    const bird=cloneGltf(carrierSource), root=new T.Group();
    root.name='G01CarrierGull';
    root.add(bird);
    bird.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=true;}});
    const start=anchor.localToWorld(new T.Vector3(.21,1.43,.25));
    const front=anchor.localToWorld(new T.Vector3(.91,1.43,.38)).sub(start);
    front.y=0;front.normalize();
    const out=chooseDirection(start,front);
    root.position.copy(start);
    root.rotation.y=Math.atan2(out.x,out.z);
    const mixer=new T.AnimationMixer(bird);
    const act=mixer.clipAction(clip).setLoop(T.LoopOnce,1);
    act.clampWhenFinished=true;
    act.play();
    return {mesh:root,mixer,out,life:0,maxLife:clip.duration};
  }

  const tradeFx=new WeakMap();
  function queueTradeFx(root){
    if(!enabled || !root.visible || tradeFx.has(root))return;
    const q={until:Date.now()+9000};
    tradeFx.set(root,q);
    load('assets-live/trade-fx-v3.glb').then(asset=>{if(tradeFx.get(root)===q)q.asset=asset;})
      .catch(()=>{if(tradeFx.get(root)===q)stopTradeFx(root);});
    return true;
  }
  function stopTradeFx(root){
    const q=tradeFx.get(root);
    if(!q)return;
    q.mixer?.stopAllAction();
    q.mount?.parent?.remove(q.mount);
    for(const o of q.home || [])o.visible=true;
    tradeFx.delete(root);
  }
  function tickTradeFx(root,dt,suitable){
    const q=tradeFx.get(root);
    if(!q)return;
    const anchor=props.get(root)?.mesh;
    if(!root.visible || Date.now()>q.until || (q.anchor && q.anchor!==anchor)){
      stopTradeFx(root);return;
    }
    if(!q.asset || !anchor)return;
    if(!q.mount){
      const mount=q.asset.scene.clone(true), item=mount.getObjectByName('TradeBottle'), clip=q.asset.animations[0];
      if(!item || !clip){stopTradeFx(root);return;}
      const eligible=suitable(anchor);
      const travelTrim=new T.Group();
      travelTrim.add(item); mount.add(travelTrim);
      mount.name='G01TradeFx';
      anchor.add(mount);
      item.visible=eligible;
      const home=eligible ? anchor.children.filter(o=>o.userData.tradeHomeBottle) : [];
      home.forEach(o=>o.visible=false);
      const mixer=new T.AnimationMixer(mount);
      const action=mixer.clipAction(clip).setLoop(T.LoopOnce,1);
      action.clampWhenFinished=true;
      action.play();
      Object.assign(q,{anchor,mount,mixer,action,home,travelTrim,item,eligible,until:Date.now()+22000});
    }
    if(q.eligible && !suitable(anchor)){
      q.eligible=false;
      q.item.visible=false;
      for(const o of q.home)o.visible=true;
    }
    q.mixer.update(dt);
    q.travelTrim.position.x=-.20*T.MathUtils.smoothstep(q.action.time,.45,1.8);
    if(!q.action.isRunning()){stopTradeFx(root);return false;}
    return true;
  }

  const purifierFx=new WeakMap();
  function stopPurifierFx(root){
    const q=purifierFx.get(root);
    if(!q)return;
    q.mixer?.stopAllAction();q.drop?.parent?.remove(q.drop);
    if(q.water){q.water.visible=true;q.water.scale.y=1;q.water.position.y=0;}
    if(q.rim){q.rim.visible=true;q.rim.position.y=0;}
    purifierFx.delete(root);
  }
  let purifierDropSource=null,purifierDropLoading=false,purifierDropRetry=0;
  function tickPurifierWater(root,stored,capacity,producing,dt){
    const anchor=props.get(root)?.mesh, kind=anchor?.userData.g01Model;
    if(kind!=='purifier1' && kind!=='purifier3'){
      stopPurifierFx(root);return;
    }
    const fraction=T.MathUtils.clamp(stored/Math.max(1,capacity),0,1);
    let q=purifierFx.get(root);
    if(q?.anchor!==anchor){
      stopPurifierFx(root);
      q={anchor,f:fraction,water:anchor.getObjectByName('G01PurifierWater:'+(kind==='purifier1'?'jar':'tank')),
        rim:anchor.getObjectByName('G01PurifierWater:rim')};
      purifierFx.set(root,q);
    }
    q.f=T.MathUtils.lerp(q.f,fraction,1-Math.exp(-dt*4.5));
    const bottom=kind==='purifier1'?.242:.852;
    if(q.water){
      q.water.visible=q.f>.007;
      q.water.scale.y=Math.max(.001,q.f);
      q.water.position.y=bottom*(1-q.water.scale.y);
    }
    if(q.rim){
      q.rim.visible=q.f>.007;
      q.rim.position.y=.420*(q.f-1);
    }
    if(kind!=='purifier1')return;
    if(producing && !purifierDropSource && !purifierDropLoading && Date.now()>=purifierDropRetry){
      purifierDropLoading=true;
      load('assets-live/purifier-lv1-drip-v1.glb').then(g=>{purifierDropSource=g;},
        ()=>{purifierDropRetry=Date.now()+20000;}).finally(()=>{purifierDropLoading=false;});
    }
    if(purifierDropSource && !q.drop){
      const mount=new T.Group(), scene=purifierDropSource.scene.clone(true);
      mount.name='G01PurifierDroplet';
      mount.add(scene);anchor.add(mount);
      const mixer=new T.AnimationMixer(scene), action=mixer.clipAction(purifierDropSource.animations[0]);
      action.play(); Object.assign(q,{drop:mount,mixer,action});
    }
    if(!q.drop)return;
    q.drop.visible=producing;
    if(producing){
      q.mixer.update(dt);
      const native=q.drop.getObjectByName('Purifier_Droplet');
      // Preserve the cloth outlet position, adjusting only the late drop
      // so it reaches the real current water surface before fading.
      const atWater=1-T.MathUtils.smoothstep(native.position.y,.382,.638);
      q.drop.position.y=(.255+.126*q.f-.38)*atWater;
    }
  }
  const localBeaconJobs=new WeakMap();
  function tickLocalBeacon(root,oldOrb,dt,darkness){
    if(!enabled || !root.visible)return;
    const anchor=props.get(root)?.mesh;
    if(!anchor)return;
    let q=localBeaconJobs.get(root);
    if(q?.anchor!==anchor){
      if(q?.rotor){
        q.mixer.stopAllAction();
        q.rotor.parent?.remove(q.rotor);
        q.beams.forEach(b=>b.material.dispose());
      }
      q={anchor,loading:true};
      localBeaconJobs.set(root,q);
      load('assets-live/beacon-rotor-v1.glb').then(g=>{
        if(localBeaconJobs.get(root)!==q || props.get(root)?.mesh!==anchor)return;
        const source=g.scene.getObjectByName('BeaconRotor'), motion=g.animations[0];
        if(!source || !motion)return;
        const mount=new T.Group();
        mount.name='G01LiveBeaconRotor';
        mount.position.set(0,2.951,-.175); // surveyed center of r10 signal globe
        anchor.add(mount);
        const rotor=source.clone(true), beams=[];
        rotor.children.forEach(o=>{
          if(!o.isMesh)return;
          if(/^BeaconBeam/.test(o.name)){
            // Keep source length and locate throat at the edge of the glass.
            o.scale.set(1,.44,.44);
            o.position.x=-.1232;
            o.material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
              blending:T.AdditiveBlending,uniforms:{density:{value:.08},tint:{value:new T.Color(0x73d7ea)}},
              vertexShader:`varying float beamLength;
                void main(){beamLength=position.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
              fragmentShader:`uniform vec3 tint; uniform float density; varying float beamLength;
                void main(){
                  float endFade=1.-smoothstep(1.05,4.02,beamLength);
                  float start=smoothstep(.214,.34,beamLength);
                  gl_FragColor=vec4(tint,density*start*endFade);
                }`
            });
            beams.push(o);
          }else o.scale.setScalar(.44);
        });
        mount.add(rotor);
        const mixer=new T.AnimationMixer(rotor);
        mixer.clipAction(motion).play();
        Object.assign(q,{rotor:mount,mixer,beams});
      }).catch(()=>{});
    }
    if(q?.mixer){
      oldOrb.visible=false;
      q.beams.forEach((b,i)=>{b.material.uniforms.density.value=(i ? .075 : .04)*(.52+.48*darkness);});
      q.mixer.update(dt);
    }
  }
  function tickLocalNet(group,seconds){
    if(!group.visible)return;
    const art=props.get(group)?.mesh;
    if(!art)return;
    const tide=-Math.sin(seconds*2*Math.PI/3);
    const shore=group.userData.g01NetShore;
    if(shore && art.userData.netShore!==shore){
      art.position.x=shore.side ? shore.shift : 0;
      art.position.z=.905*shore.side;
      art.rotation.y=shore.side<0 ? Math.PI : 0;
      art.userData.netShore=shore;
      art.children.forEach(o=>{if(o.userData.netWaterSide)o.visible=!!shore.side;});
    }
    for(const part of art.children){
      if(part.visible && part.name.startsWith('G01TidalNet:') && part.morphTargetInfluences)part.morphTargetInfluences[0]=tide;
    }
  }
  // Geometry/material only, extracted from the original deck-delivery draft.
  // The body uses the current swimmer's own clip, not the preview character.
  let mermaidDeliveryChest, loadingDeliveryChest=false;
  function preloadMermaidDelivery(){
    if(!enabled || mermaidDeliveryChest || loadingDeliveryChest)return;
    loadingDeliveryChest=true;
    load('assets-live/mermaid-delivery-chest-v1.glb').then(g=>{
      const src=g.scene.getObjectByName('MermaidCarriedChest');
      if(src)mermaidDeliveryChest=src;
    }).catch(()=>{}).finally(()=>{loadingDeliveryChest=false;});
  }
  function startMermaidDelivery(a){
    const clip=a?.clips.get('Anim_MRM_Deliver');
    if(!clip?.tracks.length || !mermaidDeliveryChest)return null;
    const skin=a.mesh.getObjectByProperty('isSkinnedMesh',true);
    const bones=skin?.skeleton.bones;
    const hands=['Forearm_L','Forearm_R'].map(n=>bones?.find(b=>b.name===n));
    if(hands.some(h=>!h))return null;
    const prop=mermaidDeliveryChest.clone(true);
    prop.name='G01DeliveredCargo';
    prop.scale.setScalar(a.slot.scale.x);
    prop.traverse(o=>{if(o.isMesh)o.castShadow=true;});
    const locals=[new T.Vector3(.053,.196,-.051),new T.Vector3(-.057,.196,-.053)];
    return {a,mesh:a.mesh,clip,prop,hands,locals,action:play(a,clip,false,0)};
  }
  function snapshotMermaidPose(a){
    const nodes=[];
    a.mesh.traverse(n=>{
      if(n.isBone || n.name==='MermaidDraftRig')nodes.push({
        n,p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()});
    });
    return nodes;
  }
  function blendMermaidPose(pose,weight){
    for(const {n,p,q,s} of pose){
      n.position.lerp(p,weight);n.quaternion.slerp(q,weight);n.scale.lerp(s,weight);
    }
  }
  function deliveryPalms(q){
    q.mesh.updateWorldMatrix(true,true);
    return q.hands.map((h,i)=>h.localToWorld(q.locals[i].clone()));
  }
  function sampleMermaidDelivery(q,time){
    if(q.a.mesh!==q.mesh)return null;
    q.action.time=Math.min(q.clip.duration-.001,time);
    q.a.mixer.update(0);
    return deliveryPalms(q);
  }
  function gripMermaidDelivery(q,center,rot,weight){
    const s=q.a.slot.scale.x;
    const aim=(bone,pivot,from,to)=>{
      const local=bone.parent;
      const v=local.worldToLocal(from.clone()).sub(local.worldToLocal(pivot.clone())).normalize();
      const w=local.worldToLocal(to.clone()).sub(local.worldToLocal(pivot.clone())).normalize();
      bone.quaternion.slerp(new T.Quaternion().setFromUnitVectors(v,w).multiply(bone.quaternion),weight);
      bone.updateWorldMatrix(true,true);
    };
    for(let i=0;i<2;i++){
      const fore=q.hands[i], upper=fore.parent, shoulder=upper.getWorldPosition(new T.Vector3());
      let elbow=fore.getWorldPosition(new T.Vector3()), palm=fore.localToWorld(q.locals[i].clone());
      const target=new T.Vector3((i?-1:1)*.081*s,-.005*s,0).applyQuaternion(rot).add(center);
      const l1=elbow.distanceTo(shoulder),l2=palm.distanceTo(elbow);
      if(l1&&l2 && upper.isBone){
        const v=target.clone().sub(shoulder);
        const distance=T.MathUtils.clamp(v.length(),Math.abs(l1-l2)+.001,l1+l2-.001);
        v.normalize();
        const bend=elbow.clone().sub(shoulder);bend.addScaledVector(v,-bend.dot(v));
        if(bend.lengthSq()>1e-8){
          const along=(l1*l1-l2*l2+distance*distance)/(2*distance);
          const height=Math.sqrt(Math.max(0,l1*l1-along*along));
          const place=shoulder.clone().addScaledVector(v,along).addScaledVector(bend.normalize(),height);
          aim(upper,shoulder,elbow,place);
          elbow=fore.getWorldPosition(new T.Vector3());palm=fore.localToWorld(q.locals[i].clone());
        }
      }
      aim(fore,elbow,palm,target);
    }
  }
  function stopMermaidDelivery(q){
    if(!q)return;
    q.prop.parent?.remove(q.prop);q.action.stop();
    if(q.a.current===q.action)q.a.current=null;
  }
  function presentIdle(a,clipName,dt){
    if(!a)return;
    play(a,a.clips.get(clipName)||a.clips.get('Anim_CMN_Idle_Normal')||a.clips.values().next().value,true);
    a.mixer.update(dt);
  }
  window.G01Live = {prop, setFarmCrop, tickFarmCrops, actor, resetActor, queueFish, queueHumanAction, queueWakeStretch, preloadCabinWake, cabinDoor, startCabinWake, stopCabinWake, cabinWakeInfo, getWakeStretchTime, cancelWakeStretch, resetFishing, getFish, hideFishing, queueChestOpening, tickChestOpening, clearChestOpening, preloadChildWater, preloadChildBook, preloadChildRod, presentChildAction, queueWaterService, clearWaterService, presentWaterService, queueFishSoup, clearFishSoup, presentFishSoup, fishSoupInfo, canStageChef, preloadRescueJiangling, startFeeder, sampleFeeder, stopFeeder, preloadTea, startTea, sampleTea, stopTea, startCabinEntry, sampleCabinEntry, finishCabinEntry, startRescuePair, sampleRescuePair, finishRescuePair, preloadDinnerCups, startDinnerPair, sampleDinnerPair, finishDinnerPair, preloadFarmHarvest, startFarmHarvest, sampleFarmHarvest, stopFarmHarvest, preloadFarmWater, startFarmWater, sampleFarmWater, stopFarmWater, preloadBabyCradle, startBabyCradle, sampleBabyCradle, finishBabyCradle, presentNestShell, stopNestShell, tickLocalNet, tickLocalBeacon, tickPurifierWater, stopPurifierFx, queueTradeFx, stopTradeFx, tickTradeFx, preloadCarrierGull, createCarrierGull, preloadMermaidDelivery, startMermaidDelivery, snapshotMermaidPose, blendMermaidPose, sampleMermaidDelivery, gripMermaidDelivery, stopMermaidDelivery, presentIdle, enabled};
})();
