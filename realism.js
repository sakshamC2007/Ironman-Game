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
    roughness: 0.28,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    bumpMap: tex.bumpMap,
    bumpScale: 0.035,
    roughnessMap: tex.roughnessMap,
    emissiveMap: tex.emissiveMap,
    emissive: new THREE.Color(0x000000),
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8b34b,
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    bumpMap: tex.bumpMap,
    bumpScale: 0.025,
    roughnessMap: tex.roughnessMap,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x1b1f26,
    metalness: 0.72,
    roughness: 0.45,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x5ae6ff,
    emissive: 0x5ae6ff,
    emissiveIntensity: 2.5,
    roughness: 0.15,
    metalness: 0.1,
  });

  const group = new THREE.Group();

  // --- Sculpted Torso ---
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.42, 1.05, 16), bodyMat);
  chest.scale.set(1.18, 1, 0.72);
  chest.position.set(0, 0.35, 0);
  group.add(chest);

  // Chest armor plate overlay (accent trim)
  const sternum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.56, 12), accentMat);
  sternum.scale.set(1.12, 1, 0.42);
  sternum.position.set(0, 0.5, 0.26);
  group.add(sternum);

  // Abs / waist segmented plates
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.44, 14), jointMat);
  waist.scale.set(1.05, 1, 0.74);
  waist.position.set(0, -0.32, 0);
  group.add(waist);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.22, 14), accentMat);
  belt.scale.set(1.1, 1, 0.76);
  belt.position.set(0, -0.52, 0);
  group.add(belt);

  // Chest arc core bezel + glowing core
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 10, 24), accentMat);
  bezel.position.set(0, 0.48, 0.42);
  group.add(bezel);

  const core = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), coreMat);
  core.position.set(0, 0.48, 0.425);
  group.add(core);

  // --- Back Thruster Pack ---
  const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.75, 12), jointMat);
  pack.scale.set(1.1, 1, 0.55);
  pack.position.set(0, 0.38, -0.38);
  group.add(pack);

  for (const sx of [-0.24, 0.24]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.26, 12), accentMat);
    nozzle.position.set(sx, -0.02, -0.44);
    group.add(nozzle);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), coreMat);
    glow.rotation.x = Math.PI / 2;
    glow.position.set(sx, -0.155, -0.44);
    group.add(glow);
  }

  // --- Sculpted Helmet ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.24, 12), jointMat);
  neck.position.set(0, 0.94, 0);
  group.add(neck);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 16), bodyMat);
  helmet.scale.set(0.92, 1.12, 1.02);
  helmet.position.set(0, 1.24, 0.02);
  group.add(helmet);

  const faceplate = new THREE.Mesh(new THREE.SphereGeometry(0.285, 16, 14, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.24, Math.PI * 0.62), accentMat);
  faceplate.position.set(0, 1.22, 0.1);
  faceplate.rotation.y = Math.PI / 2;
  group.add(faceplate);

  // Glowing eyes
  const eyeGeo = new THREE.BoxGeometry(0.12, 0.04, 0.04);
  for (const sx of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(eyeGeo, coreMat);
    eye.position.set(sx, 1.27, 0.33);
    eye.rotation.z = sx > 0 ? 0.12 : -0.12;
    group.add(eye);
  }

  // --- Articulated Arms (with pauldrons & repulsor palms) ---
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.76, 0.68, 0);

    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), accentMat);
    pauldron.scale.set(1.15, 0.85, 1.05);
    pauldron.position.set(side * 0.06, 0.05, 0);
    pivot.add(pauldron);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 6, 12), bodyMat);
    upper.position.set(side * 0.06, -0.34, 0);
    pivot.add(upper);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), jointMat);
    elbow.position.set(side * 0.06, -0.62, 0);
    pivot.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.44, 6, 12), accentMat);
    forearm.position.set(side * 0.06, -0.92, 0.04);
    pivot.add(forearm);

    const palm = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), coreMat);
    palm.rotation.x = Math.PI / 2;
    palm.position.set(side * 0.06, -1.24, 0.04);
    pivot.add(palm);

    group.add(pivot);
    return pivot;
  }

  // --- Sculpted Legs (with boot thrusters) ---
  for (const sx of [-0.28, 0.28]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.56, 6, 12), bodyMat);
    thigh.position.set(sx, -0.96, 0);
    group.add(thigh);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), accentMat);
    knee.position.set(sx, -1.36, 0.06);
    group.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.58, 6, 12), bodyMat);
    shin.position.set(sx, -1.78, -0.02);
    group.add(shin);

    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.24, 12), accentMat);
    boot.scale.set(1, 1, 1.45);
    boot.position.set(sx, -2.14, 0.1);
    group.add(boot);

    const bootGlow = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), coreMat);
    bootGlow.rotation.x = Math.PI / 2;
    bootGlow.position.set(sx, -2.265, 0.04);
    group.add(bootGlow);
  }

  const armPivots = { left: makeArm(-1), right: makeArm(1) };
  group.userData = { bodyMat, accentMat, coreMat, armPivots };
  return group;
}
