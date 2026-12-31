const rand = (a, b) => a + Math.random() * (b - a);

let mats;
function getAllyMats(THREE) {
  if (mats) return mats;
  return (mats = {
    hawkeyeSuit: new THREE.MeshStandardMaterial({ color: 0x252a34, metalness: 0.45, roughness: 0.55 }),
    hawkeyeAccent: new THREE.MeshStandardMaterial({ color: 0x5c3a6e, metalness: 0.35, roughness: 0.6 }),
    capBlue: new THREE.MeshStandardMaterial({ color: 0x1d4e89, metalness: 0.5, roughness: 0.45 }),
    capRed: new THREE.MeshStandardMaterial({ color: 0xb92b27, metalness: 0.65, roughness: 0.3 }),
    capSilver: new THREE.MeshStandardMaterial({ color: 0xd9e2ec, metalness: 0.85, roughness: 0.22 }),
    hulkSkin: new THREE.MeshStandardMaterial({ color: 0x3f7d3b, metalness: 0.25, roughness: 0.68 }),
    hulkPants: new THREE.MeshStandardMaterial({ color: 0x38324c, metalness: 0.2, roughness: 0.85 }),
    hammerHead: new THREE.MeshStandardMaterial({
      color: 0x7a828c,
      emissive: 0x5ae6ff,
      emissiveIntensity: 0.75,
      metalness: 0.88,
      roughness: 0.28,
    }),
    hammerShaft: new THREE.MeshStandardMaterial({ color: 0x4b3526, metalness: 0.35, roughness: 0.7 }),
    arrowMat: new THREE.MeshBasicMaterial({ color: 0x5ae6ff }),
  });
}

function makeHawkeyeMesh(THREE) {
  const { hawkeyeSuit, hawkeyeAccent, arrowMat } = getAllyMats(THREE);
  const g = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.72, 4, 8), hawkeyeSuit);
  torso.position.set(0, 1.35, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), hawkeyeSuit);
  head.position.set(0, 2.02, 0);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 16, Math.PI), hawkeyeAccent);
  bow.rotation.z = -Math.PI / 2;
  bow.position.set(0.38, 1.45, 0.25);
  const nockedArrow = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), arrowMat);
  nockedArrow.rotation.x = Math.PI / 2;
  nockedArrow.position.set(0.38, 1.45, 0.55);

  g.add(torso, head, bow, nockedArrow);
  return g;
}

function makeCapMesh(THREE) {
  const { capBlue, capRed, capSilver } = getAllyMats(THREE);
  const g = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.82, 4, 8), capBlue);
  torso.position.set(0, 1.45, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), capBlue);
  head.position.set(0, 2.2, 0);

  const shield = new THREE.Group();
  for (const [r, mat, yOff] of [
    [0.72, capRed, 0],
    [0.52, capSilver, 0.02],
    [0.32, capRed, 0.04],
    [0.16, capBlue, 0.06],
  ]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.08, 18), mat);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = yOff;
    shield.add(disc);
  }
  shield.position.set(0.42, 1.48, 0.32);
  g.add(torso, head, shield);
  return g;
}

function makeHulkMesh(THREE) {
  const { hulkSkin, hulkPants } = getAllyMats(THREE);
  const g = new THREE.Group();

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 1.35, 6, 10), hulkSkin);
  chest.scale.set(1.35, 1, 0.92);
  chest.position.set(0, 2.35, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), hulkSkin);
  head.position.set(0, 3.65, 0.15);
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.58, 1.15, 10), hulkPants);
  shorts.position.set(0, 1.05, 0);

  g.add(chest, head, shorts);
  return g;
}

export function createShieldProjectile(THREE, scene, startPos, targetPos) {
  const { capRed, capSilver, capBlue } = getAllyMats(THREE);
  const mesh = new THREE.Group();
  for (const [r, mat, yOff] of [
    [0.78, capRed, 0],
    [0.56, capSilver, 0.03],
    [0.34, capRed, 0.06],
    [0.16, capBlue, 0.09],
  ]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 18), mat);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = yOff;
    mesh.add(disc);
  }
  mesh.position.copy(startPos);
  scene.add(mesh);

  const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
  return {
    mesh,
    vx: dir.x * 78,
    vy: dir.y * 78,
    vz: dir.z * 78,
    damage: 95,
    radius: 2.3,
    hitsLeft: 2,
    life: 2.4,
  };
}

export function createHammerStrike(THREE, scene, targets) {
  const { hammerHead, hammerShaft } = getAllyMats(THREE);
  const mesh = new THREE.Group();

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.62), hammerHead);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.55, 8), hammerShaft);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.35;
  mesh.add(head, shaft);

  const waypoints = targets.map((t) => t.mesh.position.clone());
  waypoints.push(new THREE.Vector3(0, 88, -140));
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
    mesh.position.set(anchor ? anchor.position.x : -15, 6, anchor ? anchor.position.z : -45);
    scene.add(mesh);
    allies.push({ kind: "hawkeye", mesh, anchor, cooldown: 1.1, phase: rand(0, Math.PI * 2) });
  }

  if (wantCap && !allies.some((a) => a.kind === "cap")) {
    const mesh = makeCapMesh(THREE);
    mesh.position.set(-4.5, -17.9, -35);
    scene.add(mesh);
    allies.push({ kind: "cap", mesh, cooldown: 2.4, laneX: -4.5, phase: rand(0, Math.PI * 2) });
  }

  if (wantHulk && !allies.some((a) => a.kind === "hulk")) {
    const mesh = makeHulkMesh(THREE);
    const startBuilding = buildings[0] || null;
    const basePos = startBuilding
      ? new THREE.Vector3(startBuilding.position.x, Math.min(10, (startBuilding.userData?.height || 26) * 0.22 - 7), startBuilding.position.z)
      : new THREE.Vector3(16, -2, -45);
    mesh.position.copy(basePos);
    scene.add(mesh);
    allies.push({
      kind: "hulk",
      mesh,
      anchor: startBuilding,
      fromPos: basePos.clone(),
      toPos: basePos.clone(),
      jumpT: 1,
      leapCooldown: 0.4,
    });
  }
}
