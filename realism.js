function createArmorTexturePack(THREE, opts = {}) {
  const size = opts.size ?? 512;
  const seed = opts.seed ?? 19;

  const makeCanvas = () => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    return c;
  };

  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  const bumpCanvas = makeCanvas();
  const bg = bumpCanvas.getContext("2d");
  bg.fillStyle = "#888";
  bg.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const w = 18 + rand() * 75;
    const v = Math.floor(115 + rand() * 35);
    bg.fillStyle = `rgb(${v},${v},${v})`;
    bg.fillRect(x, y, w, 1);
  }

  bg.strokeStyle = "#262626";
  bg.lineWidth = 4;
  const step = size / 4;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    bg.beginPath(); bg.moveTo(p, 0); bg.lineTo(p, size); bg.stroke();
    bg.beginPath(); bg.moveTo(0, p); bg.lineTo(size, p); bg.stroke();
  }

  const roughCanvas = makeCanvas();
  const rg = roughCanvas.getContext("2d");
  rg.fillStyle = "#484848";
  rg.fillRect(0, 0, size, size);

  for (let i = 0; i < 400; i++) {
    const x = rand() * size, y = rand() * size;
    const r = 4 + rand() * 18;
    const v = Math.floor(55 + rand() * 65);
    rg.fillStyle = `rgba(${v},${v},${v},0.35)`;
    rg.fillRect(x, y, r, 2);
  }

  const setup = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    bumpMap: setup(bumpCanvas),
    roughnessMap: setup(roughCanvas),
  };
}

export function setupLook(THREE, renderer, scene) {
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const hemi = new THREE.HemisphereLight(0xdbeeff, 0x3b3532, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 1.85);
  sun.position.set(28, 52, 34);
  sun.castShadow = true;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0x6da8d6, 0.55);
  fill.position.set(-24, 18, -28);
  scene.add(fill);
}

export function makeBattleOfNYEnvironment(THREE, scene) {
  const env = new THREE.Group();
  env.name = "nyWarzoneEnv";

  const roadCanvas = document.createElement("canvas");
  roadCanvas.width = 256;
  roadCanvas.height = 512;
  const g = roadCanvas.getContext("2d");
  g.fillStyle = "#2b2d30";
  g.fillRect(0, 0, 256, 512);
  g.fillStyle = "#d9a938";
  g.fillRect(122, 0, 4, 512);
  g.fillRect(130, 0, 4, 512);
  g.fillStyle = "#d0d4d8";
  for (let y = 0; y < 512; y += 64) {
    g.fillRect(58, y, 5, 34);
    g.fillRect(193, y, 5, 34);
  }
  const roadTex = new THREE.CanvasTexture(roadCanvas);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(1, 14);
  roadTex.colorSpace = THREE.SRGBColorSpace;

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 520),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88, metalness: 0.08 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -17.95, -90);
  env.add(road);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshStandardMaterial({ color: 0x35363a, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -18.02, -90);
  env.add(ground);

  scene.add(env);

  return {
    env,
    update(dt, speed) {
      if (roadTex) roadTex.offset.y += (speed * dt * 14) / 520;
    },
  };
}

export function makeIronMan(THREE) {
  const tex = createArmorTexturePack(THREE, { size: 512, seed: 23 });

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xb92b27,
    metalness: 0.9,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    bumpMap: tex.bumpMap,
    bumpScale: 0.028,
    roughnessMap: tex.roughnessMap,
    emissive: new THREE.Color(0x000000),
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xefc058,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    bumpMap: tex.bumpMap,
    bumpScale: 0.02,
    roughnessMap: tex.roughnessMap,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x161a20,
    metalness: 0.82,
    roughness: 0.38,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x7ef2ff,
    emissive: 0x5ae6ff,
    emissiveIntensity: 2.8,
    roughness: 0.1,
    metalness: 0.05,
  });

  const plumeOuterMat = new THREE.MeshBasicMaterial({
    color: 0x38d6ff,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const plumeCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const group = new THREE.Group();

  // Tapered armored torso
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.34, 1.02, 22), bodyMat);
  chest.scale.set(1.16, 1, 0.66);
  chest.position.set(0, 0.38, 0);
  group.add(chest);

  // Sculpted pectoral armor plates + collar
  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.2), bodyMat);
    pec.position.set(side * 0.22, 0.56, 0.24);
    pec.rotation.y = side * -0.24;
    pec.rotation.z = side * 0.1;
    group.add(pec);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.22), accentMat);
    trim.position.set(side * 0.22, 0.42, 0.26);
    trim.rotation.y = side * -0.24;
    group.add(trim);

    const trap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.36), accentMat);
    trap.position.set(side * 0.34, 0.84, 0.02);
    trap.rotation.z = side * -0.28;
    group.add(trap);
  }

  // Segmented abs & pelvic belt
  const abCore = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.28, 0.52, 16), jointMat);
  abCore.scale.set(1.04, 1, 0.68);
  abCore.position.set(0, -0.32, 0);
  group.add(abCore);

  for (let i = 0; i < 2; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42 - i * 0.04, 0.11, 0.24), bodyMat);
    rib.position.set(0, -0.18 - i * 0.16, 0.19);
    group.add(rib);
  }

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.18, 16), accentMat);
  belt.scale.set(1.08, 1, 0.72);
  belt.position.set(0, -0.58, 0);
  group.add(belt);

  // Arc reactor bezel & core
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 12, 28), accentMat);
  bezel.position.set(0, 0.47, 0.36);
  group.add(bezel);

  const core = new THREE.Mesh(new THREE.CircleGeometry(0.115, 24), coreMat);
  core.position.set(0, 0.47, 0.366);
  group.add(core);

  // Back flight stabilizer spine & flap vents
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.74, 0.16), bodyMat);
  backPlate.position.set(0, 0.38, -0.3);
  group.add(backPlate);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.05), accentMat);
    wing.position.set(side * 0.36, 0.48, -0.34);
    wing.rotation.y = side * 0.22;
    wing.rotation.z = side * -0.12;
    group.add(wing);
  }

  // Sculpted neck + helmet with recessed visor slit
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.22, 14), jointMat);
  neck.position.set(0, 0.94, 0);
  group.add(neck);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.285, 24, 18), bodyMat);
  helmet.scale.set(0.88, 1.15, 1.06);
  helmet.position.set(0, 1.22, 0.02);
  group.add(helmet);

  const faceplate = new THREE.Mesh(
    new THREE.SphereGeometry(0.262, 20, 16, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.24, Math.PI * 0.58),
    accentMat
  );
  faceplate.position.set(0, 1.19, 0.095);
  faceplate.rotation.y = Math.PI / 2;
  group.add(faceplate);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.22), accentMat);
  jaw.position.set(0, 0.98, 0.13);
  group.add(jaw);

  const eyeGeo = new THREE.BoxGeometry(0.098, 0.028, 0.03);
  for (const sx of [-0.084, 0.084]) {
    const eye = new THREE.Mesh(eyeGeo, coreMat);
    eye.position.set(sx, 1.24, 0.305);
    eye.rotation.z = sx > 0 ? 0.18 : -0.18;
    group.add(eye);
  }

  function makePlume(parent, x, y, z, baseRadius, baseLength, rotX = 0, rotZ = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(rotX, 0, rotZ);

    const outerGeo = new THREE.ConeGeometry(baseRadius, baseLength, 16, 1, true);
    outerGeo.rotateX(Math.PI);
    outerGeo.translate(0, -baseLength * 0.5, 0);
    const outer = new THREE.Mesh(outerGeo, plumeOuterMat);

    const innerGeo = new THREE.ConeGeometry(baseRadius * 0.44, baseLength * 0.64, 12, 1, true);
    innerGeo.rotateX(Math.PI);
    innerGeo.translate(0, -baseLength * 0.32, 0);
    const inner = new THREE.Mesh(innerGeo, plumeCoreMat);

    g.add(outer, inner);
    parent.add(g);
    return g;
  }

  const thrusterPlumes = [];

  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.66, 0.68, 0);

    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), bodyMat);
    pauldron.scale.set(0.95, 0.72, 0.96);
    pauldron.position.set(side * 0.04, 0.05, 0);
    pivot.add(pauldron);

    const pauldronTrim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 18), accentMat);
    pauldronTrim.rotation.y = Math.PI / 2;
    pauldronTrim.position.set(side * 0.04, 0.05, 0);
    pivot.add(pauldronTrim);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.44, 6, 12), accentMat);
    upper.position.set(side * 0.04, -0.32, 0);
    pivot.add(upper);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.086, 10, 10), jointMat);
    elbow.position.set(side * 0.04, -0.62, 0);
    pivot.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.082, 0.56, 12), bodyMat);
    forearm.position.set(side * 0.04, -0.92, 0.03);
    pivot.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.1, 12), accentMat);
    cuff.position.set(side * 0.04, -1.16, 0.03);
    pivot.add(cuff);

    const palm = new THREE.Mesh(new THREE.CircleGeometry(0.068, 14), coreMat);
    palm.rotation.x = Math.PI / 2;
    palm.position.set(side * 0.04, -1.215, 0.03);
    pivot.add(palm);

    thrusterPlumes.push(makePlume(pivot, side * 0.04, -1.21, 0.03, 0.12, 1.25, 0, side * 0.18));

    group.add(pivot);
    return pivot;
  }

  for (const sx of [-0.23, 0.23]) {
    const side = Math.sign(sx);

    const hip = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), jointMat);
    hip.position.set(sx, -0.68, 0);
    group.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.54, 6, 12), accentMat);
    thigh.position.set(sx, -0.98, 0);
    group.add(thigh);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bodyMat);
    knee.position.set(sx, -1.36, 0.04);
    group.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.098, 0.68, 14), bodyMat);
    shin.position.set(sx, -1.78, -0.02);
    group.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.38), accentMat);
    boot.position.set(sx, -2.16, 0.07);
    group.add(boot);

    const bootGlow = new THREE.Mesh(new THREE.CircleGeometry(0.088, 14), coreMat);
    bootGlow.rotation.x = Math.PI / 2;
    bootGlow.position.set(sx, -2.275, 0.04);
    group.add(bootGlow);

    thrusterPlumes.push(makePlume(group, sx, -2.27, 0.04, 0.19, 1.75, 0.18, side * -0.05));
  }

  const armPivots = { left: makeArm(-1), right: makeArm(1) };
  group.userData = { bodyMat, accentMat, coreMat, armPivots, thrusterPlumes };
  return group;
}
