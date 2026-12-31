const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const CHITAURI_ARCHETYPES = {
  sledge:    { role: "sledge",   hp: 38,  speed: 25, radius: 1.8, points: 130, fireInterval: 1.9 },
  chariot:   { role: "sledge",   hp: 82,  speed: 19, radius: 2.5, points: 260, fireInterval: 1.6 },
  perched:   { role: "building", hp: 30,  speed: 0,  radius: 1.4, points: 150, fireInterval: 2.4 },
  leviathan: { role: "sledge",   hp: 240, speed: 12, radius: 4.0, points: 750, fireInterval: 2.5 },
};

export function pickWaveEnemyKind(wave, roll = Math.random()) {
  if (wave < 3) {
    if (wave >= 2 && roll > 0.55) return "chariot";
    return "sledge";
  }
  if (roll > 0.88) return "leviathan";
  if (roll > 0.64) return "perched";
  if (roll > 0.34) return "chariot";
  return "sledge";
}

let mats;
function getMaterials(THREE) {
  if (mats) return mats;
  return (mats = {
    hull: new THREE.MeshStandardMaterial({ color: 0x3b352f, metalness: 0.78, roughness: 0.38 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x5c5346, metalness: 0.85, roughness: 0.28 }),
    plasma: new THREE.MeshBasicMaterial({ color: 0x38e8ff }),
    ember: new THREE.MeshBasicMaterial({ color: 0xff9f43 }),
  });
}

function buildSledgeMesh(THREE, kind) {
  const { hull, trim, plasma, ember } = getMaterials(THREE);
  const g = new THREE.Group();

  if (kind === "leviathan") {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.7, 7.5, 6, 12), hull);
    body.rotation.x = Math.PI / 2;
    g.add(body);

    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 3.8), trim);
      fin.position.set(s * 2.1, 0.2, 0.4);
      fin.rotation.z = s * -0.25;
      g.add(fin);
    }
    return g;
  }

  const deck = new THREE.Mesh(new THREE.BoxGeometry(kind === "chariot" ? 3.2 : 2.1, 0.34, 3.4), trim);
  g.add(deck);

  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.8, 6), hull);
  prow.rotation.x = -Math.PI / 2;
  prow.position.set(0, 0.05, -2.3);
  g.add(prow);

  for (const x of [-0.85, 0.85]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.45, 8), plasma);
    pod.position.set(x, -0.32, 0.4);
    g.add(pod);
  }

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 1.15, 8), hull);
  torso.position.set(0, 0.78, 0.15);
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), trim);
  head.position.set(0, 1.52, 0.15);
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), ember);
  staff.position.set(0.52, 1.05, -0.15);
  staff.rotation.x = Math.PI * 0.38;
  g.add(torso, head, staff);

  return g;
}

function buildPerchedMesh(THREE) {
  const { hull, trim, ember } = getMaterials(THREE);
  const g = new THREE.Group();

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.25, 1.35, 8), hull);
  body.position.set(0, 0.7, 0);
  const helm = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.65, 6), trim);
  helm.position.set(0, 1.62, 0);
  const scepter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), ember);
  scepter.position.set(0.35, 1.25, 0.35);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), ember);
  orb.name = "scepterOrb";
  orb.position.set(0.35, 2.1, 0.35);
  g.add(body, helm, scepter, orb);

  return g;
}

export function createChitauriEnemy(THREE, scene, kind, opts = {}) {
  const spec = CHITAURI_ARCHETYPES[kind] || CHITAURI_ARCHETYPES.sledge;
  const isPerched = spec.role === "building";
  const mesh = isPerched ? buildPerchedMesh(THREE) : buildSledgeMesh(THREE, kind);

  const anchorBuilding = isPerched ? pick(opts.buildings || []) || null : null;
  if (anchorBuilding) {
    const ud = anchorBuilding.userData || {};
    const side = anchorBuilding.position.x >= 0 ? -1 : 1;
    const ledgeY = Math.min(12, Math.max(-4, (ud.height || 26) * 0.32 - 8));
    mesh.position.set(
      anchorBuilding.position.x + side * ((ud.width || 9) * 0.5 + 0.8),
      ledgeY,
      anchorBuilding.position.z
    );
    mesh.lookAt(0, opts.playerY ?? 0, 20);
  } else {
    const fwd = opts.forward || new THREE.Vector3(0, 0, -1);
    const laneX = rand(-11, 11) - fwd.x * 115;
    const y = kind === "leviathan" ? rand(6, 13) : rand(-4, 8);
    const z = -fwd.z * 115;
    mesh.position.set(laneX, y, z);
  }

  scene.add(mesh);

  return {
    kind,
    role: spec.role,
    mesh,
    anchorBuilding,
    laneOffsetX: anchorBuilding ? mesh.position.x - anchorBuilding.position.x : 0,
    laneOffsetY: anchorBuilding ? mesh.position.y - anchorBuilding.position.y : 0,
    big: kind === "leviathan" || kind === "chariot",
    hp: spec.hp + (opts.wave || 1) * (kind === "leviathan" ? 30 : 6),
    speed: spec.speed + (opts.wave || 1) * 0.8,
    radius: spec.radius,
    fireTimer: rand(0.9, spec.fireInterval),
    chargeTimer: 0,
    chargeDuration: 1.6,
    falling: false,
    vy: 0,
    fallLife: 0,
    points: spec.points,
    phase: rand(0, Math.PI * 2),
  };
}
