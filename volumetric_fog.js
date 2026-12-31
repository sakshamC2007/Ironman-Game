export function createVolumetricFog(THREE, scene, opts = {}) {
  const group = new THREE.Group();
  group.name = "volumetricFogGroup";
  scene.add(group);

  const fogColor = new THREE.Color(opts.color ?? 0x6f7f8c);
  const sunColor = new THREE.Color(opts.sunColor ?? 0xdbeeff);
  const shaftCount = opts.shaftCount ?? 6;
  const layerCount = opts.layerCount ?? 5;

  const fogUniforms = {
    uTime: { value: 0 },
    uColor: { value: fogColor.clone() },
    uSunColor: { value: sunColor.clone() },
    uOpacity: { value: opts.opacity ?? 0.24 },
  };

  const fogShaderMat = new THREE.ShaderMaterial({
    uniforms: fogUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying float vViewZ;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewZ = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uSunColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vViewZ;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float edgeX = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
        float edgeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        vec2 drift = vec2(uTime * 0.06, -uTime * 0.14);
        float n = fbm(vUv * vec2(4.0, 8.0) + drift);
        float distFade = smoothstep(8.0, 45.0, vViewZ) * smoothstep(260.0, 90.0, vViewZ);
        float alpha = edgeX * edgeY * n * distFade * uOpacity;
        vec3 col = mix(uColor, uSunColor, smoothstep(0.5, 1.0, n) * 0.35);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const slabs = [];
  for (let i = 0; i < layerCount; i++) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(62, 210), fogShaderMat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, -16 + i * 3.8, -85);
    group.add(plane);
    slabs.push(plane);
  }

  const shaftUniforms = {
    uColor: { value: sunColor.clone() },
    uIntensity: { value: opts.shaftIntensity ?? 0.13 },
  };

  const shaftMat = new THREE.ShaderMaterial({
    uniforms: shaftUniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying float vY;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        vY = uv.y;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying float vY;
      void main() {
        float fresnel = pow(abs(dot(vNormal, vViewDir)), 1.85);
        float vFade = smoothstep(0.0, 0.25, vY) * smoothstep(1.0, 0.15, vY);
        gl_FragColor = vec4(uColor, fresnel * vFade * uIntensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const shafts = [];
  const coneGeo = new THREE.ConeGeometry(16, 95, 20, 1, true);
  for (let i = 0; i < shaftCount; i++) {
    const shaft = new THREE.Mesh(coneGeo, shaftMat);
    shaft.position.set((i % 2 === 0 ? -1 : 1) * (10 + (i % 3) * 6), 24, -30 - i * 32);
    shaft.rotation.z = i % 2 === 0 ? -0.38 : -0.32;
    shaft.rotation.x = 0.18;
    group.add(shaft);
    shafts.push(shaft);
  }

  return {
    setSectorColors(fogHex, sunHex) {
      fogUniforms.uColor.value.setHex(fogHex);
      fogUniforms.uSunColor.value.setHex(sunHex);
      shaftUniforms.uColor.value.setHex(sunHex);
    },
    update(dt, speed = 0) {
      fogUniforms.uTime.value += dt * (1 + speed * 0.04);
      for (const s of shafts) {
        s.position.z += speed * dt * 0.85;
        if (s.position.z > 25) s.position.z -= shaftCount * 32;
      }
    },
  };
}
