const rand = (a, b) => a + Math.random() * (b - a);

export function createCrowdSimulation(THREE, scene, opts = {}) {
  const count = opts.count ?? 48;
  const roadY = opts.roadY ?? -18;
  const minZ = opts.minZ ?? -150;
  const maxZ = opts.maxZ ?? 18;

  const bodyGeo = new THREE.CapsuleGeometry(0.26, 0.85, 3, 6);
  bodyGeo.translate(0, 0.72, 0);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee9,
    roughness: 0.75,
    metalness: 0.1,
  });

  const mesh = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const palette = [0xe5e9f0, 0x81a1c1, 0xd08770, 0xebcb8b, 0xa3be8c, 0xb48ead];
  const tmpColor = new THREE.Color();
  const dummy = new THREE.Object3D();

  const agents = Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const agent = {
      x: side * rand(9.5, 16.0),
      z: rand(minZ, maxZ),
      vx: 0,
      vz: rand(2.5, 5.5),
      panic: 0,
      facing: 0,
      phase: rand(0, Math.PI * 2),
    };
    tmpColor.setHex(palette[i % palette.length]);
    mesh.setColorAt(i, tmpColor);
    return agent;
  });
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  function triggerPanic(pos, radius = 26, amount = 1.0) {
    const r2 = radius * radius;
    for (const a of agents) {
      const dx = a.x - pos.x;
      const dz = a.z - pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < r2) {
        const inv = 1 / Math.sqrt(Math.max(0.25, d2));
        a.panic = Math.min(1.5, a.panic + amount * (1 - Math.sqrt(d2) / radius));
        a.vx += dx * inv * 9 * amount;
      }
    }
  }

  function getCrowdSeparation(x, z, radius = 3.2) {
    let pushX = 0;
    const r2 = radius * radius;
    for (const a of agents) {
      const dz = z - a.z;
      if (Math.abs(dz) > radius) continue;
      const dx = x - a.x;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < r2) {
        const strength = (radius - Math.sqrt(d2)) / radius;
        pushX += Math.sign(dx || 1) * strength * 2.4;
      }
    }
    return pushX;
  }

  function update(dt, scrollSpeed, buildings = [], threats = []) {
    const t = performance.now() * 0.001;

    for (const th of threats) {
      if (!th) continue;
      triggerPanic(th, 22, 0.35 * dt * 8);
    }

    for (let i = 0; i < count; i++) {
      const a = agents[i];
      a.z += (scrollSpeed + a.vz * (1 + a.panic * 1.4)) * dt;
      a.panic = Math.max(0, a.panic - dt * 0.28);

      // Keep civilians on outer sidewalk lanes away from Cap's center patrol
      const desiredSide = a.x >= 0 ? 1 : -1;
      const targetLaneX = desiredSide * (11.8 + Math.sin(t * 0.9 + a.phase) * 2.2);
      a.vx += (targetLaneX - a.x) * 1.4 * dt;

      // Separation against nearby pedestrians
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const b = agents[j];
        const dz = a.z - b.z;
        if (Math.abs(dz) > 2.2) continue;
        const dx = a.x - b.x;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < 2.2 * 2.2) {
          const push = (2.2 - Math.sqrt(d2)) * 3.5 * dt;
          a.vx += Math.sign(dx || desiredSide) * push;
        }
      }

      // Push out of building footprints
      for (const b of buildings) {
        const halfD = (b.userData?.depth || 12) * 0.5 + 1.8;
        if (Math.abs(a.z - b.position.z) > halfD) continue;
        const halfW = (b.userData?.width || 10) * 0.5 + 1.6;
        if (Math.abs(a.x - b.position.x) < halfW) {
          a.x = b.position.x - Math.sign(b.position.x || desiredSide) * halfW;
          a.vx = -Math.sign(b.position.x || desiredSide) * 5;
        }
      }

      a.vx *= Math.pow(0.25, dt);
      a.x = THREE.MathUtils.clamp(a.x + a.vx * dt, -17.5, 17.5);

      if (a.z > maxZ) {
        a.z = minZ - rand(0, 25);
        a.x = (Math.random() < 0.5 ? -1 : 1) * rand(9.5, 16.0);
        a.vx = 0;
        a.panic = 0;
      }

      const bob = Math.abs(Math.sin(t * (7 + a.panic * 8) + a.phase)) * (0.14 + a.panic * 0.14);
      const lean = THREE.MathUtils.clamp(a.vx * 0.06, -0.35, 0.35);
      dummy.position.set(a.x, roadY + bob, a.z);
      dummy.rotation.set(0.12 + a.panic * 0.18, Math.atan2(a.vx, a.vz), lean);
      dummy.scale.set(1, 1 - bob * 0.15, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    scene.remove(mesh);
    bodyGeo.dispose();
    bodyMat.dispose();
  }

  return { mesh, agents, update, triggerPanic, getCrowdSeparation, dispose };
}
