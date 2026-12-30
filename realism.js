// Realism upgrade for Three.js r160 — Battle of New York devastated skyline,
// cached PBR canvas textures, smoky dusk lighting, volumetric shafts & debris.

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

function canvasTexture(THREE, w, h, paint, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

// Cache building material variants so 50+ towers don't stall WebGL startup
let buildingMatCache = null;
function getBuildingMaterials(THREE) {
  if (buildingMatCache) return buildingMatCache;

  const makeVariant = (seed, scorchRatio) => {
    const rand = mulberry32(seed);
    const cols = 16;
    const rows = 32;
    const lit = Array.from({ length: cols * rows }, () => rand() < 0.16);
    const blown = Array.from({ length: cols * rows }, () => rand() < scorchRatio);

    const albedo = canvasTexture(THREE, 256, 512, (g) => {
      g.fillStyle = '#262930';
      g.fillRect(0, 0, 256, 512);

      // Soot streaks running down the facade
      for (let i = 0; i < 45; i++) {
        const x = rand() * 256;
        const w = 4 + rand() * 18;
        const grad = g.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, 'rgba(10,10,12,0.75)');
        grad.addColorStop(0.55, 'rgba(24,20,18,0.35)');
        grad.addColorStop(1, 'rgba(12,12,14,0.8)');
        g.fillStyle = grad;
        g.fillRect(x, 0, w, 512);
      }

      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * 16 + 3;
          const y = r * 16 + 4;
          if (blown[idx]) {
            g.fillStyle = '#0d0c0c';
            g.fillRect(x - 1, y - 1, 13, 11);
          } else {
            g.fillStyle = lit[idx] ? '#ffbe73' : '#151a22';
            g.fillRect(x, y, 10, 8);
          }
          idx++;
        }
      }
    });

    const emissive = canvasTexture(THREE, 256, 512, (g) => {
      g.fillStyle = '#000000';
      g.fillRect(0, 0, 256, 512);
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        const isFireFloor = r > 10 && r < 24 && rand() < 0.08;
        for (let c = 0; c < cols; c++) {
          const x = c * 16 + 3;
          const y = r * 16 + 4;
          if (isFireFloor && rand() < 0.65) {
            g.fillStyle = '#ff6a1a';
            g.fillRect(x, y, 10, 8);
          } else if (!blown[idx] && lit[idx]) {
            g.fillStyle = '#ffad5c';
            g.fillRect(x, y, 10, 8);
          }
          idx++;
        }
      }
    });

    const bump = canvasTexture(THREE, 256, 512, (g) => {
      g.fillStyle = '#9e9e9e';
      g.fillRect(0, 0, 256, 512);
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (blown[idx++]) {
            g.fillStyle = '#222222';
            g.fillRect(c * 16 + 2, r * 16 + 3, 12, 10);
          }
        }
      }
    });

    const side = new THREE.MeshStandardMaterial({
      map: albedo,
      emissiveMap: emissive,
      emissive: 0xff8c3b,
      emissiveIntensity: 1.25,
      bumpMap: bump,
      bumpScale: 0.55,
      metalness: 0.42,
      roughness: 0.68,
    });

    const roof = new THREE.MeshStandardMaterial({
      color: 0x1b1b1e,
      bumpMap: bump,
      bumpScale: 0.35,
      roughness: 0.92,
      metalness: 0.15,
    });

    return [side, side, roof, roof, side, side];
  };

  buildingMatCache = [
    makeVariant(101, 0.18),
    makeVariant(202, 0.34),
    makeVariant(303, 0.52),
  ];
  return buildingMatCache;
}

export function setupLook(THREE, renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Ashy Manhattan invasion sky: deep slate-smoke zenith, burning amber horizon
  const sky = canvasTexture(THREE, 16, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#10141d');
    grad.addColorStop(0.28, '#2b2a33');
    grad.addColorStop(0.45, '#7c432b');
    grad.addColorStop(0.55, '#d96b27');
    grad.addColorStop(0.68, '#4a2920');
    grad.addColorStop(1.0, '#161416');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 512);
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = sky;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(sky);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.95;
  pmrem.dispose();

  // Thick battle-smoke fog
  scene.fog = new THREE.FogExp2(0x5c3628, 0.0068);

  scene.children.filter((o) => o.isLight).forEach((o) => scene.remove(o));

  scene.add(new THREE.HemisphereLight(0xff9b6a, 0x1b1719, 1.1));

  const keySun = new THREE.DirectionalLight(0xff8844, 2.8);
  keySun.position.set(-45, 42, 24);
  keySun.castShadow = true;
  keySun.shadow.mapSize.set(1024, 1024);
  scene.add(keySun);

  const rim = new THREE.DirectionalLight(0x6da8d8, 1.1);
  rim.position.set(28, 22, -55);
  scene.add(rim);

  // Volumetric searchlight / breach beams cutting through smoke
  const shafts = new THREE.Group();
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xff8c42,
    transparent: true,
    opacity: 0.065,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 6; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(16, 165, 14, 1, true), shaftMat);
    cone.position.set(-55 + i * 22, 24, -85 - i * 16);
    cone.rotation.z = -0.36;
    cone.rotation.x = 0.22;
    shafts.add(cone);
  }
  shafts.name = 'volumetricShafts';
  scene.add(shafts);

  return envRT;
}

// Devastated tower with jagged/sheared top, exposed girders & optional tilt
export function makeBuilding(THREE, width, height, depth, seed = Math.floor(Math.random() * 1e6)) {
  const rand = mulberry32(seed);
  const mats = getBuildingMaterials(THREE);
  const variant = mats[Math.floor(rand() * mats.length)];

  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(width, height, depth, 2, 4, 2);

  // Shear & chip the upper roofline so buildings look struck rather than pristine boxes
  const pos = geo.attributes.position;
  const shearDir = rand() > 0.5 ? 1 : -1;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > height * 0.25) {
      const t = (y - height * 0.25) / (height * 0.75);
      pos.setY(i, y - t * t * height * 0.28 * (0.3 + rand() * 0.7));
      pos.setX(i, pos.getX(i) + shearDir * t * 0.85);
    }
  }
  geo.computeVertexNormals();
  geo.translate(0, height / 2, 0);

  const tower = new THREE.Mesh(geo, variant);
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  // Exposed steel rebar / broken antenna on damaged towers
  if (rand() > 0.35) {
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.8, roughness: 0.6 });
    const count = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 6 + rand() * 7, 6), beamMat);
      strut.position.set((rand() - 0.5) * width * 0.7, height * 0.78, (rand() - 0.5) * depth * 0.7);
      strut.rotation.set((rand() - 0.5) * 0.7, 0, (rand() - 0.5) * 0.9);
      group.add(strut);
    }
  }

  // Slight structural lean on heavily bombed blocks
  if (rand() > 0.72) {
    group.rotation.z = (rand() - 0.5) * 0.14;
    group.rotation.x = (rand() - 0.5) * 0.08;
  }

  return group;
}

// Builds scorched street ground, smoke plumes, floating rubble & ember particles
export function makeBattleOfNYEnvironment(THREE, scene) {
  const envGroup = new THREE.Group();
  envGroup.name = 'nyWarzoneEnv';

  const asphaltMap = canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = '#1d1c20';
    g.fillRect(0, 0, 256, 256);
    // Cracked lane markings & crater scorch rings
    g.fillStyle = 'rgba(255,210,150,0.16)';
    g.fillRect(124, 0, 8, 256);
    for (let i = 0; i < 6; i++) {
      const cx = Math.random() * 256;
      const cy = Math.random() * 256;
      const rad = 18 + Math.random() * 36;
      const grad = g.createRadialGradient(cx, cy, 2, cx, cy, rad);
      grad.addColorStop(0, 'rgba(255,110,30,0.22)');
      grad.addColorStop(0.55, 'rgba(10,8,8,0.85)');
      grad.addColorStop(1, 'rgba(29,28,32,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fill();
    }
  }, 6, 18);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 460),
    new THREE.MeshStandardMaterial({ map: asphaltMap, roughness: 0.9, metalness: 0.15 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -18, -60);
  ground.receiveShadow = true;
  envGroup.add(ground);

  // Rising smoke columns along the avenue
  const smokePlumes = [];
  const smokeGeo = new THREE.DodecahedronGeometry(6.5, 1);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0x2c2627,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  for (let i = 0; i < 18; i++) {
    const p = new THREE.Mesh(smokeGeo, smokeMat);
    p.position.set(
      (i % 2 ? 1 : -1) * (18 + Math.random() * 36),
      -12 + Math.random() * 34,
      -20 - Math.random() * 210
    );
    p.scale.setScalar(0.8 + Math.random() * 1.4);
    envGroup.add(p);
    smokePlumes.push({ mesh: p, drift: 0.4 + Math.random() * 0.6, spin: (Math.random() - 0.5) * 0.4 });
  }

  // Floating concrete rubble chunks
  const rubble = [];
  const rubbleGeo = new THREE.DodecahedronGeometry(1.1, 0);
  const rubbleMat = new THREE.MeshStandardMaterial({ color: 0x3b3738, roughness: 0.92, metalness: 0.1 });
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(rubbleGeo, rubbleMat);
    m.position.set(
      (Math.random() - 0.5) * 68,
      -14 + Math.random() * 36,
      -15 - Math.random() * 200
    );
    m.scale.setScalar(0.4 + Math.random() * 1.3);
    envGroup.add(m);
    rubble.push({ mesh: m, rx: Math.random() * 1.2, ry: Math.random() * 1.2 });
  }

  // Glowing embers rising from fires
  const emberCount = 260;
  const emberPositions = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPositions[i * 3] = (Math.random() - 0.5) * 80;
    emberPositions[i * 3 + 1] = -16 + Math.random() * 44;
    emberPositions[i * 3 + 2] = -10 - Math.random() * 190;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: 0xff8c3b,
      size: 0.9,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  envGroup.add(embers);

  scene.add(envGroup);

  return {
    update(dt, scrollSpeed) {
      for (const s of smokePlumes) {
        s.mesh.position.z += scrollSpeed * dt;
        s.mesh.position.y += s.drift * dt;
        s.mesh.rotation.y += s.spin * dt;
        if (s.mesh.position.y > 34) s.mesh.position.y = -14;
        if (s.mesh.position.z > 25) s.mesh.position.z = -215;
      }
      for (const r of rubble) {
        r.mesh.position.z += scrollSpeed * dt;
        r.mesh.rotation.x += r.rx * dt;
        r.mesh.rotation.y += r.ry * dt;
        if (r.mesh.position.z > 25) r.mesh.position.z = -205;
      }
      const attr = emberGeo.attributes.position;
      for (let i = 0; i < emberCount; i++) {
        let y = attr.getY(i) + (4.5 + (i % 5)) * dt;
        let z = attr.getZ(i) + scrollSpeed * dt;
        if (y > 30) y = -16;
        if (z > 25) z = -195;
        attr.setY(i, y);
        attr.setZ(i, z);
      }
      attr.needsUpdate = true;
    },
  };
}

// Keep your existing makeIronMan export intact for the next phase
export function makeIronMan(THREE) {
  const suit = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xb92b27, metalness: 0.78, roughness: 0.28, clearcoat: 0.65 });
  const accentMat = new THREE.MeshPhysicalMaterial({ color: 0xe8b34b, metalness: 0.88, roughness: 0.2, clearcoat: 0.75 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x5ae6ff, emissive: 0x5ae6ff, emissiveIntensity: 2.6, roughness: 0.1 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.2, 0.54), bodyMat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), accentMat);
  head.position.y = 1.1;
  suit.add(torso, head);
  suit.userData = { bodyMat, accentMat, coreMat, armPivots: null };
  return suit;
}
