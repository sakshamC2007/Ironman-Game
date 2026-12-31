import { getWarzonePBRMaterials } from "./pbr_materials.js";
import { createRunnerCoatCloth } from "./runnerCloth.js";
import {
  makeFracturedDebrisGeometry,
  makeSetbackTowerGeometry,
  makeLathedProfileGeometry,
  makeSaggingCableGeometry,
} from "./procedural_geo.js";
import { createFacadeEmissiveMap, updateEmissivePulse } from "./emissive_maps.js";
import { createVolumetricFog } from "./volumetric_fog.js";
import { createPlanarReflection } from "./planar_reflection.js";
import { createInteriorMappingMaterial, updateInteriorFog } from "./interior_mapping.js";

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const SECTORS = [
  { id: "avengers", route: "forward", label: "AVENGERS TWR", fog: 0x6f7f8c, skyTop: "#2f4459", skyMid: "#94a6b3", sun: 0xdbeeff, tint: 0x5ae6ff },
  { id: "empire",   route: "left",    label: "EMPIRE AVE",   fog: 0xa58a72, skyTop: "#3f5368", skyMid: "#d8a06a", sun: 0xffe4b5, tint: 0xe8b34b },
  { id: "downtown", route: "right",   label: "DOWNTOWN BRG", fog: 0x4b5c63, skyTop: "#1f2e3a", skyMid: "#6d8a96", sun: 0xb7d5e5, tint: 0x7ef9ff },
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
    [[0, topHex], [0.3, "#76828c"], [0.48, midHex], [0.56, "#6a5f58"], [1, "#2f2e2d"]]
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

  const emissiveMap = createFacadeEmissiveMap(THREE, {
    seed: wall.charCodeAt(1) * 17 + trim.charCodeAt(1),
    litChance: 0.22,
  });

  return new THREE.MeshStandardMaterial({
    map: t,
    emissiveMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.65,
    roughness: 0.85,
  });
}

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
    if (!rough) {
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
  const pbr = getWarzonePBRMaterials(THREE);
  return (shared = {
    walls: [
      facade(THREE, "#8a4a38", "#c9bba4"),
      createInteriorMappingMaterial(THREE, { wallColor: 0x7d766d, litChance: 0.38, seed: 11 }),
      facade(THREE, "#6e6a66", "#a9a49b"),
      createInteriorMappingMaterial(THREE, { wallColor: 0x4f5a63, litChance: 0.32, seed: 29 }),
      facade(THREE, "#4f6473", "#9fb0bb"),
      facade(THREE, "#a07c52", "#d9c7a3"),
      facade(THREE, "#586257", "#a3aa98"),
    ],
    char: pbr.char,
    tank: pbr.tank,
    cab: pbr.cab,
    stone: pbr.stone,
    glass: pbr.glass,
    spireMetal: pbr.spireMetal,
    burningEmissive: pbr.burningEmissive,
    beacon: new THREE.MeshBasicMaterial({ color: 0x5ae6ff }),
  });
}

function scaleWindows(geo, w, h, d) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    uv.setXY(i, uv.getX(i) * (face < 2 ? d : w) / 10, uv.getY(i) * h / 22);
  }
}

function box(THREE, group, mat, w, h, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d);
  scaleWindows(geo, w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

let crackMat;
function addCracks(THREE, group, w, h, d) {
  crackMat ||= new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: canvas(THREE, 256, 512, (g) => {
      g.strokeStyle = g.fillStyle = "#0d0b0a";
      for (let c = 0; c < 5; c++) {
        let x = rand(30, 226), y = rand(0, 200);
        g.lineWidth = rand(3, 7);
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 9; k++) g.lineTo((x += rand(-30, 30)), (y += rand(12, 40)));
        g.stroke();
      }
      for (let n = 0; n < 4; n++) {
        const x = rand(30, 220), y = rand(40, 460);
        g.beginPath();
        for (let k = 0; k < 9; k++) g.lineTo(x + Math.cos(k * 0.7) * rand(10, 34), y + Math.sin(k * 0.7) * rand(10, 34));
        g.fill();
      }
    }),
  });
  for (const [width, x, z, turn] of [[w, 0, d / 2 + 0.06, 0], [d, -w / 2 - 0.06, 0, -1], [d, w / 2 + 0.06, 0, 1]]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(width, h), crackMat);
    decal.position.set(x, h / 2, z);
    decal.rotation.y = (turn * Math.PI) / 2;
    group.add(decal);
  }
}

function collapsedTower(THREE, wall, i, w, d) {
  const { char, stone, spireMetal } = assets(THREE);
  const group = new THREE.Group();
  const h = rand(6, 10);
  box(THREE, group, wall, w, h, d, 0, h / 2, 0);
  for (let n = 0; n < 16; n++) {
    const tall = rand(1, 7);
    box(THREE, group, n % 4 ? wall : char, rand(1, 3), tall, rand(1, 3),
      rand(-0.4, 0.4) * w, h + tall / 2 - 0.8, rand(-0.4, 0.4) * d).rotation.set(rand(-0.3, 0.3), 0, rand(-0.3, 0.3));
  }
  for (let n = 0; n < 45; n++) {
    const size = rand(0.6, 2.4), side = n % 2 ? 1 : -1;
    box(THREE, group, pick([wall, stone, char]), size, size * 0.7, size,
      side * (w / 2 + rand(0, 2.5)), rand(0.2, 2.5), rand(-0.6, 0.6) * d).rotation.set(rand(0, 1), rand(0, 3), rand(0, 1));
  }

  const spireGeo = makeLathedProfileGeometry(THREE, [[2.2, 0], [1.6, 2.5], [0.7, 5.5], [0.08, 9.5]], 10);
  const spire = new THREE.Mesh(spireGeo, spireMetal);
  spire.position.set(0, h * 0.65, 0);
  spire.rotation.z = rand(-0.22, 0.22);
  group.add(spire);

  for (let n = 0; n < 18; n++) {
    const side = n % 2 ? 1 : -1;
    const debrisGeo = makeFracturedDebrisGeometry(THREE, rand(0.9, 2.1), 1, i * 100 + n, [1.2, 0.7, 1.0]);
    const chunk = new THREE.Mesh(debrisGeo, pick([wall, stone, char]));
    chunk.position.set(side * (w * 0.5 + rand(0.5, 4.5)), rand(0.5, 3.2), rand(-d * 0.6, d * 0.6));
    chunk.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    group.add(chunk);
  }

  Object.assign(group.userData, {
    width: w, height: h + 4, depth: d, hasHole: false, fall: null,
    slot: Math.floor(i / 2), emitters: [{ smoke: true, x: 0, y: h + 3, z: 0 }],
  });
  return group;
}

export function makeRuin(THREE, i) {
  const { walls, char, tank, stone, burningEmissive } = assets(THREE);
  const wall = walls[i % walls.length];
  const falls = false;
  const w = rand(8, 11), h = falls ? 30 : rand(30, 46), d = rand(8, 10.5);
  const group = new THREE.Group();
  const emitters = [];
  const burning = i % 12 < 2;
  if ([6, 9, 20, 23, 34, 37].includes(i)) return collapsedTower(THREE, wall, i, w, d);
  const y0 = burning ? h * rand(0.4, 0.5) : h;
  const gap = 5;
  box(THREE, group, wall, w, y0, d, 0, y0 / 2, 0);

  const pivot = new THREE.Group(), top = new THREE.Group();
  const base = burning ? y0 + gap : h;
  pivot.position.set(0, base, 0);
  pivot.add(top);
  group.add(pivot);
  if (burning) box(THREE, top, wall, w, h - base, d, 0, (h - base) / 2, 0);
  box(THREE, top, wall, w * 0.7, 6, d * 0.7, 0, h - base + 3, 0);
  box(THREE, top, wall, w * 0.45, 4, d * 0.45, 0, h - base + 8, 0);

  if (burning) {
    for (const x of [-0.45, 0.05, 0.45]) {
      for (const z of [-0.45, 0.45]) {
        box(THREE, group, stone, 0.5, gap, 0.5, x * w, y0 + gap / 2, z * d).rotation.z = rand(-0.12, 0.12);
      }
    }
    box(THREE, group, wall, w * 0.3, gap, d * 0.3, rand(-0.2, 0.2) * w, y0 + gap / 2, -d * 0.3);
    for (let n = 0; n < 14; n++) {
      const size = rand(0.6, 1.8), y = n % 2 ? y0 : y0 + gap;
      box(THREE, group, n % 3 ? wall : (burningEmissive || char), size, size, size, rand(-0.5, 0.5) * w, y, d / 2 - 0.3)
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

  if (!burning && i % 2 === 0) {
    const tiers = makeSetbackTowerGeometry(THREE, w * 0.88, d * 0.88, 9, 2, i + 17);
    tiers.forEach((geo, idx) => {
      const crown = new THREE.Mesh(geo, idx === 0 ? wall : stone);
      crown.position.y = h;
      group.add(crown);
    });
  }
  if (i % 4 === 0) {
    const cableGeo = makeSaggingCableGeometry(
      THREE,
      new THREE.Vector3(-w * 0.5, h * 0.75, d * 0.4),
      new THREE.Vector3(w * 0.5, h * 0.68, -d * 0.4),
      1.8,
      0.08
    );
    group.add(new THREE.Mesh(cableGeo, char));
  }

  if (!burning && i % 3 === 0) addCracks(THREE, group, w, h, d);
  Object.assign(group.userData, { width: w, height: h, depth: d, hasHole: false, emitters, fall: null, slot: Math.floor(i / 2) });
  return group;
}

function buildSkylines(THREE, scene) {
  const { walls, stone, glass, beacon } = assets(THREE);

  const avengers = new THREE.Group();
  let y = 0;
  for (const [w, h, mat] of [[24, 52, glass], [18, 36, glass], [12, 26, stone], [4.5, 28, stone]]) {
    box(THREE, avengers, mat, w, h, w, 0, y + h / 2, 0);
    y += h;
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.55, 10, 28), beacon);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 68, 0);
  avengers.add(ring);
  for (const [x, w, h, z] of [[-48, 18, 72, 16], [46, 20, 80, 18], [-88, 16, 58, 34], [86, 17, 64, 30]]) {
    box(THREE, avengers, pick(walls), w, h, w, x, h / 2, z);
  }
  avengers.position.set(0, -18, -255);
  scene.add(avengers);

  const empire = new THREE.Group();
  y = 0;
  for (const [w, h] of [[30, 44], [22, 32], [15, 24], [8, 16], [1.4, 28]]) {
    box(THREE, empire, walls[1], w, h, w, 0, y + h / 2, 0);
    y += h;
  }
  for (const [x, w, h, z] of [[-52, 20, 76, 18], [50, 22, 68, 20], [-92, 18, 62, 36], [92, 16, 84, 28]]) {
    box(THREE, empire, pick(walls), w, h, w, x, h / 2, z);
  }
  empire.position.set(0, -18, -255);
  empire.visible = false;
  scene.add(empire);

  const downtown = new THREE.Group();
  for (const [x, h] of [[-16, 98], [16, 94]]) {
    box(THREE, downtown, glass, 16, h, 16, x, h / 2, 0);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(42, 1.3, 8, 28, Math.PI), stone);
  arch.position.set(0, 16, 26);
  downtown.add(arch);
  for (const [x, w, h, z] of [[-56, 19, 66, 22], [58, 21, 74, 18], [98, 16, 56, 36]]) {
    box(THREE, downtown, pick(walls), w, h, w, x, h / 2, z);
  }
  downtown.position.set(0, -18, -255);
  downtown.visible = false;
  scene.add(downtown);

  return { forward: avengers, left: empire, right: downtown };
}

export function makeWarzone(THREE, scene, sunLight = null) {
  const { walls, char, cab, stone } = assets(THREE);
  const skyTextures = SECTORS.map((s) => makeSkyTexture(THREE, s.skyTop, s.skyMid));
  scene.background = skyTextures[0];
  scene.fog = new THREE.FogExp2(SECTORS[0].fog, 0.0045);

  const skylines = buildSkylines(THREE, scene);

  const volFog = createVolumetricFog(THREE, scene, {
    color: SECTORS[0].fog,
    sunColor: SECTORS[0].sun,
    opacity: 0.24,
    shaftIntensity: 0.13,
  });

  let planarRefl = null;
  let reflCtx = { renderer: null, camera: null };

  let sectorIndex = 0;
  let headingYaw = 0;
  let targetYaw = 0;
  let deltaYaw = 0;
  let turnBlend = 0;
  let turnDir = 0;

  const junction = {
    distance: 0,
    interval: 420,
    active: false,
    timer: 0,
    cooldown: 0,
  };

  function applySectorTheme(idx) {
    sectorIndex = ((idx % SECTORS.length) + SECTORS.length) % SECTORS.length;
    const s = SECTORS[sectorIndex];
    scene.background = skyTextures[sectorIndex];
    scene.fog.color.setHex(s.fog);
    if (sunLight?.color) sunLight.color.setHex(s.sun);
    volFog?.setSectorColors(s.fog, s.sun);
    planarRefl?.setTint(s.sun);
    updateInteriorFog(assets(THREE).walls, s.fog, 0.0045);
    for (const [key, group] of Object.entries(skylines)) {
      group.visible = key === s.route;
    }
  }
  applySectorTheme(0);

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

  const env = scene.getObjectByName("nyWarzoneEnv");
  const road = env?.children[0];
  if (road) road.scale.x = 0.36;
  env?.children[1]?.material.color.setHex(0x35363a);

  const people = [];
  const shirtColors = [0xc0392b, 0x2e6da4, 0xe0e0e0, 0x3b7a4b];
  const shirts = shirtColors.map((color) => new THREE.MeshStandardMaterial({ color }));
  for (const side of [-1, 1]) {
    const path = new THREE.Group();
    box(THREE, path, stone, 2.5, 0.3, 520, 0, 0, 0);
    path.position.set(side * 11.25, -18, -90);
    scene.add(path);
  }
  for (let i = 0; i < 40; i++) {
    const person = new THREE.Group();
    const colorHex = shirtColors[i % shirtColors.length];
    const shirt = shirts[i % shirts.length];
    box(THREE, person, shirt, 0.6, 0.9, 0.35, 0, 1.45, 0);
    box(THREE, person, stone, 0.4, 0.4, 0.4, 0, 2.15, 0);
    const legs = [-0.17, 0.17].map((x) => box(THREE, person, char, 0.22, 1, 0.25, x, 0.55, 0));
    const coat = createRunnerCoatCloth(THREE, person, colorHex);
    const run = rand(4, 8) * (i % 3 ? 1 : -1);
    person.rotation.y = run < 0 ? Math.PI : 0;
    person.position.set((i % 2 ? 1 : -1) * rand(10.4, 12), -18, -rand(0, 210));
    scene.add(person);
    people.push({ person, legs, coat, run });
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
      const out = e.side ? -Math.sign(at.x) : 0;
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

  const distant = env?.children.slice(2) || [];
  distant.forEach((m, i) => {
    if (i % 6) return;
    const { width, height, depth } = m.geometry.parameters;
    const y = rand(0, height * 0.4);
    m.userData = { width, emitters: [
      { x: rand(-0.3, 0.3) * width, y, z: depth / 2 },
      { side: true, y, z: 0 },
      { smoke: true, x: 0, y: height / 2, z: 0 },
    ] };
  });

  const paving = canvas(THREE, 256, 256, (g) => {
    g.fillStyle = "#4a4845";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#35332f";
    for (let p = 0; p <= 256; p += 32) g.strokeRect(p, 0, 32, 256), g.strokeRect(0, p, 256, 32);
    for (let n = 0; n < 500; n++) {
      g.fillStyle = pick(["#2b2927", "#6b665f", "#575049", "#1c1a19"]);
      g.fillRect(rand(0, 256), rand(0, 256), rand(2, 9), rand(2, 6));
    }
  });
  paving.wrapS = paving.wrapT = THREE.RepeatWrapping;
  paving.repeat.set(41, 35);
  const ground = env?.children[1];
  if (ground) {
    ground.material.map = paving;
    ground.material.color.setHex(0xffffff);
    ground.material.needsUpdate = true;
  }

  const bark = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 1 });
  const greens = [0x35502a, 0x4a662f, 0x6b5a2a].map((color) =>
    new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
  const limbGeo = new THREE.CylinderGeometry(0.12, 0.25, 1, 6);
  const clump = new THREE.IcosahedronGeometry(1, 1);
  function makeTree(n) {
    const tree = new THREE.Group();
    const burnt = n % 3 === 0;
    const part = (geo, mat, x, y, z, sx, sy, sz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      tree.add(m);
      return m;
    };
    part(limbGeo, bark, 0, 1.6, 0, 1.6, 3.2, 1.6);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05, limb = part(limbGeo, bark, Math.cos(a) * 0.7, rand(3, 4.2), Math.sin(a) * 0.7, 0.8, 2.2, 0.8);
      limb.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
    }
    for (let k = 0; k < (burnt ? 2 : 11); k++) {
      const r = rand(0.6, 1.2);
      part(clump, pick(greens), rand(-1.6, 1.6), rand(3.6, 5.8), rand(-1.6, 1.6), r, r * 0.75, r)
        .rotation.set(rand(0, 3), rand(0, 3), 0);
    }
    if (n % 4 === 0) tree.rotation.z = rand(1, 1.4) * pick([-1, 1]);
    else if (burnt) tree.userData.emitters = [{ x: -0.8, y: 4, z: 0 }, { x: 0.8, y: 4.8, z: 0 },
      { smoke: true, x: 0, y: 5, z: 0 }];
    return tree;
  }

  for (const side of [-1, 1]) {
    if (road) {
      const avenue = road.clone();
      avenue.scale.x = 0.25;
      avenue.position.x = side * 34;
      scene.add(avenue);
    }
    for (let i = 0; i < 48; i++) {
      let thing;
      if (i % 4 === 0) {
        thing = new THREE.Group();
        const paint = i % 3 ? cab : char;
        box(THREE, thing, paint, 2.2, 0.9, 4.4, 0, 0.8, 0);
        box(THREE, thing, paint, 2, 0.8, 2.2, 0, 1.6, 0.2);
        thing.rotation.y = rand(-1, 1);
        thing.position.set(side * rand(30, 38), -18, 0);
      } else if (i % 4 === 1) {
        thing = new THREE.Group();
        for (let k = 0; k < 7; k++) {
          box(THREE, thing, pick([stone, char, walls[0]]), rand(0.5, 2.4), rand(0.4, 1.4), rand(0.5, 2.4),
            rand(-3, 3), 0.4, rand(-3, 3)).rotation.set(rand(0, 1), rand(0, 3), rand(0, 1));
        }
        thing.position.set(side * rand(20, 48), -18, 0);
      } else {
        thing = makeTree(Math.floor(i / 2));
        thing.position.set(side * pick([rand(23, 27), rand(41, 46)]), -18, 0);
      }
      thing.position.z = -i * 4.5;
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
      p.vy = p.vy * (isSmoke ? drag : 1) + dt * (isSmoke ? 5 : 10);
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

  function turn(dir) {
    const sign = dir === "left" ? -1 : 1;
    junction.active = false;
    junction.cooldown = 3.0;
    turnDir = sign;
    targetYaw += sign * (Math.PI / 2);
    turnBlend = 1.0;

    applySectorTheme(sectorIndex + (sign < 0 ? 1 : 2));

    for (const car of moving) {
      car.position.z = -rand(24, 230);
      car.rotation.y = rand(-0.6, 0.6);
    }
    return targetYaw;
  }

  function getMapState() {
    const s = SECTORS[sectorIndex];
    return {
      sectorId: s.id,
      route: s.route,
      label: s.label,
      tint: s.tint,
      headingYaw,
      targetYaw,
      deltaYaw,
      turnBlend,
      junctionActive: junction.active,
      distance: junction.distance,
      interval: junction.interval,
    };
  }

  return {
    turn,
    setReflectionContext(renderer, camera) {
      reflCtx = { renderer, camera };
      if (!planarRefl && renderer) {
        planarRefl = createPlanarReflection(THREE, renderer, scene, {
          y: -17.92,
          strength: 0.32,
          resolution: 256,
          updateInterval: 2,
          tint: SECTORS[sectorIndex].sun,
        });
      }
    },
    triggerJunction() {
      if (junction.cooldown <= 0) {
        junction.active = true;
        junction.timer = 3.2;
      }
    },
    getJunctionState() {
      const s = SECTORS[sectorIndex];
      return { active: junction.active, route: s.route, label: s.label, distance: junction.distance };
    },
    getMapState,
    update(dt, speed, buildings = [], suit = null) {
      time += dt;
      updateEmissivePulse(
        {
          beacon: assets(THREE).beacon,
          burningEmissive: assets(THREE).burningEmissive,
          facadeEmissives: assets(THREE).walls,
        },
        time,
        SECTORS[sectorIndex].tint
      );
      volFog?.update(dt, speed);
      if (planarRefl && reflCtx.camera) {
        planarRefl.update(reflCtx.camera, dt, speed);
      }

      junction.distance += speed * dt;
      if (junction.cooldown > 0) junction.cooldown = Math.max(0, junction.cooldown - dt);

      if (!junction.active && junction.distance >= junction.interval && speed > 1) {
        junction.distance = 0;
        junction.active = true;
        junction.timer = 3.2;
      }
      if (junction.active) {
        junction.timer -= dt;
        if (junction.timer <= 0) {
          junction.active = false;
          junction.cooldown = 2.0;
        }
      }

      const prevYaw = headingYaw;
      headingYaw += (targetYaw - headingYaw) * Math.min(1, dt * 6.5);
      deltaYaw = headingYaw - prevYaw;

      if (turnBlend > 0) {
        turnBlend = Math.max(0, turnBlend - dt * 1.6);
        const bank = Math.sin(turnBlend * Math.PI) * 0.14 * turnDir;
        for (const group of Object.values(skylines)) group.rotation.z = bank;
      }

      if (road) road.material.map.offset.y += (speed * dt * 14) / 520;
      paving.offset.y += (speed * dt * 35) / 520;
      for (const b of buildings) {
        if (!b.userData.placed) {
          b.position.x = Math.sign(b.position.x || 1) * (12.5 + b.userData.width / 2);
          b.position.z = 24 - b.userData.slot * (239 / 21);
          b.userData.placed = true;
        }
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
        if (z.z > -95 && z.z < 25) {
          p.coat?.update(dt, { speed, runSpeed: p.run, time });
        }
      }
      simulate(smoke, true, dt, speed, suit);
      return simulate(fire, false, dt, speed, suit) ? 0.05 * dt : 0;
    },
  };
}
console.log("warzone NY v14 real-turns + sectors + runner cloth + procedural geo + PBR + emissives + volumetric fog + planar reflection + interior mapping loaded");
