const rand = (a, b) => a + Math.random() * (b - a);
const HAWKEYE_SLOTS = new Set([2, 9, 16]); // 3 out of every 20 buildings
const CAP_LANES = [-6, -3.5, 3.5, 6];

let mats;
function getAllyMats(THREE) {
  if (mats) return mats;
  return (mats = {
    hawkeyeSuit: new THREE.MeshStandardMaterial({ color: 0x2b3342, metalness: 0.45, roughness: 0.5 }),
    hawkeyeAccent: new THREE.MeshStandardMaterial({ color: 0x7c5cff, metalness: 0.35, roughness: 0.45 }),
    hawkeyeBeacon: new THREE.MeshBasicMaterial({ color: 0x7ef9ff }),
    capBlue: new THREE.MeshStandardMaterial({ color: 0x1e56a0, metalness: 0.5, roughness: 0.4 }),
    capRed: new THREE.MeshStandardMaterial({ color: 0xc92a2a, metalness: 0.65, roughness: 0.28 }),
    capSilver: new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 0.88, roughness: 0.2 }),
    hulkSkin: new THREE.MeshStandardMaterial({ color: 0x4b9e44, metalness: 0.18, roughness: 0.62 }),
    hulkPants: new THREE.MeshStandardMaterial({ color: 0x3f3759, metalness: 0.18, roughness: 0.85 }),
    hammerHead: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x5ae6ff,
      emissiveIntensity: 0.9,
      metalness: 0.9,
      roughness: 0.24,
    }),
    hammerShaft: new THREE.MeshStandardMaterial({ color: 0x5c3d28, metalness: 0.35, roughness: 0.7 }),
    arrowMat: new THREE.MeshBasicMaterial({ color: 0x7ef9ff }),
  });
}

function makeShieldDisc(THREE, scale = 1) {
  const { capRed, capSilver, capBlue } = getAllyMats(THREE);
  const shield = new THREE.Group();
  for (const [r, mat, zOff] of [
    [0.95 * scale, capRed, 0],
    [0.68 * scale, capSilver, 0.03 * scale],
    [0.42 * scale, capRed, 0.06 * scale],
    [0.2 * scale, capBlue, 0.09 * scale],
  ]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1 * scale, 18), mat);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = zOff;
    shield.add(disc);
  }
  return shield;
}

function addLimbs(THREE, g, suitMat, accentMat, scale = 1) {
  const legGeo = new THREE.CapsuleGeometry(0.14 * scale, 0.72 * scale, 4, 8);
  const legs = [];
  for (const sx of [-0.24 * scale, 0.24 * scale]) {
    const leg = new THREE.Mesh(legGeo, suitMat);
    leg.position.set(sx, 0.62 * scale, 0);
    g.add(leg);
    legs.push(leg);
  }
  const armGeo = new THREE.CapsuleGeometry(0.11 * scale, 0.56 * scale, 4, 8);
  for (const sx of [-0.48 * scale, 0.48 * scale]) {
    const arm = new THREE.Mesh(armGeo, accentMat || suitMat);
    arm.position.set(sx, 1.45 * scale, 0.06 * scale);
    arm.rotation.x = -0.3;
    g.add(arm);
  }
  return legs;
}

function makeHawkeyeMesh(THREE) {
  const { hawkeyeSuit, hawkeyeAccent, arrowMat } = getAllyMats(THREE);
  const g = new THREE.Group();

  addLimbs(THREE, g, hawkeyeSuit, hawkeyeAccent, 0.85);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.82, 8), hawkeyeSuit);
  torso.position.set(0, 1.32, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), hawkeyeSuit);
  head.position.set(0, 1.9, 0.03);

  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 5, 14, Math.PI), hawkeyeAccent);
  bow.rotation.z = -Math.PI / 2;
  bow.position.set(0.38, 1.42, 0.28);

  const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 6), arrowMat);
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(0.38, 1.42, 0.68);

  g.add(torso, head, bow, arrow);
  g.scale.setScalar(1.15);
  return g;
}

function makeCapMesh(THREE) {
  const { capBlue } = getAllyMats(THREE);
  const g = new THREE.Group();
  const legs = addLimbs(THREE, g, capBlue, capBlue, 1.25);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.38, 1.1, 10), capBlue);
  torso.position.set(0, 1.75, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), capBlue);
  head.position.set(0, 2.58, 0.04);

  const handShield = makeShieldDisc(THREE, 0.85);
  handShield.name = "handShield";
  handShield.position.set(0.68, 1.82, 0.48);

  g.add(torso, head, handShield);
  g.userData = { legs, handShield };
  return g;
}

function makeHulkMesh(THREE) {
  const { hulkSkin, hulkPants } = getAllyMats(THREE);
  const g = new THREE.Group();

  const legGeo = new THREE.CapsuleGeometry(0.38, 1.15, 5, 8);
  for (const sx of [-0.62, 0.62]) {
    const leg = new THREE.Mesh(legGeo, hulkSkin);
    leg.position.set(sx, 1.1, 0);
    g.add(leg);
  }
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 0.9, 1.25, 12), hulkPants);
  shorts.position.set(0, 1.9, 0);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 1.65, 6, 12), hulkSkin);
  chest.scale.set(1.38, 1, 0.92);
  chest.position.set(0, 3.62, 0);
  const armGeo = new THREE.CapsuleGeometry(0.36, 1.35, 5, 8);
  for (const sx of [-1.52, 1.52]) {
    const arm = new THREE.Mesh(armGeo, hulkSkin);
    arm.position.set(sx, 3.4, 0.25);
    arm.rotation.x = -0.45;
    arm.rotation.z = sx > 0 ? -0.22 : 0.22;
    g.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.64, 12, 10), hulkSkin);
  head.position.set(0, 5.32, 0.22);

  g.add(shorts, chest, head);
  return g;
}

export function pickClearCapLane(currentX, capZ, carBoxes = []) {
  let bestLane = CAP_LANES[1];
  let bestScore = -Infinity;

  for (const laneX of CAP_LANES) {
    let minClearance = 999;
    for (const c of carBoxes) {
      if (c.z < capZ - 26 || c.z > capZ + 6) continue;
      const dz = Math.abs(c.z - capZ);
      const dx = Math.abs(c.x - laneX);
      const clearance = dx + dz * 0.15 - (c.r || 3.1);
      if (clearance < minClearance) minClearance = clearance;
    }
    const stayBonus = Math.abs(laneX - currentX) < 0.5 ? 1.2 : 0;
    const score = minClearance + stayBonus;
    if (score > bestScore) {
      bestScore = score;
      bestLane = laneX;
    }
  }
  return bestLane;
}

export function syncHawkeyeBuildingSlots(THREE, buildings) {
  const { hawkeyeAccent, hawkeyeBeacon } = getAllyMats(THREE);
  buildings.forEach((b, idx) => {
    const existing = b.getObjectByName("hawkeyeSlot");
    const want = HAWKEYE_SLOTS.has(idx % 20);
    const ud = b.userData || {};
    if (!want || ud.collapsed) {
      if (existing) b.remove(existing);
      return;
    }
    if (existing) return;

    const h = ud.height || 36;
    const w = ud.width || 10;
    const side = b.position.x >= 0 ? -1 : 1;
    const roofY = h + 10;

    const slot = new THREE.Group();
    slot.name = "hawkeyeSlot";

    const rig = makeHawkeyeMesh(THREE);
    const rx = side * Math.max(1.2, w * 0.26);
    rig.position.set(rx, roofY, 0);
    rig.lookAt(0, roofY + 2, 40);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.25, 0.38, 8), hawkeyeAccent);
    pad.position.set(rx, roofY - 0.15, 0);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), hawkeyeBeacon);
    beacon.position.set(rx, roofY + 3.1, 0);

    slot.add(pad, rig, beacon);
    b.add(slot);
  });
}

export function getBuildingRoofLedge(building, inset = 1.6) {
  if (!building) return { x: -20, y: 14, z: -48 };
  const ud = building.userData || {};
  const side = building.position.x >= 0 ? -1 : 1;
  const halfW = (ud.width || 10) * 0.5;
  return {
    x: building.position.x + side * Math.max(0.6, halfW - inset),
    y: building.position.y + (ud.height || 36) + 0.6,
    z: building.position.z,
  };
}

export function createShieldProjectile(THREE, scene, ownerAlly, targetPos) {
  const mesh = makeShieldDisc(THREE, 0.95);
  const startPos = ownerAlly.mesh.position.clone().add(new THREE.Vector3(0, 1.8, 0));
  mesh.position.copy(startPos);
  scene.add(mesh);

  if (ownerAlly.mesh.userData?.handShield) {
    ownerAlly.mesh.userData.handShield.visible = false;
  }

  const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
  return {
    mesh,
    owner: ownerAlly,
    phase: "out",
    speed: 74,
    dir,
    damage: 110,
    radius: 2.5,
    hitsLeft: 2,
    age: 0,
    maxAge: 3.4,
  };
}

export function createHammerStrike(THREE, scene, targets) {
  const { hammerHead, hammerShaft } = getAllyMats(THREE);
  const mesh = new THREE.Group();

  const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.78, 0.78), hammerHead);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.0, 8), hammerShaft);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.5;
  mesh.add(head, shaft);

  const waypoints = targets.map((t) => t.mesh.position.clone());
  waypoints.push(new THREE.Vector3(0, 95, -150));
  mesh.position.copy(waypoints[0] || new THREE.Vector3(0, 42, -50));
  scene.add(mesh);

  return {
    mesh,
    targets,
    waypoints,
    hopIndex: 0,
    hopProgress: 0,
    hopDuration: 0.16,
    vanishing: false,
    fade: 1,
    appliedHits: new Set(),
  };
}

export function syncWaveAllies(THREE, scene, allies, wave, buildings) {
  syncHawkeyeBuildingSlots(THREE, buildings);

  const wantCap = wave >= 3;
  const wantHulk = wave >= 6;

  if (wantCap && !allies.some((a) => a.kind === "cap")) {
    const mesh = makeCapMesh(THREE);
    mesh.position.set(-3.5, -17.95, -36);
    scene.add(mesh);
    allies.push({
      kind: "cap",
      mesh,
      cooldown: 1.6,
      shieldActive: false,
      laneX: -3.5,
      targetLaneX: -3.5,
      laneCooldown: 0,
      phase: rand(0, Math.PI * 2),
    });
  }

  if (wantHulk && !allies.some((a) => a.kind === "hulk")) {
    const mesh = makeHulkMesh(THREE);
    const startBuilding = buildings.find((b) => b.position.z > -95 && b.position.z < -25) || buildings[0] || null;
    const ledge = getBuildingRoofLedge(startBuilding, 1.2);
    const basePos = new THREE.Vector3(ledge.x, ledge.y, ledge.z);
    mesh.position.copy(basePos);
    scene.add(mesh);
    allies.push({
      kind: "hulk",
      mesh,
      anchor: startBuilding,
      fromPos: basePos.clone(),
      toPos: basePos.clone(),
      peakY: basePos.y + 24,
      jumpT: 1,
      leapCooldown: 0.4,
    });
  }
}
