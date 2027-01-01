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

const TRAFFIC_PALETTE = [
  { kind: "taxi", hex: 0xf2b705, metalness: 0.35, roughness: 0.38 },
  { kind: "taxi", hex: 0xe3a008, metalness: 0.3,  roughness: 0.44 },
  { kind: "taxi-combo", hex: 0xf4c430, trimHex: 0x181a1f, metalness: 0.35, roughness: 0.4 },
  { kind: "car",  hex: 0x181a1f, metalness: 0.55, roughness: 0.32 },
  { kind: "car",  hex: 0xe9ecef, metalness: 0.35, roughness: 0.34 },
  { kind: "car",  hex: 0x495057, metalness: 0.45, roughness: 0.42 },
  { kind: "car",  hex: 0x264653, metalness: 0.45, roughness: 0.38 },
  { kind: "car",  hex: 0x8d2b2b, metalness: 0.4,  roughness: 0.4  },
  { kind: "car",  hex: 0x3b5249, metalness: 0.35, roughness: 0.48 },
  { kind: "car",  hex: 0x6c757d, metalness: 0.5,  roughness: 0.36 },
];

const SKIN_TONES = [0xf1c29b, 0xd8a175, 0xb57b52, 0x7d4e32, 0x4f3120];
const HAIR_TONES = [0x171412, 0x3b281c, 0x5c4028, 0x8c7a6b, 0x23252a];
const PANTS_TONES = [0x1e242b, 0x2d3748, 0x3f3b36, 0x18191c];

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

function makeVehicle(THREE, index, charMat, stoneMat, glassMat, burningMat, forceDamaged = false) {
  const spec = pick(TRAFFIC_PALETTE);
  const paintMat = new THREE.MeshStandardMaterial({
    color: spec.hex,
    metalness: spec.metalness,
    roughness: spec.roughness,
  });
  const trimMat = spec.trimHex
    ? new THREE.MeshStandardMaterial({ color: spec.trimHex, metalness: 0.45, roughness: 0.38 })
    : paintMat;

  const car = new THREE.Group();
  car.userData.isTrafficVehicle = true;
  box(THREE, car, paintMat, 2.25, 0.78, 4.45, 0, 0.78, 0);
  const cabin = box(THREE, car, trimMat, 1.92, 0.68, 2.15, 0, 1.48, 0.12);
  const tint = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.54, 1.95), glassMat);
  tint.position.set(0, 1.46, 0.12);
  car.add(tint);

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const x of [-1.12, 1.12]) {
    for (const z of [-1.38, 1.38]) {
      const wheel = new THREE.Mesh(wheelGeo, charMat);
      wheel.position.set(x, 0.42, z);
      car.add(wheel);
    }
  }

  const lampGeo = new THREE.BoxGeometry(0.42, 0.18, 0.12);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  for (const x of [-0.72, 0.72]) {
    const head = new THREE.Mesh(lampGeo, headMat);
    head.position.set(x, 0.82, -2.24);
    car.add(head);
    const tail = new THREE.Mesh(lampGeo, tailMat);
    tail.position.set(x, 0.82, 2.24);
    car.add(tail);
  }

  if (spec.kind === "taxi" || spec.kind === "taxi-combo") {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.2, 0.34),
      new THREE.MeshBasicMaterial({ color: 0xffe066 })
    );
    sign.position.set(0, 1.92, 0.1);
    car.add(sign);
    cabin.material = spec.kind === "taxi-combo" ? trimMat : paintMat;
  }

  if (forceDamaged || index % 5 === 0) {
    car.userData.emitters = [{ x: 0, y: 1.5, z: 0 }, { smoke: true, x: 0, y: 2.4, z: 0 }];
    for (let n = 0; n < 3; n++) {
      const chunk = box(
        THREE,
        car,
        n === 0 && burningMat ? burningMat : stoneMat,
        rand(0.45, 1.35),
        rand(0.3, 0.85),
        rand(0.45, 1.35),
        rand(-3.2, 3.2),
        0.35,
        rand(-4, 4)
      );
      chunk.rotation.set(rand(0, 1), rand(0, 3), 0);
    }
  }
  return car;
}

function makePedestrian(THREE, index, shirtMat, pantsMat) {
  const skinMat = new THREE.MeshStandardMaterial({ color: pick(SKIN_TONES), roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: pick(HAIR_TONES), roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.65 });

  const person = new THREE.Group();
  const heightScale = rand(0.92, 1.07);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.24, 10), pantsMat);
  pelvis.position.set(0, 0.96, 0);
  person.add(pelvis);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.24, 0.72, 12), shirtMat);
  torso.scale.set(1.08, 1, 0.72);
  torso.position.set(0, 1.42, 0);
  person.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.16, 8), skinMat);
  neck.position.set(0, 1.84, 0);
  person.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinMat);
  head.scale.set(0.92, 1.12, 0.96);
  head.position.set(0, 2.12, 0.02);
  person.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.235, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.set(0, 2.16, -0.01);
  hair.rotation.x = -0.15;
  person.add(hair);

  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 1.72, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), shirtMat);
    upper.position.set(0, -0.22, 0);
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.26, 4, 8), skinMat);
    forearm.position.set(0, -0.52, 0.04);
    forearm.rotation.x = -0.22;
    pivot.add(upper, forearm);
    person.add(pivot);
    return pivot;
  }

  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.34, 4, 8), pantsMat);
    thigh.position.set(0, -0.24, 0);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.36, 4, 8), pantsMat);
    shin.position.set(0, -0.62, 0);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.32), shoeMat);
    shoe.position.set(0, -0.84, 0.06);
    pivot.add(thigh, shin, shoe);
    person.add(pivot);
    return pivot;
  }

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  person.scale.setScalar(heightScale);
  return { person, leftArm, rightArm, leftLeg, rightLeg, phase: index * 1.17 };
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
  const { walls, char, stone, glass, burningEmissive } = assets(THREE);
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
  const sectorIndex = 0;

  function applySectorTheme() {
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
  applySectorTheme();

  const moving = [];
  const avenueCars = [];
  for (let i = 0; i < 24; i++) {
    const car = makeVehicle(THREE, i, char, stone, glass, burningEmissive, i % 6 === 0);
    car.position.set(pick([-6, -2.8, 2.8, 6]), -18, -i * 9);
    car.rotation.y = rand(-0.6, 0.6);
    scene.add(car);
    moving.push(car);
    avenueCars.push(car);
  }

  const env = scene.getObjectByName("nyWarzoneEnv");
  const road = env?.children[0];
  if (road) road.scale.x = 0.36;
  env?.children[1]?.material.color.setHex(0x35363a);

  const people = [];
  const shirtColors = [0xc0392b, 0x2e6da4, 0xe0e0e0, 0x3b7a4b, 0xd4a373, 0x457b9d, 0x8d
