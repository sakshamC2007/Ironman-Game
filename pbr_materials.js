import { createScorchedEmissiveMap } from "./emissive_maps.js";

function seededRand(seed) {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(THREE, w, h, paint, repeatX = 1, repeatY = 1, isColor = false) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"));
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Paired albedo, roughness, and bump maps for masonry, concrete, and asphalt
export function createSurfaceMaps(THREE, opts = {}) {
  const seed = opts.seed ?? 1;
  const repeatX = opts.repeatX ?? 2;
  const repeatY = opts.repeatY ?? 4;
  const baseHex = opts.baseHex ?? "#78726a";
  const mortarHex = opts.mortarHex ?? "#3a3632";
  const rand = seededRand(seed);

  const albedoMap = makeCanvas(THREE, 256, 256, (g) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.14)";
      g.fillRect(rand() * 256, rand() * 256, 2 + rand() * 8, 2 + rand() * 5);
    }
    g.strokeStyle = mortarHex;
    g.lineWidth = 1.5;
    for (let y = 0; y < 256; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
  }, repeatX, repeatY, true);

  const roughnessMap = makeCanvas(THREE, 256, 256, (g) => {
    g.fillStyle = "#c8c8c8";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const v = Math.floor(155 + rand() * 95);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rand() * 256, rand() * 256, 3 + rand() * 10, 3 + rand() * 8);
    }
  }, repeatX, repeatY, false);

  const bumpMap = makeCanvas(THREE, 256, 256, (g) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const v = Math.floor(70 + rand() * 130);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rand() * 256, rand() * 256, 2 + rand() * 9, 2 + rand() * 6);
    }
    g.strokeStyle = "#323232";
    g.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
  }, repeatX, repeatY, false);

  return { albedoMap, roughnessMap, bumpMap };
}

// Brushed/scorched metal PBR set for tanks, cables, and vehicle chassis
export function createMetalPBRMaterial(THREE, opts = {}) {
  const seed = opts.seed ?? 7;
  const rand = seededRand(seed);

  const roughnessMap = makeCanvas(THREE, 128, 128, (g) => {
    g.fillStyle = "#6e6e6e";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      const v = Math.floor(48 + rand() * 145);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, rand() * 128, 128, 1 + rand() * 2);
    }
  }, 2, 2, false);

  const bumpMap = makeCanvas(THREE, 128, 128, (g) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 240; i++) {
      const v = Math.floor(95 + rand() * 75);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rand() * 128, rand() * 128, 6 + rand() * 24, 1);
    }
  }, 2, 2, false);

  return new THREE.MeshPhysicalMaterial({
    color: opts.color ?? 0x4b525a,
    metalness: opts.metalness ?? 0.86,
    roughness: opts.roughness ?? 0.42,
    roughnessMap,
    bumpMap,
    bumpScale: opts.bumpScale ?? 0.04,
    clearcoat: opts.clearcoat ?? 0.25,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.35,
  });
}

// Shared PBR library for warzone props and architecture
let cache = null;
export function getWarzonePBRMaterials(THREE) {
  if (cache) return cache;

  const stoneMaps = createSurfaceMaps(THREE, {
    seed: 19,
    repeatX: 2,
    repeatY: 4,
    baseHex: "#878177",
    mortarHex: "#38342f",
  });

  const stone = new THREE.MeshStandardMaterial({
    map: stoneMaps.albedoMap,
    roughnessMap: stoneMaps.roughnessMap,
    bumpMap: stoneMaps.bumpMap,
    bumpScale: 0.14,
    roughness: 0.92,
    metalness: 0.06,
  });

  const char = createMetalPBRMaterial(THREE, {
    seed: 31,
    color: 0x201d1c,
    metalness: 0.72,
    roughness: 0.62,
    bumpScale: 0.09,
    clearcoat: 0.08,
  });

  const tank = createMetalPBRMaterial(THREE, {
    seed: 43,
    color: 0x6b462b,
    metalness: 0.82,
    roughness: 0.44,
    bumpScale: 0.08,
    clearcoat: 0.22,
  });

  const cab = new THREE.MeshPhysicalMaterial({
    color: 0xd9a51c,
    metalness: 0.55,
    roughness: 0.32,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
    bumpMap: stoneMaps.bumpMap,
    bumpScale: 0.02,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x243a4a,
    metalness: 0.15,
    roughness: 0.08,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const spireMetal = createMetalPBRMaterial(THREE, {
    seed: 59,
    color: 0x3b424b,
    metalness: 0.9,
    roughness: 0.3,
    bumpScale: 0.05,
    clearcoat: 0.35,
  });

  const scorchMap = createScorchedEmissiveMap(THREE, { seed: 73, repeatX: 2, repeatY: 3 });
  const burningEmissive = new THREE.MeshStandardMaterial({
    color: 0x241916,
    emissive: new THREE.Color(0xff5a1f),
    emissiveMap: scorchMap,
    emissiveIntensity: 1.2,
    roughness: 0.78,
    metalness: 0.25,
  });

  cache = { stone, char, tank, cab, glass, spireMetal, burningEmissive };
  return cache;
}
