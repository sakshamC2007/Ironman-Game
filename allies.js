const rand = (a, b) => a + Math.random() * (b - a);

let mats;
function getAllyMats(THREE) {
  if (mats) return mats;
  return (mats = {
    hawkeyeSuit: new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.45, roughness: 0.55 }),
    hawkeyeAccent: new THREE.MeshStandardMaterial({ color: 0x6b3fa0, metalness: 0.35, roughness: 0.5 }),
    capBlue: new THREE.MeshStandardMaterial({ color: 0x1d5294, metalness: 0.55, roughness: 0.4 }),
    capRed: new THREE.MeshStandardMaterial({ color: 0xc42b27, metalness: 0.65, roughness: 0.28 }),
    capSilver: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 }),
    hulkSkin: new THREE.MeshStandardMaterial({ color: 0x458b3f, metalness: 0.2, roughness: 0.65 }),
    hulkPants: new THREE.MeshStandardMaterial({ color: 0x3b3554, metalness: 0.2, roughness: 0.85 }),
    hammerHead: new THREE.MeshStandardMaterial({
      color: 0x8d99ae,
      emissive: 0x5ae6ff,
      emissiveIntensity: 0.9,
      metalness: 0.9,
      roughness: 0.25,
    }),
    hammerShaft: new THREE.MeshStandardMaterial({ color: 0x543a27, metalness: 0.35, roughness: 0.7 }),
    arrowMat: new THREE.MeshBasicMaterial({ color: 0x6ef0ff }),
  });
}

function addLimbs(THREE, g, suitMat, accentMat, scale = 1) {
  const legGeo = new THREE.CapsuleGeometry(0.14 * scale, 0.75 * scale, 4, 8);
  for (const sx of [-0.26 * scale, 0.26 * scale]) {
    const leg = new THREE.Mesh(legGeo, suitMat);
    leg.position.set(sx, 0.65 * scale, 0);
    g.add(leg);
  }
  const armGeo = new THREE.CapsuleGeometry(0.12 * scale, 0.62 * scale, 4, 8);
  for (const sx of [-0.52 * scale, 0.52 * scale]) {
    const arm = new THREE.Mesh(armGeo, accentMat || suitMat);
    arm.position.set(sx, 1.55 * scale, 0.08 * scale);
    arm.rotation.x = -0.35;
    g.add(arm);
  }
}

function makeHawkeyeMesh(THREE) {
  const { hawkeyeSuit, hawkeyeAccent, arrowMat } = getAllyMats(THREE);
  const g = new THREE.Group();

  addLimbs(THREE, g, hawkeyeSuit, hawkeyeAccent, 1.35);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 1.15, 10), hawkeyeSuit);
  torso.position.set(0, 1.82, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), hawkeyeSuit);
  head.position.set(0, 2.68, 0.05);

  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 6, 18, Math.PI), hawkeyeAccent);
  bow.rotation.z = -Math.PI / 2;
  bow.position.set(0.62, 2.0, 0.55);

  const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), arrowMat);
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(0.62, 2.0, 1.1);

  g.add(torso, head, bow, arrow);
  return g;
}

function makeCapMesh(THREE) {
  const { capBlue, capRed, capSilver } = getAllyMats(THREE);
  const g = new THREE.Group();

  addLimbs(THREE, g, capBlue, capBlue, 1.45);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.42, 1.25, 10), capBlue);
  torso.position.set(0, 1.98, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), capBlue);
  head.position.set(0, 2.92, 0.05);

  const shield = new THREE.Group();
  for (const [r, mat, zOff] of [
    [1.1, capRed, 0],
    [0.8, capSilver, 0.04],
    [0.48, capRed, 0.08],
    [0.24, capBlue, 0.12],
  ]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 20), mat);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = zOff;
    shield.add(disc);
  }
  shield.position.set(0.75, 2.05, 0.55);
  g.add(torso, head, shield);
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

  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.92, 1.3, 12), hulkPants);
  shorts.position.set(0, 1.95, 0);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 1.65, 6, 12), hulkSkin);
  chest.scale.set(1.38, 1, 0.92);
  chest.position.set(0, 3.65, 0);

  const armGeo = new THREE.CapsuleGeometry(0.36, 1.35, 5, 8);
  for (const sx of [-1.55, 1.55]) {
    const arm = new THREE.Mesh(armGeo, hulkSkin);
    arm.position.set(sx, 3.45, 0.25);
    arm.rotation.x = -0.45;
    arm.rotation.z = sx > 0 ? -0.22 : 0.22;
    g.add(arm);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.66, 12, 10), hulkSkin);
  head.position.set(0, 5.35, 0.22);

  g.add(shorts, chest, head);
  return g;
}

export function getBuildingRoofY(building, offset = 1.2) {
  if (!building) return 8;
  const ud = building.userData || {};
  return building.position.y + (ud.height || 36) + offset;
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
    const anchor = buildings[0] || null;
    mesh.position.set(anchor ? anchor.position.x : -24, getBuildingRoofY(anchor, 0.6), anchor ? anchor.position.z : -45);
    scene.add(mesh);
    allies.push({ kind: "hawkeye", mesh, anchor, cooldown: 1.1, phase: rand(0, Math.PI * 2) });
  }

  if (wantCap && !allies.some((a) => a.kind === "cap")) {
    const mesh = makeCapMesh(THREE);
    mesh.position.set(-5, -17.9, -35);
    scene.add(mesh);
    allies.push({ kind: "cap", mesh, cooldown: 2.3, laneX: -5, phase: rand(0, Math.PI * 2) });
  }

  if (wantHulk && !allies.some((a) => a.kind === "hulk")) {
    const mesh = makeHulkMesh(THREE);
    const startBuilding = buildings[0] || null;
    const basePos = new THREE.Vector3(
      startBuilding ? startBuilding.position.x : 24,
      getBuildingRoofY(startBuilding, 0.4),
      startBuilding ? startBuilding.position.z : -45
    );
    mesh.position.copy(basePos);
    scene.add(mesh);
    allies.push({
      kind: "hulk",
      mesh,
      anchor: startBuilding,
      fromPos: basePos.clone(),
      toPos: basePos.clone(),
      peakY: basePos.y + 18,
      jumpT: 1,
      leapCooldown: 0.4,
    });
  }
}
