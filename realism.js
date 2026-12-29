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

// Iconic Iron Man-style armor (~3.2 units tall, facing -Z)
export function makeIronMan(THREE) {
  const suit = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xb92b27, // primary armor (crimson)
    metalness: 0.85,
    roughness: 0.22,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xe8b34b, // secondary armor (gold faceplate, biceps, thighs)
    metalness: 0.9,
    roughness: 0.18,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x5ae6ff,
    emissive: 0x5ae6ff,
    emissiveIntensity: 2.5,
    roughness: 0.1,
  });

  const add = (geo, material, x, y, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    suit.add(m);
    return m;
  };

  // --- HELMET & GOLD FACEPLATE ---
  add(new THREE.SphereGeometry(0.32, 24, 20), bodyMat, 0, 1.38, 0).scale.set(0.92, 1.08, 1.02);
  add(new THREE.BoxGeometry(0.36, 0.34, 0.14), accentMat, 0, 1.36, -0.26, 0.12); // faceplate
  add(new THREE.BoxGeometry(0.18, 0.08, 0.08), accentMat, 0, 1.2, -0.29);        // chin guard
  // Glowing eye slits
  add(new THREE.BoxGeometry(0.11, 0.04, 0.04), coreMat, -0.09, 1.41, -0.33, 0, 0, -0.14);
  add(new THREE.BoxGeometry(0.11, 0.04, 0.04), coreMat,  0.09, 1.41, -0.33, 0, 0,  0.14);
  // Helmet crest
  add(new THREE.BoxGeometry(0.08, 0.14, 0.28), accentMat, 0, 1.62, -0.12, -0.25);

  // --- NECK & TAPERED V-TORSO ---
  add(new THREE.CylinderGeometry(0.14, 0.18, 0.2, 16), bodyMat, 0, 1.06, 0);
  add(new THREE.BoxGeometry(1.04, 0.56, 0.54), bodyMat, 0, 0.72, 0);          // broad chest
  add(new THREE.CylinderGeometry(0.42, 0.3, 0.52, 16), bodyMat, 0, 0.25, 0);  // tapered abs
  add(new THREE.BoxGeometry(0.62, 0.18, 0.44), accentMat, 0, 0.0, 0);         // gold belt/hips

  // --- ARC REACTOR (glowing core + gold bezel) ---
  add(new THREE.TorusGeometry(0.15, 0.03, 10, 24), accentMat, 0, 0.73, -0.28);
  add(new THREE.CircleGeometry(0.13, 24), coreMat, 0, 0.73, -0.29, 0, Math.PI, 0);

  // --- ARMS, PAULDRONS, PALM REPULSORS, LEGS & BOOT THRUSTERS ---
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.28, 18, 14), bodyMat, s * 0.64, 0.82, 0).scale.set(1.15, 0.85, 1.0);
    add(new THREE.CapsuleGeometry(0.12, 0.32, 6, 12), accentMat, s * 0.72, 0.46, 0, 0, 0, s * 0.15);
    add(new THREE.CapsuleGeometry(0.13, 0.38, 6, 12), bodyMat, s * 0.78, 0.02, -0.06, 0.15, 0, s * 0.1);
    add(new THREE.SphereGeometry(0.08, 12, 12), coreMat, s * 0.8, -0.24, -0.1);

    add(new THREE.CapsuleGeometry(0.17, 0.42, 6, 14), accentMat, s * 0.24, -0.45, 0);
    add(new THREE.CapsuleGeometry(0.18, 0.48, 6, 14), bodyMat, s * 0.24, -1.06, 0.03);
    add(new THREE.CylinderGeometry(0.14, 0.19, 0.18, 16), accentMat, s * 0.24, -1.42, 0.03);
    add(new THREE.ConeGeometry(0.13, 0.6, 16), coreMat, s * 0.24, -1.78, 0.03, Math.PI, 0, 0);

    // Back stabilizer flaps (visible in 3rd-person flight)
    add(new THREE.BoxGeometry(0.28, 0.36, 0.06), bodyMat, s * 0.24, 0.72, 0.3, 0.25, 0, s * -0.18);
  }

  suit.userData = { bodyMat, accentMat, coreMat };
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
