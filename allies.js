const rand = (a, b) => a + Math.random() * (b - a);

let mats;
function getAllyMats(THREE) {
  if (mats) return mats;
  return (mats = {
    hawkeyeSuit: new THREE.MeshStandardMaterial({ color: 0x2a3140, metalness: 0.45, roughness: 0.5 }),
    hawkeyeAccent: new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x4c1d95, emissiveIntensity: 0.35, metalness: 0.4, roughness: 0.4 }),
    capBlue: new THREE.MeshStandardMaterial({ color: 0x1d5294, metalness: 0.55, roughness: 0.38 }),
    capRed: new THREE.MeshStandardMaterial({ color: 0xc42b27, metalness: 0.68, roughness: 0.25 }),
    capSilver: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 }),
    hulkSkin: new THREE.MeshStandardMaterial({ color: 0x4a9c42, metalness: 0.18, roughness: 0.62 }),
    hulkPants: new THREE.MeshStandardMaterial({ color: 0x3f3759, metalness: 0.18, roughness: 0.85 }),
    hammerHead: new THREE.MeshStandardMaterial({
      color: 0x8d99ae,
      emissive: 0x5ae6ff,
      emissiveIntensity: 0.95,
      metalness: 0.9,
      roughness: 0.22,
    }),
    hammerShaft: new THREE.MeshStandardMaterial({ color: 0x543a27, metalness: 0.35, roughness: 0.7 }),
    arrowMat: new THREE.MeshBasicMaterial({ color: 0x6ef0ff }),
  });
}

function addLimbs(THREE, g, suitMat, accentMat, scale = 1) {
  const legGeo = new THREE.CapsuleGeometry(0.14 * scale, 0.78 * scale, 4, 8);
  for (const sx of [-0.26 * scale, 0.26 * scale]) {
    const leg = new THREE.Mesh(legGeo, suitMat);
    leg.position.set(sx, 0.68 * scale, 0);
    g.add(leg);
  }
  const armGeo = new THREE.CapsuleGeometry(0.12 * scale, 0.64 * scale, 4, 8);
  for (const sx of [-0.52 * scale, 0.52 * scale]) {
    const arm = new THREE.Mesh(armGeo, accentMat || suitMat);
    arm.position.set(sx, 1.56 * scale, 0.08 * scale);
    arm.rotation.x = -0.35;
    g.add(arm);
  }
}

function makeHawkeyeMesh(THREE) {
  const { hawkeyeSuit, hawkeyeAccent, arrowMat } = getAllyMats(THREE);
  const g = new THREE.Group();

  addLimbs(THREE, g, hawkeyeSuit, hawkeyeAccent, 1.65);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.44, 1.35, 10), hawkeyeSuit);
  torso.position.set(0, 2.25, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), hawkeyeSuit);
  head.position.set(0, 3.25, 0.05);

  const bow = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.09, 6, 20, Math.PI), hawkeyeAccent);
  bow.rotation.z = -Math.PI / 2;
  bow.position.set(0.76, 2.45, 0.65);

  const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), arrowMat);
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(0.76, 2.45, 1.35);

  // Subtle shoulder/rooftop locator beacon so he stays readable from the chase cam
  const beacon = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.25, 20),
    new THREE.MeshBasicMaterial({ color: 0x6ef0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
  );
  beacon.rotation.x = -Math.PI / 2;
  beacon.position.set(0, 0.12, 0);

  g.add(torso, head, bow, arrow, beacon);
  g.scale.setScalar(1.35);
  return g;
}

function makeCapMesh(THREE) {
  const { capBlue, capRed, capSilver } = getAllyMats(THREE);
  const g = new THREE.Group();

  addLimbs(THREE, g, capBlue, capBlue, 1.55);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.45, 1.32, 10), capBlue);
  torso.position.set(0, 2.1, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), capBlue);
  head.position.set(0, 3.08, 0.05);

  const shield = new THREE.Group();
  for (const [r, mat, zOff] of [
    [1.18, capRed, 0],
    [0.86, capSilver, 0.04],
    [0.52, capRed, 0.08],
    [0.25, capBlue, 0.12],
  ]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 20), mat);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = zOff;
    shield.add(disc);
  }
  shield.position.set(0.82, 2.18, 0.58);
  g.add(torso, head, shield);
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

export function getBuildingRoofLedge(building, inset = 1.4) {
  if (!building) return { x: -19, y: 12, z: -45 };
  const ud = building.userData || {};
  const side = building.position.x >= 0 ? -1 : 1;
  const halfW = (ud.width || 10) * 0.5;
  return {
    x: building.position.x + side * Math.max(0.5, halfW - inset),
    y: building.position.y + (ud.height || 36) + 0.6,
    z: building.position.z,
  };
}

export function getBuildingRoofY(building, offset = 0.8) {
  if (!building) return 10;
  return building.position.y + (building.userData?.height || 36) + offset;
}

export function createShieldProjectile(THREE, scene, startPos, targetPos) {
  const { capRed, capSilver, capBlue } = getAllyMats(THREE);
  const mesh = new THREE.Group();
  for (const [r, mat, zOff] of [
    [1.15, capRed, 0],
    [0.82, capSilver, 0.04],
    [0.5, capRed, 0.08],
    [0.24, capBlue, 0.12],
  ]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 20), mat);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = zOff;
    mesh.add(disc);
  }
  mesh.position.copy(startPos);
  scene.add(mesh);

  const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
  return {
    mesh,
    vx: dir.x * 84,
    vy: dir.y * 84,
    vz: dir.z * 84,
    damage: 110,
    radius: 2.6,
    hitsLeft: 2,
    life: 2.5,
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
    const anchor = buildings.find((b) => b.position.z > -90 && b.position.z < -20) || buildings[0] || null;
    const ledge = getBuildingRoofLedge(anchor, 1.2);
    mesh.position.set(ledge.x, ledge.y, ledge.z);
    scene.add(mesh);
    allies.push({ kind: "hawkeye", mesh, anchor, cooldown: 1.0, phase: rand(0, Math.PI * 2) });
  }

  if (wantCap && !allies.some((a) => a.kind === "cap")) {
    const mesh = makeCapMesh(THREE);
    mesh.position.set(-4, -17.9, -34);
    scene.add(mesh);
    allies.push({ kind: "cap", mesh, cooldown: 2.2, laneX: -4, phase: rand(0, Math.PI * 2) });
  }

  if (wantHulk && !allies.some((a) => a.kind === "hulk")) {
    const mesh = makeHulkMesh(THREE);
    const startBuilding = buildings.find((b) => b.position.z > -95 && b.position.z < -20) || buildings[0] || null;
    const ledge = getBuildingRoofLedge(startBuilding, 1.0);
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
