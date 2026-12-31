import { makeNozzleGeometry } from "./procedural_geo.js";
import { getNYCBuildingMaterials, makeRoadTexture, makeFireBillboardTexture } from "./nyc_textures.js";
import { createArmorTexturePack } from "./suit_textures.js";

function canvasTexture(THREE, w, h, paint, repeatX = 1, repeatY = 1) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

export function setupLook(THREE, renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const sky = canvasTexture(THREE, 16, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, "#2b3b4c");
    grad.addColorStop(0.4, "#5a7086");
    grad.addColorStop(0.75, "#98aab9");
    grad.addColorStop(1.0, "#6c7884");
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

  scene.fog = new THREE.FogExp2(0x8898a6, 0.0036);

  scene.children.filter((o) => o.isLight).forEach((o) => scene.remove(o));
  scene.add(new THREE.HemisphereLight(0xc8daf0, 0x3b434c, 1.35));

  const keySun = new THREE.DirectionalLight(0xeef4fa, 2.3);
  keySun.position.set(-40, 65, 35);
  keySun.castShadow = true;
  keySun.shadow.mapSize.set(1024, 1024);
  scene.add(keySun);

  const rim = new THREE.DirectionalLight(0x8db2d4, 1.0);
  rim.position.set(35, 28, -70);
  scene.add(rim);

  return envRT;
}

export function makeBuilding(THREE, width, height, depth, seed = 1, opts = {}) {
  const mats = getNYCBuildingMaterials(THREE);
  const variant = mats[seed % mats.length];
  const hasHole = Boolean(opts.hasHole);
  const group = new THREE.Group();

  if (hasHole) {
    const holeH = Math.min(7.5, Math.max(5.0, height * 0.17));
    const lowerH = Math.max(4, height * 0.34);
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
      new THREE.MeshBasicMaterial({ color: 0x1a1c20, side: THREE.DoubleSide })
    );
    cavity.position.y = lowerH + holeH * 0.5;
    group.add(cavity);

    group.userData.hasHole = true;
    group.userData.holeCenterY = lowerH + holeH * 0.5;
    group.userData.holeHalfH = holeH * 0.55;
  } else {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), variant);
    tower.position.y = height * 0.5;
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);
    group.userData.hasHole = false;
  }

  if (opts.withFire) {
    const fireTex = makeFireBillboardTexture(THREE);
    const fires = [];
    const count = hasHole ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: fireTex,
        color: 0xff9a3c,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const y = hasHole
        ? group.userData.holeCenterY + (i - 1) * 1.1
        : height * (0.45 + i * 0.22);
      sp.position.set((i % 2 ? 1 : -1) * (width * 0.48), y, depth * 0.42);
      const baseScale = hasHole ? 6.5 : 5.2;
      sp.scale.set(baseScale, baseScale * 1.25, 1);
      group.add(sp);
      fires.push({ sprite: sp, baseScale, phase: seed * 0.37 + i * 1.7 });
    }
    group.userData.fires = fires;
  }

  group.userData.width = width;
  group.userData.height = height;
  group.userData.depth = depth;
  return group;
}

export function makeBattleOfNYEnvironment(THREE, scene) {
  const envGroup = new THREE.Group();
  envGroup.name = "nyWarzoneEnv";

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(56, 520),
    new THREE.MeshStandardMaterial({ map: makeRoadTexture(THREE), roughness: 0.82, metalness: 0.15 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -18, -90);
  road.receiveShadow = true;
  envGroup.add(road);

  const cityGround = new THREE.Mesh(
    new THREE.PlaneGeometry(620, 520),
    new THREE.MeshStandardMaterial({ color: 0x6b747d, roughness: 0.9, metalness: 0.08 })
  );
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.set(0, -18.4, -90);
  envGroup.add(cityGround);

  const outerMats = getNYCBuildingMaterials(THREE);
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

  scene.add(envGroup);

  return {
    update(dt, scrollSpeed, buildings = []) {
      const now = performance.now() * 0.001;
      for (const b of buildings) {
        const fires = b.userData?.fires;
        if (!fires) continue;
        for (const f of fires) {
          const pulse = 0.82 + Math.sin(now * 9.5 + f.phase) * 0.22;
          f.sprite.scale.set(
            f.baseScale * pulse,
            f.baseScale * (1.2 + Math.cos(now * 12 + f.phase) * 0.18),
            1
          );
        }
      }
      for (const m of outerBlocks) {
        m.position.z += scrollSpeed * dt;
        if (m.position.z > 30) m.position.z = -294;
      }
    },
  };
}

export function makeIronMan(THREE) {
  const tex = createArmorTexturePack(THREE, { size: 512, seed: 19 });

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xb92b27,
    metalness: 0.88,
    roughness: 0.26,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    bumpMap: tex.bumpMap,
    bumpScale: 0.03,
    roughnessMap: tex.roughnessMap,
    emissive: new THREE.Color(0x000000),
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8b34b,
    metalness: 0.92,
    roughness: 0.2,
    clearcoat: 0.88,
    clearcoatRoughness: 0.1,
    bumpMap: tex.bumpMap,
    bumpScale: 0.022,
    roughnessMap: tex.roughnessMap,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    metalness: 0.78,
    roughness: 0.42,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x5ae6ff,
    emissive: 0x5ae6ff,
    emissiveIntensity: 2.4,
    roughness: 0.15,
    metalness: 0.1,
  });

  const plumeOuterMat = new THREE.MeshBasicMaterial({
    color: 0x38d6ff,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const plumeCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const group = new THREE.Group();

  // --- Sleeker Athletic Torso ---
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.98, 18), bodyMat);
  chest.scale.set(1.12, 1, 0.64);
  chest.position.set(0, 0.36, 0);
  group.add(chest);

  // Contoured pectoral armor plates (gold/accent trim)
  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.18), accentMat);
    pec.position.set(side * 0.21, 0.56, 0.25);
    pec.rotation.y = side * -0.26;
    pec.rotation.z = side * 0.12;
    group.add(pec);
  }

  // Tapered abs & waist
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.27, 0.48, 14), jointMat);
  waist.scale.set(1.02, 1, 0.68);
  waist.position.set(0, -0.32, 0);
  group.add(waist);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.33, 0.16, 14), accentMat);
  belt.scale.set(1.06, 1, 0.7);
  belt.position.set(0, -0.56, 0);
  group.add(belt);

  // Arc reactor
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 10, 24), accentMat);
  bezel.position.set(0, 0.45, 0.34);
  group.add(bezel);

  const core = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), coreMat);
  core.position.set(0, 0.45, 0.345);
  group.add(core);

  // Low-profile back vents (no glowing back beacon)
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.66, 0.14), bodyMat);
  backPlate.position.set(0, 0.36, -0.29);
  group.add(backPlate);

  // --- Sculpted Helmet & Faceplate ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.2, 12), jointMat);
  neck.position.set(0, 0.92, 0);
  group.add(neck);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), bodyMat);
  helmet.scale.set(0.88, 1.14, 1.04);
  helmet.position.set(0, 1.2, 0.02);
  group.add(helmet);

  const faceplate = new THREE.Mesh(
    new THREE.SphereGeometry(0.255, 18, 14, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.26, Math.PI * 0.56),
    accentMat
  );
  faceplate.position.set(0, 1.18, 0.09);
  faceplate.rotation.y = Math.PI / 2;
  group.add(faceplate);

  const eyeGeo = new THREE.BoxGeometry(0.095, 0.032, 0.03);
  for (const sx of [-0.082, 0.082]) {
    const eye = new THREE.Mesh(eyeGeo, coreMat);
    eye.position.set(sx, 1.23, 0.295);
    eye.rotation.z = sx > 0 ? 0.16 : -0.16;
    group.add(eye);
  }

  // Helper for animated thruster plume cones
  function makePlume(parent, x, y, z, baseRadius, baseLength, rotX = Math.PI) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.x = rotX;

    const outerGeo = new THREE.ConeGeometry(baseRadius, baseLength, 12, 1, true);
    outerGeo.translate(0, -baseLength * 0.5, 0);
    const outer = new THREE.Mesh(outerGeo, plumeOuterMat);

    const innerGeo = new THREE.ConeGeometry(baseRadius * 0.48, baseLength * 0.68, 10, 1, true);
    innerGeo.translate(0, -baseLength * 0.34, 0);
    const inner = new THREE.Mesh(innerGeo, plumeCoreMat);

    g.add(outer, inner);
    parent.add(g);
    return g;
  }

  const thrusterPlumes = [];

  // --- Streamlined Arms + Hand Repulsor Thrusters ---
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.62, 0.68, 0);

    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), accentMat);
    pauldron.scale.set(0.95, 0.72, 0.92);
    pauldron.position.set(side * 0.04, 0.04, 0);
    pivot.add(pauldron);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.42, 6, 10), bodyMat);
    upper.position.set(side * 0.04, -0.32, 0);
    pivot.add(upper);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), jointMat);
    elbow.position.set(side * 0.04, -0.6, 0);
    pivot.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.44, 6, 10), accentMat);
    forearm.position.set(side * 0.04, -0.9, 0.03);
    pivot.add(forearm);

    const palm = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), coreMat);
    palm.rotation.x = Math.PI / 2;
    palm.position.set(side * 0.04, -1.19, 0.03);
    pivot.add(palm);

    // Hand repulsor exhaust plume (fires downward in suit-local space)
    thrusterPlumes.push(makePlume(pivot, side * 0.04, -1.19, 0.03, 0.14, 1.35, Math.PI));

    group.add(pivot);
    return pivot;
  }

  // --- Sleek Legs + Boot Thruster Plumes ---
  for (const sx of [-0.22, 0.22]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.54, 6, 10), bodyMat);
    thigh.position.set(sx, -0.94, 0);
    group.add(thigh);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), accentMat);
    knee.position.set(sx, -1.33, 0.04);
    group.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.56, 6, 10), bodyMat);
    shin.position.set(sx, -1.74, -0.02);
    group.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.36), accentMat);
    boot.position.set(sx, -2.11, 0.07);
    group.add(boot);

    const bootGlow = new THREE.Mesh(new THREE.CircleGeometry(0.085, 12), coreMat);
    bootGlow.rotation.x = Math.PI / 2;
    bootGlow.position.set(sx, -2.225, 0.04);
    group.add(bootGlow);

    // Boot repulsor exhaust plume
    thrusterPlumes.push(makePlume(group, sx, -2.22, 0.04, 0.22, 1.85, Math.PI));
  }

  const armPivots = { left: makeArm(-1), right: makeArm(1) };
  group.userData = { bodyMat, accentMat, coreMat, armPivots, thrusterPlumes };
  return group;
}
