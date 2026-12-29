(() => {
  const SAVE_KEY = "iron_sky_save_v1";
  const BEST_KEY = "iron_sky_best_v1";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI elements
  const hud = document.getElementById("hud");
  const startScreen = document.getElementById("startScreen");
  const pauseScreen = document.getElementById("pauseScreen");
  const gameOverScreen = document.getElementById("gameOverScreen");

  const continueBtn = document.getElementById("continueBtn");
  const startBtn = document.getElementById("startBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const quitToMenuBtn = document.getElementById("quitToMenuBtn");
  const restartBtn = document.getElementById("restartBtn");
  const highScoreBanner = document.getElementById("highScoreBanner");

  const hpFill = document.getElementById("hpFill");
  const hpText = document.getElementById("hpText");
  const energyFill = document.getElementById("energyFill");
  const energyText = document.getElementById("energyText");
  const waveText = document.getElementById("waveText");
  const scoreText = document.getElementById("scoreText");
  const bestText = document.getElementById("bestText");
  const missileCountEl = document.getElementById("missileCount");
  const unibeamStatusEl = document.getElementById("unibeamStatus");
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

  // Game state
  let state = "menu"; // menu | playing | paused | gameover
  let lastTime = 0;
  let shakeTime = 0;
  let shakePower = 0;

  let score = 0;
  let bestScore = loadBestScore();
  let wave = 1;
  let enemiesRemainingToSpawn = 0;
  let spawnTimer = 0;

  // Input state
  const keys = new Set();
  const mouse = { x: width * 0.6, y: height * 0.5, down: false };

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
      e.preventDefault();
    }
    keys.add(k);

    if (k === "p" && (state === "playing" || state === "paused")) {
      togglePause();
    }
    if (state === "playing") {
      if (k === "e") fireUnibeam();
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
    if (e.button === 2) fireUnibeam();
  });
  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) mouse.down = false;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Entities
  const player = {
    x: 160,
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
    unibeamTimer: 0,
    unibeamCooldown: 0,
    angle: 0,
    invuln: 0,
  };

  let bullets = [];
  let enemyBullets = [];
  let missiles = [];
  let enemies = [];
  let particles = [];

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
      } catch {
        // Ignore storage quota / privacy errors
      }
    }
  }

  function saveProgress() {
    if (player.hp <= 0) return;
    saveBestScore();
    const snapshot = {
      wave,
      score,
      hp: Math.max(10, Math.round(player.hp)),
      energy: Math.round(player.energy),
      missiles: player.missiles,
      savedAt: Date.now(),
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage errors
    }
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data.wave !== "number" || typeof data.score !== "number") {
        return null;
      }
      return data;
    } catch {
      return null;
    }
  }

  function clearProgress() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function refreshMenuUI() {
    const saved = loadProgress();
    bestScore = loadBestScore();

    if (saved) {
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

  window.addEventListener("beforeunload", () => {
    if (state === "playing" || state === "paused") {
      saveProgress();
    }
  });

  // Parallax skyline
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
    player.fireCooldown = 0;
    player.unibeamTimer = 0;
    player.unibeamCooldown = 0;
    player.invuln = 0;
  }

  function startNewGame() {
    clearProgress();
    resetEntities();
    score = 0;
    wave = 1;
    player.hp = player.maxHp;
    player.energy = player.maxEnergy;
    player.missiles = 6;
    startWave(1, true);
    enterPlayState();
  }

  function continueSavedGame() {
    const saved = loadProgress();
    if (!saved) {
      startNewGame();
      return;
    }
    resetEntities();
    score = saved.score;
    player.hp = Math.min(player.maxHp, Math.max(20, saved.hp || player.maxHp));
    player.energy = Math.min(player.maxEnergy, Math.max(30, saved.energy || player.maxEnergy));
    player.missiles = Math.min(8, Math.max(2, saved.missiles ?? 6));
    startWave(saved.wave, false);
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
    requestAnimationFrame(loop);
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
      requestAnimationFrame(loop);
    }
  }

  function returnToMenu() {
    saveProgress();
    state = "menu";
    mouse.down = false;
    hud.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    startScreen.classList.remove("hidden");
    refreshMenuUI();
    render();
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

  // Weapons
  function fireRepulsor() {
    if (player.fireCooldown > 0 || player.energy < 2) return;
    player.fireCooldown = 0.14;
    player.energy = Math.max(0, player.energy - 2);
    const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    bullets.push({
      x: player.x + Math.cos(angle) * 24,
      y: player.y + Math.sin(angle) * 24,
      vx: Math.cos(angle) * 900,
      vy: Math.sin(angle) * 900,
      damage: 20,
      radius: 5,
    });
    spawnParticles(
      player.x + Math.cos(angle) * 22,
      player.y + Math.sin(angle) * 22,
      "#5ae6ff",
      4,
      90
    );
  }

  function fireUnibeam() {
    if (player.unibeamCooldown > 0 || player.energy < 35) return;
    player.energy -= 35;
    player.unibeamTimer = 0.45;
    player.unibeamCooldown = 4.0;
    triggerShake(9, 0.35);
  }

  function fireMissiles() {
    if (player.missiles <= 0 || enemies.length === 0) return;
    const salvo = Math.min(2, player.missiles);
    player.missiles -= salvo;
    for (let i = 0; i < salvo; i++) {
      const target = enemies[i % enemies.length];
      missiles.push({
        x: player.x,
        y: player.y + (i === 0 ? -12 : 12),
        vx: 260,
        vy: i === 0 ? -160 : 160,
        target,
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
      enemies.push({
        type,
        x: width + 40,
        y,
        vx: -(130 + wave * 8),
        vy: 0,
        hp: 30 + wave * 5,
        maxHp: 30 + wave * 5,
        radius: 16,
        fireTimer: 1.5 + Math.random() * 1.5,
        points: 100,
      });
    } else if (type === "interceptor") {
      enemies.push({
        type,
        x: width + 40,
        y,
        vx: -(240 + wave * 10),
        vy: 0,
        hp: 45 + wave * 6,
        maxHp: 45 + wave * 6,
        radius: 18,
        phase: Math.random() * Math.PI * 2,
        fireTimer: 1.1 + Math.random(),
        points: 180,
      });
    } else {
      enemies.push({
        type,
        x: width + 60,
        y,
        vx: -85,
        vy: 0,
        hp: 130 + wave * 15,
        maxHp: 130 + wave * 15,
        radius: 28,
        fireTimer: 1.4,
        points: 350,
      });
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

    if (player.unibeamCooldown <= 0 && player.energy >= 35) {
      unibeamStatusEl.textContent = "RDY";
      unibeamStatusEl.classList.add("ready");
    } else {
      unibeamStatusEl.textContent =
        player.unibeamCooldown > 0
          ? `${player.unibeamCooldown.toFixed(1)}s`
          : "LOW";
      unibeamStatusEl.classList.remove("ready");
    }
  }

  function update(dt) {
    scrollBack = (scrollBack + 35 * dt) % 1200;
    scrollFront = (scrollFront + 95 * dt) % 1200;

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakePower = 0;
    }

    // Player movement
    let ax = 0;
    let ay = 0;
    if (keys.has("w") || keys.has("arrowup")) ay -= 1;
    if (keys.has("s") || keys.has("arrowdown")) ay += 1;
    if (keys.has("a") || keys.has("arrowleft")) ax -= 1;
    if (keys.has("d") || keys.has("arrowright")) ax += 1;

    const boosting = keys.has("shift") && player.energy > 4;
    const speed = boosting ? 540 : 340;
    if (boosting && (ax !== 0 || ay !== 0)) {
      player.energy = Math.max(0, player.energy - 18 * dt);
      spawnParticles(player.x - 18, player.y + 4, "#e8b34b", 1, 100);
    } else {
      player.energy = Math.min(player.maxEnergy, player.energy + 16 * dt);
    }

    const mag = Math.hypot(ax, ay) || 1;
    player.vx += ((ax / mag) * speed - player.vx) * Math.min(1, dt * 12);
    player.vy += ((ay / mag) * speed - player.vy) * Math.min(1, dt * 12);
    player.x = Math.max(30, Math.min(width - 40, player.x + player.vx * dt));
    player.y = Math.max(60, Math.min(height - 50, player.y + player.vy * dt));
    player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

    // Cooldowns
    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.unibeamCooldown = Math.max(0, player.unibeamCooldown - dt);
    player.unibeamTimer = Math.max(0, player.unibeamTimer - dt);
    player.invuln = Math.max(0, player.invuln - dt);

    player.missileRegenTimer += dt;
    if (player.missileRegenTimer >= 8 && player.missiles < 8) {
      player.missiles++;
      player.missileRegenTimer = 0;
    }

    if (mouse.down) fireRepulsor();

    // Unibeam damage sweep
    if (player.unibeamTimer > 0) {
      const bx = player.x + Math.cos(player.angle) * 18;
      const by = player.y + Math.sin(player.angle) * 18;
      const dx = Math.cos(player.angle);
      const dy = Math.sin(player.angle);

      for (const e of enemies) {
        const px = e.x - bx;
        const py = e.y - by;
        const proj = px * dx + py * dy;
        if (proj > 0 && proj < 1200) {
          const perp = Math.abs(px * dy - py * dx);
          if (perp < e.radius + 26) {
            e.hp -= 190 * dt;
            spawnParticles(e.x, e.y, "#5ae6ff", 1, 140);
          }
        }
      }
    }

    // Spawn enemies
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

    // Update bullets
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
          spawnParticles(b.x, b.y, "#5ae6ff", 5, 120);
          hit = true;
          break;
        }
      }
      if (hit) bullets.splice(i, 1);
    }

    // Update homing missiles
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      m.life -= dt;
      if (m.life <= 0) {
        missiles.splice(i, 1);
        continue;
      }
      if (!m.target || !enemies.includes(m.target)) {
        m.target = enemies[0] || null;
      }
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

    // Update enemies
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
      if (e.type === "gunship" && e.x < width * 0.72) {
        e.vx *= 0.94;
      }

      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.x < width - 20) {
        const a = Math.atan2(player.y - e.y, player.x - e.x);
        const speedShot = e.type === "gunship" ? 310 : 270;
        enemyBullets.push({
          x: e.x - 10,
          y: e.y,
          vx: Math.cos(a) * speedShot,
          vy: Math.sin(a) * speedShot,
          radius: e.type === "gunship" ? 7 : 5,
          damage: e.type === "gunship" ? 16 : 9,
        });
        e.fireTimer = e.type === "gunship" ? 1.5 : 2.1;
      }

      if (
        player.invuln <= 0 &&
        Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius
      ) {
        player.hp -= 18;
        player.invuln = 0.7;
        e.hp -= 40;
        triggerShake(8, 0.25);
        spawnParticles(player.x, player.y, "#b92b27", 12, 190);
      }

      if (e.x < -80) enemies.splice(i, 1);
    }

    // Update enemy bullets
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const b = enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > width + 20 || b.y < -20 || b.y > height + 20) {
        enemyBullets.splice(i, 1);
        continue;
      }
      if (
        player.invuln <= 0 &&
        Math.hypot(b.x - player.x, b.y - player.y) < b.radius + player.radius
      ) {
        player.hp -= b.damage;
        player.invuln = 0.35;
        triggerShake(5, 0.12);
        spawnParticles(b.x, b.y, "#ff5c4d", 6, 120);
        enemyBullets.splice(i, 1);
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (player.hp <= 0) {
      gameOver();
      return;
    }

    updateHud();
  }

  function drawSkyline(buildings, offset, color) {
    ctx.fillStyle = color;
    for (const b of buildings) {
      const x = ((b.x - offset) % 2400 + 2400) % 2400 - 120;
      ctx.fillRect(x, height - b.h, b.w, b.h);
    }
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle * 0.25);

    if (player.invuln > 0 && Math.floor(player.invuln * 20) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    const grad = ctx.createRadialGradient(-20, 4, 2, -26, 4, 18);
    grad.addColorStop(0, "#5ae6ff");
    grad.addColorStop(0.5, "#e8b34b");
    grad.addColorStop(1, "rgba(232,179,75,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(-22, 4, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#b92b27";
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-14, -13);
    ctx.lineTo(-18, 0);
    ctx.lineTo(-14, 13);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#e8b34b";
    ctx.beginPath();
    ctx.moveTo(18, -3);
    ctx.lineTo(2, -7);
    ctx.lineTo(2, 7);
    ctx.lineTo(18, 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#5ae6ff";
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (player.unibeamTimer > 0) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      const beamAlpha = Math.min(1, player.unibeamTimer * 3);
      ctx.fillStyle = `rgba(90, 230, 255, ${0.35 * beamAlpha})`;
      ctx.fillRect(16, -26, 1200, 52);
      ctx.fillStyle = `rgba(244, 252, 255, ${0.9 * beamAlpha})`;
      ctx.fillRect(16, -10, 1200, 20);
      ctx.restore();
    }
  }

  function drawEnemies() {
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);

      if (e.type === "drone") {
        ctx.fillStyle = "#2b2d35";
        ctx.strokeStyle = "#e8b34b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff4e42";
        ctx.beginPath();
        ctx.arc(-6, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === "interceptor") {
        ctx.fillStyle = "#3a3f4b";
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(18, -14);
        ctx.lineTo(10, 0);
        ctx.lineTo(18, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ff6b35";
        ctx.fillRect(10, -4, 6, 8);
      } else {
        ctx.fillStyle = "#23262e";
        ctx.strokeStyle = "#b92b27";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-28, -20, 56, 40, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff4e42";
        ctx.fillRect(-16, -6, 12, 12);
      }

      if (e.hp < e.maxHp) {
        const bw = e.radius * 2;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(-bw / 2, -e.radius - 12, bw, 4);
        ctx.fillStyle = "#e8b34b";
        ctx.fillRect(-bw / 2, -e.radius - 12, bw * (Math.max(0, e.hp) / e.maxHp), 4);
      }
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      const sx = (Math.random() - 0.5) * shakePower * 2;
      const sy = (Math.random() - 0.5) * shakePower * 2;
      ctx.translate(sx, sy);
    }

    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#1c1411");
    sky.addColorStop(0.55, "#42211b");
    sky.addColorStop(1, "#a65332");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const sun = ctx.createRadialGradient(width * 0.72, height * 0.62, 18, width * 0.72, height * 0.62, 220);
    sun.addColorStop(0, "rgba(232, 179, 75, 0.45)");
    sun.addColorStop(1, "rgba(232, 179, 75, 0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);

    drawSkyline(skylineBack, scrollBack, "rgba(24, 15, 13, 0.55)");
    drawSkyline(skylineFront, scrollFront, "rgba(15, 10, 9, 0.85)");

    ctx.fillStyle = "#5ae6ff";
    for (const b of bullets) {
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

    drawEnemies();
    drawPlayer();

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
    if (state !== "playing") return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Init
  refreshMenuUI();
  render();
})();
