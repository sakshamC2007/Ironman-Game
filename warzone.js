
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

// Ragged tongues of flame
function flameTexture(THREE) {
  return canvas(THREE, 128, 256, (g) => {
    g.globalCompositeOperation = "lighter";
    g.filter = "blur(3px)";
    for (let i = 0; i < 16; i++) {
      const x = rand(34, 94), w = rand(9, 24), tip = rand(15, 170), lean = rand(-28, 28);
      const grad = g.createLinearGradient(0, 245, 0, tip);
      grad.addColorStop(0, "rgba(255,210,90,0.75)");
      grad.addColorStop(0.45, "rgba(255,100,10,0.55)");
      grad.addColorStop(1, "rgba(150,20,0,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x, 250);
      g.bezierCurveTo(x - w * 1.5, 205, x + lean - w, (tip + 220) / 2, x + lean, tip);
      g.bezierCurveTo(x + w / 3, (tip + 200) / 2, x + w * 1.5, 205, x, 250);
      g.fill();
    }
  });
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
      facade(THREE, "#6e6a66", "#a9a49b"), facade(THREE, "#5d3a30", "#9d8f7c")],
    char: flat(0x1b1716), tank: flat(0x5a3d28), cab: flat(0xd9a51c), stone: flat(0x8c8678),
    flames: [0, 1, 2, 3].map(() => new THREE.SpriteMaterial({ map: flameTexture(THREE),
      blending: THREE.AdditiveBlending, depthWrite: false })),
    smoke: new THREE.SpriteMaterial({ map: smoke, transparent: true, depthWrite: false }),
  });
}

// Box with windows kept the same size on every building
function box(THREE, group, mat, w, h, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    uv.setXY(i, uv.getX(i) * (face < 2 ? d : w) / 10, uv.getY(i) * h / 22);
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function addFire(THREE, group, fires, x, y, z, size) {
  const sprite = new THREE.Sprite(assets(THREE).flames[0]);
  sprite.center.set(0.5, 0.1);
  sprite.position.set(x, y, z);
  group.add(sprite);
  fires.push({ sprite, baseScale: size, phase: rand(0, 6) });
}

function addSmoke(THREE, group, x, y, z, size) {
  for (let n = 0; n < 5; n++) {
    const puff = new THREE.Sprite(assets(THREE).smoke);
    puff.position.set(x + n * 1.4, y + n * size * 0.55, z);
    puff.scale.setScalar(size + n * 2.5);
    group.add(puff);
  }
}

// Setback New York tower. Every second one is on fire.
export function makeRuin(THREE, i) {
  const { walls, char, tank } = assets(THREE);
  const wall = walls[i % walls.length];
  const w = rand(8, 12), h = rand(22, 46), d = rand(8, 12);
  const group = new THREE.Group();
  const fires = [];
  box(THREE, group, wall, w, h, d, 0, h / 2, 0);
  box(THREE, group, wall, w * 0.7, 6, d * 0.7, 0, h + 3, 0);
  box(THREE, group, wall, w * 0.45, 4, d * 0.45, 0, h + 8, 0);

  if (i % 2) { // wooden water tank
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 12), tank);
    barrel.position.set(0, h + 12, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1, 12), char);
    roof.position.set(0, h + 13.7, 0);
    group.add(barrel, roof);
    box(THREE, group, char, 1.8, 0.8, 1.8, 0, h + 10.4, 0);
  } else { // blasted floor with flames in the windows
    const y = h * rand(0.45, 0.75);
    box(THREE, group, char, w + 0.2, 3.5, d + 0.2, 0, y, 0);
    for (const x of [-0.3, 0, 0.3]) addFire(THREE, group, fires, x * w, y - 1.7, d / 2 + 0.3, rand(2.5, 4));
    for (const s of [-1, 1]) addFire(THREE, group, fires, s * (w / 2 + 0.3), y - 1.7, rand(-2, 2), 3.5);
    addSmoke(THREE, group, 0, y + 4, d / 2, 6);
  }

  Object.assign(group.userData, { width: w, height: h, depth: d, hasHole: false, fires });
  return group;
}

export function makeWarzone(THREE, scene) {
  const { walls, char, cab, stone } = assets(THREE);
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

  const fires = [], moving = [];
  for (let i = 0; i < 24; i++) {
    const car = new THREE.Group();
    const paint = i % 4 === 0 ? char : cab;
    box(THREE, car, paint, 2.2, 0.9, 4.4, 0, 0.8, 0);
    box(THREE, car, paint, 2, 0.8, 2.2, 0, 1.6, 0.2);
    for (const x of [-1.1, 1.1]) for (const z of [-1.4, 1.4]) box(THREE, car, char, 0.4, 0.8, 0.8, x, 0.4, z);
    if (i % 4 === 0) {
      addFire(THREE, car, fires, 0, 1.2, 0, 3);
      addSmoke(THREE, car, 0, 4, 0, 4);
    }
    for (let n = 0; n < 4; n++) {
      box(THREE, car, stone, rand(0.4, 1.6), rand(0.3, 1), rand(0.4, 1.6), rand(-4, 4), 0.3, rand(-5, 5))
        .rotation.set(rand(0, 1), rand(0, 3), 0);
    }
    car.position.set(pick([-6, -2.8, 2.8, 6]), -18, -i * 9);
    car.rotation.y = rand(-0.6, 0.6);
    scene.add(car);
    moving.push(car);
  }

  const road = scene.getObjectByName("nyWarzoneEnv")?.children[0];
  return {
    update(dt, speed, buildings = []) {
      if (road) road.material.map.offset.y += (speed * dt * 14) / 520;
      const now = performance.now() / 1000;
      const { flames } = assets(THREE);
      const all = fires.concat(...buildings.map((b) => b.userData.fires || []));
      for (const f of all) {
        f.sprite.material = flames[Math.floor(now * 12 + f.phase) % flames.length];
        const s = f.baseScale * (0.9 + 0.15 * Math.sin(now * 13 + f.phase));
        f.sprite.scale.set(s, s * 2, 1);
      }
      for (const car of moving) {
        car.position.z += speed * dt;
        if (car.position.z > 20) car.position.z -= 216;
      }
    },
  };
}
console.log("warzone NY v3 loaded");
