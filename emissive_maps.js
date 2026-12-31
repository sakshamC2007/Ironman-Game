function seededRand(seed) {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeTex(THREE, w, h, paint, repeatX = 1, repeatY = 1) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"));
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Matches facade(256x512, 6 cols x 12 rows) window coordinates
export function createFacadeEmissiveMap(THREE, opts = {}) {
  const seed = opts.seed ?? 11;
  const litChance = opts.litChance ?? 0.24;
  const warmHex = opts.warmHex ?? "#ffbe6b";
  const coolHex = opts.coolHex ?? "#6ad8ff";
  const rand = seededRand(seed);

  return makeTex(THREE, 256, 512, (g) => {
    g.fillStyle = "#000000";
    g.fillRect(0, 0, 256, 512);

    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 6; col++) {
        if (rand() > litChance) continue;
        const x = col * 42.7 + 11;
        const y = row * 42.7 + 9;
        const r = rand();
        g.fillStyle = r < 0.72 ? warmHex : r < 0.92 ? coolHex : "#ff6a2b";
        g.globalAlpha = 0.35 + rand() * 0.65;
        g.fillRect(x, y, 20, 27);
      }
    }
    g.globalAlpha = 1;
  });
}

// Glowing fracture seams for burning ruins and scorched debris
export function createScorchedEmissiveMap(THREE, opts = {}) {
  const seed = opts.seed ?? 29;
  const repeatX = opts.repeatX ?? 2;
  const repeatY = opts.repeatY ?? 3;
  const rand = seededRand(seed);

  return makeTex(THREE, 256, 256, (g) => {
    g.fillStyle = "#000000";
    g.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 14; i++) {
      let x = rand() * 256;
      let y = rand() * 256;
      g.strokeStyle = rand() > 0.35 ? "#ff5a1f" : "#ffae38";
      g.lineWidth = 1.2 + rand() * 2.4;
      g.globalAlpha = 0.25 + rand() * 0.6;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (rand() - 0.5) * 44;
        y += (rand() - 0.5) * 44;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }, repeatX, repeatY);
}

export function updateEmissivePulse(materials, time, sectorTint = 0x5ae6ff) {
  const pulse = 0.75 + 0.25 * Math.sin(time * 2.4);
  if (materials.beacon) {
    materials.beacon.color.setHex(sectorTint);
  }
  if (materials.burningEmissive) {
    materials.burningEmissive.emissiveIntensity = 1.15 * pulse;
  }
  if (materials.facadeEmissives) {
    for (let i = 0; i < materials.facadeEmissives.length; i++) {
      const mat = materials.facadeEmissives[i];
      mat.emissiveIntensity = 0.55 + 0.2 * Math.sin(time * 1.1 + i * 0.9);
    }
  }
}
