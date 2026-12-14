window.CelLight = (() => {
  const active = {value:1}
  function inject(shader, mode, mask) {
    shader.uniforms.celActive = active
    const hero = mode === 'hero'
    const leaf = mode === 'leaf'
    const metal = mode === 'brass'
    shader.fragmentShader = 'uniform float celActive;\n' + shader.fragmentShader.replace('#include <tonemapping_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        {
          vec3 lightDirC = directionalLights[0].direction;
          vec3 sunC = directionalLights[0].color;
          vec3 eyeC = normalize(vViewPosition);
          float visibilityC = 1.0;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            DirectionalLightShadow shadowC = directionalLightShadows[0];
            visibilityC = getShadow(directionalShadowMap[0],shadowC.shadowMapSize,shadowC.shadowBias,shadowC.shadowRadius,vDirectionalShadowCoord[0]);
          #endif
          float shadowBand = ${leaf?'1.0':'smoothstep(.32,.68,visibilityC)'};
          ${hero?'shadowBand = mix(shadowBand,1.0,skin*.48);':''}
          vec3 nC = normal;
          ${hero||leaf?'':'nC = normalize(mix(normal, normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition))),.36));'}
          float ndlC = dot(nC,lightDirC);
          float thresholdC = ${hero?'-.055 - skin*.14':leaf?'-.19':'.12'};
          float transitionC = clamp(fwidth(ndlC)*.53,.015,.065);
          float facingC = smoothstep(thresholdC-transitionC,thresholdC+transitionC,ndlC);
          float litC = facingC*shadowBand;
          float highC = smoothstep(.735,.764,ndlC)*litC;
          vec3 pigmentC = ${hero?'base':leaf?'green':'diffuseColor.rgb'};
          vec3 coolC = ${hero?'mix(vec3(.31,.345,.57),vec3(.72,.47,.52),skin)':leaf?'vec3(.19,.34,.44)':'vec3(.29,.385,.64)'};
          vec3 skyC = vec3(.23,.32,.51);
          #if NUM_HEMI_LIGHTS > 0
            skyC = hemisphereLights[0].skyColor*.29;
          #endif
          vec3 ambientC = coolC * (.33 + skyC);
          vec3 litColorC = .15 + skyC*.27 + sunC*vec3(.56,.545,.505);
          ambientC *= .82 + .18*min(1.,sunC.g);
          vec3 c = pigmentC * mix(ambientC,litColorC,litC);
          c += pigmentC * highC * sunC * vec3(.115,.092,.067);
          ${hero?'c += pigmentC * (1.0-litC) * vec3(.092,.115,.185) * (1.0-smoothstep(.42,1.32,sunC.g));':''}
          float rimC = smoothstep(.74,.81,1.-clamp(dot(nC,eyeC),0.,1.));
          c += rimC * shadowBand * smoothstep(-.25,.38,ndlC) * sunC * (.024+pigmentC*.12);
          c += max(reflectedLight.directDiffuse-pigmentC*sunC*max(ndlC,0.)*visibilityC,vec3(0.))*.42;
          ${hero?'c += vec3(.026,.028,.04)*hair*gleam*bright*shadowBand;':''}
          ${metal?'c += max(gl_FragColor.rgb - pigmentC*.92,vec3(0.))*.54*shadowBand;':''}
          gl_FragColor.rgb = mix(gl_FragColor.rgb,c,celActive * ${mask} * ${metal?'.56':hero?'.86':'.78'});
        }
      #endif
      #include <tonemapping_fragment>
    `)
  }
  return {active,inject}
})()
