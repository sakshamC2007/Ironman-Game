import { getNYCBuildingMaterials, makeFireBillboardTexture } from "./nyc_textures.js";

const rand = (a, b) => a + Math.random() * (b - a);

function smokeTexture(THREE) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(58,62,68,0.75)");
  grad.addColorStop(1, "rgba(58,62,68,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let shared;
function assets(THREE) {
  if (shared) return shared;
  const fire = makeFireBillboardTexture(THREE);
  return (shared = {
    box: new THREE.BoxGeometry(1, 1, 1),
    char: new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.95 }),
    fire: new THREE.SpriteMaterial({
      map: fire,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
    smoke: new THREE.SpriteMaterial({
      map: smokeTexture(THREE),
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  });
}

function block(THREE, group, mat, w, h, d, x, y, z) {
  const m = new THREE.Mesh(assets(THREE).box, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function addFire(THREE, group, fires, x, y, z, size) {
  const sprite = new THREE.Sprite(assets(THREE).fire);
  sprite.position.set(x, y, z);
  sprite.scale.set(size, size * 1.25, 1);
  group.add(sprite);
  fires.push({ sprite, baseScale: size, phase: rand(0, 6) });
}

// A broken, burning tower compatible with your scrolling and swept collision code.
export function makeRuin(THREE, i) {
  const { char, smoke } = assets(THREE);
  const facade = getNYCBuildingMaterials(THREE)[i % 3];
  const w = rand(7, 12), h = rand(18, 36), d = rand(7, 12);
  const group = new THREE.Group();
  const fires = [];
  block(THREE, group, facade, w, h, d, 0, h / 2, 0);

  for (let n = 0; n < 6; n++) {
    const height = rand(1, 8);
    const piece = block(
      THREE,
      group,
      n % 2 ? char : facade,
      w / 4,
      height,
      d / 3,
      rand(-0.35, 0.35) * w,
      h + height / 2 - 0.5,
      rand(-0.3, 0.3) * d
    );
    piece.rotation.z = rand(-0.25, 0.25);
  }

  for (const level of [0.4, 0.7]) {
    const y = h * level;
    block(THREE, group, char, w * 1.02, 2.6, d * 1.02, 0, y, 0);
    addFire(THREE, group, fires, rand(-0.3, 0.3) * w, y + 0.8, d * 0.55, rand(3, 5));
    addFire(THREE, group, fires, -w * 0.55, y + 0.8, rand(-0.2, 0.4) * d, 4);
    addFire(THREE, group, fires, w * 0.55, y + 0.8, rand(-0.2, 0.4) * d, 4);
  }
  addFire(THREE, group, fires, 0, h + 2, 0, 7.5);

  for (let n = 0; n < 4; n++) {
    const puff = new THREE.Sprite(smoke);
    puff.position.set(n * 1.5, h + 6 + n * 5, 0);
    puff.scale.setScalar(9 + n * 4);
    group.add(puff);
  }

  Object.assign(group.userData, { width: w, height: h, depth: d, hasHole: false, fires });
  return group;
}

// Smoky Manhattan sky, moving road, burning wrecks and rubble.
export function makeWarzone(THREE, scene, opts = {}) {
  if (opts.overrideSky !== false) {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 512;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 512);
    [
      [0, "#233140"],
      [0.38, "#4b5e72"],
      [0.62, "#8799a8"],
      [0.82, "#a88b76"],
      [1, "#4e545c"],
    ].forEach(([stop, color]) => grad.addColorStop(stop, color));
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 512);
    const sky = new THREE.CanvasTexture(c);
    sky.colorSpace = THREE.SRGBColorSpace;
    sky.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = sky;
    scene.fog = new THREE.FogExp2(0x7c8b98, 0.0042);
  }

  const env = scene.getObjectByName("nyWarzoneEnv");
  const road = env?.children?.[0];
  const { char, box } = assets(THREE);
  const wrecks = [];
  const fires = [];

  for (let i = 0; i < 24; i++) {
    const wreck = new THREE.Group();
    block(THREE, wreck, char, 2.2, 0.9, 4, 0, 0.5, 0);
    block(THREE, wreck, char, 2, 0.8, 1.8, 0, 1.3, 0.3);
    for (let n = 0; n < 5; n++) {
      const rubble = new THREE.Mesh(box, char);
      rubble.position.set(rand(-4, 4), 0.3, rand(-5, 5));
      rubble.rotation.set(rand(0, 3), rand(0, 3), 0);
      rubble.scale.setScalar(rand(0.5, 1.8));
      wreck.add(rubble);
    }
    if (i % 2) addFire(THREE, wreck, fires, 0, 2.2, 0, 4);
    wreck.position.set(rand(-9, 9), -18, -i * 9);
    wreck.rotation.y = rand(-1, 1);
    scene.add(wreck);
    wrecks.push(wreck);
  }

  return {
    update(dt, speed, buildings = []) {
      if (road?.material?.map) {
        road.material.map.offset.y += (speed * dt * 14) / 520;
      }
      const now = performance.now() / 1000;
      const pulseList = [...fires];
      for (const b of buildings) {
        if (Array.isArray(b.userData?.fires)) pulseList.push(...b.userData.fires);
      }
      for (const f of pulseList) {
        const s = f.baseScale * (0.85 + 0.2 * Math.sin(now * 10 + f.phase));
        f.sprite.scale.set(s, s * 1.3, 1);
      }
      for (const w of wrecks) {
        w.position.z += speed * dt;
        if (w.position.z > 20) w.position.z -= 216;
      }
    },
  };
}
