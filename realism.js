export function setupLook(THREE, renderer, scene) {
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const hemi = new THREE.HemisphereLight(0xdbeeff, 0x3b3532, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 1.85);
  sun.position.set(28, 52, 34);
  sun.castShadow = true;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0x6da8d6, 0.55);
  fill.position.set(-24, 18, -28);
  scene.add(fill);
}

export function makeBattleOfNYEnvironment(THREE, scene) {
  const env = new THREE.Group();
  env.name = "nyWarzoneEnv";

  // Road
  const roadCanvas = document.createElement("canvas");
  roadCanvas.width = 256;
  roadCanvas.height = 512;
  const g = roadCanvas.getContext("2d");
  g.fillStyle = "#2b2d30";
  g.fillRect(0, 0, 256, 512);
  g.fillStyle = "#d9a938";
  g.fillRect(122, 0, 4, 512);
  g.fillRect(130, 0, 4, 512);
  g.fillStyle = "#d0d4d8";
  for (let y = 0; y < 512; y += 64) {
    g.fillRect(58, y, 5, 34);
    g.fillRect(193, y, 5, 34);
  }
  const roadTex = new THREE.CanvasTexture(roadCanvas);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(1, 14);
  roadTex.colorSpace = THREE.SRGBColorSpace;

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 520),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88, metalness: 0.08 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -17.95, -90);
  env.add(road);

  // Ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshStandardMaterial({ color: 0x35363a, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -18.02, -90);
  env.add(ground);

  scene.add(env);

  return {
    env,
    update(dt, speed) {
      if (roadTex) roadTex.offset.y += (speed * dt * 14) / 520;
    },
  };
}
