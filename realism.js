import { createArmorTexturePack } from "./suit_textures.js";

export function makeIronMan(THREE) {
  const tex = createArmorTexturePack(THREE, { size: 512, seed: 19 });

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xb92b27,
    metalness: 0.88,
    roughness: 0.26,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    bumpMap: tex.bumpMap,
    bumpScale: 0.03,
    roughnessMap: tex.roughnessMap,
    emissive: new THREE.Color(0x000000),
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8b34b,
    metalness: 0.92,
    roughness: 0.2,
    clearcoat: 0.88,
    clearcoatRoughness: 0.1,
    bumpMap: tex.bumpMap,
    bumpScale: 0.022,
    roughnessMap: tex.roughnessMap,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    metalness: 0.78,
    roughness: 0.42,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x5ae6ff,
    emissive: 0x5ae6ff,
    emissiveIntensity: 2.4,
    roughness: 0.15,
    metalness: 0.1,
  });

  const plumeOuterMat = new THREE.MeshBasicMaterial({
    color: 0x38d6ff,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const plumeCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const group = new THREE.Group();

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.98, 18), bodyMat);
  chest.scale.set(1.12, 1, 0.64);
  chest.position.set(0, 0.36, 0);
  group.add(chest);

  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.18), accentMat);
    pec.position.set(side * 0.21, 0.56, 0.25);
    pec.rotation.y = side * -0.26;
    pec.rotation.z = side * 0.12;
    group.add(pec);
  }

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.27, 0.48, 14), jointMat);
  waist.scale.set(1.02, 1, 0.68);
  waist.position.set(0, -0.32, 0);
  group.add(waist);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.33, 0.16, 14), accentMat);
  belt.scale.set(1.06, 1, 0.7);
  belt.position.set(0, -0.56, 0);
  group.add(belt);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 10, 24), accentMat);
  bezel.position.set(0, 0.45, 0.34);
  group.add(bezel);

  const core = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), coreMat);
  core.position.set(0, 0.45, 0.345);
  group.add(core);

  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.66, 0.14), bodyMat);
  backPlate.position.set(0, 0.36, -0.29);
  group.add(backPlate);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.2, 12), jointMat);
  neck.position.set(0, 0.92, 0);
  group.add(neck);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), bodyMat);
  helmet.scale.set(0.88, 1.14, 1.04);
  helmet.position.set(0, 1.2, 0.02);
  group.add(helmet);

  const faceplate = new THREE.Mesh(
    new THREE.SphereGeometry(0.255, 18, 14, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.26, Math.PI * 0.56),
    accentMat
  );
  faceplate.position.set(0, 1.18, 0.09);
  faceplate.rotation.y = Math.PI / 2;
  group.add(faceplate);

  const eyeGeo = new THREE.BoxGeometry(0.095, 0.032, 0.03);
  for (const sx of [-0.082, 0.082]) {
    const eye = new THREE.Mesh(eyeGeo, coreMat);
    eye.position.set(sx, 1.23, 0.295);
    eye.rotation.z = sx > 0 ? 0.16 : -0.16;
    group.add(eye);
  }

  function makePlume(parent, x, y, z, baseRadius, baseLength, rotX = Math.PI, rotZ = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(rotX, 0, rotZ);

    const outerGeo = new THREE.ConeGeometry(baseRadius, baseLength, 12, 1, true);
    outerGeo.translate(0, -baseLength * 0.5, 0);
    const outer = new THREE.Mesh(outerGeo, plumeOuterMat);

    const innerGeo = new THREE.ConeGeometry(baseRadius * 0.48, baseLength * 0.68, 10, 1, true);
    innerGeo.translate(0, -baseLength * 0.34, 0);
    const inner = new THREE.Mesh(innerGeo, plumeCoreMat);

    g.add(outer, inner);
    parent.add(g);
    return g;
  }

  const thrusterPlumes = [];

  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.62, 0.68, 0);

    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), accentMat);
    pauldron.scale.set(0.95, 0.72, 0.92);
    pauldron.position.set(side * 0.04, 0.04, 0);
    pivot.add(pauldron);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.42, 6, 10), bodyMat);
    upper.position.set(side * 0.04, -0.32, 0);
    pivot.add(upper);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), jointMat);
    elbow.position.set(side * 0.04, -0.6, 0);
    pivot.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.44, 6, 10), accentMat);
    forearm.position.set(side * 0.04, -0.9, 0.03);
    pivot.add(forearm);

    const palm = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), coreMat);
    palm.rotation.x = Math.PI / 2;
    palm.position.set(side * 0.04, -1.19, 0.03);
    pivot.add(palm);

    thrusterPlumes.push(makePlume(pivot, side * 0.04, -1.19, 0.03, 0.14, 1.35, Math.PI, side * -0.18));

    group.add(pivot);
    return pivot;
  }

  for (const sx of [-0.22, 0.22]) {
    const side = Math.sign(sx);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.54, 6, 10), bodyMat);
    thigh.position.set(sx, -0.94, 0);
    group.add(thigh);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), accentMat);
    knee.position.set(sx, -1.33, 0.04);
    group.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.56, 6, 10), bodyMat);
    shin.position.set(sx, -1.74, -0.02);
    group.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.36), accentMat);
    boot.position.set(sx, -2.11, 0.07);
    group.add(boot);

    const bootGlow = new THREE.Mesh(new THREE.CircleGeometry(0.085, 12), coreMat);
    bootGlow.rotation.x = Math.PI / 2;
    bootGlow.position.set(sx, -2.225, 0.04);
    group.add(bootGlow);

    thrusterPlumes.push(makePlume(group, sx, -2.22, 0.04, 0.22, 1.85, Math.PI + 0.22, side * 0.08));
  }

  const armPivots = { left: makeArm(-1), right: makeArm(1) };
  group.userData = { bodyMat, accentMat, coreMat, armPivots, thrusterPlumes };
  return group;
}
