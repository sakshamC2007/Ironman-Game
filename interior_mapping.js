export function createInteriorMappingMaterial(THREE, opts = {}) {
  const roomsX = opts.roomsX ?? 6.0;
  const roomsY = opts.roomsY ?? 12.0;
  const roomDepth = opts.roomDepth ?? 0.65;
  const litChance = opts.litChance ?? 0.35;
  const wallColor = new THREE.Color(opts.wallColor ?? 0x6e6a66);
  const frameColor = new THREE.Color(opts.frameColor ?? 0x2a2e33);
  const warmLight = new THREE.Color(opts.warmLight ?? 0xffd29d);
  const coolLight = new THREE.Color(opts.coolLight ?? 0xb8e0ff);
  const seed = opts.seed ?? 1.0;

  return new THREE.ShaderMaterial({
    uniforms: {
      uRooms: { value: new THREE.Vector2(roomsX, roomsY) },
      uRoomDepth: { value: roomDepth },
      uLitChance: { value: litChance },
      uWallColor: { value: wallColor },
      uFrameColor: { value: frameColor },
      uWarmLight: { value: warmLight },
      uCoolLight: { value: coolLight },
      uSeed: { value: seed },
      uFogColor: { value: new THREE.Color(opts.fogColor ?? 0x6f7f8c) },
      uFogDensity: { value: opts.fogDensity ?? 0.0045 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vObjPos;
      varying vec3 vObjCam;
      varying float vFogDepth;

      void main() {
        vUv = uv;
        vObjPos = position;
        vObjCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec2 uRooms;
      uniform float uRoomDepth;
      uniform float uLitChance;
      uniform vec3 uWallColor;
      uniform vec3 uFrameColor;
      uniform vec3 uWarmLight;
      uniform vec3 uCoolLight;
      uniform float uSeed;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec2 vUv;
      varying vec3 vObjPos;
      varying vec3 vObjCam;
      varying float vFogDepth;

      float hash(vec2 p) {
        return fract(sin(dot(p + uSeed, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec2 grid = vUv * uRooms;
        vec2 cell = floor(grid);
        vec2 f = fract(grid);

        // Window frame mask (leaves concrete mullions between rooms)
        float borderX = step(0.11, f.x) * step(f.x, 0.89);
        float borderY = step(0.14, f.y) * step(f.y, 0.88);
        float isGlass = borderX * borderY;

        if (isGlass < 0.5) {
          vec3 col = uWallColor * (0.85 + 0.15 * hash(cell));
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          gl_FragColor = vec4(mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0)), 1.0);
          return;
        }

        // Normalize view ray inside local room cube [0..1, 0..1, 0..depth]
        vec3 ray = normalize(vObjPos - vObjCam);
        vec2 winUv = (f - vec2(0.11, 0.14)) / vec2(0.78, 0.74);

        // Map view direction onto room plane
        vec2 dir = ray.xy / max(0.25, abs(ray.z));
        vec3 ro = vec3(winUv, 0.0);
        vec3 rd = normalize(vec3(dir, -1.0));

        // Ray-box intersection against room walls
        float tX = ((rd.x > 0.0 ? 1.0 : 0.0) - ro.x) / (abs(rd.x) < 0.0001 ? 0.0001 : rd.x);
        float tY = ((rd.y > 0.0 ? 1.0 : 0.0) - ro.y) / (abs(rd.y) < 0.0001 ? 0.0001 : rd.y);
        float tZ = (-uRoomDepth - ro.z) / rd.z;

        float t = min(min(tX, tY), tZ);
        vec3 hit = ro + rd * t;

        // Per-room lighting & type
        float rLit = hash(cell * 1.37);
        float rWarm = hash(cell * 2.91);
        bool isLit = rLit < uLitChance;
        vec3 lightTint = rWarm > 0.45 ? uWarmLight : uCoolLight;

        // Shade ceiling / floor / walls
        vec3 roomCol = vec3(0.08, 0.09, 0.11);
        if (t == tZ) {
          // Back wall
          roomCol = isLit ? lightTint * 0.55 : vec3(0.07, 0.08, 0.10);
          // Subtle back-wall blind/silhouette band
          float band = step(0.58, hit.y);
          roomCol *= mix(1.0, 0.62, band);
        } else if (t == tY) {
          // Ceiling vs floor
          bool isCeil = rd.y > 0.0;
          if (isCeil) {
            roomCol = isLit ? lightTint * 0.95 : vec3(0.10, 0.11, 0.13);
          } else {
            roomCol = isLit ? lightTint * 0.30 : vec3(0.05, 0.05, 0.06);
          }
        } else {
          // Side walls
          roomCol = isLit ? lightTint * 0.40 : vec3(0.06, 0.07, 0.09);
        }

        // Subtle glass tint & reflection Fresnel
        float glassRim = pow(1.0 - abs(rd.z), 3.0);
        roomCol = mix(roomCol, uFogColor * 0.55, glassRim * 0.38);

        // Apply scene fog
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        gl_FragColor = vec4(mix(roomCol, uFogColor, clamp(fogFactor, 0.0, 1.0)), 1.0);
      }
    `,
  });
}

export function updateInteriorFog(materials, fogHex, density = 0.0045) {
  for (const m of materials) {
    if (m?.uniforms?.uFogColor) {
      m.uniforms.uFogColor.value.setHex(fogHex);
      m.uniforms.uFogDensity.value = density;
    }
  }
}
