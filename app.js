import { setupLook, makeIronMan, makeBattleOfNYEnvironment } from "./realism.js";
import { makeRuin, makeWarzone } from "./warzone.js";

const SAVE_KEY = "iron_legion_3d_save_v1";
const BEST_KEY = "iron_legion_3d_best_v1";

const SUITS = [
  { id: "mark1", name: "Forge", specialName: "Flamethrower", specialType: "flame", desc: "Heavy prototype armor with a close-range flame cone.", bodyColor: 0x7e8287, accentColor: 0xc97a3d, coreColor: 0xffb84d, maxHp: 130, speed: 20, fireCooldown: 0.16, specialCooldown: 3.2, specialCost: 25 },
  { id: "mark7", name: "Kestrel", specialName: "Lance Beam", specialType: "lance", desc: "Balanced crimson-and-gold suit with a piercing lance beam.", bodyColor: 0xb92b27, accentColor: 0xe8b34b, coreColor: 0x5ae6ff, maxHp: 100, speed: 24, fireCooldown: 0.13, specialCooldown: 4.0, specialCost: 35 },
  { id: "warmachine", name: "Bulwark", specialName: "Rotary Barrage", specialType: "barrage", desc: "Tactical steel frame with a 5-round spread volley.", bodyColor: 0x393e46, accentColor: 0xadb5bd, coreColor: 0xff6b35, maxHp: 120, speed: 22, fireCooldown: 0.11, specialCooldown: 3.0, specialCost: 24 },
  { id: "stealth", name: "Nightjar", specialName: "EMP Pulse", specialType: "emp", desc: "Agile matte armor releasing a shockwave on foes.", bodyColor: 0x242c37, accentColor: 0x5ae6ff, coreColor: 0x7ef9ff, maxHp: 90, speed: 27, fireCooldown: 0.12, specialCooldown: 4.2, specialCost: 28 },
];

const $ = (id) => document.getElementById(id);
const show = (id, on) => $(id)?.classList.toggle("hidden", !on);
const text = (id, v) => { const el = $(id); if (el) el.textContent = v; };
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 600);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
$("canvasHost").appendChild(renderer.domElement);

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

setupLook(THREE, renderer, scene);
const nyEnv = makeBattleOfNYEnvironment(THREE, scene);
const sunLight = scene.children.find((obj) => obj.isDirectionalLight) || null;
const war = makeWarzone(THREE, scene, sunLight);

const buildings = [];
for (let i = 0; i < 36; i++) {
  const b = makeRuin(THREE, i);
  const side = i % 2 === 0 ? -1 : 1;
  b.position.set(side * (28 + Math.random() * 14), -18, -24 - Math.random() * 200);
  scene.add(b);
  buildings.push(b);
}

const playerGroup = makeIronMan(THREE);
const { bodyMat, accentMat, coreMat, armPivots } = playerGroup.userData;
scene.add(playerGroup);

const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.55, 0.55, 80, 12),
  new THREE.MeshBasicMaterial({ color: 0x5ae6ff, transparent: true, opacity: 0.78 })
);
beam.rotation.x = Math.PI / 2;
beam.visible = false;
scene.add(beam);

let selected = SUITS[0];
let state = "menu";
let view = "3rd";
let lastTime = performance.now();
let menuTime = 0;
let score = 0;
let wave = 1;
let toSpawn = 0;
let spawnTimer = 0;
let mouseDown = false;
let turnLockTimer = 0;
let worldHeadingYaw = 0;
let bullets = [];
let enemies = [];
let particles = [];
const keys = new Set();

const player = {
  x: 0, y: 0, vx: 0, vy: 0, hp: 100, energy: 100, missiles: 6,
  regenLock: 0, fireCooldown: 0, specialCooldown: 0, specialTimer: 0, invuln: 0, shotPose: 0,
};

const store = (fn) => { try { return fn(); } catch { return null; } };
const best = () => store(() => +localStorage.getItem(BEST_KEY)) || 0;
const loadSave = () => store(() => JSON.parse(localStorage.getItem(SAVE_KEY)));
const saveBest = () => { if (score > best()) store(() => localStorage.setItem(BEST_KEY, score)); };
const saveGame = () => {
  if (player.hp <= 0) return;
  saveBest();
  store(() => localStorage.setItem(SAVE_KEY, JSON.stringify({ suitId: selected.id, wave, score, hp: Math.round(player.hp), missiles: player.missiles })));
};

function ensureJunctionBanner() {
  let banner = $("junctionPrompt");
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "junctionPrompt";
    banner.style.cssText =
      "position:fixed;top:22%;left:50%;transform:translateX(-50%);padding:10px 22px;" +
      "background:rgba(15,20,25,0.85);border:1px solid #5ae6ff;border-radius:10px;" +
      "color:#fff;font:700 17px system-ui,sans-serif;letter-spacing:0.06em;z-index:50;pointer-events:none;display:none;";
    document.body.appendChild(banner);
  }
  return banner;
}

function drawMinimap(mapState) {
  let c = $("miniMap");
  if (!c) {
    c = document.createElement("canvas");
    c.id = "miniMap";
    c.width = 120;
    c.height = 120;
    c.style.cssText =
      "position:fixed;right:16px;bottom:16px;width:120px;height:120px;border-radius:12px;" +
      "border:1px solid rgba(90,230,255,0.45);z-index:45;pointer-events:none;display:none;";
    document.body.appendChild(c);
  }
  if (state !== "playing" || !mapState) { c.style.display = "none"; return; }
  c.style.display = "block";
  const g = c.getContext("2d");
  const w = c.width, h = c.height, cx = w / 2, cy = h / 2;
  g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(12, 18, 24, 0.86)";
  g.fillRect(0, 0, w, h);

  g.strokeStyle = mapState.junctionActive ? "#5ae6ff" : "rgba(232,179,75,0.65)";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx, h - 18);
  g.lineTo(cx, 22);
  if (mapState.junctionActive) { g.moveTo(18, cy - 8); g.lineTo(w - 18, cy - 8); }
  g.stroke();

  g.fillStyle = "#dce8f0";
  g.font = "700 9px system-ui,sans-serif";
  g.textAlign = "center";
  g.fillText(mapState.label || "NYC", cx, 14);

  g.save();
  g.translate(cx, cy + 8);
  g.rotate(clamp(mapState.targetYaw - mapState.headingYaw, -Math.PI / 2, Math.PI / 2));
  g.fillStyle = "#ff6b35";
  g.beginPath();
  g.moveTo(0, -12); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10);
  g.closePath();
  g.fill();
  g.restore();
}

function applySuit() {
  bodyMat.color.setHex(selected.bodyColor);
  accentMat.color.setHex(selected.accentColor);
  coreMat.color.setHex(selected.coreColor);
  coreMat.emissive.setHex(selected.coreColor);
  text("hudSuitName", selected.name.toUpperCase());
  text("hudSpecialName", selected.specialName.toUpperCase());
  text("menuSpecialLabel", selected.specialName);
}

function renderCards() {
  $("suitGrid").replaceChildren(...SUITS.map((s) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "suit-card" + (s === selected ? " selected" : "");
    const hex = (n) => "#" + n.toString(16).padStart(6, "0");
    btn.innerHTML = `<div class="suit-swatch" style="background:linear-gradient(90deg,${hex(s.bodyColor)},${hex(s.accentColor)})"></div><div class="suit-name">${s.name}</div><div class="suit-special">${s.specialName}</div><div class="suit-desc">${s.desc}</div>`;
    btn.onclick = () => { selected = s; applySuit(); renderCards(); };
    return btn;
  }));
}

function setView(mode) {
  view = mode;
  text("viewText", mode.toUpperCase());
  playerGroup.visible = state === "menu" || mode === "3rd";
  show("fpvOverlay", state !== "menu" && mode === "1st");
}

function refreshMenu() {
  const saved = loadSave();
  show("continueBtn", saved);
  if (saved) text("continueBtn", `CONTINUE (WAVE ${saved.wave})`);
  text("startBtn", saved ? "NEW GAME" : "LAUNCH");
  show("highScoreBanner", best() > 0);
  text("highScoreBanner", `PERSONAL BEST: ${best().toLocaleString()}`);
}

function clearCombat() {
  for (const o of [...bullets, ...enemies, ...particles]) scene.remove(o.mesh);
  bullets = []; enemies = []; particles = [];
  beam.visible = false;
}

function startWave(n) {
  wave = n;
  toSpawn = 5 + n * 3;
  spawnTimer = 0.5;
  player.missiles = Math.min(8, player.missiles + 2);
}

function begin(saved) {
  if (saved) selected = SUITS.find((s) => s.id === saved.suitId) || selected;
  else store(() => localStorage.removeItem(SAVE_KEY));
  clearCombat();
  applySuit();
  score = saved?.score || 0;
  worldHeadingYaw = 0;
  turnLockTimer = 0;
  Object.assign(player, {
    x: 0, y: 0, vx: 0, vy: 0,
    hp: saved ? clamp(saved.hp, 20, selected.maxHp) : selected.maxHp,
    energy: 100, missiles: saved ? clamp(saved.missiles, 2, 8) : 6,
    regenLock: 0, fireCooldown: 0, specialCooldown: 0, specialTimer: 0, invuln: 0, shotPose: 0,
  });
  startWave(saved?.wave || 1);
  state = "playing";
  ["startScreen", "pauseScreen", "gameOverScreen"].forEach((id) => show(id, false));
  show("hud", true);
  setView(view);
}

function togglePause() {
  if (state === "playing") { state = "paused"; mouseDown = false; saveGame(); }
  else if (state === "paused") state = "playing";
  show("pauseScreen", state === "paused");
}

function toMenu() {
  state = "menu";
  mouseDown = false;
  clearCombat();
  const banner = $("junctionPrompt");
  if (banner) banner.style.display = "none";
  const map = $("miniMap");
  if (map) map.style.display = "none";
  ["hud", "pauseScreen", "gameOverScreen"].forEach((id) => show(id, false));
  show("startScreen", true);
  setView(view);
  renderCards();
  refreshMenu();
}

function gameOver() {
  state = "gameover";
  mouseDown = false;
  clearCombat();
  const banner = $("junctionPrompt");
  if (banner) banner.style.display = "none";
  const map = $("miniMap");
  if (map) map.style.display = "none";
  saveBest();
  store(() => localStorage.removeItem(SAVE_KEY));
  show("hud", false);
  show("fpvOverlay", false);
  show("gameOverScreen", true);
  text("finalScore", score.toLocaleString());
  text("finalBest", best().toLocaleString());
  text("finalWave", wave);
}

$("continueBtn").onclick = () => begin(loadSave());
$("startBtn").onclick = $("restartBtn").onclick = () => begin();
$("resumeBtn").onclick = togglePause;
$("toggleViewPauseBtn").onclick = () => setView(view === "3rd" ? "1st" : "3rd");
$("quitToMenuBtn").onclick = $("backToArmoryBtn").onclick = toMenu;

addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k.startsWith("arrow") || k === " ") e.preventDefault();
  keys.add(k);
  if (k === "p" && (state === "playing" || state === "paused")) togglePause();
  if (k === "v" && state !== "menu") setView(view === "3rd" ? "1st" : "3rd");
  if (state !== "playing") return;
  if (k === "e") fireSpecial();
  if (k === "q") fireMissiles();
  if (war.getJunctionState().active && turnLockTimer <= 0) {
    if (k === "a" || k === "arrowleft") { war.turn("left", buildings); turnLockTimer = 0.45; }
    else if (k === "d" || k === "arrowright") { war.turn("right", buildings); turnLockTimer = 0.45; }
  }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => { keys.clear(); mouseDown = false; });
renderer.domElement.addEventListener("mousedown", (e) => {
  if (state !== "playing") return;
  if (e.button === 0) mouseDown = true;
  if (e.button === 2) fireSpecial();
});
addEventListener("mouseup", (e) => { if (e.button === 0) mouseDown = false; });
renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

function headingForward(yaw) {
  return new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
}

function burst(pos, color, count) {
  const geo = new THREE.SphereGeometry(0.32, 6, 6);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(pos);
    scene.add(m);
    particles.push({ mesh: m, v: new THREE.Vector3().randomDirection().multiplyScalar(10), life: 0.45 });
  }
}

function shoot(color, x, z, vx, vz, damage, radius, homing = null) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), new THREE.MeshBasicMaterial({ color }));
  mesh.position.set(x, player.y, z);
  scene.add(mesh);
  bullets.push({ mesh, vx, vy: 0, vz, damage, radius, homing });
}

function firePrimary() {
  if (player.fireCooldown > 0 || player.energy <= 0) return;
  player.fireCooldown = selected.fireCooldown;
  player.energy = Math.max(0, player.energy - 2);
  player.regenLock = 1.5;
  player.shotPose = 0.25;
  const fwd = headingForward(worldHeadingYaw);
  shoot(selected.coreColor, player.x + fwd.x * 2, fwd.z * 2, fwd.x * 95, fwd.z * 95, 24, 1.5);
}

function fireSpecial() {
  if (player.specialCooldown > 0 || player.energy < selected.specialCost) return;
  player.energy -= selected.specialCost;
  player.specialCooldown = selected.specialCooldown;
  player.regenLock = 1.5;
  if (selected.specialType === "barrage") {
    const fwd = headingForward(worldHeadingYaw);
    for (let i = -2; i <= 2; i++) shoot(0xff9f43, player.x + i * 0.7, -2, fwd.x * 100 + i * 4, fwd.z * 100, 30, 1.8);
  } else {
    player.specialTimer = 0.55;
    beam.material.color.setHex(selected.specialType === "flame" ? 0xff6b35 : 0x5ae6ff);
    beam.visible = true;
  }
}

function fireMissiles() {
  if (player.missiles <= 0 || !enemies.length) return;
  player.missiles -= 1;
  player.regenLock = 1.5;
  const fwd = headingForward(worldHeadingYaw);
  shoot(0xe8b34b, player.x, -1, fwd.x * 75, fwd.z * 75, 65, 2.2, enemies[0]);
}

function spawnEnemy() {
  const fwd = headingForward(worldHeadingYaw);
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.4),
    new THREE.MeshStandardMaterial({ color: 0x2c323b, emissive: 0xb92b27, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.35 })
  );
  mesh.position.set((Math.random() - 0.5) * 18 - fwd.x * 120, (Math.random() - 0.5) * 10, -fwd.z * 120);
  scene.add(mesh);
  enemies.push({ mesh, hp: 35 + wave * 6, speed: 18 + wave, radius: 1.8, points: 120 });
}

function updateHud() {
  const hpPct = Math.max(0, (player.hp / selected.maxHp) * 100);
  $("hpFill").style.width = `${hpPct}%`;
  text("hpText", `${Math.ceil(hpPct)}%`);
  $("energyFill").style.width = `${player.energy}%`;
  text("energyText", `${Math.ceil(player.energy)}%`);
  text("waveText", wave);
  text("scoreText", score.toLocaleString());
  text("missileCount", player.missiles);
  text("sectorText", war.getJunctionState().label.split(" ")[0]);
  const ready = player.specialCooldown <= 0 && player.energy >= selected.specialCost;
  text("specialStatus", ready ? "RDY" : `${player.specialCooldown.toFixed(1)}s`);
  $("specialStatus").classList.toggle("ready", ready);
}

function update(dt) {
  if (state === "paused" || state === "gameover") return;

  if (state === "menu") {
    menuTime += dt;
    nyEnv.update(dt, 18);
    war.update(dt, 18, buildings);
    playerGroup.position.set(-4.5, Math.sin(menuTime * 2) * 0.4, -2);
    playerGroup.rotation.set(0.08, menuTime * 0.9, 0);
    camera.position.set(0, 1.5, 9.5);
    camera.lookAt(0, 0.5, -10);
    return;
  }

  const scrollSpeed = keys.has("shift") ? 65 : 34;
  for (const b of buildings) {
    b.position.z += scrollSpeed * dt;
    if (b.position.z > 24) b.position.z = -220;
  }
  nyEnv.update(dt, scrollSpeed);

  turnLockTimer = Math.max(0, turnLockTimer - dt);
  const dx = turnLockTimer > 0 ? 0 : ((keys.has("d") || keys.has("arrowright")) ? 1 : 0) - ((keys.has("a") || keys.has("arrowleft")) ? 1 : 0);
  const dy = ((keys.has("w") || keys.has("arrowup")) ? 1 : 0) - ((keys.has("s") || keys.has("arrowdown")) ? 1 : 0);
  const boosting = keys.has("shift");

  player.regenLock = Math.max(0, player.regenLock - dt);
  if (boosting) player.energy = Math.max(0, player.energy - 18 * dt);
  else if (!mouseDown && player.regenLock <= 0) player.energy = Math.min(100, player.energy + 1.8 * dt);

  const e = player.energy;
  const power = e >= 80 ? 1.0 : e >= 50 ? 0.85 : e >= 25 ? 0.65 : 0.45;
  const sink = e >= 80 ? 0 : e >= 50 ? 0.4 : e >= 25 ? 1.6 : 3.2;

  player.vx = lerp(player.vx, dx * selected.speed * power, Math.min(1, dt * 4.5));
  player.vy = lerp(player.vy, dy * selected.speed * power - sink, Math.min(1, dt * 4.5));
  player.x = clamp(player.x + player.vx * dt, -14, 14);
  player.y = clamp(player.y + player.vy * dt, -9, 13);

  const heatFrac = war.update(dt, scrollSpeed, buildings, { x: player.x, y: player.y, z: 0 });
  if (heatFrac > 0) player.hp = Math.max(selected.maxHp * 0.1, player.hp - selected.maxHp * heatFrac);

  const mapState = war.getMapState();
  if (mapState.lastPenalty > 0) {
    player.hp = Math.max(0, player.hp - selected.maxHp * mapState.lastPenalty);
    burst(playerGroup.position, 0xff6b35, 16);
  }
  worldHeadingYaw = mapState.headingYaw;
  drawMinimap(mapState);

  const banner = ensureJunctionBanner();
  banner.style.display = mapState.junctionActive ? "block" : "none";
  if (mapState.junctionActive) banner.textContent = "◄ TURN LEFT (A / ◄)   |   TURN RIGHT (D / ►) ►";

  player.shotPose = Math.max(0, player.shotPose - dt);
  playerGroup.position.set(player.x, player.y, 0);
  playerGroup.rotation.order = "YXZ";
  playerGroup.rotation.y = worldHeadingYaw + dx * 0.22;
  playerGroup.rotation.x = lerp(playerGroup.rotation.x, -Math.PI * 0.45 + dy * 0.2, Math.min(1, dt * 10));
  playerGroup.rotation.z = lerp(playerGroup.rotation.z, player.vx * 0.025, Math.min(1, dt * 7));

  if (armPivots) {
    armPivots.right.rotation.x = lerp(armPivots.right.rotation.x, player.shotPose > 0 ? -1.1 : 0, Math.min(1, dt * 16));
  }

  const fwd = headingForward(worldHeadingYaw);
  if (view === "3rd") {
    const dist = boosting ? 13.5 : 11.5;
    camera.position.lerp(new THREE.Vector3(player.x * 0.7 - fwd.x * dist, player.y * 0.7 + 2.6, -fwd.z * dist), Math.min(1, dt * 7));
    camera.lookAt(player.x * 0.8 + fwd.x * 40, player.y * 0.8, fwd.z * 40);
  } else {
    camera.position.set(player.x, player.y + 1, -0.5);
    camera.lookAt(player.x + fwd.x * 80, player.y + 1, fwd.z * 80);
  }

  player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  player.specialCooldown = Math.max(0, player.specialCooldown - dt);
  if (mouseDown) firePrimary();

  if (player.specialTimer > 0) {
    player.specialTimer = Math.max(0, player.specialTimer - dt);
    beam.position.set(player.x + fwd.x * 38, player.y, fwd.z * 38);
    beam.rotation.set(Math.PI / 2, 0, -worldHeadingYaw);
    for (const eObj of enemies) eObj.hp -= 140 * dt;
    if (player.specialTimer <= 0) beam.visible = false;
  }

  if (toSpawn > 0) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) { spawnEnemy(); toSpawn--; spawnTimer = 1.1; }
  } else if (!enemies.length) {
    startWave(wave + 1);
    saveGame();
  }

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
    const hit = enemies.find((en) => b.mesh.position.distanceTo(en.mesh.position) < b.radius + en.radius);
    if (hit) { hit.hp -= b.damage; burst(b.mesh.position, selected.coreColor, 5); }
    if (hit || Math.abs(b.mesh.position.z) > 160) { scene.remove(b.mesh); bullets.splice(i, 1); }
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const en = enemies[i];
    if (en.hp <= 0) { score += en.points; saveBest(); burst(en.mesh.position, 0xe8b34b, 12); scene.remove(en.mesh); enemies.splice(i, 1); continue; }
    en.mesh.position.z += en.speed * dt;
    if (en.mesh.position.z > 8) { player.hp -= 12; scene.remove(en.mesh); enemies.splice(i, 1); }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.mesh.position.addScaledVector(p.v, dt);
    p.life -= dt;
    p.mesh.scale.setScalar(Math.max(0.01, p.life * 2));
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
  }

  if (player.hp <= 0 || player.energy <= 0) return gameOver();
  updateHud();
}

function loop(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;
  update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

applySuit();
renderCards();
refreshMenu();
requestAnimationFrame(loop);
