export function setupLook(THREE, renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x9fb8cc);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xdbeeff, 0x4b433b, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(60, 120, 80);
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0x7cc6fe, 0.75);
  fill.position.set(-70, 40, -60);
  scene.add(fill);
}

export function makeBattleOfNYEnvironment(THREE, scene) {
  const group = new THREE.Group();
  group.name = "nyWarzoneEnv";

  // Road with dashed center & lane lines
  const roadCanvas = document.createElement("canvas");
  roadCanvas.width = 256;
  roadCanvas.height = 512;
  const g = roadCanvas.getContext("2d");
  g.fillStyle = "#2f343b";
  g.fillRect(0, 0, 256, 512);
  g.fillStyle = "#e8b34b";
  g.fillRect(124, 0, 8, 512);
  g.fillStyle = "rgba(255,255,255,0.65)";
  for (let y = 0; y < 512; y += 64) {
    g.fillRect(64, y + 10, 5, 34);
    g.fillRect(187, y + 10, 5, 34);
  }
  const roadTex = new THREE.CanvasTexture(roadCanvas);
  roadTex.colorSpace = THREE.SRGBColorSpace;
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(1, 14);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 540),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -18.02, -120);
  group.add(road);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700),
    new THREE.MeshStandardMaterial({ color: 0x4b4844, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -18.2, -120);
  group.add(ground);

  scene.add(group);

  return {
    update(dt, speed) {
      roadTex.offset.y -= (speed * dt * 0.045);
    },
  };
}

export function makeIronMan(THREE) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xb92b27, metalness: 0.65, roughness: 0.28 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe8b34b, metalness: 0.72, roughness: 0.24 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x5ae6ff, emissive: 0x5ae6ff, emissiveIntensity: 2.2 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 1.0), bodyMat);
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 1.0), bodyMat);
  head.position.set(0, 1.65, 0);
  group.add(head);

  const faceplate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.25), accentMat);
  faceplate.position.set(0, 1.62, 0.45);
  group.add(faceplate);

  const reactor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 14), coreMat);
  reactor.rotation.x = Math.PI / 2;
  reactor.position.set(0, 0.35, 0.52);
  group.add(reactor);

  const makeArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.05, 0.85, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.9, 0.55), bodyMat);
    arm.position.set(0, -0.85, 0);
    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.62), accentMat);
    gauntlet.position.set(0, -1.7, 0);
    pivot.add(arm, gauntlet);
    group.add(pivot);
    return pivot;
  };

  const armPivots = { left: makeArm(-1), right: makeArm(1) };

  const makeLeg = (side) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.1, 0.68), bodyMat);
    leg.position.set(side * 0.45, -2.05, 0);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 10), coreMat);
    jet.rotation.x = Math.PI;
    jet.position.set(side * 0.45, -3.35, 0);
    group.add(leg, jet);
  };
  makeLeg(-1);
  makeLeg(1);

  group.userData = { bodyMat, accentMat, coreMat, armPivots };
  return group;
}
