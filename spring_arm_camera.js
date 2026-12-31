export function createSpringArmCamera(THREE, camera, opts = {}) {
  const stiffness = opts.stiffness ?? 62.0;
  const damping = opts.damping ?? 13.5;
  const minDistance = opts.minDistance ?? 4.2;
  const defaultDistance = opts.defaultDistance ?? 11.8;
  const boostDistance = opts.boostDistance ?? 13.8;
  const clearancePadding = opts.clearancePadding ?? 1.4;

  const anchor = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();
  const currentPos = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  let initialized = false;

  function computeBlockedDistance(origin, targetDir, maxDist, obstacles) {
    if (!obstacles || obstacles.length === 0) return maxDist;

    const meshes = [];
    for (const obj of obstacles) {
      if (!obj || !obj.visible) continue;
      if (obj.isMesh) meshes.push(obj);
      else if (obj.traverse) {
        obj.traverse((child) => {
          if (child.isMesh && child.geometry) meshes.push(child);
        });
      }
    }
    if (meshes.length === 0) return maxDist;

    raycaster.set(origin, targetDir);
    raycaster.near = 0.25;
    raycaster.far = maxDist;

    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length === 0) return maxDist;

    const hitDist = hits[0].distance - clearancePadding;
    return THREE.MathUtils.clamp(hitDist, minDistance, maxDist);
  }

  return {
    reset(pos, target) {
      currentPos.copy(pos);
      velocity.set(0, 0, 0);
      camera.position.copy(pos);
      if (target) camera.lookAt(target);
      initialized = true;
    },

    update({
      dt,
      playerPos,
      forward,
      yaw = 0,
      boosting = false,
      fumbleX = 0,
      fumbleY = 0,
      obstacles = [],
    }) {
      const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);

      anchor.set(
        playerPos.x * 0.72 + fumbleX * 0.15,
        playerPos.y * 0.72 + 2.6 + fumbleY * 0.2,
        playerPos.z ?? 0
      );

      const baseDist = boosting ? boostDistance : defaultDistance;
      const lateralLag = -Math.sin(yaw) * 0.65;
      dir.set(
        -forward.x + lateralLag * 0.25,
        0.14,
        -forward.z
      ).normalize();

      const armLength = computeBlockedDistance(anchor, dir, baseDist, obstacles);
      desiredPos.copy(anchor).addScaledVector(dir, armLength);

      if (!initialized) {
        currentPos.copy(desiredPos);
        initialized = true;
      }

      // Semi-implicit spring-damper integration (critically/lightly damped arm)
      const dispX = desiredPos.x - currentPos.x;
      const dispY = desiredPos.y - currentPos.y;
      const dispZ = desiredPos.z - currentPos.z;

      const accelX = dispX * stiffness - velocity.x * damping;
      const accelY = dispY * stiffness - velocity.y * damping;
      const accelZ = dispZ * stiffness - velocity.z * damping;

      velocity.x += accelX * safeDt;
      velocity.y += accelY * safeDt;
      velocity.z += accelZ * safeDt;

      currentPos.x += velocity.x * safeDt;
      currentPos.y += velocity.y * safeDt;
      currentPos.z += velocity.z * safeDt;

      camera.position.copy(currentPos);

      lookTarget.set(
        playerPos.x * 0.9 + forward.x * 40,
        playerPos.y * 0.9,
        (playerPos.z ?? 0) + forward.z * 40
      );
      camera.lookAt(lookTarget);
    },
  };
}
