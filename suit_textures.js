export function createArmorTexturePack(THREE, opts = {}) {
  const size = opts.size ?? 512;
  const seed = opts.seed ?? 7;

  const makeCanvas = () => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    return c;
  };

  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  // --- BUMP MAP (panel seams, rivets, brushed metal grain) ---
  const bumpCanvas = makeCanvas();
  const bg = bumpCanvas.getContext("2d");
  bg.fillStyle = "#888";
  bg.fillRect(0, 0, size, size);

  // Subtle brushed metal streaks
  for (let i = 0; i < 1800; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const w = 18 + rand() * 75;
    const v = Math.floor(115 + rand() * 35);
    bg.fillStyle = `rgb(${v},${v},${v})`;
    bg.fillRect(x, y, w, 1);
  }

  // Armor plate seams (dark recessed lines)
  bg.strokeStyle = "#262626";
  bg.lineWidth = 4;
  const step = size / 4;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    bg.beginPath(); bg.moveTo(p, 0); bg.lineTo(p, size); bg.stroke();
    bg.beginPath(); bg.moveTo(0, p); bg.lineTo(size, p); bg.stroke();
  }
  // Angled chamfer seams
  bg.lineWidth = 3;
  bg.beginPath();
  bg.moveTo(0, step); bg.lineTo(step, 0);
  bg.moveTo(size - step, 0); bg.lineTo(size, step);
  bg.moveTo(0, size - step); bg.lineTo(step, size);
  bg.moveTo(size - step, size); bg.lineTo(size, size - step);
  bg.stroke();

  // Micro-rivets along seams
  bg.fillStyle = "#c8c8c8";
  for (let x = 24; x < size; x += step) {
    for (let y = 18; y < size; y += 44) {
      bg.beginPath(); bg.arc(x - 10, y, 2.2, 0, Math.PI * 2); bg.fill();
      bg.beginPath(); bg.arc(x + 10, y, 2.2, 0, Math.PI * 2); bg.fill();
    }
  }

  // --- ROUGHNESS MAP (edges shinier, seams rougher) ---
  const roughCanvas = makeCanvas();
  const rg = roughCanvas.getContext("2d");
  rg.fillStyle = "#484848"; // glossy painted alloy
  rg.fillRect(0, 0, size, size);

  // Scuffed roughness patches
  for (let i = 0; i < 400; i++) {
    const x = rand() * size, y = rand() * size;
    const r = 4 + rand() * 18;
    const v = Math.floor(55 + rand() * 65);
    rg.fillStyle = `rgba(${v},${v},${v},0.35)`;
    rg.fillRect(x, y, r, 2);
  }
  rg.strokeStyle = "#d0d0d0"; // matte recessed seams
  rg.lineWidth = 5;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    rg.beginPath(); rg.moveTo(p, 0); rg.lineTo(p, size); rg.stroke();
    rg.beginPath(); rg.moveTo(0, p); rg.lineTo(size, p); rg.stroke();
  }

  // --- EMISSIVE SLIT MAP (subtle power vents on armor) ---
  const emCanvas = makeCanvas();
  const eg = emCanvas.getContext("2d");
  eg.fillStyle = "#000";
  eg.fillRect(0, 0, size, size);
  eg.fillStyle = "#3ad8ff";
  for (let i = 0; i < 4; i++) {
    const x = i * step + step * 0.35;
    eg.fillRect(x, step * 0.48, step * 0.3, 3);
    eg.fillRect(x, size - step * 0.52, step * 0.3, 3);
  }

  const setup = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    bumpMap: setup(bumpCanvas),
    roughnessMap: setup(roughCanvas),
    emissiveMap: setup(emCanvas, true),
  };
}
