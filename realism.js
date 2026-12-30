// Realism upgrade for Three.js r160 (procedural skyline, higher-poly suit,
// pseudo-RT reflections, volumetric light shafts, PBR canvas textures, HDRI-style rim rig).

export function setupLook(THREE, renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Sunset HDRI-like equirectangular sky dome
  const sky = canvasTexture(THREE, 16, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#132447');
    grad.addColorStop(0.32, '#4d5b96');
    grad.addColorStop(0.47, '#ff9f68');
    grad.addColorStop(0.54, '#d97b66');
    grad.addColorStop(1.0, '#2b2d3a');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 512);
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = sky;

  // PMREM environment map for metallic reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(sky);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.15;
  pmrem.dispose();

  scene.fog = new THREE.FogExp2(0x8c564a, 0.0042);

  // Clear stacked lights before installing cinematic rig
  scene.children.filter((o) => o.isLight).forEach((o) => scene.remove(o));

  const hemi = new THREE.HemisphereLight(0xb8d0ff, 0x4d3429, 1.35);
  scene.add(hemi);

  const keySun = new THREE.DirectionalLight(0xffcfa0, 3.2);
  keySun.position.set(-36, 54, 28);
  keySun.castShadow = true;
  keySun.shadow.mapSize.set(1024, 1024);
  scene.add(keySun);

  const rim = new THREE.DirectionalLight(0x6ad8ff, 1.45);
  rim.position.set(24, 18, -45);
  scene.add(rim);

  // Volumetric god-ray cones
  const shafts = new THREE.Group();
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xffbe85,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 5; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(18, 170, 16, 1, true), shaftMat);
    cone.position.set(-45 + i * 24, 26, -95 - i * 18);
    cone.rotation.z = -0.48;
    cone.rotation.x = 0.25;
    shafts.add(cone);
  }
  shafts.name = 'volumetricShafts';
  scene.add(shafts);

  return envRT;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Procedural tower with PBR albedo, emissive windows, roughness & bump maps. y = 0 is base.
export function makeBuilding(THREE, width, height, depth, seed = Math.floor(Math.random() * 1e6)) {
  const rand = mulberry32(seed);
  const cols = 16;
  const rows = 32;
  const lit = Array.from({ length: cols * rows }, () => rand() < 0.24);

  const albedoTex = canvasTexture(THREE, 256, 512, (g) => {
    g.fillStyle = '#384152';
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#242a36';
    for (let x = 0; x < 256; x += 16) g.fillRect(x, 0, 3, 512);
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * 16 + 4;
        const y = r * 16 + 5;
        g.fillStyle = lit[idx++] ? '#ffe2b3' : '#18202e';
        g.fillRect(x, y, 10, 8);
      }
    }
  });

  const emissiveTex = canvasTexture(THREE, 256, 512, (g) => {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, 256, 512);
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * 16 + 4;
        const y = r * 16 + 5;
        if (lit[idx++]) {
          g.fillStyle = rand() > 0.15 ? '#ffd494' : '#9be7ff';
          g.fillRect(x, y, 10, 8);
        }
      }
    }
  });

  const bumpTex = canvasTexture(THREE, 256, 512, (g) => {
    g.fillStyle = '#c8c8c8';
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#555555';
    for (let r = 0; r < rows; r++) g.fillRect(0, r * 16, 256, 3);
    for (let c = 0; c < cols; c++) g.fillRect(c * 16, 0, 3, 512);
  });

  const side = new THREE.MeshStandardMaterial({
    map: albedoTex,
    emissiveMap: emissiveTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.15,
    bumpMap: bumpTex,
    bumpScale: 0.35,
    metalness: 0.58,
    roughness: 0.32,
  });

  const roof = new THREE.MeshStandardMaterial({
    color: 0x262b36,
    bumpMap: bumpTex,
    bumpScale: 0.15,
    roughness: 0.82,
    metalness: 0.25,
  });

  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(width, height, depth);
  geo.translate(0, height / 2, 0);
  const tower = new THREE.Mesh(geo, [side, side, roof, roof, side, side]);
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  if (height > 36 && rand() > 0.45) {
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.45, 9, 10),
      new THREE.MeshStandardMaterial({ color: 0x8b95a5, metalness: 0.85, roughness: 0.25 })
    );
    spire.position.y = height + 4.5;
    group.add(spire);
  }

  return group;
}

function makeArmorMaps(THREE, baseHex, panelHex) {
  const map = canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 18 + Math.random() * 40, 1);
    }
    g.strokeStyle = panelHex;
    g.lineWidth = 2;
    for (let y = 32; y < 256; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
  });

  const roughnessMap = canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = '#5a5a5a';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 300; i++) {
      const v = 60 + Math.floor(Math.random() * 95);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(Math.random() * 256, Math.random() * 256, 12, 2);
    }
  });

  return { map, roughnessMap };
}

// Higher-poly Iron Man armor (~3.2 units tall, facing -Z) with clearcoat reflections
export function makeIronMan(THREE) {
  const suit = new THREE.Group();
  const bodyMaps = makeArmorMaps(THREE, '#b92b27', 'rgba(35,8,8,0.65)');
  const goldMaps = makeArmorMaps(THREE, '#e8b34b', 'rgba(70,42,8,0.55)');

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: bodyMaps.map,
    roughnessMap: bodyMaps.roughnessMap,
    metalness: 0.78,
    roughness: 0.28,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: goldMaps.map,
    roughnessMap: goldMaps.roughnessMap,
    metalness: 0.88,
    roughness: 0.2,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x5ae6ff,
    emissive: 0x5ae6ff,
    emissiveIntensity: 2.6,
    roughness: 0.1,
  });

  const addTo = (parent, geo, material, x, y, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const add = (geo, material, x, y, z = 0, rx = 0, ry = 0, rz = 0) =>
    addTo(suit, geo, material, x, y, z, rx, ry, rz);

  const helm = add(new THREE.SphereGeometry(0.32, 36, 28), bodyMat, 0, 1.38, 0);
  helm.scale.set(0.92, 1.08, 1.02);
  add(new THREE.BoxGeometry(0.36, 0.34, 0.14), accentMat, 0, 1.36, -0.26, 0.12);
  add(new THREE.BoxGeometry(0.18, 0.08, 0.08), accentMat, 0, 1.2, -0.29);
  add(new THREE.BoxGeometry(0.11, 0.04, 0.04), coreMat, -0.09, 1.41, -0.33, 0, 0, -0.14);
  add(new THREE.BoxGeometry(0.11, 0.04, 0.04), coreMat, 0.09, 1.41, -0.33, 0, 0, 0.14);
  add(new THREE.BoxGeometry(0.08, 0.14, 0.28), accentMat, 0, 1.62, -0.12, -0.25);

  add(new THREE.CylinderGeometry(0.14, 0.18, 0.2, 24), bodyMat, 0, 1.06, 0);
  add(new THREE.BoxGeometry(1.04, 0.56, 0.54), bodyMat, 0, 0.72, 0);
  add(new THREE.CylinderGeometry(0.42, 0.3, 0.52, 24), bodyMat, 0, 0.25, 0);
  add(new THREE.BoxGeometry(0.62, 0.18, 0.44), accentMat, 0, 0.0, 0);
  add(new THREE.TorusGeometry(0.15, 0.03, 14, 32), accentMat, 0, 0.73, -0.28);
  add(new THREE.CircleGeometry(0.13, 32), coreMat, 0, 0.73, -0.29, 0, Math.PI, 0);

  add(new THREE.CylinderGeometry(0.16, 0.2, 0.65, 20), accentMat, 0, 0.66, 0.3, 0.12);

  const armPivots = {};
  for (const s of [-1, 1]) {
    // Pivot anchored at the shoulder socket so arms raise/aim cleanly
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.64, 0.82, 0);
    suit.add(pivot);
    armPivots[s < 0 ? 'left' : 'right'] = pivot;

    const pauldron = addTo(pivot, new THREE.SphereGeometry(0.28, 28, 20), bodyMat, 0, 0, 0);
    pauldron.scale.set(1.15, 0.85, 1.0);
    addTo(pivot, new THREE.CapsuleGeometry(0.12, 0.32, 10, 20), accentMat, s * 0.08, -0.36, 0, 0, 0, s * 0.15);
    addTo(pivot, new THREE.CapsuleGeometry(0.13, 0.38, 10, 20), bodyMat, s * 0.14, -0.8, -0.06, 0.15, 0, s * 0.1);
    addTo(pivot, new THREE.SphereGeometry(0.08, 16, 16), coreMat, s * 0.16, -1.06, -0.1);

    add(new THREE.CapsuleGeometry(0.17, 0.42, 10, 20), accentMat, s * 0.24, -0.45, 0);
    add(new THREE.CapsuleGeometry(0.18, 0.48, 10, 20), bodyMat, s * 0.24, -1.06, 0.03);
    add(new THREE.CylinderGeometry(0.14, 0.19, 0.18, 24), accentMat, s * 0.24, -1.42, 0.03);
    add(new THREE.ConeGeometry(0.13, 0.6, 24), coreMat, s * 0.24, -1.78, 0.03, Math.PI, 0, 0);
    add(new THREE.BoxGeometry(0.28, 0.36, 0.06), bodyMat, s * 0.24, 0.72, 0.3, 0.25, 0, s * -0.18);
  }

  suit.userData = { bodyMat, accentMat, coreMat, armPivots };
  return suit;
}

function canvasTexture(THREE, w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}
