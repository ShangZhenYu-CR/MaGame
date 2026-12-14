window.IslandFinish = (() => {
  const T = THREE
  const path = new URL('.', document.currentScript.src)
  const loader = new T.TextureLoader()
  const maps = new Map()
  const enabled = {value: Number(!new URLSearchParams(location.search).has('plain'))}
  const style = {value:1}
  const bevel = {value:1}
  const stats = {}
  function texture(name) {
    const map = loader.load(new URL(name, path).href)
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 4
    return map
  }
  function classify(id, key) {
    if (id === 'goldbox' && /^(oldGold|highGold|purple|purpleDark)$/.test(key)) return 'brass'
    if (id === 'driftwood' && /^(dark|light)/.test(key)) return 'timber'
    if (/^(old|grain|drift[A-C]?)$/.test(key)) return 'timber'
    if (['workbench','rain_collector','dinnerStool'].includes(id) && /^(pale|peg|edge|rim)$/.test(key)) return 'timber'
    if (/wood|oak|teak|cedar|beech|sienna|endgrain|timber|board|bamboo|plank|pinewood/i.test(key)) return 'timber'
    if (/rope|hemp|cord|twine|sisal|binding|lash/i.test(key)) return 'rope'
    if (/stone|rock|basalt|slate|granite|mortar/i.test(key)) return 'rock'
    if (/brass|copper|bronze|^gold\d*$/i.test(key)) return 'brass'
    if (/cloth|canvas|linen|fabric|sack|cotton|sail|awning/i.test(key)) return 'canvas'
  }
  function record(part, vertices) {
    const box = new T.Box3()
    const pt = new T.Vector3()
    for (const v of vertices) box.expandByPoint(pt.fromArray(v))
    const size = box.getSize(pt).toArray()
    const axis = size.indexOf(Math.max(...size))
    const center = box.getCenter(pt).toArray()
    for (let i = 0; i < vertices.length; i++) part.cut.push(...center,axis)
  }
  function apply(material, kind, cut = false, axis = 0, wrap = false, edged = false, key = '') {
    if (!maps.has(kind)) maps.set(kind, [texture(kind+'.webp'),texture(kind+'-surface.png')])
    const [color, surface] = maps.get(kind)
    const profile = window.islandTextures[kind]
    const scale = {timber:1.18, rock:1.4, rope:0.16, canvas:0.48, brass:0.38}[kind]
    const finish = {purple:1,purpleDark:2,oldGold:3,highGold:4}[key] || 0
    const deck = key === 'deckPlank'
    const original = material.onBeforeCompile
    material.customProgramCacheKey = () => ['island',kind,cut,axis,wrap,edged,deck,material.type].join('-')
    material.onBeforeCompile = (shader,renderer) => {
      original.call(material,shader,renderer)
      Object.assign(shader.uniforms, {
        footprint:IslandPortrait.contacts, grainBase:{value:color}, grainDetail:{value:surface}, grainOn:enabled, artStyle:style, finishRole:{value:finish}, bevelPower:bevel,
        grainMean:{value:new T.Vector3().fromArray(profile.mean)}, grainScale:{value:scale}
      })
      const vary = (deck ? 'varying float plankSeed;' : '') + 'varying vec3 grainP; varying vec3 grainN; varying vec4 grainCut; varying vec3 groundPos; varying float tideY; varying vec2 nativeUV;'
      shader.vertexShader = vary + (cut ? 'attribute vec4 partCut;' : '') + '\n' + shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        grainP = position;
        grainN = normal;
        grainCut = ${cut ? 'partCut' : 'vec4(0.0,0.0,0.0,'+axis+'.0)'};
        nativeUV = uv;
        groundPos = (modelMatrix * vec4(position,1.0)).xyz;
        tideY = groundPos.y;
        ${deck ? `
          vec2 tile = floor(modelMatrix[3].xz / 1.76);
          float board = floor(partCut.x * 5.0 + 2.5);
          plankSeed = fract(sin(dot(vec3(tile,board),vec3(51.29,27.31,63.17))) * 4217.63);
        ` : ''}
      `)
      shader.fragmentShader = vary + `
        uniform vec3 footprint[4];
        uniform sampler2D grainBase;
        uniform sampler2D grainDetail;
        uniform vec3 grainMean;
        uniform float grainScale;
        uniform float grainOn;
        uniform float artStyle;
        uniform float finishRole;
        #define SURFACE_${kind}
      ` + shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 originalPaint = diffuseColor.rgb;
        float art = grainOn * artStyle;
        float finishMix = finishRole>0.5 ? art : grainOn;
        vec3 gp = grainP - grainCut.xyz;
        vec3 gn = abs(normalize(grainN));
        if (grainCut.w > 1.5) {
          gp = gp.zxy;
          gn = gn.zxy;
        } else if (grainCut.w > 0.5) {
          gp = gp.yzx;
          gn = gn.yzx;
        }
        vec3 weights = pow(gn,vec3(6.0));
        weights /= max(dot(weights,vec3(1.0)),0.0001);
        float offset = fract(dot(grainCut.xyz,vec3(5.7,3.73,2.12)));
        ${deck ? 'offset = plankSeed; diffuseColor.rgb *= mix(.87,1.13,plankSeed);' : ''}
        vec2 st = vec2(gp.x,gn.y > gn.z ? gp.z : gp.y);
        if (gn.x > max(gn.y,gn.z)) st = gp.yz;
        st = st / grainScale + vec2(offset,offset * 2.7);
        ${wrap ? 'st = nativeUV * vec2(3.0,1.0);' : ''}
        vec3 albedo = texture2D(grainBase,st).rgb;
        vec3 fine = texture2D(grainDetail,st).rgb;
        #ifdef SURFACE_rock
          vec3 r = grainP / grainScale;
          albedo = texture2D(grainBase,r.yz).rgb * weights.x + texture2D(grainBase,r.xz).rgb * weights.y + texture2D(grainBase,r.xy).rgb * weights.z;
        #endif
        vec3 tint = clamp(albedo / grainMean,0.42,1.55);
        vec3 paint = diffuseColor.rgb * tint * tint;
        ${material.isMeshToonMaterial ? 'paint = pow(albedo,vec3(2.2)) * vec3(0.54,0.5,0.45);' : ''}
        #ifdef SURFACE_timber
          float radius = length(gp.yz * vec2(1.03,0.91));
          float rings = sin(radius * 274.0 + 6.0 * albedo.g);
          paint = mix(paint, pow(albedo,vec3(2.2)),0.29);
          paint *= vec3(1.23,1.09,0.99) * (0.95 + 0.12 * offset);
          paint *= 1.0 - weights.x * (0.11 + 0.135 * rings);
        #endif
        #ifdef SURFACE_brass
          paint = mix(paint,pow(albedo,vec3(2.2)),0.48) * 1.24;
        #endif
        #ifdef SURFACE_rope
          paint = mix(paint,pow(albedo,vec3(2.2)),0.38) * 1.13;
        #endif
        ${material.isMeshToonMaterial ? 'paint *= vec3(0.37,0.42,0.64);' : ''}
        #ifdef SURFACE_brass
          if(finishRole > 0.5) paint = mix(originalPaint,paint,art);
          vec3 gold = vec3(.59,.315,.054) * (0.78 + albedo.g*.37);
          if(finishRole == 3.0) gold *= .52;
          if(finishRole == 4.0) gold *= 1.26;
          if(finishRole == 1.0) gold = vec3(.33,.318,.21) * (.74 + .4*albedo.g);
          if(finishRole == 2.0) gold = vec3(.444,.47,.36) * (.74 + .4*albedo.g);
          paint = mix(paint,mix(gold,paint,finishRole==0.0?.24:.04),art);
        #endif
        #ifdef SURFACE_rock
          vec3 chalk = vec3(.39,.37,.32) * (.27 + albedo.g*1.02);
          paint = mix(paint, chalk * mix(.73,1.04,smoothstep(.10,.24,originalPaint.g)),art);
        #endif
        #ifdef SURFACE_timber
          paint = mix(paint, mix(paint,diffuseColor.rgb * vec3(1.16,1.01,.96),.26),art);
        #endif
        float wet = (1.0 - smoothstep(0.03,0.31,tideY)) * finishMix;
        diffuseColor.rgb = mix(diffuseColor.rgb,paint,grainOn) * (1.0 - wet * 0.26);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        
        roughnessFactor = mix(roughnessFactor,fine.b,finishMix) * (1.0 - wet * 0.4);
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        #ifdef SURFACE_brass
          metalnessFactor = mix(metalnessFactor,mix(.37,.23,art),finishMix);
          roughnessFactor = mix(roughnessFactor,.42,art);
        #endif
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 gx = dFdx(-vViewPosition);
        vec3 gy = dFdy(-vViewPosition);
        vec2 tx = dFdx(st);
        vec2 ty = dFdy(st);
        vec3 tangentG = cross(gy,normal) * tx.x + cross(normal,gx) * ty.x;
        vec3 bitangentG = cross(gy,normal) * tx.y + cross(normal,gx) * ty.y;
        float normG = inversesqrt(max(1e-12,max(dot(tangentG,tangentG),dot(bitangentG,bitangentG))));
        vec2 slopeG = (fine.xy * 2.0 - 1.0) * grainOn * 0.66;
        slopeG *= 1.0 - .62 * art;
        if(finishRole>0.5)slopeG *= art;
        normal = normalize(normal + (slopeG.x * tangentG + slopeG.y * bitangentG) * normG);
      `)
      if(material.isMeshStandardMaterial) {
        shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>',`
          #if NUM_DIR_LIGHTS > 0
            vec3 lightG = directionalLights[0].direction;
            vec3 sunG = directionalLights[0].color;
            vec3 lookG = normalize(vViewPosition);
            vec3 geomG = normalize(cross(gx,gy));
            vec3 softG = normalize(mix(normal,geomG,.27));
            float nl = dot(softG,lightG);
            float litG = smoothstep(.14,.30,nl);
            float topG = smoothstep(.65,.85,nl);
            float bounce = smoothstep(-.86,-.12,nl);
            vec3 rampG = mix(vec3(.38,.44,.58),vec3(.62,.66,.74),bounce);
            rampG = mix(rampG,vec3(1.0,.98,.93),litG);
            rampG += vec3(.19,.16,.11)*topG;
            float keyLight = clamp(dot(sunG,vec3(.23,.67,.1)),.04,1.45);
            vec3 reflectedG = reflect(-lookG,softG);
            float shine = max(0.,dot(reflectedG,lightG));
            vec3 resultG = outgoingLight * mix(vec3(1.),rampG,.64);
            #ifdef SURFACE_rock
              float planes = dot(geomG,lightG) * .69 + nl*.31;
              float lightFace = smoothstep(.08,.23,planes+.14*(albedo.g-.7));
              vec3 rockLight = mix(vec3(.19,.235,.31),vec3(.72,.69,.63),lightFace);
              rockLight += smoothstep(.64,.78,planes)*vec3(.42,.39,.32);
              resultG = mix(resultG,diffuseColor.rgb * rockLight * (sunG*.48+.13),.62);
              resultG += diffuseColor.rgb * .15 * pow(1.-clamp(dot(lookG,softG),0.,1.),3.) * keyLight;
            #endif
            #ifdef SURFACE_brass
              bool pearl = finishRole==1.0 || finishRole==2.0;
              float skyBand = dot(reflectedG,normalize(viewMatrix[0].xyz*.16+viewMatrix[1].xyz));
              float gloss = smoothstep(.32,.55,skyBand) * (1.-smoothstep(.64,.86,skyBand));
              float broad = smoothstep(.54,.86,shine);
              float hot = smoothstep(.92,.98,shine);
              vec3 gleam = pearl ? vec3(1.,1.,.96) : vec3(1.,.82,.37);
              resultG *= mix(.72,1.0,smoothstep(-.2,.6,skyBand));
              resultG += gleam * sunG * (.16*gloss + .36*broad + .56*hot) * (.26+.74*litG);
              float stripeG = 1.0 - smoothstep(.035,.24,abs(skyBand-.42));
              resultG += gleam * sunG * stripeG * (pearl?.43:.24) * max(.0,nl);
              resultG += gleam * keyLight * .22 * pow(1.-clamp(dot(softG,lookG),0.,1.),3.);
            #endif
            ${edged?'resultG += sunG * vec3(.32,.26,.145) * wear * facingG;':''}
            #if defined(SURFACE_timber) || defined(SURFACE_rock)
              float contact = 0.;
              for(int s=0;s<4;s++){
                vec3 delta = groundPos-footprint[s];
                float spread = dot(delta.xz,delta.xz);
                contact = max(contact,(1.-smoothstep(.04,.32,abs(delta.y)))*(.37*exp(-spread*19.)+.44*exp(-spread*78.)));
              }
              resultG *= 1.-contact*vec3(1.,.95,.73);
            #endif
            gl_FragColor.rgb = mix(outgoingLight,resultG,art);
          #endif
          #include <tonemapping_fragment>
        `)
      }
      if(edged) {
        const widths={timber:.012,rock:.018,brass:.005}
        const fields='varying vec4 vEdgeD; varying vec4 vBend;\n'
        shader.vertexShader=fields+'attribute vec4 edgeDistance; attribute vec4 edgeBend;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vEdgeD = edgeDistance;
          vBend = edgeBend;
        `)
        shader.fragmentShader=fields+'uniform float bevelPower;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          float brush = clamp(0.48 + (albedo.g-grainMean.g)*2.8 + fine.x*0.24,0.16,1.0);
          float widthG = ${widths[kind]} * mix(1.0,${kind==="rock"?2.15:1.26},art) * (0.48 + brush * 0.72);
          vec4 spanG = fwidth(vEdgeD);
          vec4 aaG = clamp(spanG*0.48,vec4(0.00005),vec4(widthG*1.8));
          vec4 bevelG = (1.0-smoothstep(vec4(widthG*.38)-aaG,vec4(widthG)+aaG,vEdgeD))*vBend;
          bevelG *= min(vec4(1.0),vec4(widthG*1.6)/max(spanG,vec4(0.0001)));
          #ifdef SURFACE_timber
            bevelG *= 1.0 - 0.54 * weights.x;
          #endif
          float convex = max(0.0,max(max(bevelG.x,bevelG.y),max(bevelG.z,bevelG.w)));
          float hollow = max(0.0,-min(min(bevelG.x,bevelG.y),min(bevelG.z,bevelG.w)));
          float strengthG = bevelPower * finishMix;
          float wear = convex * brush * strengthG;
          diffuseColor.rgb *= max(0.35,1.0-hollow*.46*strengthG);
          roughnessFactor = max(.16,roughnessFactor - wear*.23);
        `).replace('#include <lights_physical_fragment>',`
          vec4 activeG = max(vBend,vec4(0.0))*(1.0-smoothstep(0.0,widthG*1.4,vEdgeD));
          float gradX = dot(activeG,dFdx(vEdgeD));
          float gradY = dot(activeG,dFdy(vEdgeD));
          vec3 towardG = cross(gy,normal)*gradX + cross(normal,gx)*gradY;
          towardG *= inversesqrt(max(1e-20,dot(towardG,towardG)));
          vec3 rolled = normalize(normal - towardG * convex * 0.69);
          float facingG = 0.5;
          #if NUM_DIR_LIGHTS > 0
            facingG = smoothstep(-0.24,0.72,dot(rolled,directionalLights[0].direction));
          #endif
          normal = normalize(mix(normal,rolled,min(1.0,strengthG)));
          diffuseColor.rgb *= 1.0 + wear * (facingG * 0.85 - 0.26);
          diffuseColor.rgb += vec3(0.31,0.19,0.088) * facingG * wear;
          #include <lights_physical_fragment>
        `)
      }
      CelLight.inject(shader,kind,'art')
    }
    material.userData.finish = kind
    material.needsUpdate = true
    stats[kind] = (stats[kind] || 0) + 1
    return material
  }
  return {record,classify,apply,enabled,bevel,style,stats}
})()



