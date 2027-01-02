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
    hull: new THREE.MeshStandardMaterial({ color: 0x354238, metalness: 0.68, roughness: 0.46 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x806642, metalness: 0.78, roughness: 0.34 }),
    skin: new THREE.MeshStandardMaterial({ color: 0x84945b, roughness: 0.72 }),
    plasma: new THREE.MeshBasicMaterial({ color: 0x38e8ff }),
    ember: new THREE.MeshBasicMaterial({ color: 0xff9f43 }),
    eyes: new THREE.MeshBasicMaterial({ color: 0xbaff3b }),
  });
}

function addAlienRaider(THREE, group, bulky = false) {
  const { hull, trim, skin, eyes } = getMaterials(THREE);
  const raider = new THREE.Group();
  const armorSize = bulky ? 1.18 : 1;
  raider.scale.setScalar(armorSize);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.62, 4, 8), skin);
  torso.position.set(0, 1.15, 0.08);
  const breastplate = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.52, 0.2), hull);
  breastplate.position.set(0, 1.2, 0.31);
  const chestMark = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.04), eyes);
  chestMark.position.set(0, 1.2, 0.43);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 8), skin);
  head.scale.set(0.9, 1.2, 0.86);
  head.position.set(0, 1.95, 0.1);
  const helm = new THREE.Mesh(new THREE.IcosahedronGeometry(0.37, 0), trim);
  helm.scale.set(1.05, 0.82, 0.95);
  helm.position.set(0, 2.05, 0.03);
  const eyeGeo = new THREE.SphereGeometry(0.075, 8, 6);
  const eyeL = new THREE.Mesh(eyeGeo, eyes);
  const eyeR = new THREE.Mesh(eyeGeo, eyes);
  eyeL.position.set(-0.13, 1.98, 0.35);
  eyeR.position.set(0.13, 1.98, 0.35);

  const hornGeo = new THREE.ConeGeometry(0.12, 0.52, 5);
  const hornL = new THREE.Mesh(hornGeo, hull);
  const hornR = new THREE.Mesh(hornGeo, hull);
  hornL.position.set(-0.25, 2.34, 0);
  hornR.position.set(0.25, 2.34, 0);
  hornL.rotation.z = -0.3;
  hornR.rotation.z = 0.3;

  const shoulderGeo = new THREE.SphereGeometry(bulky ? 0.3 : 0.23, 8, 6);
  const armGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.7, 6);
  const legGeo = new THREE.CylinderGeometry(0.13, 0.1, 0.65, 6);
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(shoulderGeo, trim);
    shoulder.position.set(side * 0.53, 1.48, 0.06);
    const arm = new THREE.Mesh(armGeo, skin);
    arm.position.set(side * 0.59, 1.08, 0.08);
    arm.rotation.z = side * -0.12;
    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.3), hull);
    gauntlet.position.set(side * 0.62, 0.84, 0.22);
    const leg = new THREE.Mesh(legGeo, hull);
    leg.position.set(side * 0.2, 0.34, 0.02);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.42), trim);
    boot.position.set(side * 0.2, 0.03, 0.13);
    raider.add(shoulder, arm, gauntlet, leg, boot);
  }
  raider.add(torso, breastplate, chestMark, head, helm, eyeL, eyeR, hornL, hornR);
  group.add(raider);
}

function buildSledgeMesh(THREE, kind) {
  const { hull, trim, plasma } = getMaterials(THREE);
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

  addAlienRaider(THREE, g, kind === "chariot");

  return g;
}

function buildPerchedMesh(THREE) {
  const { plasma } = getMaterials(THREE);
  const g = new THREE.Group();
  addAlienRaider(THREE, g, false);
  const scepter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), plasma);
  scepter.position.set(0.68, 1.25, 0.35);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), plasma);
  orb.name = "scepterOrb";
  orb.position.set(0.68, 2.1, 0.35);
  g.add(scepter, orb);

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
