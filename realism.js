// Realism upgrade for Three.js r160. Pass in your own THREE import.

export function setupLook(THREE, renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // Sunset sky gradient
  const sky = canvasTexture(THREE, 4, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#1d3461');
    grad.addColorStop(0.35, '#6b6fa8');
    grad.addColorStop(0.48, '#ffb27a');
    grad.addColorStop(0.55, '#c9887a');
    grad.addColorStop(1, '#3a3f55');
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 512);
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = sky;
  // Lets metal surfaces reflect the sky
  scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(sky).texture;
  scene.fog = new THREE.Fog(0xc9887a, 80, 420);

  // Remove old lights so they don't stack
  scene.children.filter((o) => o.isLight).forEach((o) => scene.remove(o));
  scene.add(new THREE.HemisphereLight(0xa9c4ff, 0x4a3b32, 1.2));
  const sun = new THREE.DirectionalLight(0xffc48a, 3);
  sun.position.set(-40, 50, 20);
  scene.add(sun);
}

// Tower with lit windows. y = 0 is its base.
export function makeBuilding(THREE, width, height, depth) {
  const lit = [];
  const draw = (g, glowOnly) => {
    g.fillStyle = glowOnly ? '#000' : '#4a5468';
    g.fillRect(0, 0, 128, 256);
    let i = 0;
    for (let y = 6; y < 250; y += 12) {
      for (let x = 6; x < 120; x += 16) {
        if (!glowOnly) lit[i] = Math.random() < 0.25;
        g.fillStyle = lit[i] ? '#ffd9a0' : glowOnly ? '#000' : '#202a3d';
        g.fillRect(x, y, 10, 7);
        i++;
      }
    }
  };
  const side = new THREE.MeshStandardMaterial({
    map: canvasTexture(THREE, 128, 256, (g) => draw(g, false)),
    emissiveMap: canvasTexture(THREE, 128, 256, (g) => draw(g, true)),
    emissive: 0xffffff,
    metalness: 0.5,
    roughness: 0.35,
  });
  const roof = new THREE.MeshStandardMaterial({ color: 0x2c303a, roughness: 0.9 });
  const geo = new THREE.BoxGeometry(width, height, depth);
  geo.translate(0, height / 2, 0);
  return new THREE.Mesh(geo, [side, side, roof, roof, side, side]);
}

// "Kestrel": an original winged flight suit, about 3 units tall, facing -Z
export function makeKestrel(THREE) {
  const suit = new THREE.Group();
  const mat = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.3, ...extra });
  const shell = mat(0x2f7f86);
  const dark = mat(0x22262e);
  const glow = mat(0x000000, { emissive: 0x9dffb0, emissiveIntensity: 2 });

  const add = (geo, material, x, y, z = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    suit.add(m);
    return m;
  };
  const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 16);

  add(capsule(0.42, 0.55), shell, 0, 0.35);              // torso
  add(capsule(0.3, 0.2), dark, 0, -0.3);                 // hips
  add(new THREE.SphereGeometry(0.28, 24, 16), shell, 0, 1.25);
  add(new THREE.BoxGeometry(0.36, 0.08, 0.1), glow, 0, 1.28, -0.25); // visor

  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.22, 20, 12), dark, s * 0.52, 0.72);
    add(capsule(0.13, 0.75), shell, s * 0.67, 0.18, 0, s * 0.18);
    add(capsule(0.17, 0.95), dark, s * 0.22, -1.05);
    add(new THREE.CylinderGeometry(0.15, 0.2, 0.25, 16), shell, s * 0.22, -1.78);
    add(new THREE.ConeGeometry(0.13, 0.55, 16), glow, s * 0.22, -2.15).rotation.x = Math.PI;
    add(new THREE.BoxGeometry(1.3, 0.22, 0.06), shell, s * 0.9, 0.55, 0.45, s * 0.35); // wing
  }
  return suit;
}

function canvasTexture(THREE, w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
