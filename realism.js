// Realism upgrade for Three.js r160 — Overcast Avengers-style Manhattan,
// daylight haze, glass/stone towers, flanking city blocks & full armor.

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

let buildingMatCache = null;
function getBuildingMaterials(THREE) {
  if (buildingMatCache) return buildingMatCache;

  const makeVariant = (seed, baseTone, damageRatio) => {
    const rand = mulberry32(seed);
    const cols = 16;
    const rows = 32;
    const lit = Array.from({ length: cols * rows }, () => rand() < 0.12);
    const blown = Array.from({ length: cols * rows }, () => rand() < damageRatio);

    const albedo = canvasTexture(THREE, 256, 512, (g) => {
      g.fillStyle = baseTone;
      g.fillRect(0, 0, 256, 512);

      // Architectural curtain-wall grid
      g.strokeStyle = 'rgba(25, 34, 44, 0.55)';
      g.lineWidth = 2;
      for (let c = 0; c <= cols; c++) {
        g.beginPath();
        g.moveTo(c * 16, 0);
        g.lineTo(c * 16, 512);
        g.stroke();
      }
      for (let r = 0; r <= rows; r++) {
        g.beginPath();
        g.moveTo(0, r * 16);
        g.lineTo(256, r * 16);
        g.stroke();
      }

      // Subtle soot streaks (kept realistic, not orange)
      for (let i = 0; i < 24; i++) {
        const x = rand() * 256;
        const w = 6 + rand() * 18;
        const grad = g.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, 'rgba(20,24,30,0.45)');
        grad.addColorStop(1, 'rgba(20,24,30,0.05)');
        g.fillStyle = grad;
        g.fillRect(x, 0, w, 512);
      }

      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * 16 + 3;
          const y = r * 16 + 3;
          if (blown[idx]) {
            g.fillStyle = '#1b1f26';
            g.fillRect(x - 1, y - 1, 12, 11);
          } else {
            g.fillStyle = lit[idx] ? '#dce8f2' : '#586c80';
            g.fillRect(x, y, 10, 9);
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
        for (let c = 0; c < cols; c++) {
          if (!blown[idx] && lit[idx]) {
            g.fillStyle = '#9ec5e6';
            g.fillRect(c * 16 + 3, r * 16 + 3, 10, 9);
          }
          idx++;
        }
      }
    });

    const side = new THREE.MeshStandardMaterial({
      map: albedo,
      emissiveMap: emissive,
      emissive: 0x8fb8dc,
      emissiveIntensity: 0.35,
      metalness: 0.55,
      roughness: 0.42,
    });

    const roof = new THREE.MeshStandardMaterial({
      color: 0x4b5560,
      roughness: 0.85,
      metalness: 0.25,
    });

    return [side, side, roof, roof, side, side];
  };

  buildingMatCache = [
    makeVariant(101, '#6f7e8d', 0.12),
    makeVariant(202, '#5c6b7a', 0.24),
    makeVariant(303, '#4c5866', 0.36),
  ];
  return buildingMatCache;
}

export function setupLook(THREE, renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Overcast steel-blue Manhattan sky (avoids red-orange sunset tint)
  const sky = canvasTexture(THREE, 16, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#2c3d4f');
    grad.addColorStop(0.35, '#556b82');
    grad.addColorStop(0.62, '#8fa3b5');
    grad.addColorStop(0.85, '#b6c2cc');
    grad.addColorStop(1.0, '#6d7985');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 512);
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = sky;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(sky);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();

  scene.fog = new THREE.FogExp2(0x8899a8, 0.0038);

  scene.children.filter((o) => o.isLight).forEach((o) => scene.remove(o));

  scene.add(new THREE.HemisphereLight(0xc8daf0, 0x3b434c, 1.35));

  const keySun = new THREE.DirectionalLight(0xeef4fa, 2.4);
  keySun.position.set(-40, 65, 35);
  keySun.castShadow = true;
  keySun.shadow.mapSize.set(1024, 1024);
  scene.add(keySun);

  const rim = new THREE.DirectionalLight(0x8db2d4, 1.0);
  rim.position.set(35, 28, -70);
  scene.add(rim);

  // Subtle daylight god-rays (no heavy orange cones)
  const shafts = new THREE.Group();
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xd9e8f5,
    transparent: true,
    opacity: 0.035,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(22, 190, 12, 1, true), shaftMat);
    cone.position.set(-45 + i * 30, 34, -100 - i * 18);
    cone.rotation.z = -0.28;
    cone.rotation.x = 0.16;
    shafts.add(cone);
  }
  shafts.name = 'volumetricShafts';
  scene.add(shafts);

  return envRT;
}

export function makeBuilding(THREE, width, height, depth, seed = Math.floor(Math.random() * 1e6), opts = {}) {
  const rand = mulberry32(seed);
  const mats = getBuildingMaterials(THREE);
  const variant = mats[Math.floor(rand() * mats.length)];
  const hasHole = Boolean(opts.hasHole);

  const group = new THREE.Group();
  const flames = [];

  if (hasHole) {
    const holeY = height * (0.3 + rand() * 0.22);
    const holeH = Math.min(7.5, Math.max(5.0, height * 0.17));
    const lowerH = Math.max(4, holeY - holeH * 0.5);
    const upperH = Math.max(4, height - (lowerH + holeH));

    const lower = new THREE.Mesh(new THREE.BoxGeometry(width, lowerH, depth), variant);
    lower.position.y = lowerH * 0.5;
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(width, upperH, depth), variant);
    upper.position.y = lowerH + holeH + upperH * 0.5;
    upper.castShadow = true;
    upper.receiveShadow = true;
    group.add(upper);

    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.9, holeH * 0.88, depth * 0.96),
      new THREE.MeshBasicMaterial({ color: 0x1c1817, side: THREE.DoubleSide })
    );
    cavity.position.y = lowerH + holeH * 0.5;
    group.add(cavity);

    group.userData.hasHole = true;
    group.userData.holeCenterY = lowerH + holeH * 0.5;
    group.userData.holeHalfH = holeH * 0.55;
  } else {
    const geo = new THREE.BoxGeometry(width, height, depth, 2, 3, 2);
    geo.translate(0, height / 2, 0);
    const tower = new THREE.Mesh(geo, variant);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);
    group.userData.hasHole = false;
  }

  // Localized fire plumes only on damaged towers (not full-screen orange wash)
  if (opts.withFire) {
    const baseY = hasHole ? group.userData.holeCenterY + 1.2 : height * 0.72;
    for (let f = 0; f < 2; f++) {
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(2.0 + rand() * 1.4, 6.2 + rand() * 3.5, 8),
        new THREE.MeshBasicMaterial({
          color: 0xff7b29,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      outer.position.set((f ? 1 : -1) * width * 0.35, baseY + 1.5, 0);
      group.add(outer);
      flames.push({ mesh: outer, phase: rand() * Math.PI * 2, speed: 6 + rand() * 4 });
    }
  }

  group.userData.width = width;
  group.userData.height = height;
  group.userData.depth = depth;
  group.userData.flames = flames;
  return group;
}

export function makeBattleOfNYEnvironment(THREE, scene) {
  const envGroup = new THREE.Group();
  envGroup.name = 'nyWarzoneEnv';

  const roadMap = canvasTexture(THREE, 512, 512, (g) => {
    g.fillStyle = '#3b4148';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#d4b458';
    g.fillRect(250, 0, 4, 512);
    g.fillRect(258, 0, 4, 512);
    g.fillStyle = 'rgba(235,240,245,0.5)';
    for (let y = 0; y < 512; y += 64) {
      g.fillRect(148, y, 5, 34);
      g.fillRect(359, y, 5, 34);
    }
    g.fillStyle = 'rgba(230,235,240,0.35)';
    for (let x = 52; x < 460; x += 28) g.fillRect(x, 240, 14, 34);
  }, 1, 14);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(56, 520),
    new THREE.MeshStandardMaterial({ map: roadMap, roughness: 0.82, metalness: 0.15 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -18, -90);
  road.receiveShadow = true;
  envGroup.add(road);

  // Concrete Manhattan ground extending to horizon (replaces black side slabs)
  const cityGround = new THREE.Mesh(
    new THREE.PlaneGeometry(620, 520),
    new THREE.MeshStandardMaterial({ color: 0x6b747d, roughness: 0.9, metalness: 0.08 })
  );
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.set(0, -18.4, -90);
  cityGround.receiveShadow = true;
  envGroup.add(cityGround);

  // Outer Manhattan district blocks on both sides so edges are full skyscrapers
  const outerMats = getBuildingMaterials(THREE);
  const outerBlocks = [];
  for (let i = 0; i < 36; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const w = 16 + ((i * 7) % 14);
    const h = 28 + ((i * 17) % 52);
    const d = 16 + ((i * 11) % 14);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), outerMats[i % outerMats.length]);
    m.position.set(side * (48 + ((i * 13) % 52)), -18 + h * 0.5, -26 - (i % 18) * 18);
    envGroup.add(m);
    outerBlocks.push(m);
  }

  // Soft grey-blue smoke plumes
  const smokePlumes = [];
  const smokeGeo = new THREE.DodecahedronGeometry(6.5, 1);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0x6a737d,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  for (let i = 0; i < 12; i++) {
    const p = new THREE.Mesh(smokeGeo, smokeMat);
    p.position.set((i % 2 ? 1 : -1) * (26 + Math.random() * 34), -10 + Math.random() * 28, -35 - Math.random() * 200);
    p.scale.setScalar(0.8 + Math.random() * 1.1);
    envGroup.add(p);
    smokePlumes.push({ mesh: p, drift: 0.35 + Math.random() * 0.45, spin: (Math.random() - 0.5) * 0.3 });
  }

  scene.add(envGroup);

  return {
    update(dt, scrollSpeed, buildings = []) {
      const now = performance.now() * 0.001;
      for (const b of buildings) {
        const flames = b.userData?.flames;
        if (!flames) continue;
        for (const f of flames) {
          const pulse = 0.85 + Math.sin(now * f.speed + f.phase) * 0.28;
          f.mesh.scale.set(1.0, pulse, 1.0);
        }
      }
      for (const m of outerBlocks) {
        m.position.z += scrollSpeed * dt;
        if (m.position.z > 30) m.position.z = -294;
      }
      for (const s of smokePlumes) {
        s.mesh.position.z += scrollSpeed * dt;
        s.mesh.position.y += s.drift * dt;
        s.mesh.rotation.y += s.spin * dt;
        if (s.mesh.position.y > 32) s.mesh.position.y = -14;
        if (s.mesh.position.z > 25) s.mesh.position.z = -215;
      }
    },
  };
}

function makeArmorMaps(THREE, baseHex, panelHex) {
  const map = canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, 256, 256);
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
  });
  return { map, roughnessMap };
}

export function makeIronMan(THREE) {
  const suit = new THREE.Group();
  const bodyMaps = makeArmorMaps(THREE, '#b92b27', 'rgba(35,8,8,0.65)');
  const goldMaps = makeArmorMaps(THREE, '#e8b34b', 'rgba(70,42,8,0.55)');

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: bodyMaps.map, roughnessMap: bodyMaps.roughnessMap,
    metalness: 0.72, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.22,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: goldMaps.map, roughnessMap: goldMaps.roughnessMap,
    metalness: 0.84, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.18,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x5ae6ff, emissive: 0x5ae6ff, emissiveIntensity: 2.6, roughness: 0.1,
  });

  const add = (geo, material, x, y, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    suit.add(m);
    return m;
  };

  const helm = add(new THREE.SphereGeometry(0.34, 28, 22), bodyMat, 0, 1.38, 0);
  helm.scale.set(0.95, 1.08, 1.05);
  add(new THREE.BoxGeometry(0.38, 0.35, 0.16), accentMat, 0, 1.36, -0.26, 0.12);
  add(new THREE.BoxGeometry(0.2, 0.09, 0.09), accentMat, 0, 1.19, -0.29);
  add(new THREE.BoxGeometry(0.12, 0.05, 0.05), coreMat, -0.09, 1.41, -0.34, 0, 0, -0.14);
  add(new THREE.BoxGeometry(0.12, 0.05, 0.05), coreMat, 0.09, 1.41, -0.34, 0, 0, 0.14);
  add(new THREE.BoxGeometry(0.09, 0.15, 0.3), accentMat, 0, 1.63, -0.12, -0.25);

  add(new THREE.CylinderGeometry(0.15, 0.2, 0.22, 20), bodyMat, 0, 1.06, 0);
  add(new THREE.BoxGeometry(1.08, 0.58, 0.56), bodyMat, 0, 0.72, 0);
  add(new THREE.CylinderGeometry(0.44, 0.32, 0.52, 20), bodyMat, 0, 0.25, 0);
  add(new THREE.BoxGeometry(0.64, 0.19, 0.45), accentMat, 0, 0.0, 0);
  add(new THREE.TorusGeometry(0.16, 0.035, 12, 24), accentMat, 0, 0.73, -0.29);
  add(new THREE.CircleGeometry(0.13, 24), coreMat, 0, 0.73, -0.3, 0, Math.PI, 0);
  add(new THREE.CylinderGeometry(0.17, 0.21, 0.66, 16), accentMat, 0, 0.66, 0.31, 0.12);

  const armPivots = {};
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.64, 0.82, 0);
    suit.add(pivot);
    armPivots[s < 0 ? 'left' : 'right'] = pivot;

    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), bodyMat);
    pauldron.scale.set(1.18, 0.88, 1.04);
    pivot.add(pauldron);

    add(new THREE.CapsuleGeometry(0.18, 0.42, 8, 14), accentMat, s * 0.24, -0.45, 0);
    add(new THREE.CapsuleGeometry(0.19, 0.48, 8, 14), bodyMat, s * 0.24, -1.06, 0.03);
    add(new THREE.CylinderGeometry(0.15, 0.2, 0.18, 16), accentMat, s * 0.24, -1.42, 0.03);
    add(new THREE.ConeGeometry(0.14, 0.62, 16), coreMat, s * 0.24, -1.78, 0.03, Math.PI, 0, 0);
  }

  suit.userData = { bodyMat, accentMat, coreMat, armPivots };
  return suit;
}
