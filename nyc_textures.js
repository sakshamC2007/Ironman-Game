// Procedural NYC curtain-wall, limestone, road & fire sprite textures (static-host safe).

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTex(THREE, w, h, paint, repeatX = 1, repeatY = 1) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

let materialCache = null;
let fireTexCache = null;

export function getNYCBuildingMaterials(THREE) {
  if (materialCache) return materialCache;

  const variants = [
    { seed: 11, stone: "#6f7b87", glass: "#2b3b4a", lit: "#cfe0ee", rough: 0.34, metal: 0.65 },
    { seed: 22, stone: "#596470", glass: "#22303d", lit: "#9fb8cc", rough: 0.42, metal: 0.58 },
    { seed: 33, stone: "#7c7770", glass: "#2d363f", lit: "#e6dccb", rough: 0.55, metal: 0.42 },
  ];

  materialCache = variants.map((v) => {
    const rand = mulberry32(v.seed);
    const cols = 12;
    const rows = 28;

    const albedo = makeCanvasTex(THREE, 512, 1024, (g) => {
      g.fillStyle = v.stone;
      g.fillRect(0, 0, 512, 1024);

      const cw = 512 / cols;
      const rh = 1024 / rows;

      const sheen = g.createLinearGradient(0, 0, 512, 1024);
      sheen.addColorStop(0.0, "rgba(220,235,248,0.14)");
      sheen.addColorStop(0.45, "rgba(220,235,248,0.02)");
      sheen.addColorStop(0.55, "rgba(220,235,248,0.12)");
      sheen.addColorStop(1.0, "rgba(18,24,30,0.22)");

      for (let r = 0; r < rows; r++) {
        const floorDamaged = rand() < 0.1;
        for (let c = 0; c < cols; c++) {
          const x = c * cw + 4;
          const y = r * rh + 5;
          const w = cw - 8;
          const h = rh - 10;
          if (floorDamaged && rand() < 0.65) {
            g.fillStyle = "#181a1d";
          } else {
            const roll = rand();
            g.fillStyle = roll < 0.14 ? v.lit : roll < 0.72 ? v.glass : "#3d4c5c";
          }
          g.fillRect(x, y, w, h);
        }
      }

      g.fillStyle = sheen;
      g.fillRect(0, 0, 512, 1024);
    });

    const emissive = makeCanvasTex(THREE, 512, 1024, (g) => {
      g.fillStyle = "#000000";
      g.fillRect(0, 0, 512, 1024);
      const cw = 512 / cols;
      const rh = 1024 / rows;
      for (let r = 0; r < rows; r++) {
        const fireFloor = r % 9 === 3 && rand() < 0.45;
        for (let c = 0; c < cols; c++) {
          const x = c * cw + 4;
          const y = r * rh + 5;
          const w = cw - 8;
          const h = rh - 10;
          if (fireFloor && rand() < 0.55) {
            g.fillStyle = "#ff8529";
            g.fillRect(x, y, w, h);
          } else if (rand() < 0.11) {
            g.fillStyle = "#9ec2de";
            g.fillRect(x, y, w, h);
          }
        }
      }
    });

    const roughnessMap = makeCanvasTex(THREE, 256, 512, (g) => {
      g.fillStyle = "#7a7a7a";
      g.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 180; i++) {
        const shade = 75 + Math.floor(rand() * 110);
        g.fillStyle = `rgb(${shade},${shade},${shade})`;
        g.fillRect(rand() * 256, rand() * 512, 18, 8);
      }
    });

    const side = new THREE.MeshStandardMaterial({
      map: albedo,
      emissiveMap: emissive,
      emissive: 0xffa65c,
      emissiveIntensity: 0.45,
      roughnessMap,
      roughness: v.rough,
      metalness: v.metal,
    });

    const roof = new THREE.MeshStandardMaterial({
      color: 0x4b535c,
      roughness: 0.88,
      metalness: 0.2,
    });

    return [side, side, roof, roof, side, side];
  });

  return materialCache;
}

export function makeRoadTexture(THREE) {
  return makeCanvasTex(THREE, 512, 512, (g) => {
    g.fillStyle = "#363c43";
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#cfa856";
    g.fillRect(250, 0, 4, 512);
    g.fillRect(258, 0, 4, 512);
    g.fillStyle = "rgba(232,238,244,0.45)";
    for (let y = 0; y < 512; y += 64) {
      g.fillRect(148, y, 5, 34);
      g.fillRect(359, y, 5, 34);
    }
    g.fillStyle = "rgba(225,232,238,0.32)";
    for (let x = 52; x < 460; x += 28) g.fillRect(x, 240, 14, 34);
  }, 1, 14);
}

export function makeFireBillboardTexture(THREE) {
  if (fireTexCache) return fireTexCache;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");

  const grad = g.createRadialGradient(64, 78, 5, 64, 66, 58);
  grad.addColorStop(0.0, "rgba(255, 246, 195, 0.95)");
  grad.addColorStop(0.35, "rgba(255, 145, 35, 0.85)");
  grad.addColorStop(0.7, "rgba(210, 55, 15, 0.45)");
  grad.addColorStop(1.0, "rgba(40, 10, 5, 0)");

  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);

  fireTexCache = new THREE.CanvasTexture(c);
  fireTexCache.colorSpace = THREE.SRGBColorSpace;
  return fireTexCache;
}
