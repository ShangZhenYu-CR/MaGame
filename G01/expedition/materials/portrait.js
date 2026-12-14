window.IslandPortrait = (() => {
  const active = {value:1}
  const contacts = {value:Array.from({length:4},()=>new THREE.Vector3(0,-100,0))}
  const soles = new WeakMap()
  function track(actor,slot) {
    const model = actor?.mesh
    const targets = contacts.value
    if(!model || !actor.root.visible || !model.visible || !actor.slot.visible) {
      targets[slot].y = targets[slot+1].y = -100
      return
    }
    if(!soles.has(model))soles.set(model,['Left','Right'].map(side=>model.getObjectByName('mixamorig'+side+'ToeBase')))
    soles.get(model).forEach((bone,i)=>bone.getWorldPosition(targets[slot+i]))
  }
  function shade(mesh) {
    const material = mesh.material.clone()
    mesh.material = material
    const head = material.name === 'Portrait'
    material.customProgramCacheKey = () => head ? 'island-face-v2' : 'island-portrait-v1'
    material.onBeforeCompile = shader => {
      if(head){
        for(const stage of ['vertex','fragment']){
          const chunk='uv_pars_'+stage
          const uv=THREE.ShaderChunk[chunk].replace('varying vec2 vUv;',`
            #if __VERSION__ >= 300
              centroid varying vec2 vUv;
            #else
              varying vec2 vUv;
            #endif
          `)
          shader[stage+'Shader']=shader[stage+'Shader'].replace('#include <'+chunk+'>',uv)
        }
        const faceMap=THREE.ShaderChunk.map_fragment.replace('texture2D( map, vUv )','texture2D( map, vUv, -2.0 )')
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',faceMap)
      }
      shader.uniforms.portraitMode = active
      shader.uniforms.paintMode = IslandFinish.style
      shader.fragmentShader = 'uniform float portraitMode; uniform float paintMode;\n' + shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          vec3 ink = diffuseColor.rgb;
          vec3 eye = normalize(vViewPosition);
          vec3 key = directionalLights[0].direction;
          vec3 sunlight = directionalLights[0].color;
          float lum = dot(ink,vec3(.23,.66,.11));
          float skin = smoothstep(.024,.14,ink.r-ink.b) * smoothstep(.02,.10,ink.g-ink.b) * smoothstep(.05,.20,lum);
          float hair = 1.0-smoothstep(.018,.078,lum);
          vec3 base = mix(vec3(lum),ink,1.17-.23*skin);
          base = max(base,vec3(.002));
          base = mix(base,base*vec3(1.04,1.08,1.13)+vec3(.046,.026,.023),skin);
          base += hair * vec3(.008,.01,.018);
          float lightFace = dot(normal,key);
          float shade = smoothstep(-.16,.01,lightFace+skin*.13);
          float sunlit = smoothstep(.62,.77,lightFace);
          float bright = clamp(dot(sunlight,vec3(.22,.68,.1)),.0,1.6);
          vec3 shadow = mix(vec3(.38,.44,.66),vec3(.68,.51,.56),skin);
          vec3 direct = mix(shadow,vec3(.99,.95,.87),shade) + sunlit * vec3(.14,.105,.066);
          vec3 exposureG = sunlight*.44 + .19 + .24 * irradiance;
          vec3 painted = base * direct * exposureG;
          float grazing = 1.0-clamp(dot(normal,eye),0.0,1.0);
          float rim = smoothstep(.61,.84,grazing) * smoothstep(-.26,.45,lightFace);
          painted += rim * (.045+.16*base) * sunlight;
          painted *= 1.0-.44*smoothstep(.78,.96,grazing)*(1.0-shade);
          float gleam = smoothstep(.76,.85,dot(normal,normalize(eye+key)));
          painted += vec3(.037,.032,.043)*bright*hair*gleam;
          painted += reflectedLight.directDiffuse * .16;
          gl_FragColor.rgb = mix(outgoingLight,painted,portraitMode*paintMode*.86);
        #endif
        #include <tonemapping_fragment>
      `)
      CelLight.inject(shader,'hero','portraitMode*paintMode')
    }
  }
  function leaves(material) {
    material.customProgramCacheKey = () => 'island-frond'
    material.onBeforeCompile = shader => {
      shader.uniforms.paintMode = IslandFinish.style
      shader.vertexShader = 'varying vec2 leafUV;\n' + shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        leafUV = uv;
      `)
      shader.fragmentShader = 'varying vec2 leafUV; uniform float paintMode;\n' + shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          float blade = abs(leafUV.y-.5);
          float sun = dot(normal,directionalLights[0].direction);
          float bands = fract(leafUV.x*22. - blade*2.4 + .16*sin(leafUV.x*24.));
          float ridge = 1.-smoothstep(.0,.046,blade);
          float edge = smoothstep(.32,.49,blade);
          vec3 green = mix(vec3(.018,.16,.115),vec3(.48,.73,.078),smoothstep(.05,.96,leafUV.x));
          green = mix(green,diffuseColor.rgb,.32);
          green *= .84+.16*smoothstep(.04,.4,bands)+.21*ridge;
          green *= mix(vec3(.38,.56,.72),vec3(1.13,1.06,.80),smoothstep(-.18,.2,sun));
          green += edge*vec3(.12,.12,.004)*smoothstep(.25,.9,leafUV.x);
          gl_FragColor.rgb = mix(outgoingLight,green*(directionalLights[0].color*.48+.14),paintMode*.75);
        #endif
        #include <tonemapping_fragment>
      `)
      CelLight.inject(shader,'leaf','paintMode')
    }
  }
  return {active,shade,leaves,contacts,track}
})()
