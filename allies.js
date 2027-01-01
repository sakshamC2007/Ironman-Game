const rand = (a, b) => a + Math.random() * (b - a);

let mats;
function getAllyMats(THREE) {
  if (mats) return mats;
  return (mats = {
    hawkeyeSuit: new THREE.MeshStandardMaterial({ color: 0x2b3342, metalness: 0.45, roughness: 0.5 }),
    hawkeyeAccent: new THREE.MeshStandardMaterial({
      color: 0x9d6bff,
      emissive: 0x5b21b6,
      emissiveIntensity: 0.45,
      metalness: 0.35,
      roughness: 0.45,
    }),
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
    [1.05 * scale, capRed, 0],
    [0.76 * scale, capSilver, 0.035 * scale],
    [0.46 * scale, capRed, 0.07 * scale],
    [0.22 * scale, capBlue, 0.105 * scale],
  ]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.11 * scale, 20), mat);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = zOff;
    shield.add(disc);
  }
  return shield;
}

function addLimbs(THREE, g, suitMat, accentMat, scale = 1) {
  const legGeo = new THREE.CapsuleGeometry(0.15 * scale, 0.78 * scale, 4, 8);
  const legs = [];
  for (const sx of [-0.26 * scale, 0.26 * scale]) {
    const leg = new THREE.Mesh(legGeo, suitMat);
    leg.position.set(sx, 0.68 * scale, 0);
    g.add(leg);
    legs.push(leg);
  }
  const armGeo = new THREE.CapsuleGeometry(0.12 * scale, 0.62 * scale, 4, 8);
  for (const sx of [-0.52 * scale, 0.52 * scale]) {
    const arm = new THREE.Mesh(armGeo, accentMat || suitMat);
    arm.position.set(sx, 1.56 * scale, 0.08 * scale);
    arm.rotation.x = -0.35;
    g.add(arm);
  }
  return legs;
}

function makeHawkeyeMesh(THREE) {
  const { hawkeyeSuit, hawkeyeAccent, arrowMat } = getAllyMats(THREE);
  const g = new THREE.Group();

  addLimbs(THREE, g, hawkeyeSuit, hawkeyeAccent, 1.7);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.46, 1.4, 10), hawkeyeSuit);
  torso.position.set(0, 2.35, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), hawkeyeSuit);
  head.position.set(0, 3.38, 0.05);

  const bow = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.11, 6, 20, Math.PI), hawkeyeAccent);
  bow.rotation.z = -Math.PI / 2;
  bow.position.set(0.85, 2.55, 0.72);

  const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 6), arrowMat);
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(0.85, 2.55, 1.65);

  // High-contrast rooftop rim ring so Hawkeye stays readable against dark windows
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.85, 24),
    new THREE.MeshBasicMaterial({ color: 0x7ef9ff, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.18, 0);

  g.add(torso, head, bow, arrow, ring);
  g.scale.setScalar(1.65);
  return g;
}

function makeCapMesh(THREE) {
  const { capBlue } = getAllyMats(THREE);
  const g = new THREE.Group();

  const legs = addLimbs(THREE, g, capBlue, capBlue, 1.55);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.45, 1.32, 10), capBlue);
  torso.position.set(0, 2.1, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), capBlue);
  head.position.set(0, 3.08, 0.05);

  const handShield = makeShieldDisc(THREE, 0.95);
  handShield.name = "handShield";
  handShield.position.set(0.82, 2.18, 0.58);

  g.add(torso, head, handShield);
  g.userData = { legs, handShield };
  return g;
}

function makeHulkMesh(THREE) {
  const { hulkSkin, hulkPants } = getAllyMats(THREE);
  const g = new THREE.Group();

  const legGeo = new THREE.CapsuleGeometry(0.4, 1.2, 5, 8);
  for (const sx of [-0.65, 0.65]) {
    const leg = new THREE.Mesh(legGeo, hulkSkin);
    leg.position.set(sx, 1.15, 0);
    g.add(leg);
  }

  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.96, 1.35, 12), hulkPants);
  shorts.position.set(0, 2.0, 0);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(1.22, 1.75, 6, 12), hulkSkin);
  chest.scale.set(1.4, 1, 0.94);
  chest.position.set(0, 3.78, 0);

  const armGeo = new THREE.CapsuleGeometry(0.38, 1.42, 5, 8);
  for (const sx of [-1.62, 1.62]) {
    const arm = new THREE.Mesh(armGeo, hulkSkin);
    arm.position.set(sx, 3.55, 0.28);
    arm.rotation.x = -0.48;
    arm.rotation.z = sx > 0 ? -0.22 : 0.22;
    g.add(arm);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), hulkSkin);
  head.position.set(0, 5.55, 0.22);

  g.add(shorts, chest, head);
  return g;
}

export function getBuildingRoofLedge(building, inset = 1.6) {
  if (!building) return { x: -20, y: 14, z: -48 };
  const ud = building.userData || {};
  const side = building.position.x >= 0 ? -1 : 1;
  const halfW = (ud.width || 10) * 0.5;
  return {
    x: building.position.x + side * Math.max(0.6, halfW - inset),
    y: building.position.y + (ud.height || 36) + 1.0,
    z: building.position.z,
  };
}

export function getBuildingRoofY(building, offset = 0.8) {
  if (!building) return 10;
  return building.position.y + (building.userData?.height || 36) + offset;
}

export function createShieldProjectile(THREE, scene, ownerAlly, targetPos) {
  const mesh = makeShieldDisc(THREE, 1.05);
  const startPos = ownerAlly.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0));
  mesh.position.copy(startPos);
  scene.add(mesh);

  if (ownerAlly.mesh.userData?.handShield) {
    ownerAlly.mesh.userData.handShield.visible = false;
  }

  const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
  return {
    mesh,
    owner: ownerAlly,
    phase: "out", // "out" -> "return"
    speed: 74,
    dir,
    damage: 110,
    radius: 2.6,
    hitsLeft: 2,
    age: 0,
    maxAge: 3.4,
  };
}

export function createHammerStrike(THREE, scene, targets) {
  const { hammerHead, hammerShaft } = getAllyMats(THREE);
  const mesh = new THREE.Group();

  const head = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 0.85), hammerHead);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 8), hammerShaft);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.55;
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
  const wantHawkeye = true;
  const wantCap = wave >= 3;
  const wantHulk = wave >= 6;

  if (wantHawkeye && !allies.some((a) => a.kind === "hawkeye")) {
    const mesh = makeHawkeyeMesh(THREE);
    const anchor = buildings.find((b) => b.position.z > -95 && b.position.z < -25) || buildings[0] || null;
    const ledge = getBuildingRoofLedge(anchor, 1.4);
    mesh.position.set(ledge.x, ledge.y, ledge.z);
    scene.add(mesh);
    allies.push({ kind: "hawkeye", mesh, anchor, cooldown: 1.0, phase: rand(0, Math.PI * 2) });
  }

  if (wantCap && !allies.some((a) => a.kind === "cap")) {
    const mesh = makeCapMesh(THREE);
    mesh.position.set(-4, -17.95, -36);
    scene.add(mesh);
    allies.push({
      kind: "cap",
      mesh,
      cooldown: 1.6,
      shieldActive: false,
      laneX: -4,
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
