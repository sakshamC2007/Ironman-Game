const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const SECTORS = [
  {
    id: "avengers",
    label: "AVENGERS TOWER",
    fog: 0x7b92a6,
    skyTop: "#2f4b66",
    skyMid: "#b8cde0",
    sun: 0xeaf6ff,
    tint: 0x5ae6ff,
    roadScaleX: 0.36,
    sidewalkX: 11.25,
    gravelX: 17.5,
    gravelColor: 0x6f6559,
    buildingClearance: 32,
    sparseEvery: 2,
    wallIdx: [4, 1, 2],
  },
  {
    id: "empire",
    label: "EMPIRE AVE",
    fog: 0xa58a72,
    skyTop: "#3f5368",
    skyMid: "#d8a06a",
    sun: 0xffe4b5,
    tint: 0xe8b34b,
    roadScaleX: 0.4,
    sidewalkX: 12.0,
    gravelX: 16.0,
    gravelColor: 0x5d5349,
    buildingClearance: 22,
    sparseEvery: 0,
    wallIdx: [0, 1, 5, 3],
  },
  {
    id: "downtown",
    label: "DOWNTOWN BRG",
    fog: 0x566c75,
    skyTop: "#253947",
    skyMid: "#88aab8",
    sun: 0xd4ebf5,
    tint: 0x7ef9ff,
    roadScaleX: 0.34,
    sidewalkX: 11.5,
    gravelX: 18.8,
    gravelColor: 0x4c5459,
    buildingClearance: 28,
    sparseEvery: 3,
    wallIdx: [4, 2, 6],
  },
];

function canvas(THREE, w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSkyTexture(THREE, topHex, midHex) {
  const sky = canvas(THREE, 16, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    [[0, topHex], [0.35, "#7c8e9c"], [0.52, midHex], [0.7, "#5e5752"], [1, "#2d2c2b"]]
      .forEach(([stop, color]) => grad.addColorStop(stop, color));
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 512);
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  return sky;
}

function facade(THREE, wall, trim) {
  const t = canvas(THREE, 256, 512, (g) => {
    g.fillStyle = wall;
    g.fillRect(0, 0, 256, 512);
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 6; col++) {
        const x = col * 42.7 + 11, y = row * 42.7 + 9;
        g.fillStyle = trim;
        g.fillRect(x - 3, y - 4, 26, 34);
        g.fillStyle = pick(["#1b2733", "#233444", "#364d61", "#5a7387", "#12181f"]);
        g.fillRect(x, y, 20, 27);
      }
      if (row % 4 === 0) g.fillRect(0, row * 42.7, 256, 5);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.72 });
}

function softDot(THREE, rough) {
  return canvas(THREE, 64, 64, (g) => {
    const grad = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    grad.addColorStop(0, rough ? "rgba(210,210,210,0.65)" : "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  });
}

function particleSystem(THREE, scene, count, rough, blending) {
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const color = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
  const size = new THREE.BufferAttribute(new Float32Array(count), 1);
  geo.setAttribute("position", pos);
  geo.setAttribute("aColor", color);
  geo.setAttribute("aSize", size);
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: softDot(THREE, rough) }, scale: { value: innerHeight } },
    vertexShader: `attribute vec4 aColor; attribute float aSize; uniform float scale; varying vec4 vColor;
      void main() { vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(aSize * scale * 0.75 / max(1.0, -mv.z), 500.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec4 vColor;
      void main() { gl_FragColor = vec4(vColor.rgb, vColor.a * texture2D(map, gl_PointCoord).a); }`,
    transparent: true, depthWrite: false, blending,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  scene.add(points);
  const list = Array.from({ length: count }, () => ({ age: 1, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
  let next = 0;
  return {
    list, pos, color, size,
    spawn(values) { Object.assign(list[next], { age: 0, ember: false }, values); next = (next + 1) % count; },
    flush() { pos.needsUpdate = color.needsUpdate = size.needsUpdate = true; },
  };
}

let shared;
function assets(THREE) {
  if (shared) return shared;
  const flat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.78 });
  return (shared = {
    walls: [
      facade(THREE, "#8a4a38", "#c9bba4"),
      facade(THREE, "#b3a58c", "#d8d0bf"),
      facade(THREE, "#6e6a66", "#a9a49b"),
      facade(THREE, "#5d3a30", "#9d8f7c"),
      facade(THREE, "#4f6473", "#9fb0bb"),
      facade(THREE, "#a07c52", "#d9c7a3"),
      facade(THREE, "#586257", "#a3aa98"),
    ],
    char: flat(0x1b1716),
    cab: flat(0xd9a51c),
    stone: flat(0x8c8678),
    avengerSteel: new THREE.MeshStandardMaterial({ color: 0xd6e0ea, emissive: 0x223d54, emissiveIntensity: 0.4, metalness: 0.4, roughness: 0.35 }),
    avengerTrim: new THREE.MeshStandardMaterial({ color: 0xeef5fc, emissive: 0x2c4e6b, emissiveIntensity: 0.3, metalness: 0.3, roughness: 0.38 }),
    beacon: new THREE.MeshBasicMaterial({ color: 0x5ae6ff }),
    hazard: new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x7c2d12, emissiveIntensity: 0.45, roughness: 0.5 }),
  });
}

function box(THREE, group, mat, w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function makeAvengersLogoA(THREE, mat, glowMat) {
  const logo = new THREE.Group();
  const legGeo = new THREE.BoxGeometry(3.6, 26, 2.4);
  const left = new THREE.Mesh(legGeo, mat);
  left.position.set(-5.6, 0, 0);
  left.rotation.z = -0.26;
  const right = new THREE.Mesh(legGeo, mat);
  right.position.set(5.6, 0, 0);
  right.rotation.z = 0.26;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(12.5, 3.2, 2.6), glowMat);
  bar.position.set(0, -1.5, 0.3);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(17.5, 2.4, 2.2), glowMat);
  tail.position.set(2.8, -7.2, 0.2);
  tail.rotation.z = -0.14;
  logo.add(left, right, bar, tail);
  return logo;
}

export function makeRuin(THREE, i) {
  const { walls, stone } = assets(THREE);
  const wall = walls[i % walls.length];
  const w = rand(8, 11), h = rand(28, 44), d = rand(8, 10.5);
  const group = new THREE.Group();
  box(THREE, group, wall, w, h, d, 0, h / 2, 0);
  const emitters = [];
  if (i % 10 === 0) {
    emitters.push({ x: 0, y: h * 0.55, z: d / 2 });
    emitters.push({ smoke: true, x: 0, y: h * 0.7, z: 0 });
  }
  if (i % 7 === 0) box(THREE, group, stone, w * 0.6, 3, d * 0.6, 0, h + 1.5, 0);
  Object.assign(group.userData, { width: w, height: h, depth: d, hasHole: false, emitters, slot: Math.floor(i / 2) });
  return group;
}

function buildSkylines(THREE, scene) {
  const { walls, stone, avengerSteel, avengerTrim, beacon } = assets(THREE);

  const avengers = new THREE.Group();
  let y = 0;
  for (const [w, h, mat] of [[30, 58, avengerSteel], [23, 44, avengerTrim], [15, 30, avengerSteel], [4.5, 36, avengerTrim]]) {
    box(THREE, avengers, mat, w, h, w, 0, y + h / 2, 0);
    y += h;
  }
  const logoA = makeAvengersLogoA(THREE, avengerTrim, beacon);
  logoA.position.set(0, 90, 12.6);
  avengers.add(logoA);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(11, 0.75, 10, 28), beacon);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 76, 0);
  avengers.add(ring);
  avengers.position.set(0, -18, -260);
  scene.add(avengers);

  const empire = new THREE.Group();
  y = 0;
  for (const [w, h] of [[32, 46], [24, 34], [16, 26], [9, 18], [1.6, 30]]) {
    box(THREE, empire, walls[1], w, h, w, 0, y + h / 2, 0);
    y += h;
  }
  empire.position.set(0, -18, -260);
  empire.visible = false;
  scene.add(empire);

  const downtown = new THREE.Group();
  for (const [x, h] of [[-18, 102], [18, 98]]) box(THREE, downtown, avengerSteel, 17, h, 17, x, h / 2, 0);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(44, 1.4, 8, 28, Math.PI), stone);
  arch.position.set(0, 16, 28);
  downtown.add(arch);
  downtown.position.set(0, -18, -260);
  downtown.visible = false;
  scene.add(downtown);

  return { avengers, empire, downtown };
}

export function makeWarzone(THREE, scene, sunLight = null) {
  const { walls, char, cab, stone, hazard, beacon } = assets(THREE);
  const skyTextures = SECTORS.map((s) => makeSkyTexture(THREE, s.skyTop, s.skyMid));
  scene.background = skyTextures[0];
  scene.fog = new THREE.FogExp2(SECTORS[0].fog, 0.0036);

  const skylines = buildSkylines(THREE, scene);

  // Single non-intersecting street corridor
  const corridor = new THREE.Group();
  corridor.name = "templeCorridor";
  scene.add(corridor);

  const env = scene.getObjectByName("nyWarzoneEnv");
  const road = env?.children[0] || null;
  const ground = env?.children[1] || null;

  const sidewalks = [];
  const gravelStrips = [];
  for (const side of [-1, 1]) {
    const path = box(THREE, corridor, stone, 2.6, 0.35, 540, side * 11.25, -18, -120);
    sidewalks.push(path);
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0x6f6559, roughness: 0.96 });
    const gravel = box(THREE, corridor, gravelMat, 9.5, 0.16, 540, side * 17.5, -18.12, -120);
    gravelStrips.push(gravel);
  }

  // Straight-ahead junction blocker (50% HP penalty -> forced left/right turn)
  const blocker = new THREE.Group();
  box(THREE, blocker, hazard, 22, 24, 5, 0, 12, 0);
  const chevron = box(THREE, blocker, beacon, 16, 2.2, 5.6, 0, 14, 0);
  void chevron;
  blocker.position.set(0, -18, -210);
  blocker.visible = false;
  corridor.add(blocker);

  const moving = [];
  for (let i = 0; i < 20; i++) {
    const car = new THREE.Group();
    const paint = i % 4 === 0 ? char : cab;
    box(THREE, car, paint, 2.2, 0.9, 4.4, 0, 0.8, 0);
    box(THREE, car, paint, 2, 0.8, 2.2, 0, 1.6, 0.2);
    car.position.set(pick([-6, -2.5, 2.5, 6]), -18, -i * 11);
    corridor.add(car);
    moving.push(car);
  }

  const fire = particleSystem(THREE, scene, 3200, false, THREE.AdditiveBlending);
  const smoke = particleSystem(THREE, scene, 1000, true, THREE.NormalBlending);

  let sectorIndex = 0;
  let headingYaw = 0;
  let targetYaw = 0;
  let deltaYaw = 0;
  let turnBlend = 0;
  let turnDir = 0;
  let time = 0;

  const junction = {
    distance: 0,
    interval: 340,
    active: false,
    timer: 0,
    cooldown: 0,
    blockedStraight: false,
    lastPenalty: 0,
  };

  function applySectorTheme(idx, buildings = []) {
    sectorIndex = ((idx % SECTORS.length) + SECTORS.length) % SECTORS.length;
    const s = SECTORS[sectorIndex];
    scene.background = skyTextures[sectorIndex];
    scene.fog.color.setHex(s.fog);
    if (sunLight?.color) sunLight.color.setHex(s.sun);
    if (ground?.material?.color) ground.material.color.setHex(s.gravelColor);

    skylines.avengers.visible = s.id === "avengers";
    skylines.empire.visible = s.id === "empire";
    skylines.downtown.visible = s.id === "downtown";

    if (road) road.scale.x = s.roadScaleX;
    sidewalks.forEach((path, idxSide) => {
      path.position.x = (idxSide === 0 ? -1 : 1) * s.sidewalkX;
    });
    gravelStrips.forEach((strip, idxSide) => {
      strip.position.x = (idxSide === 0 ? -1 : 1) * s.gravelX;
      strip.material.color.setHex(s.gravelColor);
    });

    buildings.forEach((b, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const w = b.userData.width || 9;
      const sparse = s.sparseEvery > 0 && i % s.sparseEvery === 0;
      const extra = sparse ? 42 : rand(0, 14);
      b.position.x = side * (s.buildingClearance + w * 0.5 + extra);
      b.visible = !sparse || Math.abs(b.position.z) > 130;
      const wall = walls[s.wallIdx[i % s.wallIdx.length]];
      if (b.children[0]?.material && wall) b.children[0].material = wall;
    });
  }

  function clearTurnCorridor(buildings = []) {
    for (const b of buildings) {
      if (b.position.z > -95 && b.position.z < 35) b.position.z -= 185;
    }
    for (const car of moving) car.position.z = -rand(30, 220);
  }

  // Right-handed Y rotation: +PI/2 turns left, -PI/2 turns right
  function turn(dir, buildings = []) {
    const sign = dir === "left" ? 1 : -1;
    junction.active = false;
    junction.blockedStraight = false;
    blocker.visible = false;
    junction.cooldown = 3.2;
    turnDir = sign;
    targetYaw += sign * (Math.PI / 2);
    turnBlend = 1.0;

    const nextIdx = dir === "left" ? 0 : (sectorIndex === 1 ? 2 : 1);
    applySectorTheme(nextIdx, buildings);
    clearTurnCorridor(buildings);
    return targetYaw;
  }

  function emit(owner, dt) {
    const at = owner.position;
    if (at.z < -130 || at.z > 15) return;
    for (const e of owner.userData.emitters || []) {
      const count = Math.floor(dt * (e.smoke ? 5 : 22));
      for (let n = 0; n < count; n++) {
        (e.smoke ? smoke : fire).spawn({
          x: at.x + e.x + rand(-0.6, 0.6),
          y: at.y + e.y + rand(-0.4, 0.4),
          z: at.z + e.z + rand(-0.6, 0.6),
          vx: rand(-1.5, 1.5),
          vy: rand(2, 6),
          vz: rand(1, 4),
          life: e.smoke ? rand(2.5, 4) : rand(0.4, 0.8),
        });
      }
    }
  }

  function simulate(system, isSmoke, dt, speed, suit) {
    let touching = false;
    system.list.forEach((p, i) => {
      if (p.age >= p.life) { system.size.array[i] = 0; return; }
      p.age += dt;
      const t = Math.min(1, p.age / p.life);
      p.y += p.vy * dt;
      p.z += speed * dt;
      system.pos.setXYZ(i, p.x, p.y, p.z);
      if (isSmoke) {
        system.color.setXYZW(i, 0.25, 0.24, 0.23, 0.35 * (1 - t));
        system.size.array[i] = 3 + t * 7;
      } else {
        system.color.setXYZW(i, 1, Math.max(0.1, 0.85 - t), 0.1, 0.85 * (1 - t));
        system.size.array[i] = 3 * (1 - t * 0.6);
        if (suit && Math.hypot(p.x - suit.x, p.y - suit.y, p.z - suit.z) < 2.5) touching = true;
      }
    });
    system.flush();
    return touching;
  }

  applySectorTheme(0);

  return {
    turn,
    getJunctionState() {
      const s = SECTORS[sectorIndex];
      return { active: junction.active, blockedStraight: junction.blockedStraight, label: s.label, distance: junction.distance };
    },
    getMapState() {
      const s = SECTORS[sectorIndex];
      return {
        sectorId: s.id,
        label: s.label,
        tint: s.tint,
        headingYaw,
        targetYaw,
        deltaYaw,
        turnBlend,
        junctionActive: junction.active,
        blockedStraight: junction.blockedStraight,
        lastPenalty: junction.lastPenalty,
        distance: junction.distance,
        interval: junction.interval,
      };
    },
    update(dt, speed, buildings = [], suit = null) {
      time += dt;
      junction.lastPenalty = 0;
      junction.distance += speed * dt;
      if (junction.cooldown > 0) junction.cooldown = Math.max(0, junction.cooldown - dt);

      if (!junction.active && junction.cooldown <= 0 && junction.distance >= junction.interval && speed > 1) {
        junction.distance = 0;
        junction.active = true;
        junction.blockedStraight = true;
        junction.timer = 3.8;
        blocker.visible = true;
        blocker.position.z = -175;
      }

      if (junction.active) {
        blocker.visible = true;
        blocker.position.z += speed * 1.45 * dt;
        junction.timer -= dt;
        if (blocker.position.z >= -8) {
          junction.lastPenalty = 0.5;
          turn(Math.random() < 0.5 ? "left" : "right", buildings);
        } else if (junction.timer <= 0) {
          junction.active = false;
          junction.blockedStraight = false;
          blocker.visible = false;
          junction.cooldown = 2.2;
        }
      }

      const prevYaw = headingYaw;
      headingYaw += (targetYaw - headingYaw) * Math.min(1, dt * 6.5);
      deltaYaw = headingYaw - prevYaw;

      if (turnBlend > 0) {
        turnBlend = Math.max(0, turnBlend - dt * 1.6);
        const bank = Math.sin(turnBlend * Math.PI) * 0.12 * turnDir;
        for (const group of Object.values(skylines)) group.rotation.z = bank;
      }

      for (const b of buildings) emit(b, dt);
      for (const car of moving) {
        car.position.z += speed * dt;
        if (car.position.z > 20) car.position.z -= 220;
      }

      simulate(smoke, true, dt, speed, suit);
      return simulate(fire, false, dt, speed, suit) ? 0.05 * dt : 0;
    },
  };
}
