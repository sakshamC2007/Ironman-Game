(() => {
  const SAVE_KEY = "iron_legion_save_v1";
  const BEST_KEY = "iron_legion_best_v1";

  const SUITS = [
    {
      id: "mark1",
      name: "Mark I",
      specialName: "Flamethrower",
      desc: "Heavy prototype armor with a scorching close-range flame cone.",
      bodyColor: "#7e8287",
      accentColor: "#c97a3d",
      coreColor: "#ffb84d",
      maxHp: 130,
      speed: 300,
      fireCooldown: 0.17,
      specialCooldown: 3.2,
      specialCost: 26,
      specialType: "flame",
    },
    {
      id: "mark7",
      name: "Mark VII",
      specialName: "Unibeam",
      desc: "Balanced crimson-gold flight suit with a piercing arc beam.",
      bodyColor: "#b92b27",
      accentColor: "#e8b34b",
      coreColor: "#5ae6ff",
      maxHp: 100,
      speed: 350,
      fireCooldown: 0.13,
      specialCooldown: 4.0,
      specialCost: 35,
      specialType: "unibeam",
    },
    {
      id: "warmachine",
      name: "War Machine",
      specialName: "Rotary Barrage",
      desc: "Tactical steel frame armed with a rapid 5-round spread volley.",
      bodyColor: "#393e46",
      accentColor: "#adb5bd",
      coreColor: "#ff6b35",
      maxHp: 120,
      speed: 320,
      fireCooldown: 0.11,
      specialCooldown: 3.0,
      specialCost: 24,
      specialType: "barrage",
    },
    {
      id: "stealth",
      name: "Stealth XV",
      specialName: "EMP Pulse",
      desc: "Agile matte armor that releases a shockwave disabling enemies.",
      bodyColor: "#242c37",
      accentColor: "#5ae6ff",
      coreColor: "#7ef9ff",
      maxHp: 90,
      speed: 400,
      fireCooldown: 0.12,
      specialCooldown: 4.5,
      specialCost: 30,
      specialType: "emp",
    },
  ];

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const startScreen = document.getElementById("startScreen");
  const pauseScreen = document.getElementById("pauseScreen");
  const gameOverScreen = document.getElementById("gameOverScreen");

  const suitGrid = document.getElementById("suitGrid");
  const menuSpecialLabel = document.getElementById("menuSpecialLabel");
  const continueBtn = document.getElementById("continueBtn");
  const startBtn = document.getElementById("startBtn");
  const resumeBtn = document.getElementById("resumeBtn");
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
  const bestText = document.getElementById("bestText");
  const missileCountEl = document.getElementById("missileCount");
  const specialStatusEl = document.getElementById("specialStatus");
  const finalScoreEl = document.getElementById("finalScore");
  const finalBestEl = document.getElementById("finalBest");
  const finalWaveEl = document.getElementById("finalWave");

  let width = 0;
  let height = 0;
  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();

  let selectedSuit = SUITS[0];
  let state = "menu"; // menu | playing | paused | gameover
  let lastTime = performance.now();
  let menuTime = 0;
  let shakeTime = 0;
  let shakePower = 0;

  let score = 0;
  let bestScore = loadBestScore();
  let wave = 1;
  let enemiesRemainingToSpawn = 0;
  let spawnTimer = 0;

  const keys = new Set();
  const mouse = { x: width * 0.65, y: height * 0.45, down: false };

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
      e.preventDefault();
    }
    keys.add(k);
    if (k === "p" && (state === "playing" || state === "paused")) togglePause();
    if (state === "playing") {
      if (k === "e") fireSpecial();
      if (k === "q") fireMissiles();
    }
  });

  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  });
  canvas.addEventListener("mousedown", (e) => {
    if (state !== "playing") return;
    if (e.button === 0) mouse.down = true;
    if (e.button === 2) fireSpecial();
  });
  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) mouse.down = false;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  const player = {
    x: 180,
    y: height * 0.45,
    vx: 0,
    vy: 0,
    radius: 18,
    hp: 100,
    maxHp: 100,
    energy: 100,
    maxEnergy: 100,
    missiles: 6,
    missileRegenTimer: 0,
    fireCooldown: 0,
    specialCooldown: 0,
    specialTimer: 0,
    empPulseRadius: 0,
    angle: 0,
    invuln: 0,
  };

  let bullets = [];
  let enemyBullets = [];
  let missiles = [];
  let enemies = [];
  let particles = [];

  // Suit Cards UI
  function renderSuitCards() {
    suitGrid.innerHTML = "";
    for (const suit of SUITS) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `suit-card${suit.id === selectedSuit.id ? " selected" : ""}`;
      card.innerHTML = `
        <div class="suit-swatch" style="background: linear-gradient(90deg, ${suit.bodyColor}, ${suit.accentColor})"></div>
        <div class="suit-name">${suit.name}</div>
        <div class="suit-special">${suit.specialName}</div>
        <div class="suit-desc">${suit.desc}</div>
      `;
      card.addEventListener("click", () => {
        selectedSuit = suit;
        menuSpecialLabel.textContent = suit.specialName;
        renderSuitCards();
      });
      suitGrid.appendChild(card);
    }
  }
  renderSuitCards();

  // localStorage helpers
  function loadBestScore() {
    try {
      const val = parseInt(localStorage.getItem(BEST_KEY) || "0", 10);
      return Number.isFinite(val) ? val : 0;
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
          energy: Math.round(player.energy),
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
    menuSpecialLabel.textContent = selectedSuit.specialName;

    if (saved && saved.wave) {
      continueBtn.textContent = `CONTINUE (WAVE ${saved.wave})`;
      continueBtn.classList.remove("hidden");
      startBtn.textContent = "NEW GAME";
      startBtn.classList.remove("btn-primary");
      startBtn.classList.add("btn-secondary");
    } else {
      continueBtn.classList.add("hidden");
      startBtn.textContent = "LAUNCH";
      startBtn.classList.add("btn-primary");
      startBtn.classList.remove("btn-secondary");
    }

    if (bestScore > 0) {
      highScoreBanner.textContent = `PERSONAL BEST: ${bestScore.toLocaleString()}`;
      highScoreBanner.classList.remove("hidden");
    } else {
      highScoreBanner.classList.add("hidden");
    }
  }

  // Skyline
  const skylineBack = [];
  const skylineFront = [];
  function buildSkyline() {
    skylineBack.length = 0;
    skylineFront.length = 0;
    let bx = 0;
    while (bx < 2400) {
      const w = 55 + Math.random() * 85;
      const h = 90 + Math.random() * 190;
      skylineBack.push({ x: bx, w, h });
      bx += w + 8;
    }
    let fx = 0;
    while (fx < 2400) {
      const w = 45 + Math.random() * 70;
      const h = 60 + Math.random() * 130;
      skylineFront.push({ x: fx, w, h });
      fx += w + 14;
    }
  }
  buildSkyline();
  let scrollBack = 0;
  let scrollFront = 0;

  function triggerShake(power, duration) {
    shakePower = Math.max(shakePower, power);
    shakeTime = Math.max(shakeTime, duration);
  }

  function spawnParticles(x, y, color, count, speed = 180) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.9);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.6,
        size: 2 + Math.random() * 4,
        color,
      });
    }
  }

  function startWave(w, autoSave = true) {
    wave = w;
    enemiesRemainingToSpawn = 5 + w * 3;
    spawnTimer = 0.4;
    player.missiles = Math.min(8, player.missiles + 2);
    if (autoSave) saveProgress();
  }

  function resetEntities() {
    bullets = [];
    enemyBullets = [];
    missiles = [];
    enemies = [];
    particles = [];
    player.x = Math.min(200, width * 0.2);
    player.y = height * 0.45;
    player.vx = 0;
    player.vy = 0;
    player.maxHp = selectedSuit.maxHp;
    player.fireCooldown = 0;
    player.specialCooldown = 0;
    player.specialTimer = 0;
    player.empPulseRadius = 0;
    player.invuln = 0;
    hudSuitName.textContent = selectedSuit.name.toUpperCase();
    hudSpecialName.textContent = selectedSuit.specialName.toUpperCase();
  }

  function startNewGame() {
    clearProgress();
    resetEntities();
    score = 0;
    player.hp = selectedSuit.maxHp;
    player.energy = player.maxEnergy;
    player.missiles = 6;
    startWave(1, true);
    enterPlayState();
  }

  function continueSavedGame() {
    const saved = loadProgress();
    if (!saved) return startNewGame();
    const match = SUITS.find((s) => s.id === saved.suitId);
    if (match) selectedSuit = match;
    resetEntities();
    score = saved.score || 0;
    player.hp = Math.min(selectedSuit.maxHp, Math.max(20, saved.hp || selectedSuit.maxHp));
    player.energy = Math.min(player.maxEnergy, Math.max(30, saved.energy || 100));
    player.missiles = Math.min(8, Math.max(2, saved.missiles ?? 6));
    startWave(saved.wave || 1, false);
    enterPlayState();
  }

  function enterPlayState() {
    state = "playing";
    startScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");
    hud.classList.remove("hidden");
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
    mouse.down = false;
    hud.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");
    startScreen.classList.remove("hidden");
    refreshMenuUI();
  }

  function gameOver() {
    state = "gameover";
    mouse.down = false;
    saveBestScore();
    clearProgress();
    hud.classList.add("hidden");
    gameOverScreen.classList.remove("hidden");
    finalScoreEl.textContent = score.toLocaleString();
    finalBestEl.textContent = bestScore.toLocaleString();
    finalWaveEl.textContent = wave;
  }

  continueBtn.addEventListener("click", continueSavedGame);
  startBtn.addEventListener("click", startNewGame);
  resumeBtn.addEventListener("click", togglePause);
  quitToMenuBtn.addEventListener("click", returnToMenu);
  restartBtn.addEventListener("click", startNewGame);
  backToArmoryBtn.addEventListener("click", returnToMenu);

  // Weapons
  function firePrimary() {
    if (player.fireCooldown > 0 || player.energy < 2) return;
    player.fireCooldown = selectedSuit.fireCooldown;
    player.energy = Math.max(0, player.energy - 2);
    const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    bullets.push({
      x: player.x + Math.cos(angle) * 24,
      y: player.y + Math.sin(angle) * 24,
      vx: Math.cos(angle) * 900,
      vy: Math.sin(angle) * 900,
      damage: selectedSuit.id === "warmachine" ? 18 : 22,
      radius: 5,
      color: selectedSuit.coreColor,
    });
  }

  function fireSpecial() {
    if (player.specialCooldown > 0 || player.energy < selectedSuit.specialCost) return;
    player.energy -= selectedSuit.specialCost;
    player.specialCooldown = selectedSuit.specialCooldown;

    if (selectedSuit.specialType === "flame") {
      player.specialTimer = 0.6;
      triggerShake(4, 0.25);
    } else if (selectedSuit.specialType === "unibeam") {
      player.specialTimer = 0.45;
      triggerShake(9, 0.35);
    } else if (selectedSuit.specialType === "barrage") {
      const base = Math.atan2(mouse.y - player.y, mouse.x - player.x);
      for (let i = -2; i <= 2; i++) {
        const a = base + i * 0.14;
        bullets.push({
          x: player.x + Math.cos(a) * 24,
          y: player.y + Math.sin(a) * 24,
          vx: Math.cos(a) * 980,
          vy: Math.sin(a) * 980,
          damage: 28,
          radius: 6,
          color: "#ff9f43",
        });
      }
      triggerShake(6, 0.2);
    } else if (selectedSuit.specialType === "emp") {
      player.empPulseRadius = 10;
      triggerShake(7, 0.3);
      for (const e of enemies) {
        if (Math.hypot(e.x - player.x, e.y - player.y) < 340) {
          e.hp -= 55;
          e.vx *= 0.45;
          spawnParticles(e.x, e.y, "#5ae6ff", 10, 150);
        }
      }
    }
  }

  function fireMissiles() {
    if (player.missiles <= 0 || enemies.length === 0) return;
    const salvo = Math.min(2, player.missiles);
    player.missiles -= salvo;
    for (let i = 0; i < salvo; i++) {
      missiles.push({
        x: player.x,
        y: player.y + (i === 0 ? -12 : 12),
        vx: 260,
        vy: i === 0 ? -160 : 160,
        target: enemies[i % enemies.length],
        life: 3.5,
        damage: 55,
      });
    }
    triggerShake(4, 0.15);
  }

  function spawnEnemy() {
    const roll = Math.random();
    let type = "drone";
    if (wave >= 2 && roll > 0.65) type = "interceptor";
    if (wave >= 3 && roll > 0.85) type = "gunship";
    const y = 70 + Math.random() * Math.max(120, height - 210);
    if (type === "drone") {
      enemies.push({ type, x: width + 40, y, vx: -(130 + wave * 8), hp: 30 + wave * 5, maxHp: 30 + wave * 5, radius: 16, fireTimer: 1.5 + Math.random() * 1.5, points: 100 });
    } else if (type === "interceptor") {
      enemies.push({ type, x: width + 40, y, vx: -(240 + wave * 10), hp: 45 + wave * 6, maxHp: 45 + wave * 6, radius: 18, phase: Math.random() * Math.PI * 2, fireTimer: 1.1 + Math.random(), points: 180 });
    } else {
      enemies.push({ type, x: width + 60, y, vx: -85, hp: 130 + wave * 15, maxHp: 130 + wave * 15, radius: 28, fireTimer: 1.4, points: 350 });
    }
  }

  function updateHud() {
    hpFill.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    hpText.textContent = `${Math.ceil(Math.max(0, player.hp))}%`;
    energyFill.style.width = `${(player.energy / player.maxEnergy) * 100}%`;
    energyText.textContent = `${Math.floor(player.energy)}%`;
    waveText.textContent = wave;
    scoreText.textContent = score.toLocaleString();
    bestText.textContent = Math.max(bestScore, score).toLocaleString();
    missileCountEl.textContent = player.missiles;

    if (player.specialCooldown <= 0 && player.energy >= selectedSuit.specialCost) {
      specialStatusEl.textContent = "RDY";
      specialStatusEl.classList.add("ready");
    } else {
      specialStatusEl.textContent = player.specialCooldown > 0 ? `${player.specialCooldown.toFixed(1)}s` : "LOW";
      specialStatusEl.classList.remove("ready");
    }
  }

  function update(dt) {
    scrollBack = (scrollBack + 35 * dt) % 1200;
    scrollFront = (scrollFront + 95 * dt) % 1200;

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakePower = 0;
    }

    let ax = 0, ay = 0;
    if (keys.has("w") || keys.has("arrowup")) ay -= 1;
    if (keys.has("s") || keys.has("arrowdown")) ay += 1;
    if (keys.has("a") || keys.has("arrowleft")) ax -= 1;
    if (keys.has("d") || keys.has("arrowright")) ax += 1;

    const boosting = keys.has("shift") && player.energy > 4;
    const speed = boosting ? selectedSuit.speed * 1.55 : selectedSuit.speed;
    if (boosting && (ax !== 0 || ay !== 0)) {
      player.energy = Math.max(0, player.energy - 18 * dt);
      spawnParticles(player.x - 18, player.y + 4, selectedSuit.accentColor, 1, 100);
    } else {
      player.energy = Math.min(player.maxEnergy, player.energy + 16 * dt);
    }

    const mag = Math.hypot(ax, ay) || 1;
    player.vx += ((ax / mag) * speed - player.vx) * Math.min(1, dt * 12);
    player.vy += ((ay / mag) * speed - player.vy) * Math.min(1, dt * 12);
    player.x = Math.max(30, Math.min(width - 40, player.x + player.vx * dt));
    player.y = Math.max(60, Math.min(height - 50, player.y + player.vy * dt));
    player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.specialCooldown = Math.max(0, player.specialCooldown - dt);
    player.specialTimer = Math.max(0, player.specialTimer - dt);
    player.invuln = Math.max(0, player.invuln - dt);

    if (player.empPulseRadius > 0) {
      player.empPulseRadius += 820 * dt;
      if (player.empPulseRadius > 360) player.empPulseRadius = 0;
    }

    player.missileRegenTimer += dt;
    if (player.missileRegenTimer >= 8 && player.missiles < 8) {
      player.missiles++;
      player.missileRegenTimer = 0;
    }

    if (mouse.down) firePrimary();

    // Active continuous specials (Flamethrower & Unibeam)
    if (player.specialTimer > 0) {
      const bx = player.x + Math.cos(player.angle) * 20;
      const by = player.y + Math.sin(player.angle) * 20;
      const dx = Math.cos(player.angle);
      const dy = Math.sin(player.angle);

      if (selectedSuit.specialType === "flame") {
        spawnParticles(bx + dx * 40, by + dy * 40, Math.random() > 0.4 ? "#ff6b35" : "#ffd166", 3, 210);
        for (const e of enemies) {
          const px = e.x - bx, py = e.y - by;
          const proj = px * dx + py * dy;
          if (proj > 0 && proj < 260 && Math.abs(px * dy - py * dx) < e.radius + 48) {
            e.hp -= 160 * dt;
          }
        }
      } else if (selectedSuit.specialType === "unibeam") {
        for (const e of enemies) {
          const px = e.x - bx, py = e.y - by;
          const proj = px * dx + py * dy;
          if (proj > 0 && proj < 1200 && Math.abs(px * dy - py * dx) < e.radius + 26) {
            e.hp -= 190 * dt;
            spawnParticles(e.x, e.y, "#5ae6ff", 1, 140);
          }
        }
      }
    }

    if (enemiesRemainingToSpawn > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        enemiesRemainingToSpawn--;
        spawnTimer = Math.max(0.45, 1.35 - wave * 0.08);
      }
    } else if (enemies.length === 0) {
      startWave(wave + 1, true);
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > width + 20 || b.y < -20 || b.y > height + 20) {
        bullets.splice(i, 1);
        continue;
      }
      let hit = false;
      for (const e of enemies) {
        if (Math.hypot(b.x - e.x, b.y - e.y) < b.radius + e.radius) {
          e.hp -= b.damage;
          spawnParticles(b.x, b.y, b.color, 5, 120);
          hit = true;
          break;
        }
      }
      if (hit) bullets.splice(i, 1);
    }

    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      m.life -= dt;
      if (m.life <= 0) {
        missiles.splice(i, 1);
        continue;
      }
      if (!m.target || !enemies.includes(m.target)) m.target = enemies[0] || null;
      if (m.target) {
        const a = Math.atan2(m.target.y - m.y, m.target.x - m.x);
        m.vx += (Math.cos(a) * 520 - m.vx) * Math.min(1, dt * 6);
        m.vy += (Math.sin(a) * 520 - m.vy) * Math.min(1, dt * 6);
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      spawnParticles(m.x, m.y, "#e8b34b", 1, 40);

      let hit = false;
      for (const e of enemies) {
        if (Math.hypot(m.x - e.x, m.y - e.y) < e.radius + 10) {
          e.hp -= m.damage;
          spawnParticles(m.x, m.y, "#e8b34b", 14, 220);
          triggerShake(5, 0.16);
          hit = true;
          break;
        }
      }
      if (hit) missiles.splice(i, 1);
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hp <= 0) {
        score += e.points;
        saveBestScore();
        spawnParticles(e.x, e.y, "#e8b34b", 16, 220);
        spawnParticles(e.x, e.y, "#b92b27", 10, 170);
        triggerShake(e.type === "gunship" ? 7 : 3, 0.14);
        enemies.splice(i, 1);
        continue;
      }
      e.x += e.vx * dt;
      if (e.type === "interceptor") {
        e.phase += dt * 4;
        e.y += Math.sin(e.phase) * 140 * dt;
      }
      if (e.type === "gunship" && e.x < width * 0.72) e.vx *= 0.94;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.x < width - 20) {
        const a = Math.atan2(player.y - e.y, player.x - e.x);
        const speedShot = e.type === "gunship" ? 310 : 270;
        enemyBullets.push({ x: e.x - 10, y: e.y, vx: Math.cos(a) * speedShot, vy: Math.sin(a) * speedShot, radius: e.type === "gunship" ? 7 : 5, damage: e.type === "gunship" ? 16 : 9 });
        e.fireTimer = e.type === "gunship" ? 1.5 : 2.1;
      }
      if (player.invuln <= 0 && Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius) {
        player.hp -= 18;
        player.invuln = 0.7;
        e.hp -= 40;
        triggerShake(8, 0.25);
      }
      if (e.x < -80) enemies.splice(i, 1);
    }

    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const b = enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > width + 20 || b.y < -20 || b.y > height + 20) {
        enemyBullets.splice(i, 1);
        continue;
      }
      if (player.invuln <= 0 && Math.hypot(b.x - player.x, b.y - player.y) < b.radius + player.radius) {
        player.hp -= b.damage;
        player.invuln = 0.35;
        triggerShake(5, 0.12);
        enemyBullets.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (player.hp <= 0) return gameOver();
    updateHud();
  }

  function drawSkyline(buildings, offset, color) {
    ctx.fillStyle = color;
    for (const b of buildings) {
      const x = (((b.x - offset) % 2400) + 2400) % 2400 - 120;
      ctx.fillRect(x, height - b.h, b.w, b.h);
    }
  }

  function drawSuit(x, y, angle, suit, alpha = 1, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    const grad = ctx.createRadialGradient(-20, 4, 2, -26, 4, 20);
    grad.addColorStop(0, suit.coreColor);
    grad.addColorStop(0.5, suit.accentColor);
    grad.addColorStop(1, "rgba(232,179,75,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(-22, 4, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = suit.bodyColor;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-14, -13);
    ctx.lineTo(-18, 0);
    ctx.lineTo(-14, 13);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = suit.accentColor;
    ctx.beginPath();
    ctx.moveTo(18, -3);
    ctx.lineTo(2, -7);
    ctx.lineTo(2, 7);
    ctx.lineTo(18, 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = suit.coreColor;
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * shakePower * 2, (Math.random() - 0.5) * shakePower * 2);
    }

    // Always draw the live coastal sunset sky
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#1c1411");
    sky.addColorStop(0.55, "#42211b");
    sky.addColorStop(1, "#a65332");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const sun = ctx.createRadialGradient(width * 0.72, height * 0.62, 18, width * 0.72, height * 0.62, 240);
    sun.addColorStop(0, "rgba(232, 179, 75, 0.55)");
    sun.addColorStop(1, "rgba(232, 179, 75, 0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);

    drawSkyline(skylineBack, scrollBack, "rgba(24, 15, 13, 0.55)");
    drawSkyline(skylineFront, scrollFront, "rgba(15, 10, 9, 0.85)");

    if (state === "menu") {
      // Live hovering preview of the selected suit behind the launch panel
      const hoverY = height * 0.24 + Math.sin(menuTime * 2.2) * 10;
      drawSuit(width * 0.16, hoverY, -0.08, selectedSuit, 0.92, 1.5);
      ctx.restore();
      return;
    }

    // Active combat draw
    for (const b of bullets) {
      ctx.fillStyle = b.color || "#5ae6ff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#e8b34b";
    for (const m of missiles) {
      ctx.beginPath();
      ctx.arc(m.x, m.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#ff5c4d";
    for (const b of enemyBullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.fillStyle = e.type === "gunship" ? "#23262e" : "#2b2d35";
      ctx.strokeStyle = e.type === "gunship" ? "#b92b27" : "#e8b34b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Draw player suit
    const alpha = player.invuln > 0 && Math.floor(player.invuln * 20) % 2 === 0 ? 0.55 : 1;
    drawSuit(player.x, player.y, player.angle * 0.25, selectedSuit, alpha, 1);

    // Unibeam visual
    if (player.specialTimer > 0 && selectedSuit.specialType === "unibeam") {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      ctx.fillStyle = "rgba(90, 230, 255, 0.35)";
      ctx.fillRect(16, -26, 1200, 52);
      ctx.fillStyle = "rgba(244, 252, 255, 0.9)";
      ctx.fillRect(16, -10, 1200, 20);
      ctx.restore();
    }

    // EMP Pulse ring
    if (player.empPulseRadius > 0) {
      ctx.strokeStyle = "rgba(90, 230, 255, 0.7)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.empPulseRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (state === "menu") {
      menuTime += dt;
      scrollBack = (scrollBack + 18 * dt) % 1200;
      scrollFront = (scrollFront + 42 * dt) % 1200;
    } else if (state === "playing") {
      update(dt);
    }

    render();
    requestAnimationFrame(loop);
  }

  refreshMenuUI();
  requestAnimationFrame(loop);
})();
