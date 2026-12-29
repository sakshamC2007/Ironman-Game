import { setupLook, makeBuilding, makeKestrel } from "./realism.js";
(() => {
  const SAVE_KEY = "iron_legion_3d_save_v1";
  const BEST_KEY = "iron_legion_3d_best_v1";

  const SUITS = [
    {
      id: "mark1",
      name: "Forge",
      specialName: "Flamethrower",
      desc: "Heavy prototype armor with a close-range burning flame cone.",
      bodyColor: 0x7e8287,
      accentColor: 0xc97a3d,
      coreColor: 0xffb84d,
      cssBody: "#7e8287",
      cssAccent: "#c97a3d",
      maxHp: 130,
      speed: 20,
      fireCooldown: 0.16,
      specialCooldown: 3.2,
      specialCost: 25,
      specialType: "flame",
    },
    {
      id: "mark7",
      name: "Kerstel",
      specialName: "Lance Beam",
      desc: "Balanced crimson-gold flight suit with a piercing arc beam.",
      bodyColor: 0xb92b27,
      accentColor: 0xe8b34b,
      coreColor: 0x5ae6ff,
      cssBody: "#b92b27",
      cssAccent: "#e8b34b",
      maxHp: 100,
      speed: 24,
      fireCooldown: 0.13,
      specialCooldown: 4.0,
      specialCost: 35,
      specialType: "unibeam",
    },
    {
      id: "warmachine",
      name: "Bulwark",
      specialName: "Rotary Barrage",
      desc: "Tactical steel frame with a rapid 5-round spread volley.",
      bodyColor: 0x393e46,
      accentColor: 0xadb5bd,
      coreColor: 0xff6b35,
      cssBody: "#393e46",
      cssAccent: "#adb5bd",
      maxHp: 120,
      speed: 22,
      fireCooldown: 0.11,
      specialCooldown: 3.0,
      specialCost: 24,
      specialType: "barrage",
    },
    {
      id: "stealth",
      name: "Nightjar",
      specialName: "EMP Pulse",
      desc: "Agile matte armor releasing a shockwave that damages nearby foes.",
      bodyColor: 0x242c37,
      accentColor: 0x5ae6ff,
      coreColor: 0x7ef9ff,
      cssBody: "#242c37",
      cssAccent: "#5ae6ff",
      maxHp: 90,
      speed: 27,
      fireCooldown: 0.12,
      specialCooldown: 4.2,
      specialCost: 28,
      specialType: "emp",
    },
  ];

  // DOM Elements
  const canvasHost = document.getElementById("canvasHost");
  const fpvOverlay = document.getElementById("fpvOverlay");
  const hud = document.getElementById("hud");
  const startScreen = document.getElementById("startScreen");
  const pauseScreen = document.getElementById("pauseScreen");
  const gameOverScreen = document.getElementById("gameOverScreen");

  const suitGrid = document.getElementById("suitGrid");
  const menuSpecialLabel = document.getElementById("menuSpecialLabel");
  const continueBtn = document.getElementById("continueBtn");
  const startBtn = document.getElementById("startBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const toggleViewPauseBtn = document.getElementById("toggleViewPauseBtn");
  const quitToMenuBtn = document.getElementById("quitToMenuBtn");
  const restartBtn = document.getElementById("restartBtn");
  const backToArmoryBtn = document.getElementById("backToArmoryBtn");
  const highScoreBanner = document.getElementById("highScoreBanner");

  const hudSuitName = document.getElementById("hudSuitName");
  const hudSpecialName = document.getElementById("hudSpecialName");
  const hpFill = document.getElementById("hpFill");
  const hpText = document.getElementById("hpText");
  const energyFill = document.getElementById("energyFill");
  const energyText = document.getElementById("energyText");
  const waveText = document.getElementById("waveText");
  const scoreText = document.getElementById("scoreText");
  const viewText = document.getElementById("viewText");
  const missileCountEl = document.getElementById("missileCount");
  const specialStatusEl = document.getElementById("specialStatus");
  const finalScoreEl = document.getElementById("finalScore");
  const finalBestEl = document.getElementById("finalBest");
  const finalWaveEl = document.getElementById("finalWave");

  // Three.js Setup
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a1814);
  scene.fog = new THREE.FogExp2(0x3a1f18, 0.0085);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 400);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  canvasHost.appendChild(renderer.domElement);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Lighting (warm sunset coastal atmosphere)
  const ambientLight = new THREE.AmbientLight(0xf4ead5, 0.7);
  scene.add(ambientLight);
  const sunLight = new THREE.DirectionalLight(0xe8b34b, 2.2);
  sunLight.position.set(18, 28, -40);
  scene.add(sunLight);
  const rimLight = new THREE.PointLight(0x5ae6ff, 1.5, 40);
  scene.add(rimLight);

  // Glowing sunset horizon sun
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(18, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xe8a348 })
  );
  sunMesh.position.set(0, 14, -180);
  scene.add(sunMesh);

  // Ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 400),
    new THREE.MeshStandardMaterial({ color: 0x16100e, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -18;
  scene.add(ground);

  // 3D Skyline Buildings (scroll in +Z toward player)
  const buildings = [];
  const bldgMat = new THREE.MeshStandardMaterial({ color: 0x241917, roughness: 0.75 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xe8b34b });
  for (let i = 0; i < 42; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const h = 14 + Math.random() * 44;
    const w = 5 + Math.random() * 7;
    const d = 5 + Math.random() * 7;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMat);
    mesh.position.set(side * (20 + Math.random() * 42), -18 + h / 2, -Math.random() * 220);

    // Subtle rooftop beacon
    if (Math.random() > 0.5) {
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), winMat);
      beacon.position.y = h / 2 + 0.4;
      mesh.add(beacon);
    }
    scene.add(mesh);
    buildings.push(mesh);
  }

  // Build 3D Player Suit Mesh
  const playerGroup = new THREE.Group();
  let suitBodyMat = new THREE.MeshStandardMaterial({ metalness: 0.75, roughness: 0.25 });
  let suitAccentMat = new THREE.MeshStandardMaterial({ metalness: 0.85, roughness: 0.2 });
  let suitCoreMat = new THREE.MeshBasicMaterial({ color: 0x5ae6ff });

  function buildSuitMesh() {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.9), suitBodyMat);
    playerGroup.add(torso);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 1.0), suitAccentMat);
    chestPlate.position.set(0, 0.35, -0.02);
    playerGroup.add(chestPlate);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 16), suitCoreMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.35, -0.48);
    playerGroup.add(core);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.8), suitAccentMat);
    head.position.set(0, 1.4, 0);
    playerGroup.add(head);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.5, 0.52), suitBodyMat);
    leftArm.position.set(-1.1, 0.1, 0);
    playerGroup.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.5, 0.52), suitBodyMat);
    rightArm.position.set(1.1, 0.1, 0);
    playerGroup.add(rightArm);

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.6, 0.58), suitBodyMat);
    leftLeg.position.set(-0.42, -1.6, 0);
    playerGroup.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.6, 0.58), suitBodyMat);
    rightLeg.position.set(0.42, -1.6, 0);
    playerGroup.add(rightLeg);

    // Thruster glow spheres
    const thrusterGeo = new THREE.SphereGeometry(0.25, 10, 10);
    const thrusterL = new THREE.Mesh(thrusterGeo, suitCoreMat);
    thrusterL.position.set(-0.42, -2.5, 0);
    const thrusterR = new THREE.Mesh(thrusterGeo, suitCoreMat);
    thrusterR.position.set(0.42, -2.5, 0);
    playerGroup.add(thrusterL, thrusterR);
  }
  buildSuitMesh();
  scene.add(playerGroup);

  // Beam & EMP Visuals
  const beamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 80, 12),
    new THREE.MeshBasicMaterial({ color: 0x5ae6ff, transparent: true, opacity: 0.78 })
  );
  beamMesh.rotation.x = Math.PI / 2;
  beamMesh.visible = false;
  scene.add(beamMesh);

  const empRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.14, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x5ae6ff, transparent: true, opacity: 0.85 })
  );
  empRing.visible = false;
  scene.add(empRing);

  // Game State
  let selectedSuit = SUITS[0];
  let state = "menu"; // menu | playing | paused | gameover
  let cameraMode = "3rd"; // "3rd" | "1st"
  let lastTime = performance.now();
  let menuTime = 0;

  let score = 0;
  let bestScore = loadBestScore();
  let wave = 1;
  let enemiesToSpawn = 0;
  let spawnTimer = 0;

  const player = {
    x: 0,
    y: 0,
    hp: 130,
    maxHp: 130,
    energy: 100,
    maxEnergy: 100,
    missiles: 6,
    missileRegen: 0,
    fireCooldown: 0,
    specialCooldown: 0,
    specialTimer: 0,
    empRadius: 0,
    invuln: 0,
  };

  let bullets = [];
  let enemyBullets = [];
  let enemies = [];
  let particles = [];

  const keys = new Set();
  let mouseDown = false;

  function applySuitColors(suit) {
    suitBodyMat.color.setHex(suit.bodyColor);
    suitAccentMat.color.setHex(suit.accentColor);
    suitCoreMat.color.setHex(suit.coreColor);
    rimLight.color.setHex(suit.coreColor);
    hudSuitName.textContent = suit.name.toUpperCase();
    hudSpecialName.textContent = suit.specialName.toUpperCase();
    menuSpecialLabel.textContent = suit.specialName;
  }
  applySuitColors(selectedSuit);

  function renderSuitCards() {
    suitGrid.innerHTML = "";
    for (const suit of SUITS) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `suit-card${suit.id === selectedSuit.id ? " selected" : ""}`;
      card.innerHTML = `
        <div class="suit-swatch" style="background: linear-gradient(90deg, ${suit.cssBody}, ${suit.cssAccent})"></div>
        <div class="suit-name">${suit.name}</div>
        <div class="suit-special">${suit.specialName}</div>
        <div class="suit-desc">${suit.desc}</div>
      `;
      card.addEventListener("click", () => {
        selectedSuit = suit;
        applySuitColors(suit);
        renderSuitCards();
      });
      suitGrid.appendChild(card);
    }
  }
  renderSuitCards();

  function setCameraMode(mode) {
    cameraMode = mode;
    viewText.textContent = mode === "1st" ? "1ST" : "3RD";
    if (state === "playing") {
      playerGroup.visible = mode === "3rd";
      fpvOverlay.classList.toggle("hidden", mode !== "1st");
    } else {
      playerGroup.visible = true;
      fpvOverlay.classList.add("hidden");
    }
  }

  function toggleCameraView() {
    setCameraMode(cameraMode === "3rd" ? "1st" : "3rd");
  }

  // Input listeners
  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
      e.preventDefault();
    }
    keys.add(k);
    if (k === "p" && (state === "playing" || state === "paused")) togglePause();
    if (k === "v" && (state === "playing" || state === "paused")) toggleCameraView();
    if (state === "playing") {
      if (k === "e") fireSpecial();
      if (k === "q") fireMissiles();
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  renderer.domElement.addEventListener("mousedown", (e) => {
    if (state !== "playing") return;
    if (e.button === 0) mouseDown = true;
    if (e.button === 2) fireSpecial();
  });
  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) mouseDown = false;
  });
  renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

  // localStorage helpers
  function loadBestScore() {
    try {
      return parseInt(localStorage.getItem(BEST_KEY) || "0", 10) || 0;
    } catch {
      return 0;
    }
  }
  function saveBestScore() {
    if (score > bestScore) {
      bestScore = score;
      try {
        localStorage.setItem(BEST_KEY, String(bestScore));
      } catch {}
    }
  }
  function saveProgress() {
    if (player.hp <= 0) return;
    saveBestScore();
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          suitId: selectedSuit.id,
          wave,
          score,
          hp: Math.max(10, Math.round(player.hp)),
          missiles: player.missiles,
        })
      );
    } catch {}
  }
  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  function clearProgress() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {}
  }

  function refreshMenuUI() {
    const saved = loadProgress();
    bestScore = loadBestScore();
    if (saved && saved.wave) {
      continueBtn.textContent = `CONTINUE (WAVE ${saved.wave})`;
      continueBtn.classList.remove("hidden");
      startBtn.textContent = "NEW GAME";
      startBtn.classList.replace("btn-primary", "btn-secondary");
    } else {
      continueBtn.classList.add("hidden");
      startBtn.textContent = "LAUNCH";
      startBtn.classList.replace("btn-secondary", "btn-primary");
    }
    if (bestScore > 0) {
      highScoreBanner.textContent = `PERSONAL BEST: ${bestScore.toLocaleString()}`;
      highScoreBanner.classList.remove("hidden");
    } else {
      highScoreBanner.classList.add("hidden");
    }
  }

  function clearCombatMeshes() {
    for (const b of bullets) scene.remove(b.mesh);
    for (const b of enemyBullets) scene.remove(b.mesh);
    for (const e of enemies) scene.remove(e.mesh);
    for (const p of particles) scene.remove(p.mesh);
    bullets = [];
    enemyBullets = [];
    enemies = [];
    particles = [];
    beamMesh.visible = false;
    empRing.visible = false;
  }

  function startWave(w, autoSave = true) {
    wave = w;
    enemiesToSpawn = 5 + w * 3;
    spawnTimer = 0.5;
    player.missiles = Math.min(8, player.missiles + 2);
    if (autoSave) saveProgress();
  }

  function startNewGame() {
    clearProgress();
    clearCombatMeshes();
    applySuitColors(selectedSuit);
    score = 0;
    player.x = 0;
    player.y = 0;
    player.maxHp = selectedSuit.maxHp;
    player.hp = selectedSuit.maxHp;
    player.energy = player.maxEnergy;
    player.missiles = 6;
    player.fireCooldown = 0;
    player.specialCooldown = 0;
    player.specialTimer = 0;
    player.empRadius = 0;
    player.invuln = 0;
    startWave(1, true);
    enterPlay();
  }

  function continueSavedGame() {
    const saved = loadProgress();
    if (!saved) return startNewGame();
    const match = SUITS.find((s) => s.id === saved.suitId);
    if (match) selectedSuit = match;
    clearCombatMeshes();
    applySuitColors(selectedSuit);
    score = saved.score || 0;
    player.x = 0;
    player.y = 0;
    player.maxHp = selectedSuit.maxHp;
    player.hp = Math.min(selectedSuit.maxHp, Math.max(20, saved.hp || selectedSuit.maxHp));
    player.energy = 100;
    player.missiles = Math.min(8, Math.max(2, saved.missiles ?? 6));
    startWave(saved.wave || 1, false);
    enterPlay();
  }

  function enterPlay() {
    state = "playing";
    startScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    playerGroup.rotation.set(0, 0, 0);
    setCameraMode(cameraMode);
    updateHud();
    lastTime = performance.now();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      saveProgress();
      pauseScreen.classList.remove("hidden");
    } else if (state === "paused") {
      state = "playing";
      pauseScreen.classList.add("hidden");
      lastTime = performance.now();
    }
  }

  function returnToMenu() {
    if (state === "playing" || state === "paused") saveProgress();
    state = "menu";
    mouseDown = false;
    clearCombatMeshes();
    hud.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");
    fpvOverlay.classList.add("hidden");
    playerGroup.visible = true;
    startScreen.classList.remove("hidden");
    refreshMenuUI();
  }

  function gameOver() {
    state = "gameover";
    mouseDown = false;
    saveBestScore();
    clearProgress();
    hud.classList.add("hidden");
    fpvOverlay.classList.add("hidden");
    gameOverScreen.classList.remove("hidden");
    finalScoreEl.textContent = score.toLocaleString();
    finalBestEl.textContent = bestScore.toLocaleString();
    finalWaveEl.textContent = wave;
  }

  continueBtn.addEventListener("click", continueSavedGame);
  startBtn.addEventListener("click", startNewGame);
  resumeBtn.addEventListener("click", togglePause);
  toggleViewPauseBtn.addEventListener("click", toggleCameraView);
  quitToMenuBtn.addEventListener("click", returnToMenu);
  restartBtn.addEventListener("click", startNewGame);
  backToArmoryBtn.addEventListener("click", returnToMenu);

  // Combat helpers
  function spawnBurst(x, y, z, colorHex, count = 8) {
    const geo = new THREE.SphereGeometry(0.32, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 18,
        vz: (Math.random() - 0.5) * 18,
        life: 0.45,
      });
    }
  }

  function firePrimary() {
    if (player.fireCooldown > 0 || player.energy < 2) return;
    player.fireCooldown = selectedSuit.fireCooldown;
    player.energy = Math.max(0, player.energy - 2);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 8, 8),
      new THREE.MeshBasicMaterial({ color: selectedSuit.coreColor })
    );
    mesh.position.set(player.x, player.y, -2.5);
    scene.add(mesh);
    bullets.push({ mesh, vx: 0, vy: 0, vz: -95, damage: 24, radius: 1.5 });
  }

  function fireSpecial() {
    if (player.specialCooldown > 0 || player.energy < selectedSuit.specialCost) return;
    player.energy -= selectedSuit.specialCost;
    player.specialCooldown = selectedSuit.specialCooldown;

    if (selectedSuit.specialType === "flame" || selectedSuit.specialType === "unibeam") {
      player.specialTimer = 0.55;
      beamMesh.material.color.setHex(selectedSuit.specialType === "flame" ? 0xff6b35 : 0x5ae6ff);
      beamMesh.visible = true;
    } else if (selectedSuit.specialType === "barrage") {
      for (let i = -2; i <= 2; i++) {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xff9f43 })
        );
        mesh.position.set(player.x + i * 0.7, player.y, -2);
        scene.add(mesh);
        bullets.push({ mesh, vx: i * 4.5, vy: 0, vz: -100, damage: 30, radius: 1.8 });
      }
    } else if (selectedSuit.specialType === "emp") {
      player.empRadius = 1.5;
      empRing.position.set(player.x, player.y, 0);
      empRing.visible = true;
      for (const e of enemies) {
        if (Math.hypot(e.mesh.position.x - player.x, e.mesh.position.y - player.y) < 18 && e.mesh.position.z > -60) {
          e.hp -= 60;
          spawnBurst(e.mesh.position.x, e.mesh.position.y, e.mesh.position.z, 0x5ae6ff, 6);
        }
      }
    }
  }

  function fireMissiles() {
    if (player.missiles <= 0 || enemies.length === 0) return;
    const salvo = Math.min(2, player.missiles);
    player.missiles -= salvo;
    for (let i = 0; i < salvo; i++) {
      const target = enemies[i % enemies.length];
      const mesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.35, 1.4, 8),
        new THREE.MeshBasicMaterial({ color: 0xe8b34b })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(player.x + (i === 0 ? -1.4 : 1.4), player.y, -1);
      scene.add(mesh);
      bullets.push({ mesh, vx: 0, vy: 0, vz: -75, damage: 65, radius: 2.2, homing: target });
    }
  }

  function spawnEnemy() {
    const roll = Math.random();
    const type = wave >= 3 && roll > 0.85 ? "gunship" : wave >= 2 && roll > 0.65 ? "interceptor" : "drone";
    const geo =
      type === "gunship"
        ? new THREE.BoxGeometry(3.2, 2.0, 2.6)
        : type === "interceptor"
        ? new THREE.ConeGeometry(1.3, 2.8, 6)
        : new THREE.OctahedronGeometry(1.3);
    const mat = new THREE.MeshStandardMaterial({
      color: type === "gunship" ? 0x2a1414 : 0x2c323b,
      emissive: 0xb92b27,
      emissiveIntensity: 0.35,
      metalness: 0.6,
      roughness: 0.35,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, -120);
    if (type === "interceptor") mesh.rotation.x = Math.PI / 2;
    scene.add(mesh);

    enemies.push({
      type,
      mesh,
      hp: type === "gunship" ? 110 + wave * 15 : 35 + wave * 6,
      speed: type === "interceptor" ? 30 + wave * 1.5 : 18 + wave,
      radius: type === "gunship" ? 2.6 : 1.7,
      fireTimer: 1.5 + Math.random() * 1.5,
      points: type === "gunship" ? 350 : type === "interceptor" ? 180 : 100,
    });
  }

  function updateHud() {
    hpFill.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    hpText.textContent = `${Math.ceil(Math.max(0, player.hp))}%`;
    energyFill.style.width = `${(player.energy / player.maxEnergy) * 100}%`;
    energyText.textContent = `${Math.floor(player.energy)}%`;
    waveText.textContent = wave;
    scoreText.textContent = score.toLocaleString();
    missileCountEl.textContent = player.missiles;

    if (player.specialCooldown <= 0 && player.energy >= selectedSuit.specialCost) {
      specialStatusEl.textContent = "RDY";
      specialStatusEl.classList.add("ready");
    } else {
      specialStatusEl.textContent =
        player.specialCooldown > 0 ? `${player.specialCooldown.toFixed(1)}s` : "LOW";
      specialStatusEl.classList.remove("ready");
    }
  }

  function update(dt) {
    // Scroll skyline toward camera
    const scrollSpeed = keys.has("shift") ? 65 : 34;
    for (const b of buildings) {
      b.position.z += scrollSpeed * dt;
      if (b.position.z > 25) b.position.z = -195;
    }

    if (state === "menu") {
      menuTime += dt;
      playerGroup.position.set(-4.5, Math.sin(menuTime * 2) * 0.4, -2);
      playerGroup.rotation.set(0.08, menuTime * 0.9, 0);
      camera.position.set(0, 1.5, 9.5);
      camera.lookAt(0, 0.5, -10);
      return;
    }

    if (state !== "playing") return;

    // Flight movement
    let dx = 0;
    let dy = 0;
    if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
    if (keys.has("d") || keys.has("arrowright")) dx += 1;
    if (keys.has("w") || keys.has("arrowup")) dy += 1;
    if (keys.has("s") || keys.has("arrowdown")) dy -= 1;

    const boosting = keys.has("shift") && player.energy > 4;
    const speed = boosting ? selectedSuit.speed * 1.45 : selectedSuit.speed;
    if (boosting && (dx !== 0 || dy !== 0)) {
      player.energy = Math.max(0, player.energy - 18 * dt);
    } else {
      player.energy = Math.min(player.maxEnergy, player.energy + 16 * dt);
    }

    player.x = Math.max(-16, Math.min(16, player.x + dx * speed * dt));
    player.y = Math.max(-9, Math.min(10, player.y + dy * speed * dt));

    playerGroup.position.set(player.x, player.y, 0);
    playerGroup.rotation.z = THREE.MathUtils.lerp(playerGroup.rotation.z, -dx * 0.45, dt * 10);
    playerGroup.rotation.x = THREE.MathUtils.lerp(playerGroup.rotation.x, dy * 0.25, dt * 10);
    rimLight.position.set(player.x, player.y + 2, 3);

    // Camera Positioning: 3rd-Person vs 1st-Person
    if (cameraMode === "3rd") {
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, player.x * 0.72, dt * 8);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, player.y * 0.72 + 2.4, dt * 8);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, boosting ? 12.2 : 10.5, dt * 6);
      camera.lookAt(player.x * 0.9, player.y * 0.9, -40);
    } else {
      camera.position.set(player.x, player.y + 1.0, -0.5);
      camera.lookAt(player.x, player.y + 1.0, -80);
    }

    // Cooldowns & continuous weapons
    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.specialCooldown = Math.max(0, player.specialCooldown - dt);
    player.invuln = Math.max(0, player.invuln - dt);

    player.missileRegen += dt;
    if (player.missileRegen >= 8 && player.missiles < 8) {
      player.missiles++;
      player.missileRegen = 0;
    }

    if (mouseDown) firePrimary();

    if (player.specialTimer > 0) {
      player.specialTimer -= dt;
      beamMesh.position.set(player.x, player.y, -42);
      for (const e of enemies) {
        const dist = Math.hypot(e.mesh.position.x - player.x, e.mesh.position.y - player.y);
        const range = selectedSuit.specialType === "flame" ? 38 : 110;
        if (e.mesh.position.z < 0 && e.mesh.position.z > -range && dist < e.radius + 2.2) {
          e.hp -= 160 * dt;
        }
      }
      if (player.specialTimer <= 0) beamMesh.visible = false;
    }

    if (player.empRadius > 0) {
      player.empRadius += 42 * dt;
      empRing.scale.set(player.empRadius, player.empRadius, 1);
      if (player.empRadius > 20) {
        player.empRadius = 0;
        empRing.visible = false;
      }
    }

    // Spawn waves
    if (enemiesToSpawn > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        enemiesToSpawn--;
        spawnTimer = Math.max(0.5, 1.4 - wave * 0.08);
      }
    } else if (enemies.length === 0) {
      startWave(wave + 1, true);
    }

    // Update bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (b.homing && enemies.includes(b.homing)) {
        const t = b.homing.mesh.position;
        b.vx = (t.x - b.mesh.position.x) * 4;
        b.vy = (t.y - b.mesh.position.y) * 4;
      }
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.mesh.position.z < -150) {
        scene.remove(b.mesh);
        bullets.splice(i, 1);
        continue;
      }
      let hit = false;
      for (const e of enemies) {
        if (b.mesh.position.distanceTo(e.mesh.position) < b.radius + e.radius) {
          e.hp -= b.damage;
          spawnBurst(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, selectedSuit.coreColor, 5);
          hit = true;
          break;
        }
      }
      if (hit) {
        scene.remove(b.mesh);
        bullets.splice(i, 1);
      }
    }

    // Update enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hp <= 0) {
        score += e.points;
        saveBestScore();
        spawnBurst(e.mesh.position.x, e.mesh.position.y, e.mesh.position.z, 0xe8b34b, 12);
        scene.remove(e.mesh);
        enemies.splice(i, 1);
        continue;
      }
      e.mesh.position.z += e.speed * dt;
      e.mesh.rotation.y += dt * 1.5;

      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.mesh.position.z > -100 && e.mesh.position.z < -15) {
        const bMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xff5c4d })
        );
        bMesh.position.copy(e.mesh.position);
        scene.add(bMesh);
        const dz = 55;
        enemyBullets.push({
          mesh: bMesh,
          vx: (player.x - e.mesh.position.x) * 0.65,
          vy: (player.y - e.mesh.position.y) * 0.65,
          vz: dz,
          damage: e.type === "gunship" ? 16 : 9,
        });
        e.fireTimer = e.type === "gunship" ? 1.5 : 2.2;
      }

      if (e.mesh.position.z > 6) {
        if (Math.hypot(e.mesh.position.x - player.x, e.mesh.position.y - player.y) < e.radius + 1.8) {
          player.hp -= 16;
        }
        scene.remove(e.mesh);
        enemies.splice(i, 1);
      }
    }

    // Update enemy bullets
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const b = enemyBullets[i];
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.mesh.position.z > 8) {
        scene.remove(b.mesh);
        enemyBullets.splice(i, 1);
        continue;
      }
      if (
        player.invuln <= 0 &&
        b.mesh.position.distanceTo(playerGroup.position) < 2.0
      ) {
        player.hp -= b.damage;
        player.invuln = 0.35;
        spawnBurst(player.x, player.y, 0, 0xff5c4d, 6);
        scene.remove(b.mesh);
        enemyBullets.splice(i, 1);
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.life -= dt;
      p.mesh.scale.setScalar(Math.max(0.01, p.life * 2));
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
      }
    }

    if (player.hp <= 0) return gameOver();
    updateHud();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  refreshMenuUI();
    // Graphics upgrade
  setupLook(THREE, renderer, scene);
  scene.add(rimLight);
  ground.material.color.setHex(0x2a3140);
  sunMesh.material.fog = false;

  buildings.forEach((old, i) => {
    const { width, height, depth } = old.geometry.parameters;
    const tower = makeBuilding(THREE, width, height, depth);
    tower.position.set(old.position.x, -18, old.position.z);
    scene.remove(old);
    scene.add(tower);
    buildings[i] = tower;
  });

  const kestrel = makeKestrel(THREE);
  const [shell, dark, glow] = [0, 1, 3].map((n) => kestrel.children[n].material);
  suitBodyMat.roughness = suitAccentMat.roughness = 0.3;
  kestrel.traverse((part) => {
    if (part.material === shell) part.material = suitBodyMat;
    else if (part.material === dark) part.material = suitAccentMat;
    else if (part.material === glow) part.material = suitCoreMat;
  });
  playerGroup.clear();
  playerGroup.add(kestrel);
  requestAnimationFrame(loop);
})();
