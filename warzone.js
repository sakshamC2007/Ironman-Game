
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function canvas(THREE, w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Stone or brick wall with tall, framed windows and ledges
function facade(THREE, wall, trim) {
  const t = canvas(THREE, 256, 512, (g) => {
    g.fillStyle = wall;
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(0,0,0,${rand(0.03, 0.18)})`;
      g.fillRect(rand(0, 256), rand(0, 512), 7, 3);
    }
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 6; col++) {
        const x = col * 42.7 + 11, y = row * 42.7 + 9;
        g.fillStyle = trim;
        g.fillRect(x - 3, y - 4, 26, 34);
        g.fillStyle = pick(["#141a20", "#141a20", "#27323d", "#52616d", "#0b0b0c"]);
        g.fillRect(x, y, 20, 27);
        g.fillStyle = trim;
        g.fillRect(x, y + 12, 20, 2);
      }
      if (row % 4 === 0) g.fillRect(0, row * 42.7, 256, 5);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
}

// Fire and smoke particles with their own physics
function softDot(THREE, rough) {
  return canvas(THREE, 64, 64, (g) => {
    for (let i = 0; i < (rough ? 14 : 1); i++) {
      const x = rough ? rand(20, 44) : 32, y = rough ? rand(20, 44) : 32, r = rough ? 19 : 31;
      const grad = g.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, `rgba(255,255,255,${rough ? 0.4 : 1})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      if (rough) g.fillRect(0, 0, 64, 64);
    }
    if (!rough) { // a narrow, pointed tongue of flame
      g.filter = "blur(2px)";
      g.fillStyle = "#fff";
      g.beginPath();
      g.moveTo(32, 2);
      g.bezierCurveTo(38, 22, 50, 36, 45, 50);
      g.bezierCurveTo(41, 62, 23, 62, 19, 50);
      g.bezierCurveTo(15, 36, 28, 28, 32, 2);
      g.fill();
    }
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
        gl_PointSize = min(aSize * scale * 0.75 / max(1.0, -mv.z), 600.0); gl_Position = projectionMatrix * mv; }`,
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

// The suit shoves air aside, leaves a wake and makes it swirl
function pushAway(p, suit, dt) {
  const dx = p.x - suit.x, dy = p.y - suit.y, dz = p.z - suit.z;
  const dist = Math.hypot(dx, dy, dz * 0.6);
  if (dist > 6 || dist < 0.01) return;
  const force = (1 - dist / 6) * dt * 90;
  p.vx += ((dx - dy * 0.8) / dist) * force;
  p.vy += ((dy + dx * 0.8) / dist) * force;
  p.vz += force * 0.5;
}

let shared;
function assets(THREE) {
  if (shared) return shared;
  const flat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  const smoke = canvas(THREE, 128, 128, (g) => {
    for (let i = 0; i < 14; i++) {
      const x = rand(38, 90), y = rand(38, 90);
      const grad = g.createRadialGradient(x, y, 2, x, y, 36);
      grad.addColorStop(0, "rgba(28,25,24,0.55)");
      grad.addColorStop(1, "rgba(28,25,24,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
  });
  return (shared = {
    walls: [facade(THREE, "#8a4a38", "#c9bba4"), facade(THREE, "#b3a58c", "#d8d0bf"),
      facade(THREE, "#6e6a66", "#a9a49b"), facade(THREE, "#5d3a30", "#9d8f7c"),
      facade(THREE, "#4f6473", "#9fb0bb"), facade(THREE, "#a07c52", "#d9c7a3"), facade(THREE, "#586257", "#a3aa98")],
    char: flat(0x1b1716), tank: flat(0x5a3d28), cab: flat(0xd9a51c), stone: flat(0x8c8678),
  });
}

function scaleWindows(geo, w, h, d) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    uv.setXY(i, uv.getX(i) * (face < 2 ? d : w) / 10, uv.getY(i) * h / 22);
  }
}

// Box with windows kept the same size on every building
function box(THREE, group, mat, w, h, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d);
  scaleWindows(geo, w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

// New York tower. Every second one is blown open, burning and about to fall.
export function makeRuin(THREE, i) {
  const { walls, char, tank, stone } = assets(THREE);
  const wall = walls[i % walls.length];
  const w = rand(8, 12), h = rand(30, 46), d = rand(8, 12);
  const group = new THREE.Group();
  const emitters = [];
  const falls = [0, 11, 20, 31].includes(i); // about 1 in 10
  const burning = falls || i % 4 < 2; // your code alternates sides, so this covers both
  const y0 = burning ? h * rand(0.4, 0.55) : h;
  const gap = 5;
  box(THREE, group, wall, w, y0, d, 0, y0 / 2, 0);

  // Everything above the blast hangs on a pivot so it can topple
  const pivot = new THREE.Group(), top = new THREE.Group();
  const base = burning ? y0 + gap : h;
  pivot.position.set(0, base, 0);
  pivot.add(top);
  group.add(pivot);
  if (burning) box(THREE, top, wall, w, h - base, d, 0, (h - base) / 2, 0);
  box(THREE, top, wall, w * 0.7, 6, d * 0.7, 0, h - base + 3, 0);
  box(THREE, top, wall, w * 0.45, 4, d * 0.45, 0, h - base + 8, 0);

  if (burning) {
    // Snapped columns, leftover wall and jagged brickwork around the hole
    for (const x of [-0.45, 0.05, 0.45]) {
      for (const z of [-0.45, 0.45]) {
        box(THREE, group, stone, 0.5, gap, 0.5, x * w, y0 + gap / 2, z * d).rotation.z = rand(-0.12, 0.12);
      }
    }
    box(THREE, group, wall, w * 0.3, gap, d * 0.3, rand(-0.2, 0.2) * w, y0 + gap / 2, -d * 0.3);
    for (let n = 0; n < 14; n++) {
      const size = rand(0.6, 1.8), y = n % 2 ? y0 : y0 + gap;
      box(THREE, group, n % 3 ? wall : char, size, size, size, rand(-0.5, 0.5) * w, y, d / 2 - 0.3)
        .rotation.set(rand(0, 1), rand(0, 1), rand(0, 1));
    }
    for (const z of [-0.3, 0, 0.3]) emitters.push({ side: true, y: y0 + 0.5, z: z * d });
    for (const x of [-0.25, 0.25]) emitters.push({ x: x * w, y: y0 + 0.5, z: d / 2 });
    emitters.push({ smoke: true, side: true, y: y0 + 3, z: 0 });
    emitters.push({ smoke: true, x: 0, y: y0 + 3, z: d / 2 });
  } else {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 12), tank);
    barrel.position.set(0, 12, 0);
    group.userData.tank = barrel;
    top.add(barrel);
  }

  let fall = null;
  if (falls) {
    const chunks = Array.from({ length: 36 }, (_, n) => {
      const mesh = new THREE.Mesh(assets(THREE).box, n % 3 ? wall : n % 2 ? char : stone);
      const size = rand(0.8, 2.6);
      mesh.scale.set(size, size * 0.7, size);
      mesh.visible = false;
      group.add(mesh);
      return { mesh, size, vx: 0, vy: 0, vz: 0 };
    });
    fall = { pivot, top, base, full: h, chunks, released: 0, t: 0 };
  }
  Object.assign(group.userData, { width: w, height: h, depth: d, hasHole: false, emitters, fall });
  return group;
}

export function makeWarzone(THREE, scene) {
  const { walls, char, cab, stone, tank } = assets(THREE);
  const sky = canvas(THREE, 16, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    [[0, "#3f5368"], [0.3, "#76828c"], [0.48, "#d8a06a"], [0.56, "#8a7466"], [1, "#3a3836"]]
      .forEach(([stop, color]) => grad.addColorStop(stop, color));
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 512);
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = sky;
  scene.fog = new THREE.FogExp2(0xa58a72, 0.0045);

  // Distant spired skyscraper at the end of the avenue
  const landmark = new THREE.Group();
  let y = 0;
  for (const [w, h] of [[30, 45], [22, 30], [15, 22], [9, 14]]) {
    box(THREE, landmark, walls[1], w, h, w, 0, y + h / 2, 0);
    y += h;
  }
  box(THREE, landmark, stone, 1.2, 26, 1.2, 0, y + 13, 0);
  landmark.position.set(-6, -18, -250);
  scene.add(landmark);

  const moving = [];
  for (let i = 0; i < 24; i++) {
    const car = new THREE.Group();
    const paint = i % 4 === 0 ? char : cab;
    box(THREE, car, paint, 2.2, 0.9, 4.4, 0, 0.8, 0);
    box(THREE, car, paint, 2, 0.8, 2.2, 0, 1.6, 0.2);
    for (const x of [-1.1, 1.1]) for (const z of [-1.4, 1.4]) box(THREE, car, char, 0.4, 0.8, 0.8, x, 0.4, z);
    if (i % 4 === 0) car.userData.emitters = [{ x: 0, y: 1.6, z: 0 }, { smoke: true, x: 0, y: 2.5, z: 0 }];
    for (let n = 0; n < 4; n++) {
      box(THREE, car, stone, rand(0.4, 1.6), rand(0.3, 1), rand(0.4, 1.6), rand(-4, 4), 0.3, rand(-5, 5))
        .rotation.set(rand(0, 1), rand(0, 3), 0);
    }
    car.position.set(pick([-6, -2.8, 2.8, 6]), -18, -i * 9);
    car.rotation.y = rand(-0.6, 0.6);
    scene.add(car);
    moving.push(car);
  }

  // Narrow the road and give the distant blocks the same stonework
  const env = scene.getObjectByName("nyWarzoneEnv");
  const road = env?.children[0];
  if (road) road.scale.x = 0.36;
  env?.children[1]?.material.color.setHex(0x35363a);

  // Footpaths with people running for safety
  const people = [];
  const shirts = [0xc0392b, 0x2e6da4, 0xe0e0e0, 0x3b7a4b].map((color) => new THREE.MeshStandardMaterial({ color }));
  for (const side of [-1, 1]) {
    const path = new THREE.Group();
    box(THREE, path, stone, 2.5, 0.3, 520, 0, 0, 0);
    path.position.set(side * 11.25, -18, -90);
    scene.add(path);
  }
  for (let i = 0; i < 40; i++) {
    const person = new THREE.Group();
    const shirt = shirts[i % shirts.length];
    box(THREE, person, shirt, 0.6, 0.9, 0.35, 0, 1.45, 0);
    box(THREE, person, stone, 0.4, 0.4, 0.4, 0, 2.15, 0);
    const legs = [-0.17, 0.17].map((x) => box(THREE, person, char, 0.22, 1, 0.25, x, 0.55, 0));
    person.position.set((i % 2 ? 1 : -1) * rand(10.4, 12), -18, -rand(0, 210));
    scene.add(person);
    people.push({ person, legs, run: rand(4, 8) * (i % 3 ? 1 : -1) });
  }
  env?.children.slice(2).forEach((m, i) => {
    const { width, height, depth } = m.geometry.parameters;
    scaleWindows(m.geometry, width, height, depth);
    m.material = walls[i % walls.length];
  });

  const fire = particleSystem(THREE, scene, 5000, false, THREE.AdditiveBlending);
  const smoke = particleSystem(THREE, scene, 1400, true, THREE.NormalBlending);
  let time = 0;

  function emit(owner, dt) {
    const at = owner.position;
    if (at.z < -130 || at.z > 15) return;
    for (const e of owner.userData.emitters || []) {
      let count = dt * (e.smoke ? 6 : 34);
      count = Math.floor(count) + (Math.random() < count % 1 ? 1 : 0);
      const out = e.side ? -Math.sign(at.x) : 0; // towards the street
      const x = at.x + (e.side ? out * owner.userData.width / 2 : e.x), y = at.y + e.y, z = at.z + e.z;
      for (let n = 0; n < count; n++) {
        const ember = !e.smoke && Math.random() < 0.08;
        (e.smoke ? smoke : fire).spawn({
          x: x + rand(-0.6, 0.6), y: y + rand(-0.4, 0.4), z: z + rand(-0.6, 0.6),
          vx: out * rand(4, e.smoke ? 6 : 12) + rand(-1, 1),
          vy: rand(1, 3),
          vz: e.side || !owner.userData.width ? rand(-1, 1) : rand(2, 6),
          life: e.smoke ? rand(3, 4.5) : ember ? rand(1.2, 2) : rand(0.45, 0.85),
          ember,
        });
      }
    }
  }

  let active = null; // only one tower collapses at a time
  function topple(b, dt) {
    const f = b.userData.fall;
    if (!f) return;
    if (f.t > 0 && b.position.z < -150) { // looped round: rebuild it
      Object.assign(f, { t: 0, released: 0 });
      f.pivot.visible = true;
      f.pivot.position.set(0, f.base, 0);
      f.pivot.rotation.z = 0;
      f.top.position.x = 0;
      f.top.scale.y = 1;
      f.chunks.forEach((c) => (c.mesh.visible = false));
      b.userData.height = f.full;
      if (active === f) active = null;
    }
    if (f.t === 0) {
      if (active || b.position.z < -110 || b.position.z > -70) return;
      active = f;
    }
    f.t += dt;
    const w = b.userData.width, out = -Math.sign(b.position.x), edge = (out * w) / 2;
    const k = Math.min(1, Math.max(0, (f.t - 0.4) / 2)); // lean first, then crumble
    f.pivot.position.set(edge, f.base * (1 - k * k), 0); // never below the ground
    f.top.position.x = -edge;
    f.top.scale.y = 1 - k * 0.9;
    f.pivot.rotation.z = -out * (0.06 + 0.3 * Math.min(1, f.t));
    f.pivot.visible = k < 1;
    if (k > 0) b.userData.height = f.base;
    while (f.released < f.chunks.length * k) {
      const c = f.chunks[f.released++];
      c.mesh.visible = true;
      c.mesh.position.set(edge + rand(-w, 1) * out, f.pivot.position.y + rand(0, 4), rand(-4, 4));
      Object.assign(c, { vx: out * rand(0, 7), vy: rand(-3, 5), vz: rand(-3, 3) });
    }
    for (const c of f.chunks) {
      const p = c.mesh.position, floor = c.size * 0.35;
      if (!c.mesh.visible || (p.y <= floor && c.vy === 0)) continue;
      c.vy -= 30 * dt;
      p.x += c.vx * dt;
      p.y = Math.max(floor, p.y + c.vy * dt);
      p.z += c.vz * dt;
      c.mesh.rotation.x += c.vz * dt;
      c.mesh.rotation.z += c.vx * dt;
      if (p.y === floor) c.vx = c.vy = c.vz = 0;
    }
    if (k > 0 && k < 1) { // dust cloud
      smoke.spawn({ x: b.position.x + edge, y: -16, z: b.position.z + rand(-4, 4),
        vx: out * rand(1, 8), vy: rand(0, 2), vz: rand(-4, 4), life: rand(2, 3.5) });
    }
    if (f.t > 4 && active === f) active = null;
  }

  // Damage on the blocks further out
  const distant = env?.children.slice(2) || [];
  distant.forEach((m, i) => {
    if (i % 2) return;
    const { width, height, depth } = m.geometry.parameters;
    const y = rand(0, height * 0.4);
    m.userData = { width, emitters: [
      { x: rand(-0.3, 0.3) * width, y, z: depth / 2 },
      { side: true, y, z: 0 },
      { smoke: true, x: 0, y: height / 2, z: 0 },
    ] };
  });

  // Side avenues with wrecks and trees fill the gaps
  const leaves = new THREE.MeshStandardMaterial({ color: 0x3f5f2c, roughness: 1 });
  for (const side of [-1, 1]) {
    if (road) {
      const avenue = road.clone();
      avenue.scale.x = 0.25;
      avenue.position.x = side * 34;
      scene.add(avenue);
    }
    for (let i = 0; i < 24; i++) {
      const thing = new THREE.Group();
      const isCar = i % 2 === 0, onFire = i % 5 === 0;
      if (isCar) {
        box(THREE, thing, i % 3 ? cab : char, 2.2, 0.9, 4.4, 0, 0.8, 0);
        box(THREE, thing, i % 3 ? cab : char, 2, 0.8, 2.2, 0, 1.6, 0.2);
        thing.rotation.y = rand(-1, 1);
      } else {
        box(THREE, thing, tank, 0.5, 2.5, 0.5, 0, 1.25, 0);
        box(THREE, thing, onFire ? char : leaves, 2.4, 2.4, 2.4, 0, 3.4, 0).rotation.set(0.4, rand(0, 3), 0.3);
      }
      if (onFire) thing.userData.emitters = [{ x: 0, y: isCar ? 1.6 : 3.5, z: 0 }, { smoke: true, x: 0, y: 4, z: 0 }];
      thing.position.set(side * (isCar ? rand(30, 38) : i % 4 === 1 ? 26 : 43), -18, -i * 9);
      scene.add(thing);
      moving.push(thing);
    }
  }

  function simulate(system, isSmoke, dt, speed, suit) {
    let touching = false;
    system.list.forEach((p, i) => {
      if (p.age >= p.life) { system.size.array[i] = 0; return; }
      p.age += dt;
      const t = Math.min(1, p.age / p.life);
      const drag = Math.exp(-dt * (isSmoke ? 0.9 : 2));
      p.vx = p.vx * drag + Math.sin(time * 3 + p.y + i) * dt * 5;
      p.vz = p.vz * drag + Math.cos(time * 2.3 + p.x + i) * dt * 4;
      p.vy = p.vy * (isSmoke ? drag : 1) + dt * (isSmoke ? 5 : 10); // hot air rises
      if (suit) pushAway(p, suit, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + speed) * dt;
      system.pos.setXYZ(i, p.x, p.y, p.z);
      if (isSmoke) {
        const grey = 0.1 + t * 0.22;
        system.color.setXYZW(i, grey, grey * 0.95, grey * 0.9, 0.45 * Math.min(1, t * 6) * (1 - t));
        system.size.array[i] = 2.5 + t * 8;
      } else {
        system.color.setXYZW(i, 1, Math.max(0.08, 0.85 - t), Math.max(0, 0.4 - t), 0.85 * (1 - t));
        system.size.array[i] = p.ember ? 0.35 : 3.2 * (1 - t * 0.7);
        if (suit && !p.ember && t < 0.8 && Math.hypot(p.x - suit.x, p.y - suit.y, p.z - suit.z) < 2.6) touching = true;
      }
    });
    system.flush();
    return touching;
  }

  return {
    // Returns true while the suit is in the flames
    update(dt, speed, buildings = [], suit = null) {
      time += dt;
      if (road) road.material.map.offset.y += (speed * dt * 14) / 520;
      for (const b of buildings) {
        if (!b.userData.placed) {
          b.position.x = Math.sign(b.position.x || 1) * (12.5 + b.userData.width / 2);
          b.userData.placed = true;
        }
        topple(b, dt);
        emit(b, dt);
      }
      for (const m of distant) emit(m, dt);
      for (const car of moving) {
        car.position.z += speed * dt;
        if (car.position.z > 20) car.position.z -= 216;
        emit(car, dt);
      }
      for (const p of people) {
        const z = p.person.position;
        z.z += (speed + p.run) * dt;
        if (z.z > 20) z.z -= 216;
        if (z.z < -196) z.z += 216;
        p.legs[0].rotation.x = Math.sin(time * 12 + p.run) * 0.7;
        p.legs[1].rotation.x = -p.legs[0].rotation.x;
      }
      simulate(smoke, true, dt, speed, suit);
      return simulate(fire, false, dt, speed, suit);
    },
  };
}
console.log("warzone NY v9 loaded");
