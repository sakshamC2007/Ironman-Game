import { getNYCBuildingMaterials } from "./nyc_textures.js";

const rand = (a, b) => a + Math.random() * (b - a);

function softParticleTexture(THREE, mode) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 60);
  if (mode === "fire") {
    grad.addColorStop(0.0, "rgba(255,250,210,1)");
    grad.addColorStop(0.28, "rgba(255,165,45,0.9)");
    grad.addColorStop(0.62, "rgba(220,65,15,0.48)");
    grad.addColorStop(1.0, "rgba(40,10,5,0)");
  } else {
    grad.addColorStop(0.0, "rgba(85,88,92,0.58)");
    grad.addColorStop(0.5, "rgba(62,65,70,0.32)");
    grad.addColorStop(1.0, "rgba(45,48,52,0)");
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let shared;
function assets(THREE) {
  if (shared) return shared;
  return (shared = {
    box: new THREE.BoxGeometry(1, 1, 1),
    char: new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.95 }),
    cab: new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.4, metalness: 0.35 }),
    fireTex: softParticleTexture(THREE, "fire"),
    smokeTex: softParticleTexture(THREE, "smoke"),
  });
}

function block(THREE, group, mat, w, h, d, x, y, z) {
  const m = new THREE.Mesh(assets(THREE).box, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function makeEmitter(x, y, z, radius, intensity = 1) {
  return { localX: x, localY: y, localZ: z, radius, intensity, acc: Math.random() * 0.1 };
}

// Broken, burning NYC tower with particle fire/smoke emitter anchors (no flat ribbons).
export function makeRuin(THREE, i) {
  const { char } = assets(THREE);
  const facade = getNYCBuildingMaterials(THREE)[i % 3];
  const w = rand(8, 12.5);
  const h = rand(20, 38);
  const d = rand(8, 12.5);
  const group = new THREE.Group();
  const emitters = [];

  block(THREE, group, facade, w, h, d, 0, h / 2, 0);

  // Stepped-back top + rubble chunks
  for (let n = 0; n < 5; n++) {
    const height = rand(2, 7);
    const piece = block(
      THREE,
      group,
      n % 2 ? char : facade,
      w / 3.4,
      height,
      d / 3.2,
      rand(-0.32, 0.32) * w,
      h + height / 2 - 0.4,
      rand(-0.28, 0.28) * d
    );
    piece.rotation.z = rand(-0.22, 0.22);
  }

  // Blown-out floors with real particle emitters
  for (const level of [0.42, 0.74]) {
    const y = h * level;
    block(THREE, group, char, w * 1.01, 2.2, d * 1.01, 0, y, 0);
    emitters.push(makeEmitter(rand(-0.25, 0.25) * w, y + 0.6, d * 0.56, 4.5, 1.1));
    emitters.push(makeEmitter(w * 0.54 * (i % 2 === 0 ? -1 : 1), y + 0.6, rand(-0.2, 0.35) * d, 4.5, 1.0));
  }
  emitters.push(makeEmitter(0, h + 1.2, 0, 5.5, 1.35));

  Object.assign(group.userData, {
    width: w,
    height: h,
    depth: d,
    hasHole: false,
    emitters,
  });
  return group;
}

export function makeWarzone(THREE, scene, opts = {}) {
  if (opts.overrideSky !== false) {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 512;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 512);
    [
      [0, "#233140"],
      [0.38, "#4b5e72"],
      [0.62, "#8799a8"],
      [0.82, "#a88b76"],
      [1, "#4e545c"],
    ].forEach(([stop, color]) => grad.addColorStop(stop, color));
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 512);
    const sky = new THREE.CanvasTexture(c);
    sky.colorSpace = THREE.SRGBColorSpace;
    sky.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = sky;
    scene.fog = new THREE.FogExp2(0x7c8b98, 0.0042);
  }

  // Narrow the existing road so buildings stay clearly behind the curbs
  const env = scene.getObjectByName("nyWarzoneEnv");
  const road = env?.children?.[0];
  if (road) {
    road.scale.set(28 / 56, 1, 1);
  }

  const { char, cab, box, fireTex, smokeTex } = assets(THREE);
  const wrecks = [];
  for (let i = 0; i < 18; i++) {
    const wreck = new THREE.Group();
    const isCab = i % 2 === 0;
    block(THREE, wreck, isCab ? cab : char, 2.2, 0.9, 4.1, 0, 0.5, 0);
    block(THREE, wreck, isCab ? cab : char, 1.9, 0.75, 1.8, 0, 1.25, 0.25);
    for (let n = 0; n < 4; n++) {
      const rubble = new THREE.Mesh(box, char);
      rubble.position.set(rand(-3.2, 3.2), 0.3, rand(-4, 4));
      rubble.rotation.set(rand(0, 3), rand(0, 3), 0);
      rubble.scale.setScalar(rand(0.4, 1.4));
      wreck.add(rubble);
    }
    wreck.position.set(rand(-10, 10), -18, -i * 12);
    wreck.rotation.y = rand(-0.9, 0.9);
    wreck.userData.emitters = i % 3 === 0 ? [makeEmitter(0, 1.8, 0, 3.8, 0.9)] : [];
    scene.add(wreck);
    wrecks.push(wreck);
  }

  // Interactive fire & smoke particle pool
  const particles = [];
  const MAX_PARTICLES = 260;

  function spawnParticle(type, x, y, z, vx, vy, vz, size, life) {
    if (particles.length >= MAX_PARTICLES) return;
    const mat = new THREE.SpriteMaterial({
      map: type === "fire" ? fireTex : smokeTex,
      transparent: true,
      opacity: type === "fire" ? 0.92 : 0.48,
      blending: type === "fire" ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(size, size, 1);
    scene.add(sprite);
    particles.push({
      type,
      sprite,
      vx,
      vy,
      vz,
      size,
      age: 0,
      life,
      swirl: rand(-1, 1),
    });
  }

  return {
    /**
     * @returns {number} heatDamageFraction - fraction of max HP to subtract this frame (e.g. 0.05/sec near fire)
     */
    update(dt, speed, buildings = [], suitPos = null, suitVel = null) {
      if (road?.material?.map) {
        road.material.map.offset.y += (speed * dt * 14) / 520;
      }

      const activeSources = [];
      for (const w of wrecks) {
        w.position.z += speed * dt;
        if (w.position.z > 20) w.position.z -= 216;
        for (const em of w.userData.emitters || []) {
          activeSources.push({
            x: w.position.x + em.localX,
            y: w.position.y + em.localY,
            z: w.position.z + em.localZ,
            em,
          });
        }
      }
      for (const b of buildings) {
        for (const em of b.userData?.emitters || []) {
          activeSources.push({
            x: b.position.x + em.localX,
            y: b.position.y + em.localY,
            z: b.position.z + em.localZ,
            em,
          });
        }
      }

      // Spawn fire & rising smoke + compute heat proximity damage
      let heatExposure = 0;
      for (const src of activeSources) {
        if (src.z < -150 || src.z > 18) continue;
        const em = src.em;
        em.acc += dt * em.intensity;

        if (em.acc >= 0.09) {
          em.acc = 0;
          // Fire tongue
          spawnParticle(
            "fire",
            src.x + rand(-1.0, 1.0),
            src.y + rand(-0.4, 0.5),
            src.z + rand(-0.8, 0.8),
            rand(-1.8, 1.8),
            rand(4.5, 9.0),
            speed * 0.45 + rand(-1.5, 1.5),
            rand(2.4, 4.4),
            rand(0.42, 0.72)
          );
          // Billowing smoke plume
          if (Math.random() < 0.75) {
            spawnParticle(
              "smoke",
              src.x + rand(-1.2, 1.2),
              src.y + rand(0.8, 1.8),
              src.z + rand(-1.0, 1.0),
              rand(-2.2, 2.2),
              rand(5.0, 9.5),
              speed * 0.55 + rand(-2.0, 2.0),
              rand(4.0, 7.0),
              rand(1.2, 2.2)
            );
          }
        }

        if (suitPos) {
          const dx = suitPos.x - src.x;
          const dy = suitPos.y - src.y;
          const dz = suitPos.z - src.z;
          const dist = Math.hypot(dx, dy, dz);
          const dangerRadius = em.radius + 5.0;
          if (dist < dangerRadius) {
            heatExposure = Math.max(heatExposure, 1 - dist / dangerRadius);
          }
        }
      }

      // Physics step for every particle + suit wake interaction
      const sSpeed = suitVel ? Math.hypot(suitVel.x, suitVel.y) : 0;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          scene.remove(p.sprite);
          p.sprite.material.dispose();
          particles.splice(i, 1);
          continue;
        }

        const t = p.age / p.life;
        // Buoyancy + subtle turbulence
        p.vx += Math.sin(p.age * 9 + p.swirl * 5) * (p.type === "fire" ? 4.0 : 2.2) * dt;
        p.vy += (p.type === "fire" ? 2.5 : 1.4) * dt;

        // Suit interaction: wake pushes smoke & pulls/bends flames toward/around the suit
        if (suitPos) {
          const dx = p.sprite.position.x - suitPos.x;
          const dy = p.sprite.position.y - suitPos.y;
          const dz = p.sprite.position.z - suitPos.z;
          const dist = Math.hypot(dx, dy, dz) + 0.001;
          const wakeRadius = p.type === "smoke" ? 9.5 : 7.5;
          if (dist < wakeRadius) {
            const force = (1 - dist / wakeRadius) * (p.type === "smoke" ? 36 : 22) * (1 + sSpeed * 0.04);
            p.vx += (dx / dist) * force * dt + (suitVel?.x || 0) * 0.35 * dt;
            p.vy += (dy / dist) * force * dt + (suitVel?.y || 0) * 0.35 * dt;
            p.vz += (dz / dist) * force * dt;
          }
        }

        p.sprite.position.x += p.vx * dt;
        p.sprite.position.y += p.vy * dt;
        p.sprite.position.z += (p.vz + speed * 0.15) * dt;

        const scaleMult = p.type === "fire" ? 1 - t * 0.65 : 1 + t * 1.45;
        p.sprite.scale.set(p.size * scaleMult, p.size * scaleMult * (p.type === "fire" ? 1.2 : 1), 1);
        p.sprite.material.opacity = (p.type === "fire" ? 0.92 : 0.45) * (1 - t);
      }

      // ~5% max HP per second at close proximity, scaling up to 10%/s inside the flame
      return heatExposure > 0 ? (0.05 + heatExposure * 0.05) * dt : 0;
    },
  };
}
