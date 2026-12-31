export function createVolumetricBeam(THREE, scene, opts = {}) {
  const group = new THREE.Group();
  group.name = "volumetricBeamGroup";
  group.visible = false;
  scene.add(group);

  const uniforms = {
    uTime: { value: 0 },
    uCoreColor: { value: new THREE.Color(opts.coreColor ?? 0x5ae6ff) },
    uEdgeColor: { value: new THREE.Color(opts.edgeColor ?? 0x1688ff) },
    uIntensity: { value: opts.intensity ?? 1.25 },
    uMode: { value: 0.0 }, // 0 = lance beam, 1 = flame cone
  };

  // Inner scrolling plasma/fire core
  const coreGeo = new THREE.CylinderGeometry(0.28, 0.72, 1, 20, 12, true);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, -0.5);

  const coreMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uEdgeColor;
      uniform float uIntensity;
      uniform float uMode;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float along = vUv.y;
        float lengthFade = smoothstep(0.0, 0.08, along) * smoothstep(1.0, 0.12, along);
        float speed = mix(7.5, 13.0, uMode);
        float swirl = noise(vec2(vUv.x * mix(6.0, 10.0, uMode), along * 5.0 - uTime * speed));
        float streaks = 0.65 + 0.35 * sin(vUv.x * 18.8495 + uTime * 16.0 + swirl * 4.0);
        float fresnel = pow(abs(dot(vNormal, vViewDir)), 0.75);

        vec3 col = mix(uEdgeColor, uCoreColor, clamp(swirl * 0.8 + fresnel * 0.5, 0.0, 1.0));
        float alpha = lengthFade * streaks * (0.45 + 0.55 * swirl) * uIntensity;
        gl_FragColor = vec4(col * (1.2 + swirl * 0.6), clamp(alpha, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Outer volumetric halo shell
  const haloGeo = new THREE.CylinderGeometry(0.65, 1.85, 1, 20, 8, true);
  haloGeo.rotateX(Math.PI / 2);
  haloGeo.translate(0, 0, -0.5);

  const haloMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uEdgeColor;
      uniform float uIntensity;
      uniform float uMode;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float along = vUv.y;
        float fade = smoothstep(0.0, 0.14, along) * smoothstep(1.0, 0.05, along);
        float edge = pow(abs(dot(vNormal, vViewDir)), mix(1.4, 0.85, uMode));
        float pulse = 0.82 + 0.18 * sin(uTime * 22.0 - along * 12.0);
        gl_FragColor = vec4(uEdgeColor, fade * edge * pulse * uIntensity * 0.52);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  group.add(coreMesh, haloMesh);

  return {
    group,
    setVisible(on) {
      group.visible = Boolean(on);
    },
    configure(mode) {
      if (mode === "flame") {
        uniforms.uMode.value = 1.0;
        uniforms.uCoreColor.value.setHex(0xffd166);
        uniforms.uEdgeColor.value.setHex(0xff5a1f);
        uniforms.uIntensity.value = 1.45;
      } else {
        uniforms.uMode.value = 0.0;
        uniforms.uCoreColor.value.setHex(0xe8fbff);
        uniforms.uEdgeColor.value.setHex(0x5ae6ff);
        uniforms.uIntensity.value = 1.25;
      }
    },
    update({ origin, yaw, length, width, dt, time }) {
      uniforms.uTime.value = time;
      group.position.copy(origin);
      group.rotation.set(0, yaw, 0);
      group.scale.set(width, width, length);
      const jitter = 1 + Math.sin(time * 48) * 0.04 * (dt > 0 ? 1 : 0);
      coreMesh.scale.set(jitter, jitter, 1);
      haloMesh.scale.set(1.15 * jitter, 1.15 * jitter, 1.04);
    },
    dispose() {
      coreGeo.dispose();
      haloGeo.dispose();
      coreMat.dispose();
      haloMat.dispose();
    },
  };
}
