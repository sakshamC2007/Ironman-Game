// Realism upgrade for Three.js r160 — Battle of New York avenue,
// sidewalks, fire-damaged towers, breach holes, 3D flames & full armor.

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

  const makeVariant = (seed, scorchRatio, fireBias) => {
    const rand = mulberry32(seed);
    const cols = 16;
    const rows = 32;
    const lit = Array.from({ length: cols * rows }, () => rand() < 0.14);
    const blown = Array.from({ length: cols * rows }, () => rand() < scorchRatio);
    const fireRow = Math.floor((0.35 + rand() * 0.45) * rows);

    const albedo = canvasTexture(THREE, 256, 512, (g) => {
      g.fillStyle = '#2d323b';
      g.fillRect(0, 0, 256, 512);

      // Vertical architectural mullions
      g.fillStyle = 'rgba(14,16,20,0.55)';
      for (let c = 0; c <= cols; c++) g.fillRect(c * 16, 0, 2, 512);

      // Soot & blast streaks
      for (let i = 0; i < 55; i++) {
        const x = rand() * 256;
        const w = 5 + rand() * 22;
        const grad = g.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, 'rgba(8,8,10,0.85)');
        grad.addColorStop(0.5, 'rgba(26,18,15,0.45)');
        grad.addColorStop(1, 'rgba(10,10,12,0.85)');
        g.fillStyle = grad;
        g.fillRect(x, 0, w, 512);
      }

      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * 16 + 3;
          const y = r * 16 + 4;
          const nearFire = Math.abs(r - fireRow) <= 1 && rand() < fireBias;
          if (nearFire) {
            g.fillStyle = '#2a0d06';
            g.fillRect(x - 1, y - 1, 13, 11);
          } else if (blown[idx]) {
            g.fillStyle = '#111011';
            g.fillRect(x - 1, y - 1, 13, 11);
          } else {
            g.fillStyle = lit[idx] ? '#ffd296' : '#1b2430';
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
        const isFireFloor = Math.abs(r - fireRow) <= 1;
        for (let c = 0; c < cols; c++) {
          const x = c * 16 + 3;
          const y = r * 16 + 4;
          if (isFireFloor && rand() < fireBias + 0.25) {
            g.fillStyle = rand() > 0.4 ? '#ff6a14' : '#ffbe44';
            g.fillRect(x, y, 10, 8);
          } else if (!blown[idx] && lit[idx]) {
            g.fillStyle = '#ffba6b';
            g.fillRect(x, y, 10, 8);
          }
          idx++;
        }
      }
    });

    const bump = canvasTexture(THREE, 256, 512, (g) => {
      g.fillStyle = '#a8a8a8';
      g.fillRect(0, 0, 256, 512);
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (blown[idx++]) {
            g.fillStyle = '#1f1f1f';
            g.fillRect(c * 16 + 2, r * 16 + 3, 12, 10);
          }
        }
      }
    });

    const side = new THREE.MeshStandardMaterial({
      map: albedo,
      emissiveMap: emissive,
      emissive: 0xff8533,
      emissiveIntensity: 1.35,
      bumpMap: bump,
      bumpScale: 0.65,
      metalness: 0.48,
      roughness: 0.62,
    });

    const roof = new THREE.MeshStandardMaterial({
      color: 0x1e1d20,
      bumpMap: bump,
      bumpScale: 0.35,
      roughness: 0.9,
      metalness: 0.2,
    });

    return [side, side, roof, roof, side, side];
  };

  buildingMatCache = [
    makeVariant(101, 0.16, 0.22),
    makeVariant(202, 0.34, 0.45),
    makeVariant(303, 0.52, 0.72),
  ];
  return buildingMatCache;
}

export function setupLook(THREE, renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const sky = canvasTexture(THREE, 16, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#121824');
    grad.addColorStop(0.25, '#33313d');
    grad.addColorStop(0.45, '#8f4729');
    grad.addColorStop(0.56, '#e2742b');
    grad.addColorStop(0.7, '#5a3022');
    grad.addColorStop(1.0, '#1b1718');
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

  scene.fog = new THREE.FogExp2(0x693d2c, 0.0052);

  scene.children.filter((o) => o.isLight).forEach((o) => scene.remove(o));

  scene.add(new THREE.HemisphereLight(0xffa770, 0x201b1d, 1.25));

  const keySun = new THREE.DirectionalLight(0xff8c42, 3.1);
  keySun.position.set(-48, 46, 26);
  keySun.castShadow = true;
  keySun.shadow.mapSize.set(1024, 1024);
  scene.add(keySun);

  const rim = new THREE.DirectionalLight(0x7cb6e6, 1.25);
  rim.position.set(32, 24, -65);
  scene.add(rim);

  const shafts = new THREE.Group();
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xff9347,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 5; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(18, 175, 14, 1, true), shaftMat);
    cone.position.set(-50 + i * 25, 28, -95 - i * 18);
    cone.rotation.z = -0.34;
    cone.rotation.x = 0.2;
    shafts.add(cone);
  }
  shafts.name = 'volumetricShafts';
  scene.add(shafts);

  return envRT;
}

// Devastated NYC tower with optional structural breach hole + animated 3D flames
export function makeBuilding(THREE, width, height, depth, seed = Math.floor(Math.random() * 1e6), opts = {}) {
  const rand = mulberry32(seed);
  const mats = getBuildingMaterials(THREE);
  const variant = mats[Math.floor(rand() * mats.length)];
  const hasHole = Boolean(opts.hasHole);

  const group = new THREE.Group();
  const flames = [];

  if (hasHole) {
    // Split tower into lower/upper sections so a real physical breach opening exists
    const holeY = height * (0.28 + rand() * 0.24);
    const holeH = Math.min(7.2, Math.max(4.6, height * 0.16));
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

    // Dark interior breach cavity + glowing ember rim
    const cavityMat = new THREE.MeshBasicMaterial({ color: 0x160905, side: THREE.DoubleSide });
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, holeH * 0.86, depth * 0.96), cavityMat);
    cavity.position.y = lowerH + holeH * 0.5;
    group.add(cavity);

    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xff6b1a,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const rim = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, holeH * 0.95, depth * 1.02), rimMat);
    rim.position.y = lowerH + holeH * 0.5;
    group.add(rim);

    // Twisted girders spanning the breach
    const girderMat = new THREE.MeshStandardMaterial({ color: 0x1a191c, metalness: 0.85, roughness: 0.55 });
    for (let g = 0; g < 3; g++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, holeH * 1.15, 6), girderMat);
      bar.position.set((g - 1) * width * 0.28, lowerH + holeH * 0.5, 0);
      bar.rotation.z = (rand() - 0.5) * 0.55;
      group.add(bar);
    }

    group.userData.hasHole = true;
    group.userData.holeCenterY = lowerH + holeH * 0.5;
    group.userData.holeHalfH = holeH * 0.55;
  } else {
    const geo = new THREE.BoxGeometry(width, height, depth, 2, 4, 2);
    const pos = geo.attributes.position;
    const shearDir = rand() > 0.5 ? 1 : -1;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > height * 0.25) {
        const t = (y - height * 0.25) / (height * 0.75);
        pos.setY(i, y - t * t * height * 0.26 * (0.3 + rand() * 0.7));
        pos.setX(i, pos.getX(i) + shearDir * t * 0.75);
      }
    }
    geo.computeVertexNormals();
    geo.translate(0, height / 2, 0);

    const tower = new THREE.Mesh(geo, variant);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    group.userData.hasHole = false;
  }

  // Exposed roof rebar / antenna
  if (rand() > 0.35) {
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.8, roughness: 0.6 });
    for (let i = 0; i < 2 + Math.floor(rand() * 2); i++) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 5 + rand() * 6, 6), beamMat);
      strut.position.set((rand() - 0.5) * width * 0.65, height * 0.82, (rand() - 0.5) * depth * 0.65);
      strut.rotation.set((rand() - 0.5) * 0.65, 0, (rand() - 0.5) * 0.85);
      group.add(strut);
    }
  }

  // Real 3D building fire plumes (outer orange cone + inner bright core)
  const fireCount = hasHole ? 3 : rand() > 0.35 ? 2 : 0;
  for (let f = 0; f < fireCount; f++) {
    const baseY = hasHole ? group.userData.holeCenterY + 1.5 : height * (0.55 + rand() * 0.42);
    const sideSign = rand() > 0.5 ? 1 : -1;
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff5a14,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffd269,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(new THREE.ConeGeometry(2.4 + rand() * 2.1, 7.5 + rand() * 5.5, 8), outerMat);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(1.1 + rand() * 0.9, 4.2 + rand() * 2.5, 7), innerMat);
    outer.position.set(sideSign * (width * 0.42), baseY + 2.2, (rand() - 0.5) * depth * 0.5);
    inner.position.set(0, -0.6, 0);
    outer.add(inner);
    group.add(outer);
    flames.push({ mesh: outer, phase: rand() * Math.PI * 2, speed: 6 + rand() * 5 });
  }

  group.userData.width = width;
  group.userData.height = height;
  group.userData.depth = depth;
  group.userData.flames = flames;

  return group;
}

// Manhattan avenue road, curbs, sidewalks, distant skyline, smoke, rubble & embers
export function makeBattleOfNYEnvironment(THREE, scene) {
  const envGroup = new THREE.Group();
  envGroup.name = 'nyWarzoneEnv';

  const roadMap = canvasTexture(THREE, 512, 512, (g) => {
    g.fillStyle = '#232429';
    g.fillRect(0, 0, 512, 512);
    // Subtle road grime & tire tracks
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(10,9,9,0.22)';
      g.fillRect(Math.random() * 512, Math.random() * 512, 12 + Math.random() * 45, 40 + Math.random() * 140);
    }
    // Double yellow center divider
    g.fillStyle = '#d49a3a';
    g.fillRect(250, 0, 4, 512);
    g.fillRect(258, 0, 4, 512);
    // Dashed lane lines
    g.fillStyle = 'rgba(235,225,205,0.45)';
    for (let y = 0; y < 512; y += 64) {
      g.fillRect(148, y, 5, 34);
      g.fillRect(359, y, 5, 34);
    }
    // Crosswalks
    g.fillStyle = 'rgba(220,215,205,0.35)';
    for (let x = 52; x < 460; x += 28) g.fillRect(x, 240, 14, 34);
  }, 1, 14);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 460),
    new THREE.MeshStandardMaterial({ map: roadMap, roughness: 0.85, metalness: 0.15 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -18, -75);
  road.receiveShadow = true;
  envGroup.add(road);

  // Sidewalks flanking the avenue
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x454347, roughness: 0.92, metalness: 0.08 });
  for (const s of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(140, 1.4, 460), sidewalkMat);
    sw.position.set(s * 97, -18.2, -75);
    sw.receiveShadow = true;
    envGroup.add(sw);
  }

  // Distant Manhattan skyline silhouette ring so the horizon never feels empty
  const skyline = new THREE.Group();
  const silMat = new THREE.MeshStandardMaterial({
    color: 0x1c1a20,
    emissive: 0x5c2812,
    emissiveIntensity: 0.35,
    roughness: 0.9,
  });
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2;
    const h = 24 + ((i * 19) % 58);
    const w = 12 + ((i * 7) % 14);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), silMat);
    m.position.set(Math.cos(angle) * 210, -18 + h * 0.5, -80 + Math.sin(angle) * 210);
    skyline.add(m);
  }
  envGroup.add(skyline);

  // Rising smoke columns
  const smokePlumes = [];
  const smokeGeo = new THREE.DodecahedronGeometry(6.8, 1);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0x2a2425,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(smokeGeo, smokeMat);
    p.position.set(
      (i % 2 ? 1 : -1) * (24 + Math.random() * 38),
      -12 + Math.random() * 32,
      -30 - Math.random() * 210
    );
    p.scale.setScalar(0.8 + Math.random() * 1.2);
    envGroup.add(p);
    smokePlumes.push({ mesh: p, drift: 0.4 + Math.random() * 0.6, spin: (Math.random() - 0.5) * 0.4 });
  }

  // Embers
  const emberCount = 110;
  const emberPositions = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPositions[i * 3] = (Math.random() - 0.5) * 80;
    emberPositions[i * 3 + 1] = -16 + Math.random() * 44;
    emberPositions[i * 3 + 2] = -15 - Math.random() * 190;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: 0xff8c3b,
      size: 0.72,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  envGroup.add(embers);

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
      for (const s of smokePlumes) {
        s.mesh.position.z += scrollSpeed * dt;
        s.mesh.position.y += s.drift * dt;
        s.mesh.rotation.y += s.spin * dt;
        if (s.mesh.position.y > 34) s.mesh.position.y = -14;
        if (s.mesh.position.z > 25) s.mesh.position.z = -215;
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

function makeArmorMaps(THREE, baseHex, panelHex) {
  const map = canvasTexture(THREE, 256, 256, (g) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 320; i++) {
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
    for (let i = 0; i < 220; i++) {
      const v = 60 + Math.floor(Math.random() * 95);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(Math.random() * 256, Math.random() * 256, 12, 2);
    }
  });

  return { map, roughnessMap };
}

export function makeIronMan(THREE) {
  const suit = new THREE.Group();
  const bodyMaps = makeArmorMaps(THREE, '#b92b27', 'rgba(35,8,8,0.65)');
  const goldMaps = makeArmorMaps(THREE, '#e8b34b', 'rgba(70,42,8,0.55)');

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: bodyMaps.map,
    roughnessMap: bodyMaps.roughnessMap,
    metalness: 0.72,
    roughness: 0.3,
    clearcoat: 0.5,
    clearcoatRoughness: 0.22,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: goldMaps.map,
    roughnessMap: goldMaps.roughnessMap,
    metalness: 0.84,
    roughness: 0.22,
    clearcoat: 0.6,
    clearcoatRoughness: 0.18,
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
    suit.add(m);
    return m;
  };
  const add = (geo, material, x, y, z = 0, rx = 0, ry = 0, rz = 0) =>
    addTo(suit, geo, material, x, y, z, rx, ry, rz);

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

    const pauldron = addTo(pivot, new THREE.SphereGeometry(0.3, 20, 16), bodyMat, 0, 0, 0);
    pauldron.scale.set(1.18, 0.88, 1.04);
    addTo(pivot, new THREE.CapsuleGeometry(0.13, 0.32, 8, 14), accentMat, s * 0.08, -0.36, 0, 0, 0, s * 0.15);
    addTo(pivot, new THREE.CapsuleGeometry(0.14, 0.38, 8, 14), bodyMat, s * 0.14, -0.8, -0.06, 0.15, 0, s * 0.1);
    addTo(pivot, new THREE.SphereGeometry(0.09, 12, 12), coreMat, s * 0.16, -1.06, -0.1);

    add(new THREE.CapsuleGeometry(0.18, 0.42, 8, 14), accentMat, s * 0.24, -0.45, 0);
    add(new THREE.CapsuleGeometry(0.19, 0.48, 8, 14), bodyMat, s * 0.24, -1.06, 0.03);
    add(new THREE.CylinderGeometry(0.15, 0.2, 0.18, 16), accentMat, s * 0.24, -1.42, 0.03);
    add(new THREE.ConeGeometry(0.14, 0.62, 16), coreMat, s * 0.24, -1.78, 0.03, Math.PI, 0, 0);
    add(new THREE.BoxGeometry(0.3, 0.38, 0.07), bodyMat, s * 0.24, 0.72, 0.31, 0.25, 0, s * -0.18);
  }

  suit.userData = { bodyMat, accentMat, coreMat, armPivots };
  return suit;
}
