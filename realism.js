import { makeNozzleGeometry } from "./procedural_geo.js";
import { getNYCBuildingMaterials, makeRoadTexture, makeFireBillboardTexture } from "./nyc_textures.js";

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
  const suit = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xb92b27, metalness: 0.72, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.22,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8b34b, metalness: 0.84, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.18,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x5ae6ff, emissive: 0x5ae6ff, emissiveIntensity: 2.6, roughness: 0.1,
  });

  const add = (geo, mat, x, y, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    suit.add(m);
    return m;
  };

  const helm = add(new THREE.SphereGeometry(0.34, 28, 22), bodyMat, 0, 1.38, 0);
  helm.scale.set(0.95, 1.08, 1.05);
  add(new THREE.BoxGeometry(0.38, 0.35, 0.16), accentMat, 0, 1.36, -0.26, 0.12);
  add(new THREE.BoxGeometry(0.12, 0.05, 0.05), coreMat, -0.09, 1.41, -0.34, 0, 0, -0.14);
  add(new THREE.BoxGeometry(0.12, 0.05, 0.05), coreMat, 0.09, 1.41, -0.34, 0, 0, 0.14);
  add(new THREE.BoxGeometry(1.08, 0.58, 0.56), bodyMat, 0, 0.72, 0);
  add(new THREE.CylinderGeometry(0.44, 0.32, 0.52, 20), bodyMat, 0, 0.25, 0);
  add(new THREE.CircleGeometry(0.13, 24), coreMat, 0, 0.73, -0.3, 0, Math.PI, 0);

  const armPivots = {};
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.64, 0.82, 0);
    suit.add(pivot);
    armPivots[s < 0 ? "left" : "right"] = pivot;
    add(new THREE.CapsuleGeometry(0.18, 0.42, 8, 14), accentMat, s * 0.24, -0.45, 0);
    add(new THREE.CapsuleGeometry(0.19, 0.48, 8, 14), bodyMat, s * 0.24, -1.06, 0.03);
    add(new THREE.ConeGeometry(0.14, 0.62, 16), coreMat, s * 0.24, -1.78, 0.03, Math.PI, 0, 0);
  }
  const nozzleGeo = makeNozzleGeometry(THREE, 0.2, 0.48);
  add(nozzleGeo, coreMat, -0.26, 0.05, 0.28, Math.PI * 0.5, 0, 0);
  add(nozzleGeo, coreMat, 0.26, 0.05, 0.28, Math.PI * 0.5, 0, 0);
  suit.userData = { bodyMat, accentMat, coreMat, armPivots };
  return suit;
}
