const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function makeBuildingTextures(THREE) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");

  const pal = [
    ["#3b424c", "#2a3038", "#f7d58b", "#7fb3d5"],
    ["#4b3d38", "#332926", "#f4b968", "#5b6d7c"],
    ["#2f3c49", "#212a33", "#a8e6ff", "#4f657a"],
    ["#48433e", "#312d2a", "#ffdca8", "#6d6760"],
  ];
  const [wall, dark, lit, glass] = pick(pal);

  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, c.width, c.height);

  const cols = 6;
  const rows = 14;
  const padX = 12;
  const padY = 10;
  const cellW = (c.width - padX * (cols + 1)) / cols;
  const cellH = (c.height - padY * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const x = padX + k * (cellW + padX);
      const y = padY + r * (cellH + padY);
      const roll = Math.random();
      ctx.fillStyle = roll < 0.16 ? lit : roll < 0.58 ? glass : dark;
      ctx.fillRect(x, y, cellW, cellH);
      if (roll < 0.16) {
        ctx.fillStyle = "rgba(255,244,214,0.35)";
        ctx.fillRect(x, y, cellW * 0.45, cellH);
      }
    }
  }

  // Soot & blast streaks
  for (let i = 0; i < 16; i++) {
    const sx = rand(0, c.width);
    const sy = rand(0, c.height * 0.75);
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, rand(18, 52));
    g.addColorStop(0, "rgba(18,18,22,0.55)");
    g.addColorStop(1, "rgba(18,18,22,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, 52, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function makeRuin(THREE, index = 0) {
  const width = rand(7.5, 13.5);
  const depth = rand(8.5, 14.5);
  const height = rand(28, 66);

  const mat = new THREE.MeshStandardMaterial({
    map: makeBuildingTextures(THREE),
    roughness: 0.78,
    metalness: 0.15,
  });

  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
  body.position.y = height * 0.5;
  group.add(body);

  // Rooftop mechanical block
  const roofBox = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.42, rand(2.5, 6.5), depth * 0.42),
    new THREE.MeshStandardMaterial({ color: 0x343a40, roughness: 0.85 })
  );
  roofBox.position.set(rand(-width * 0.15, width * 0.15), height + 2, rand(-depth * 0.15, depth * 0.15));
  group.add(roofBox);

  // Occasional breach / blast hole metadata for app.js crash logic
  const hasHole = index % 7 === 3;
  const holeCenterY = height * rand(0.35, 0.65);
  const holeHalfH = 3.2;

  group.userData = { width, depth, height, hasHole, holeCenterY, holeHalfH };
  return group;
}

function makeRoadTexture(THREE) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#2b2f36";
  ctx.fillRect(0, 0, c.width, c.height);

  // Asphalt grain & scorch marks
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(rand(0, c.width), rand(0, c.height), rand(2, 8), rand(2, 8));
  }

  // Sidewalks
  ctx.fillStyle = "#525862";
  ctx.fillRect(0, 0, 74, c.height);
  ctx.fillRect(c.width - 74, 0, 74, c.height);

  // Double yellow center line
  ctx.fillStyle = "#e0b341";
  ctx.fillRect(c.width * 0.5 - 8, 0, 5, c.height);
  ctx.fillRect(c.width * 0.5 + 3, 0, 5, c.height);

  // Dashed lane dividers
  ctx.fillStyle = "rgba(235,240,245,0.65)";
  for (let y = 16; y < c.height; y += 64) {
    ctx.fillRect(c.width * 0.31, y, 5, 34);
    ctx.fillRect(c.width * 0.69, y, 5, 34);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 14);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function makeWreckedCar(THREE) {
  const g = new THREE.Group();
  const colors = [0xe0b341, 0xadb5bd, 0x495057, 0x8c3b32, 0x3b6e8c];
  const hullMat = new THREE.MeshStandardMaterial({
    color: pick(colors),
    roughness: 0.65,
    metalness: 0.35,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 4.4), hullMat);
  chassis.position.y = 0.65;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 2.2), hullMat);
  cabin.position.set(0, 1.38, -0.2);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff7b29,
    transparent: true,
    opacity: 0.85,
  });
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 7), flameMat);
  fire.position.set(0, 2.1, 0.5);

  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0x2b2d32,
    transparent: true,
    opacity: 0.45,
  });
  const smoke = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), smokeMat);
  smoke.position.set(0, 3.8, 0.6);

  g.add(chassis, cabin, fire, smoke);
  g.rotation.y = rand(-0.55, 0.55);
  g.userData = { fire, smoke, radius: 3.1 };
  return g;
}

export function makeWarzone(THREE, scene) {
  const roadY = -18;
  const roadTex = makeRoadTexture(THREE);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 280),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9, metalness: 0.05 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, roadY, -90);
  scene.add(road);

  const cars = [];
  for (let i = 0; i < 14; i++) {
    const car = makeWreckedCar(THREE);
    const side = i % 2 === 0 ? -1 : 1;
    // Keep cars along outer/mid lanes so a center corridor stays navigable
    const x = side * rand(5.8, 12.5);
    const z = -18 - i * 16 - rand(0, 8);
    car.position.set(x, roadY, z);
    scene.add(car);
    cars.push(car);
  }

  let junctionPhase = 0;

  function update(dt, scrollSpeed, buildings = [], playerPos = null) {
    roadTex.offset.y -= (scrollSpeed * dt) / 22;
    junctionPhase += dt * 0.04;

    const t = performance.now() * 0.001;
    let heatDamageFrac = 0;

    for (const car of cars) {
      car.position.z += scrollSpeed * dt;
      if (car.position.z > 22) {
        car.position.z = -210 - rand(0, 35);
        const side = Math.random() < 0.5 ? -1 : 1;
        car.position.x = side * rand(5.8, 12.5);
        car.rotation.y = rand(-0.6, 0.6);
      }

      const { fire, smoke } = car.userData;
      if (fire) {
        fire.scale.set(1 + Math.sin(t * 14 + car.position.z) * 0.2, 1 + Math.cos(t * 18) * 0.25, 1);
      }
      if (smoke) {
        smoke.position.y = 3.6 + ((t * 1.4 + car.position.x) % 3.2);
        smoke.scale.setScalar(0.9 + Math.sin(t * 3 + car.position.z) * 0.25);
      }

      if (playerPos) {
        const dx = playerPos.x - car.position.x;
        const dz = playerPos.z - car.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 7.5 && playerPos.y < roadY + 13) {
          heatDamageFrac = Math.max(heatDamageFrac, 0.012 * dt);
        }
      }
    }

    return heatDamageFrac;
  }

  function getCarBoxes() {
    return cars.map((c) => ({
      x: c.position.x,
      z: c.position.z,
      r: c.userData?.radius || 3.1,
    }));
  }

  function getJunctionState() {
    const idx = Math.floor(junctionPhase) % 3;
    const labels = ["MIDTOWN CORRIDOR", "42ND ST BREACH", "GRAND CENTRAL APPROACH"];
    return { index: idx, label: labels[idx] };
  }

  return {
    update,
    getCarBoxes,
    getJunctionState,
    setReflectionContext() {},
  };
}
