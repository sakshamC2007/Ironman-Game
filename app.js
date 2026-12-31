import { setupLook, makeIronMan, makeBattleOfNYEnvironment } from "./realism.js";
import { makeRuin, makeWarzone } from "./warzone.js";
import { createVolumetricBeam } from "./volumetric_beam.js";
import { createSpringArmCamera } from "./spring_arm_camera.js";
import { sfx } from "./sfx.js";

const SAVE_KEY = "iron_legion_3d_save_v1", BEST_KEY = "iron_legion_3d_best_v1";
const suit = (id, name, specialName, specialType, desc, bodyColor, accentColor, coreColor, maxHp, speed, fireCooldown, specialCooldown, specialCost) =>
  ({ id, name, specialName, specialType, desc, bodyColor, accentColor, coreColor, maxHp, speed, fireCooldown, specialCooldown, specialCost });
const SUITS = [
  suit("mark1", "Forge", "Flamethrower", "flame", "Heavy prototype armor with a close-range burning flame cone.", 0x7e8287, 0xc97a3d, 0xffb84d, 130, 20, 0.16, 3.2, 25),
  suit("mark7", "Kestrel", "Lance Beam", "lance", "Balanced crimson-and-gold flight suit with a piercing lance beam.", 0xb92b27, 0xe8b34b, 0x5ae6ff, 100, 24, 0.13, 4, 35),
  suit("warmachine", "Bulwark", "Rotary Barrage", "barrage", "Tactical steel frame with a rapid 5-round spread volley.", 0x393e46, 0xadb5bd, 0xff6b35, 120, 22, 0.11, 3, 24),
  suit("stealth", "Nightjar", "EMP Pulse", "emp", "Agile matte armor releasing a shockwave that damages nearby foes.", 0x242c37, 0x5ae6ff, 0x7ef9ff, 90, 27, 0.12, 4.2, 28),
];

const $ = (id) => document.getElementById(id);
const show = (id, on) => { const el = $(id); if (el) el.classList.toggle("hidden", !on); };
const text = (id, value) => { const el = $(id); if (el) el.textContent = value; };
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 600);
const springArm = createSpringArmCamera(THREE, camera, {
  stiffness: 62,
  damping: 13.5,
  minDistance: 4.5,
  defaultDistance: 11.8,
  boostDistance: 13.8,
  clearancePadding: 1.5,
});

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
war.setReflectionContext?.(renderer, camera);
const rimLight = new THREE.PointLight(0x5ae6ff, 1.5, 40);
scene.add(rimLight);

const basic = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });
function addMesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}

const buildings = [];
for (let i = 0; i < 42; i++) {
  const b = makeRuin(THREE, i);
  const side = i % 2 === 0 ? -1 : 1;
  const clearance = 22 + (b.userData.width || 9) * 0.5;
  const laneX = side * (clearance + Math.random() * 14);
  b.position.set(laneX, -18, -28 - Math.random() * 190);
  scene.add(b);
  buildings.push(b);
}

const playerGroup = makeIronMan(THREE);
const { bodyMat, accentMat, coreMat, armPivots } = playerGroup.userData;
scene.add(playerGroup);
const volBeam = createVolumetricBeam(THREE, scene);
const ring = addMesh(new THREE.TorusGeometry(1, 0.14, 8, 28), basic(0x5ae6ff, { transparent: true, opacity: 0.85 }));
ring.visible = false;

let selected = SUITS[0], state = "menu", view = "3rd";
let lastTime = performance.now(), menuTime = 0, score = 0, wave = 1, toSpawn = 0, spawnTimer = 0, mouseDown = false;
let bullets = [], foeShots = [], enemies = [], particles = [];
const player = {};
const keys = new Set();
let turnLockTimer = 0;
let worldHeadingYaw = 0;

function ensureJunctionBanner() {
  let banner = $("junctionPrompt");
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "junctionPrompt";
    banner.style.cssText =
      "position:fixed;top:22%;left:50%;transform:translateX(-50%);padding:10px 22px;" +
      "background:rgba(15,20,25,0.82);border:1px solid #5ae6ff;border-radius:10px;" +
      "color:#fff;font:700 18px system-ui,sans-serif;letter-spacing:0.08em;z-index:50;pointer-events:none;display:none;";
    document.body.appendChild(banner);
  }
  return banner;
}

function ensureMinimap() {
  let c = $("miniMap");
  if (!c) {
    c = document.createElement("canvas");
    c.id = "miniMap";
    c.width = 116;
    c.height = 116;
    c.style.cssText =
      "position:fixed;right:16px;bottom:16px;width:116px;height:116px;border-radius:12px;" +
      "border:1px solid rgba(90,230,255,0.45);box-shadow:0 10px 28px rgba(0,0,0,0.45);" +
      "z-index:45;pointer-events:none;display:none;";
    document.body.appendChild(c);
  }
  return c;
}

function drawMinimap(mapState) {
  const c = ensureMinimap();
  if (state !== "playing" || !mapState) {
    c.style.display = "none";
    return;
  }
  c.style.display = "block";
  const g = c.getContext("2d");
  const w = c.width, h = c.height, cx = w / 2, cy = h / 2;
  g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(12, 18, 24, 0.84)";
  g.fillRect(0, 0, w, h);

  const pct = clamp((mapState.distance || 0) / Math.max(1, mapState.interval || 420), 0, 1);
  g.fillStyle = "rgba(90,230,255,0.2)";
  g.fillRect(8, h - 10, (w - 16) * pct, 4);

  g.strokeStyle = mapState.junctionActive ? "#5ae6ff" : "rgba(232, 179, 75, 0.6)";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx, h - 18);
  g.lineTo(cx, 20);
  if (mapState.junctionActive) {
    g.moveTo(18, cy - 10);
    g.lineTo(w - 18, cy - 10);
  }
  g.stroke();

  g.fillStyle = "#dce8f0";
  g.font = "700 9px system-ui,sans-serif";
  g.textAlign = "center";
  g.fillText(mapState.label || "NYC", cx, 13);

  const yawDiff = mapState.targetYaw - mapState.headingYaw;
  g.save();
  g.translate(cx, cy + 8);
  g.rotate(clamp(yawDiff, -Math.PI / 2, Math.PI / 2));
  g.fillStyle = mapState.tint ? `#${mapState.tint.toString(16).padStart(6, "0")}` : "#ff6b35";
  g.beginPath();
  g.moveTo(0, -12);
  g.lineTo(9, 10);
  g.lineTo(0, 5);
  g.lineTo(-9, 10);
  g.closePath();
  g.fill();
  g.restore();
}

const store = (fn) => { try { return fn(); } catch { return null; } };
const best = () => store(() => +localStorage.getItem(BEST_KEY)) || 0;
const load = () => store(() => JSON.parse(localStorage.getItem(SAVE_KEY)));
const saveBest = () => { if (score > best()) store(() => localStorage.setItem(BEST_KEY, score)); };
function save() {
  if (player.hp <= 0 || player.falling || player.crashMode) return;
  saveBest();
  store(() => localStorage.setItem(SAVE_KEY, JSON.stringify({ suitId: selected.id, wave, score, hp: Math.max(10, Math.round(player.hp)), missiles: player.missiles })));
}

function applySuit() {
  bodyMat.color.setHex(selected.bodyColor);
  accentMat.color.setHex(selected.accentColor);
  coreMat.color.setHex(selected.coreColor);
  coreMat.emissive.setHex(selected.coreColor);
  coreMat.emissiveIntensity = 2.5;
  rimLight.color.setHex(selected.coreColor);
  text("hudSuitName", selected.name.toUpperCase());
  text("hudSpecialName", selected.specialName.toUpperCase());
  text("menuSpecialLabel", selected.specialName);
}

function renderCards() {
  $("suitGrid").replaceChildren(...SUITS.map((s) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "suit-card" + (s === selected ? " selected" : "");
    const hex = (c) => "#" + c.toString(16).padStart(6, "0");
    card.innerHTML = `<div class="suit-swatch" style="background:linear-gradient(90deg,${hex(s.bodyColor)},${hex(s.accentColor)})"></div><div class="suit-name">${s.name}</div><div class="suit-special">${s.specialName}</div><div class="suit-desc">${s.desc}</div>`;
    card.onclick = () => { selected = s; applySuit(); renderCards(); };
    return card;
  }));
}

function setView(mode) {
  view = mode;
  text("viewText", mode.toUpperCase());
  playerGroup.visible = state === "menu" || mode === "3rd";
  show("fpvOverlay", state !== "menu" && mode === "1st");
}
const toggleView = () => setView(view === "3rd" ? "1st" : "3rd");

function refreshMenu() {
  const saved = load();
  show("continueBtn", saved);
  if (saved) text("continueBtn", `CONTINUE (WAVE ${saved.wave})`);
  text("startBtn", saved ? "NEW GAME" : "LAUNCH");
  $("startBtn").className = saved ? "btn-secondary" : "btn-primary";
  show("highScoreBanner", best() > 0);
  text("highScoreBanner", `PERSONAL BEST: ${best().toLocaleString()}`);
}

function clearCombat() {
  for (const o of [...bullets, ...foeShots, ...enemies, ...particles]) scene.remove(o.mesh);
  bullets = []; foeShots = []; enemies = []; particles = [];
  player.specialTimer = 0;
  player.empRadius = 0;
  volBeam.setVisible(false);
  ring.visible = false;
}

function startWave(n, autoSave) {
  wave = n;
  toSpawn = 5 + n * 3;
  spawnTimer = 0.5;
  player.missiles = Math.min(8, player.missiles + 2);
  if (autoSave) save();
}

function resetArmPivots() {
  if (!armPivots) return;
  for (const p of Object.values(armPivots)) p.rotation.set(0, 0, 0);
}

function begin(saved) {
  clearTimeout(player._crashFallback);
  if (saved) selected = SUITS.find((s) => s.id === saved.suitId) || selected;
  else store(() => localStorage.removeItem(SAVE_KEY));
  clearCombat();
  applySuit();
  score = saved?.score || 0;
  turnLockTimer = 0;
  worldHeadingYaw = 0;
  playerGroup.scale.setScalar(1);
  Object.assign(player, {
    x: 0, y: 0, vx: 0, vy: 0, falling: false, crashMode: null, crashReason: "", crashTimer: 0, crashTarget: null,
    energy: 100, regenLock: 0, shotPose: 0,
    hp: saved ? clamp(saved.hp, 20, selected.maxHp) : selected.maxHp,
    missiles: saved ? clamp(saved.missiles, 2, 8) : 6,
    missileRegen: 0, fireCooldown: 0, specialCooldown: 0, specialTimer: 0, empRadius: 0, invuln: 0,
  });
  startWave(saved?.wave || 1, !saved);
  state = "playing";
  ["startScreen", "pauseScreen", "gameOverScreen"].forEach((id) => show(id, false));
  show("hud", true);
  playerGroup.position.set(0, 0, 0);
  playerGroup.rotation.set(-Math.PI * 0.46, 0, 0);
  resetArmPivots();
  setView(view);
  camera.position.set(0, 2.6, 11.8);
  springArm.reset(camera.position, playerGroup.position);
  updateHud();
}

function togglePause() {
  if (state === "playing") { state = "paused"; mouseDown = false; save(); }
  else if (state === "paused") state = "playing";
  show("pauseScreen", state === "paused");
}

function toMenu() {
  clearTimeout(player._crashFallback);
  if (state === "paused") save();
  state = "menu";
  mouseDown = false;
  turnLockTimer = 0;
  const banner = $("junctionPrompt");
  if (banner) banner.style.display = "none";
  const mapCanvas = $("miniMap");
  if (mapCanvas) mapCanvas.style.display = "none";
  player.crashMode = null;
  playerGroup.scale.setScalar(1);
  clearCombat();
  applySuit();
  resetArmPivots();
  ["hud", "pauseScreen", "gameOverScreen"].forEach((id) => show(id, false));
  show("startScreen", true);
  setView(view);
  renderCards();
  refreshMenu();
  camera.position.set(0, 1.5, 9.5);
  springArm.reset(camera.position, new THREE.Vector3(0, 0.5, -10));
}

function gameOver() {
  console.log("Game over, health:", player.hp, new Error().stack);
  clearTimeout(player._crashFallback);
  state = "gameover";
  mouseDown = false;
  turnLockTimer = 0;
  const banner = $("junctionPrompt");
  if (banner) banner.style.display = "none";
  const mapCanvas = $("miniMap");
  if (mapCanvas) mapCanvas.style.display = "none";
  player.crashMode = null;
  player.specialTimer = 0;
  player.empRadius = 0;
  volBeam.setVisible(false);
  ring.visible = false;
  saveBest();
  store(() => localStorage.removeItem(SAVE_KEY));
  show("hud", false);
  show("fpvOverlay", false);
  show("gameOverScreen", true);
  text("finalScore", score.toLocaleString());
  text("finalBest", best().toLocaleString());
  text("finalWave", wave);
  if (player.crashReason) text("crashReason", player.crashReason);
}

$("continueBtn").onclick = () => begin(load());
$("startBtn").onclick = $("restartBtn").onclick = () => begin();
$("resumeBtn").onclick = togglePause;
$("toggleViewPauseBtn").onclick = toggleView;
$("quitToMenuBtn").onclick = $("backToArmoryBtn").onclick = toMenu;

addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k.startsWith("arrow") || k === " ") e.preventDefault();
  keys.add(k);
  if (state !== "playing" && state !== "paused") return;
  if (k === "p") togglePause();
  if (k === "v") toggleView();
  if (state !== "playing" || player.falling || player.crashMode) return;
  if (k === "e") fireSpecial();
  if (k === "q") fireMissiles();
  if (war.getJunctionState?.().active && turnLockTimer <= 0) {
    if (k === "a" || k === "arrowleft") {
      war.turn("left");
      turnLockTimer = 0.45;
      sfx.special();
    } else if (k === "d" || k === "arrowright") {
      war.turn("right");
      turnLockTimer = 0.45;
      sfx.special();
    }
  }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => { keys.clear(); mouseDown = false; });
renderer.domElement.addEventListener("mousedown", (e) => {
  if (state !== "playing" || player.falling || player.crashMode) return;
  if (e.button === 0) mouseDown = true;
  if (e.button === 2) fireSpecial();
});
addEventListener("mouseup", (e) => { if (e.button === 0) mouseDown = false; });
renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

function burst(pos, color, count) {
  const geo = new THREE.SphereGeometry(0.32, 6, 6), mat = basic(color);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(10);
    particles.push({ mesh: addMesh(geo, mat, pos.x, pos.y, pos.z), v, life: 0.45 });
  }
}

function headingForward(yaw) {
  return new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
}

function shoot(geo, color, x, z, vx, vz, damage, radius, homing) {
  const mesh = addMesh(geo, basic(color), x, player.y, z);
  bullets.push({ mesh, vx, vy: 0, vz, damage, radius, homing });
  return mesh;
}

function firePrimary() {
  if (player.fireCooldown > 0 || player.energy <= 0) return;
  player.fireCooldown = selected.fireCooldown;
  player.energy = Math.max(0, player.energy - 2);
  player.regenLock = Math.max(player.regenLock || 0, 1.5);
  player.shotPose = 0.28;
  sfx.shot();
  const fwd = headingForward(worldHeadingYaw);
  shoot(new THREE.SphereGeometry(0.35, 8, 8), selected.coreColor, player.x + fwd.x * 2.5, fwd.z * 2.5, fwd.x * 95, fwd.z * 95, 24, 1.5);
}

function fireSpecial() {
  if (player.specialCooldown > 0 || player.energy < selected.specialCost) return;
  player.energy -= selected.specialCost;
  player.specialCooldown = selected.specialCooldown;
  player.regenLock = Math.max(player.regenLock || 0, 1.5);
  sfx.special();
  const type = selected.specialType;
  if (type === "flame" || type === "lance") {
    player.specialTimer = 0.55;
    volBeam.configure(type);
    volBeam.setVisible(true);
  } else if (type === "barrage") {
    const fwd = headingForward(worldHeadingYaw);
    for (let i = -2; i <= 2; i++) shoot(new THREE.SphereGeometry(0.45, 8, 8), 0xff9f43, player.x + i * 0.7, -2, fwd.x * 100 + i * 4.5, fwd.z * 100, 30, 1.8);
  } else {
    player.empRadius = 1.5;
    ring.position.set(player.x, player.y, 0);
    ring.rotation.y = worldHeadingYaw;
    ring.visible = true;
    for (const e of enemies) {
      const p = e.mesh.position;
      if (Math.hypot(p.x - player.x, p.y - player.y) < 18 && p.z > -60) { e.hp -= 60; burst(p, 0x5ae6ff, 6); }
    }
  }
}

function fireMissiles() {
  if (player.missiles <= 0 || !enemies.length) return;
  const salvo = Math.min(2, player.missiles);
  player.missiles -= salvo;
  player.regenLock = Math.max(player.regenLock || 0, 1.5);
  sfx.missile();
  const fwd = headingForward(worldHeadingYaw);
  for (let i = 0; i < salvo; i++) {
    const m = shoot(new THREE.ConeGeometry(0.35, 1.4, 8), 0xe8b34b, player.x + (i ? 1.4 : -1.4), -1, fwd.x * 75, fwd.z * 75, 65, 2.2, enemies[i % enemies.length]);
    m.rotation.set(-Math.PI / 2, worldHeadingYaw, 0);
  }
}

function spawnEnemy() {
  const roll = Math.random();
  const type = wave >= 3 && roll > 0.85 ? "gunship" : wave >= 2 && roll > 0.65 ? "interceptor" : "drone";
  const big = type === "gunship", fast = type === "interceptor";
  const geo = big ? new THREE.BoxGeometry(3.2, 2, 2.6) : fast ? new THREE.ConeGeometry(1.3, 2.8, 6) : new THREE.OctahedronGeometry(1.3);
  const mat = new THREE.MeshStandardMaterial({ color: big ? 0x2a1414 : 0x2c323b, emissive: 0xb92b27, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.35 });
  const fwd = headingForward(worldHeadingYaw);
  const spawnX = (Math.random() - 0.5) * 20 - fwd.x * 120;
  const spawnZ = -fwd.z * 120;
  const mesh = addMesh(geo, mat, spawnX, (Math.random() - 0.5) * 12, spawnZ);
  if (fast) mesh.rotation.x = Math.PI / 2;
  enemies.push({ mesh, big, hp: big ? 110 + wave * 15 : 35 + wave * 6, speed: fast ? 30 + wave * 1.5 : 18 + wave,
    radius: big ? 2.6 : 1.7, fireTimer: 1.5 + Math.random() * 1.5, points: big ? 350 : fast ? 180 : 100 });
}

function updateHud() {
  const hp = Math.max(0, (player.hp / selected.maxHp) * 100);
  $("hpFill").style.width = `${hp}%`;
  text("hpText", `${Math.ceil(hp)}%`);
  $("energyFill").style.width = `${player.energy}%`;
  text("energyText", `${Math.ceil(player.energy)}%`);
  text("waveText", wave);
  text("scoreText", score.toLocaleString());
  text("missileCount", player.missiles);
  const ready = player.specialCooldown <= 0 && player.energy >= selected.specialCost;
  text("specialStatus", ready ? "RDY" : player.specialCooldown > 0 ? `${player.specialCooldown.toFixed(1)}s` : "LOW");
  $("specialStatus").classList.toggle("ready", ready);
  const j = war.getJunctionState?.();
  if (j?.label) text("sectorText", j.label);
}

function step(list, fn) {
  for (let i = list.length - 1; i >= 0; i--) {
    if (fn(list[i])) { scene.remove(list[i].mesh); list.splice(i, 1); }
  }
}
function move(o, dt) {
  o.mesh.position.x += o.vx * dt;
  o.mesh.position.y += o.vy * dt;
  o.mesh.position.z += o.vz * dt;
}

function triggerCrash(mode, b) {
  if (player.crashMode || state === "gameover") return;
  player.crashMode = mode;
  player.crashReason = mode === "hole" ? "SWALLOWED BY BUILDING BREACH" : "SOLID TOWER IMPACT";
  player.crashTimer = mode === "hole" ? 0.5 : 0.25;
  player.vx = 0;
  player.vy = 0;
  mouseDown = false;
  volBeam.setVisible(false);
  ring.visible = false;
  player.specialTimer = 0;
  player.empRadius = 0;
  coreMat.emissiveIntensity = 0.2;
  sfx.boom();
  burst(playerGroup.position, mode === "hole" ? 0xff8c3b : 0xffb347, 20);
  player.crashTarget = {
    x: b.position.x,
    y: b.userData.hasHole ? b.position.y + b.userData.holeCenterY : player.y,
    z: b.position.z + b.userData.depth * 0.45,
  };
  clearTimeout(player._crashFallback);
  player._crashFallback = setTimeout(() => {
    if (state === "playing" && player.crashMode) {
      player.hp = 0;
      gameOver();
    }
  }, 1200);
}

function updateCrash(dt) {
  player.crashTimer -= dt;
  playerGroup.visible = true;
  show("fpvOverlay", false);

  if (player.crashMode === "hole") {
    const t = player.crashTarget;
    player.x = lerp(player.x, t.x, Math.min(1, dt * 12));
    player.y = lerp(player.y, t.y, Math.min(1, dt * 12));
    playerGroup.position.set(player.x, player.y, lerp(playerGroup.position.z, t.z, Math.min(1, dt * 10)));
    playerGroup.rotation.z += 10 * dt;
    playerGroup.scale.setScalar(Math.max(0.05, playerGroup.scale.x - dt * 2.1));
  } else {
    playerGroup.rotation.x = lerp(playerGroup.rotation.x, -1.35, Math.min(1, dt * 20));
    camera.position.x += (Math.random() - 0.5) * 0.7;
    camera.position.y += (Math.random() - 0.5) * 0.7;
  }

  if (player.crashTimer <= 0) {
    player.hp = 0;
    gameOver();
  }
}

function checkBuildingCollisions(prevZMap) {
  const mapState = war.getMapState?.();
  if ((mapState?.turnBlend || 0) > 0.35) return false;
  for (const b of buildings) {
    const ud = b.userData;
    const prevZ = prevZMap.get(b) ?? b.position.z;
    const currZ = b.position.z;
    const halfW = ud.width * 0.5 + 1.1;
    const halfD = ud.depth * 0.5 + 1.4;
    const crossedPlayerPlane = (prevZ <= halfD && currZ >= -halfD) || Math.abs(currZ) <= halfD;
    if (!crossedPlayerPlane) continue;
    if (Math.abs(b.position.x - player.x) > halfW) continue;

    if (ud.hasHole) {
      const holeWorldY = b.position.y + ud.holeCenterY;
      if (Math.abs(player.y - holeWorldY) <= ud.holeHalfH) {
        triggerCrash("hole", b);
        return true;
      }
    }
    if (player.y < b.position.y + ud.height + 0.8) {
      if (player.invuln <= 0) {
        player.hp -= selected.maxHp * 0.15;
        player.invuln = 1;
        sfx.hit();
        burst(playerGroup.position, 0xffb347, 10);
      }
      player.x = b.position.x - Math.sign(b.position.x) * (halfW + 0.3);
      player.vx = 0;
    }
  }
  return false;
}

function fall(dt) {
  player.falling = true;
  player.crashReason = "CORE DEPLETED — FLIGHT FAILURE";
  mouseDown = false;
  player.vy -= 25 * dt;
  player.y += player.vy * dt;
  coreMat.emissiveIntensity = 0;
  resetArmPivots();
  playerGroup.visible = true;
  show("fpvOverlay", false);
  playerGroup.position.set(player.x, player.y, 0);
  playerGroup.rotation.x += 2 * dt;
  playerGroup.rotation.z += 1.5 * dt;
  camera.position.set(player.x * 0.7, player.y + 4, 12);
  camera.lookAt(playerGroup.position);
  springArm.reset(camera.position, playerGroup.position);
  updateHud();
  if (player.y < -16) gameOver();
}

function update(dt) {
  if (state === "paused" || state === "gameover") return;

  if (state === "menu") {
    menuTime += dt;
    nyEnv.update(dt, 18, buildings);
    war.update(dt, 18, buildings);
    playerGroup.position.set(-4.5, Math.sin(menuTime * 2) * 0.4, -2);
    playerGroup.rotation.set(0.08, menuTime * 0.9, 0);
    camera.position.set(0, 1.5, 9.5);
    camera.lookAt(0, 0.5, -10);
    return;
  }

  if (player.crashMode) {
    nyEnv.update(dt, 0, buildings);
    war.update(dt, 0, buildings, { x: player.x, y: player.y, z: 0 }, { x: 0, y: 0 });
    return updateCrash(dt);
  }
  if (player.energy <= 0 || player.falling) return fall(dt);

  const scrollSpeed = keys.has("shift") ? 65 : 34;
  const prevZMap = new Map();
  const nearbyObstacles = [];
  for (const b of buildings) {
    prevZMap.set(b, b.position.z);
    b.position.z += scrollSpeed * dt;
    if (b.position.z > 24) b.position.z = -215;
    if (b.position.z > -45 && b.position.z < 18) nearbyObstacles.push(b);
  }
  nyEnv.update(dt, scrollSpeed, buildings);

  turnLockTimer = Math.max(0, turnLockTimer - dt);
  const held = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  const dx = turnLockTimer > 0 ? 0 : held("d", "arrowright") - held("a", "arrowleft");
  const dy = held("w", "arrowup") - held("s", "arrowdown");
  const boosting = keys.has("shift");
  const speed = selected.speed * (boosting ? 1.45 : 1);

  player.regenLock = Math.max(0, (player.regenLock || 0) - dt);
  const anyActionHeld = boosting || mouseDown || keys.has("e") || keys.has("q");
  if (boosting) player.energy = Math.max(0, player.energy - 18 * dt);
  else if (!anyActionHeld && player.regenLock <= 0) player.energy = Math.min(100, player.energy + 1.8 * dt);
  player.energy = Number.isFinite(player.energy) ? clamp(player.energy, 0, 100) : 0;

  const e = player.energy;
  let power, turnRate, fumbleAmp, sinkRate, flickerChance;
  if (e >= 80) { power = 1.0; turnRate = 4.2; fumbleAmp = 0.0; sinkRate = 0.0; flickerChance = 0.0; }
  else if (e >= 50) { power = 0.85; turnRate = 2.9; fumbleAmp = 0.65; sinkRate = 0.4; flickerChance = 0.02; }
  else if (e >= 25) { power = 0.65; turnRate = 1.8; fumbleAmp = 2.1; sinkRate = 1.6; flickerChance = 0.12; }
  else { power = 0.45; turnRate = 1.1; fumbleAmp = 4.2; sinkRate = 3.2; flickerChance = 0.28; }

  const t = performance.now() / 1000;
  player.vx = lerp(player.vx || 0, dx * speed * power, Math.min(1, dt * turnRate));
  player.vy = lerp(player.vy || 0, dy * speed * power - sinkRate, Math.min(1, dt * turnRate));

  const fumbleY = (Math.sin(t * 7.5) * 0.65 + Math.sin(t * 17.3) * 0.35) * fumbleAmp;
  const fumbleX = Math.sin(t * 5.2) * fumbleAmp * 0.4;

  player.x = clamp(player.x + (player.vx + fumbleX) * dt, -16, 16);
  player.y = clamp(player.y + (player.vy + fumbleY) * dt, -10, 14);

  const heatDamageFrac = war.update(
    dt,
    scrollSpeed,
    buildings,
    { x: player.x, y: player.y, z: 0 },
    { x: player.vx || 0, y: player.vy || 0 }
  );
  if (heatDamageFrac > 0) {
    const floor = Math.min(player.hp, selected.maxHp * 0.1);
    player.hp = Math.max(floor, player.hp - selected.maxHp * heatDamageFrac);
    player.regenLock = Math.max(player.regenLock || 0, 1.0);
    if (Math.random() < 0.08) sfx.hit();
  }

  const mapState = war.getMapState?.();
  worldHeadingYaw = mapState?.headingYaw ?? worldHeadingYaw;
  drawMinimap(mapState);

  const banner = ensureJunctionBanner();
  if (mapState?.junctionActive) {
    banner.textContent = "◄ TURN LEFT (A / ◄)   |   TURN RIGHT (D / ►) ►";
    banner.style.display = "block";
  } else {
    banner.style.display = "none";
  }

  player.shotPose = Math.max(0, (player.shotPose || 0) - dt);
  const usingCoreEnergy = player.specialTimer > 0 || player.empRadius > 0;
  const targetPitch = usingCoreEnergy ? 0.04 : -Math.PI * 0.46 + dy * 0.22;

  playerGroup.position.set(player.x, player.y, 0);
  playerGroup.rotation.order = "YXZ";
  playerGroup.rotation.y = worldHeadingYaw + (usingCoreEnergy ? 0 : -dx * 0.25);
  playerGroup.rotation.x = lerp(playerGroup.rotation.x, targetPitch, Math.min(1, dt * 10));
  playerGroup.rotation.z = lerp(playerGroup.rotation.z, -player.vx * 0.025 + fumbleX * 0.04, Math.min(1, dt * 7));

  if (checkBuildingCollisions(prevZMap)) return;

  if (armPivots) {
    const targetEnemy = enemies.find((en) => en.mesh.position.z < 0) || null;
    let aimPitch = -Math.PI * 0.48, aimYaw = 0;
    if (targetEnemy) {
      const tp = targetEnemy.mesh.position;
      const dxE = tp.x - player.x, dyE = tp.y - player.y, dzE = Math.max(1, Math.abs(tp.z));
      aimPitch = -Math.atan2(dzE, Math.hypot(dxE, dyE));
      aimYaw = clamp(Math.atan2(dxE, dzE), -0.6, 0.6);
    }
    const raiseMix = player.shotPose > 0 ? 1 : 0;
    armPivots.right.rotation.x = lerp(armPivots.right.rotation.x, raiseMix ? aimPitch : 0, Math.min(1, dt * 16));
    armPivots.right.rotation.y = lerp(armPivots.right.rotation.y, raiseMix ? aimYaw : 0, Math.min(1, dt * 16));
    armPivots.left.rotation.x = lerp(armPivots.left.rotation.x, usingCoreEnergy ? -0.35 : 0, Math.min(1, dt * 10));
  }

  rimLight.position.set(player.x, player.y + 2, 3);
  coreMat.emissiveIntensity = Math.random() < flickerChance ? 0.5 : 2.5;

  const fwd = headingForward(worldHeadingYaw);
  if (view === "3rd") {
    springArm.update({
      dt,
      playerPos: { x: player.x, y: player.y, z: 0 },
      forward: fwd,
      yaw: worldHeadingYaw,
      boosting,
      fumbleX,
      fumbleY,
      obstacles: nearbyObstacles,
    });
  } else {
    camera.position.set(player.x, player.y + 1, -0.5);
    camera.lookAt(player.x + fwd.x * 80, player.y + 1, fwd.z * 80);
  }

  for (const k of ["fireCooldown", "specialCooldown", "invuln"]) player[k] = Math.max(0, player[k] - dt);
  player.missileRegen += dt;
  if (player.missileRegen >= 8 && player.missiles < 8) { player.missiles++; player.missileRegen = 0; }
  if (mouseDown) firePrimary();

  if (player.specialTimer > 0) {
    player.specialTimer = Math.max(0, player.specialTimer - dt);
    const isFlame = selected.specialType === "flame";
    const origin = new THREE.Vector3(
      player.x + fwd.x * 1.6,
      player.y + (view === "1st" ? 0.55 : 0.1),
      fwd.z * 1.6
    );
    volBeam.update({
      origin,
      yaw: worldHeadingYaw,
      length: isFlame ? 38 : 105,
      width: isFlame ? 3.2 : 1.35,
      dt,
      time: performance.now() / 1000,
    });
    const range = isFlame ? 38 : 110;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (!e?.mesh) continue;
      const p = e.mesh.position;
      if (p.z < 0 && p.z > -range && Math.hypot(p.x - player.x, p.y - player.y) < e.radius + 2.4) e.hp -= 160 * dt;
    }
    if (player.specialTimer <= 0) volBeam.setVisible(false);
  }
  if (player.empRadius > 0) {
    player.empRadius += 42 * dt;
    ring.scale.set(player.empRadius, player.empRadius, 1);
    if (player.empRadius > 20) { player.empRadius = 0; ring.visible = false; }
  }

  if (toSpawn > 0) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) { spawnEnemy(); toSpawn--; spawnTimer = Math.max(0.5, 1.4 - wave * 0.08); }
  } else if (!enemies.length) startWave(wave + 1, true);

  step(bullets, (b) => {
    if (b.homing && enemies.includes(b.homing)) {
      const t = b.homing.mesh.position;
      b.vx = (t.x - b.mesh.position.x) * 4;
      b.vy = (t.y - b.mesh.position.y) * 4;
    }
    move(b, dt);
    const target = enemies.find((e) => b.mesh.position.distanceTo(e.mesh.position) < b.radius + e.radius);
    if (target) { target.hp -= b.damage; burst(b.mesh.position, selected.coreColor, 5); }
    return target || b.mesh.position.z < -150;
  });

  step(enemies, (e) => {
    const p = e.mesh.position;
    if (e.hp <= 0) { score += e.points; sfx.boom(); saveBest(); burst(p, 0xe8b34b, 12); return true; }
    p.z += e.speed * dt;
    e.mesh.rotation.y += dt * 1.5;
    e.fireTimer -= dt;
    if (e.fireTimer <= 0 && p.z > -100 && p.z < -15) {
      const mesh = addMesh(new THREE.SphereGeometry(0.45, 6, 6), basic(0xff5c4d), p.x, p.y, p.z);
      foeShots.push({ mesh, vx: (player.x - p.x) * 0.65, vy: (player.y - p.y) * 0.65, vz: 55, damage: e.big ? 16 : 9 });
      e.fireTimer = e.big ? 1.5 : 2.2;
    }
    if (p.z <= 6) return false;
    if (Math.hypot(p.x - player.x, p.y - player.y) < e.radius + 1.8) {
      player.hp -= 16; player.regenLock = Math.max(player.regenLock || 0, 2.0); sfx.hit();
    }
    return true;
  });

  step(foeShots, (b) => {
    move(b, dt);
    if (player.invuln <= 0 && b.mesh.position.distanceTo(playerGroup.position) < 2) {
      player.hp -= b.damage; player.regenLock = Math.max(player.regenLock || 0, 2.0);
      sfx.hit(); player.invuln = 0.35; burst(playerGroup.position, 0xff5c4d, 6); return true;
    }
    return b.mesh.position.z > 8;
  });

  step(particles, (p) => {
    p.mesh.position.addScaledVector(p.v, dt);
    p.life -= dt;
    p.mesh.scale.setScalar(Math.max(0.01, p.life * 2));
    return p.life <= 0;
  });

  if (player.hp <= 0) return gameOver();
  updateHud();
}

function loop(now) {
  const rawDt = (now - lastTime) / 1000;
  const dt = Number.isFinite(rawDt) ? clamp(rawDt, 0, 0.05) : 0.016;
  lastTime = now;
  try { update(dt); } catch (err) { console.error("Update error:", err); }
  const safeHpRatio = selected && selected.maxHp > 0 ? clamp((player.hp || 0) / selected.maxHp, 0, 1) : 0;
  try { sfx.tick(state === "playing" && !player.falling && !player.crashMode, keys.has("shift"), safeHpRatio); } catch {}
  try { renderer.render(scene, camera); } catch (err) { console.error("Render error:", err); }
  requestAnimationFrame(loop);
}

applySuit();
renderCards();
refreshMenu();
requestAnimationFrame(loop);
