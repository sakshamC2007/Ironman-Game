import { setupLook, makeIronMan, makeBattleOfNYEnvironment } from "./realism.js";
import { makeRuin, makeWarzone } from "./warzone.js";
import { createVolumetricBeam } from "./volumetric_beam.js";
import { createSpringArmCamera } from "./spring_arm_camera.js";
import { createChitauriEnemy, pickWaveEnemyKind } from "./chitauri.js";
import {
  syncWaveAllies,
  syncHawkeyeBuildingSlots,
  pickClearCapLane,
  createShieldProjectile,
  createHammerStrike,
  getBuildingRoofLedge,
} from "./allies.js";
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
  defaultDistance: 10.6,
  boostDistance: 13.2,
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
const rimLight = new THREE.PointLight(0x5ae6ff, 1.1, 32);
scene.add(rimLight);

const basic = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });
const projectileGeometry = {
  primary: new THREE.SphereGeometry(0.35, 8, 8),
  barrage: new THREE.SphereGeometry(0.45, 8, 8),
  missile: new THREE.ConeGeometry(0.35, 1.4, 8),
  burst: new THREE.SphereGeometry(0.32, 6, 6),
};
const foeBoltGeometries = new Map();
const projectileMaterials = new Map();
function projectileMaterial(color) {
  if (!projectileMaterials.has(color)) projectileMaterials.set(color, basic(color));
  return projectileMaterials.get(color);
}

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
syncHawkeyeBuildingSlots(THREE, buildings);

const playerGroup = makeIronMan(THREE);
const { bodyMat, accentMat, coreMat, armPivots, thrusterPlumes = [] } = playerGroup.userData;
scene.add(playerGroup);
const volBeam = createVolumetricBeam(THREE, scene);
const ring = addMesh(new THREE.TorusGeometry(1, 0.14, 8, 28), basic(0x5ae6ff, { transparent: true, opacity: 0.85 }));
ring.visible = false;

let selected = SUITS[0], state = "menu", view = "3rd";
let lastTime = performance.now(), menuTime = 0, score = 0, wave = 1, toSpawn = 0, spawnTimer = 0, mouseDown = false;
let bullets = [], foeShots = [], enemies = [], particles = [], allies = [], allyShots = [];
let hammerStrike = null, thorTriggeredWave = 0;
const player = {};
const keys = new Set();
const worldHeadingYaw = 0;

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
  coreMat.emissiveIntensity = 2.2;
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
  for (const o of [...bullets, ...foeShots, ...enemies, ...particles, ...allies, ...allyShots]) scene.remove(o.mesh);
  if (hammerStrike?.mesh) scene.remove(hammerStrike.mesh);
  bullets = []; foeShots = []; enemies = []; particles = []; allies = []; allyShots = [];
  hammerStrike = null;
  thorTriggeredWave = 0;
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
  syncWaveAllies(THREE, scene, allies, wave, buildings);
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
  camera.position.set(0, 2.6, 10.6);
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
  clearTimeout(player._crashFallback);
  state = "gameover";
  mouseDown = false;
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
  const geo = projectileGeometry.burst, mat = projectileMaterial(color);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(10);
    particles.push({ mesh: addMesh(geo, mat, pos.x, pos.y, pos.z), v, life: 0.45 });
  }
}

function headingForward(yaw) {
  return new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
}

function shoot(geo, color, x, z, vx, vz, damage, radius, homing) {
  const mesh = addMesh(geo, projectileMaterial(color), x, player.y, z);
  bullets.push({ mesh, vx, vy: 0, vz, damage, radius, homing });
  return mesh;
}

function spawnFoeBolt(x, y, z, vx, vy, vz, damage, color = 0xff4d3b, size = 0.28) {
  if (!foeBoltGeometries.has(size)) foeBoltGeometries.set(size, new THREE.SphereGeometry(size, 6, 6));
  const mesh = addMesh(foeBoltGeometries.get(size), projectileMaterial(color), x, y, z);
  foeShots.push({ mesh, vx, vy, vz, damage, age: 0 });
}

function firePrimary() {
  if (player.fireCooldown > 0 || player.energy <= 0) return;
  player.fireCooldown = selected.fireCooldown;
  player.energy = Math.max(0, player.energy - 4.5);
  player.regenLock = Math.max(player.regenLock || 0, 2.0);
  player.shotPose = 0.28;
  sfx.shot();
  const fwd = headingForward(worldHeadingYaw);
  shoot(projectileGeometry.primary, selected.coreColor, player.x + fwd.x * 2.5, fwd.z * 2.5, fwd.x * 95, fwd.z * 95, 24, 1.5);
}

function fireSpecial() {
  if (player.specialCooldown > 0 || player.energy < selected.specialCost) return;
  player.energy -= selected.specialCost;
  player.specialCooldown = selected.specialCooldown;
  player.regenLock = Math.max(player.regenLock || 0, 2.0);
  sfx.special();
  const type = selected.specialType;
  if (type === "flame" || type === "lance") {
    player.specialTimer = 0.55;
    volBeam.configure(type);
    volBeam.setVisible(true);
  } else if (type === "barrage") {
    const fwd = headingForward(worldHeadingYaw);
    for (let i = -2; i <= 2; i++) shoot(projectileGeometry.barrage, 0xff9f43, player.x + i * 0.7, -2, fwd.x * 100 + i * 4.5, fwd.z * 100, 30, 1.8);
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
  player.regenLock = Math.max(player.regenLock || 0, 2.0);
  sfx.missile();
  const fwd = headingForward(worldHeadingYaw);
  for (let i = 0; i < salvo; i++) {
    const m = shoot(projectileGeometry.missile, 0xe8b34b, player.x + (i ? 1.4 : -1.4), -1, fwd.x * 75, fwd.z * 75, 65, 2.2, enemies[i % enemies.length]);
    m.rotation.set(-Math.PI / 2, worldHeadingYaw, 0);
  }
}

function spawnEnemy() {
  const kind = pickWaveEnemyKind(wave);
  const fwd = headingForward(worldHeadingYaw);
  enemies.push(createChitauriEnemy(THREE, scene, kind, { wave, forward: fwd, buildings, playerY: player.y }));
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
  player.vx = 0; player.vy = 0; mouseDown = false;
  volBeam.setVisible(false); ring.visible = false;
  player.specialTimer = 0; player.empRadius = 0;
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
    if (state === "playing" && player.crashMode) { player.hp = 0; gameOver(); }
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
  if (player.crashTimer <= 0) { player.hp = 0; gameOver(); }
}

function checkBuildingCollisions(prevZMap) {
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
      if (Math.abs(player.y - holeWorldY) <= ud.holeHalfH) { triggerCrash("hole", b); return true; }
    }
    if (player.y < b.position.y + ud.height + 0.8) {
      if (player.invuln <= 0) {
        player.hp -= selected.maxHp * 0.15; player.invuln = 1; sfx.hit(); burst(playerGroup.position, 0xffb347, 10);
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

function updateThrusters(time, activePower) {
  const isShooting = mouseDown || player.specialTimer > 0;
  thrusterPlumes.forEach((plume, idx) => {
    const isHand = idx < 2;
    const flicker = 0.82 + Math.sin(time * 38 + idx * 2.1) * 0.18;
    const baseScale = isHand
      ? (isShooting ? 1.45 : 0.45 + activePower * 0.35)
      : (0.75 + activePower * 0.95);
    const lenScale = baseScale * flicker;
    const radScale = (isHand ? 0.85 : 1.0) * (0.88 + Math.sin(time * 27 + idx) * 0.12);
    plume.scale.set(radScale, lenScale, radScale);
  });
}

function update(dt) {
  if (state === "paused" || state === "gameover") return;

  if (state === "menu") {
    menuTime += dt;
    nyEnv.update(dt, 18, buildings);
    war.update(dt, 18, buildings);
    updateThrusters(menuTime, 0.35);
    playerGroup.position.set(-4.5, Math.sin(menuTime * 2) * 0.4, -2);
    playerGroup.rotation.set(0.08, menuTime * 0.9, 0);
    camera.position.set(0, 1.5, 9.5);
    camera.lookAt(0, 0.5, -10);
    return;
  }

  if (player.crashMode) {
    updateThrusters(performance.now() / 1000, 0);
    nyEnv.update(dt, 0, buildings);
    war.update(dt, 0, buildings, { x: player.x, y: player.y, z: 0 }, { x: 0, y: 0 });
    return updateCrash(dt);
  }
  if (player.energy <= 0 || player.falling) return fall(dt);

  const scrollSpeed = keys.has("shift") ? 50 : 24;
  const prevZMap = new Map();
  const nearbyObstacles = [];
  for (const b of buildings) {
    prevZMap.set(b, b.position.z);
    b.position.z += scrollSpeed * dt;
    if (b.position.z > 24) b.position.z = -215;
    if (b.position.z > -45 && b.position.z < 18) nearbyObstacles.push(b);
  }
  nyEnv.update(dt, scrollSpeed, buildings);

  const held = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  const dx = held("d", "arrowright") - held("a", "arrowleft");
  const dy = held("w", "arrowup") - held("s", "arrowdown");
  const boosting = keys.has("shift");
  const speed = selected.speed * 0.78 * (boosting ? 1.35 : 1);

  player.regenLock = Math.max(0, (player.regenLock || 0) - dt);
  const anyActionHeld = boosting || mouseDown || keys.has("e") || keys.has("q") || player.specialTimer > 0;
  if (boosting) {
    player.energy = Math.max(0, player.energy - 24 * dt);
    player.regenLock = Math.max(player.regenLock, 2.0);
  } else if (!anyActionHeld && player.regenLock <= 0) {
    player.energy = Math.min(100, player.energy + 0.9 * dt);
  }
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

  const heatDamageFrac = war.update(dt, scrollSpeed, buildings, { x: player.x, y: player.y, z: 0 }, { x: player.vx || 0, y: player.vy || 0 });
  if (heatDamageFrac > 0) {
    const floor = Math.min(player.hp, selected.maxHp * 0.1);
    player.hp = Math.max(floor, player.hp - selected.maxHp * heatDamageFrac);
    player.regenLock = Math.max(player.regenLock || 0, 1.0);
    if (Math.random() < 0.08) sfx.hit();
  }

  player.shotPose = Math.max(0, (player.shotPose || 0) - dt);
  const usingCoreEnergy = player.specialTimer > 0 || player.empRadius > 0;
  const targetPitch = usingCoreEnergy ? 0.04 : -Math.PI * 0.46 + dy * 0.22;

  playerGroup.position.set(player.x, player.y, 0);
  playerGroup.rotation.order = "YXZ";
  playerGroup.rotation.y = usingCoreEnergy ? 0 : -dx * 0.25;
  playerGroup.rotation.x = lerp(playerGroup.rotation.x, targetPitch, Math.min(1, dt * 10));
  playerGroup.rotation.z = lerp(playerGroup.rotation.z, -player.vx * 0.025 + fumbleX * 0.04, Math.min(1, dt * 7));

  if (checkBuildingCollisions(prevZMap)) return;

  if (armPivots) {
    const targetEnemy = enemies.find((en) => !en.falling && en.mesh.position.z < 0) || null;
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
  coreMat.emissiveIntensity = Math.random() < flickerChance ? 0.5 : 2.2;
  updateThrusters(t, (boosting ? 1.0 : 0.35) * power);

  const fwd = headingForward(worldHeadingYaw);
  if (view === "3rd") {
    springArm.update({ dt, playerPos: { x: player.x, y: player.y, z: 0 }, forward: fwd, yaw: worldHeadingYaw, boosting, fumbleX, fumbleY, obstacles: nearbyObstacles });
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
    const drainRate = isFlame ? 28 : 22;
    player.energy = Math.max(0, player.energy - drainRate * dt);
    player.regenLock = Math.max(player.regenLock || 0, 2.0);

    const origin = new THREE.Vector3(player.x + fwd.x * 1.6, player.y + (view === "1st" ? 0.55 : 0.1), fwd.z * 1.6);
    volBeam.update({ origin, yaw: worldHeadingYaw, length: isFlame ? 38 : 105, width: isFlame ? 3.2 : 1.35, dt, time: t });
    const range = isFlame ? 38 : 110;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      if (!en?.mesh || en.falling) continue;
      const p = en.mesh.position;
      if (p.z < 0 && p.z > -range && Math.hypot(p.x - player.x, p.y - player.y) < en.radius + 2.4) en.hp -= 160 * dt;
    }
    if (player.specialTimer <= 0 || player.energy <= 0) {
      player.specialTimer = 0;
      volBeam.setVisible(false);
    }
  }
  if (player.empRadius > 0) {
    player.empRadius += 42 * dt;
    ring.scale.set(player.empRadius, player.empRadius, 1);
    if (player.empRadius > 20) { player.empRadius = 0; ring.visible = false; }
  }

  if (wave >= 7 && thorTriggeredWave !== wave && enemies.length > 0 && !hammerStrike) {
    thorTriggeredWave = wave;
    const activeTargets = enemies.filter((en) => en.hp > 0 && !en.falling);
    if (activeTargets.length) {
      hammerStrike = createHammerStrike(THREE, scene, activeTargets);
      sfx.special();
    }
  }

  let thorSuppressAllies = false;
  if (hammerStrike) {
    thorSuppressAllies = true;
    const hs = hammerStrike;
    if (!hs.vanishing) {
      const a = hs.waypoints[hs.hopIndex];
      const b = hs.waypoints[hs.hopIndex + 1];
      if (a && b) {
        hs.hopProgress += dt / hs.hopDuration;
        const tHop = Math.min(1, hs.hopProgress);
        hs.mesh.position.lerpVectors(a, b, tHop);
        hs.mesh.position.y += Math.sin(tHop * Math.PI) * 5.5;
        hs.mesh.rotation.z += dt * 26;
        const target = hs.targets[hs.hopIndex];
        if (tHop >= 0.5 && target && !hs.appliedHits.has(target)) {
          hs.appliedHits.add(target);
          target.hp = 0;
          burst(target.mesh.position, 0x5ae6ff, 14);
          sfx.boom();
        }
        if (tHop >= 1) {
          hs.hopProgress = 0;
          hs.hopIndex++;
          if (hs.hopIndex >= hs.targets.length) hs.vanishing = true;
        }
      } else {
        hs.vanishing = true;
      }
    } else {
      hs.fade -= dt * 2.4;
      hs.mesh.position.y += dt * 55;
      hs.mesh.scale.setScalar(Math.max(0.01, hs.fade));
      if (hs.fade <= 0) {
        scene.remove(hs.mesh);
        hammerStrike = null;
      }
    }
  }

  const carBoxes = war.getCarBoxes?.() || [];

  for (let i = allies.length - 1; i >= 0; i--) {
    const a = allies[i];
    if (a.kind === "hulk") {
      if (a.jumpT >= 1) {
        a.leapCooldown -= dt;
        if (a.leapCooldown <= 0) {
          const candidates = buildings.filter((b) => b.position.z > -115 && b.position.z < 4);
          const nextB = candidates[Math.floor(Math.random() * candidates.length)] || a.anchor;
          if (nextB) {
            const ledge = getBuildingRoofLedge(nextB, 1.0);
            const tallestNearby = buildings.reduce((maxY, b) => {
              if (b.position.z > Math.min(a.mesh.position.z, ledge.z) - 20 && b.position.z < Math.max(a.mesh.position.z, ledge.z) + 20) {
                return Math.max(maxY, b.position.y + (b.userData?.height || 36));
              }
              return maxY;
            }, Math.max(a.mesh.position.y, ledge.y));

            a.fromPos.copy(a.mesh.position);
            a.toPos.set(ledge.x, ledge.y, ledge.z);
            a.peakY = tallestNearby + 14;
            a.jumpT = 0;
            a.leapCooldown = 1.2;
          }
        }
      } else {
        a.jumpT = Math.min(1, a.jumpT + dt * 1.25);
        const arc = 4 * a.jumpT * (1 - a.jumpT);
        a.mesh.position.lerpVectors(a.fromPos, a.toPos, a.jumpT);
        a.mesh.position.y = lerp(a.fromPos.y, a.toPos.y, a.jumpT) + (a.peakY - Math.max(a.fromPos.y, a.toPos.y)) * arc;
        a.mesh.lookAt(a.toPos.x, a.mesh.position.y, a.toPos.z);
        if (a.jumpT >= 1) {
          burst(a.mesh.position, 0x7be06b, 12);
          for (const en of enemies) {
            if (en.hp > 0 && !en.falling && en.mesh.position.distanceTo(a.mesh.position) < 32) en.hp -= 140;
          }
        }
      }
      continue;
    }
    if (thorSuppressAllies) continue;

    if (a.kind === "cap") {
      const capZ = -36;
      const baseY = -17.95;
      a.laneCooldown = Math.max(0, (a.laneCooldown || 0) - dt);
      a.hopTimer = Math.max(0, (a.hopTimer || 0) - dt);

      const touchingNow = carBoxes.some(
        (c) => Math.abs(c.x - a.laneX) < (c.r || 3.1) * 0.82 && Math.abs(c.z - capZ) < 4.5
      );
      const blockedAhead = carBoxes.some(
        (c) => Math.abs(c.x - a.laneX) < (c.r || 3.1) + 0.6 && c.z < capZ + 6 && c.z > capZ - 22
      );

      if (touchingNow && a.hopTimer <= 0) {
        a.hopTimer = 0.42;
      }

      if ((blockedAhead || touchingNow) && a.laneCooldown <= 0) {
        const nextLane = pickClearCapLane(a.laneX, capZ, carBoxes);
        if (nextLane !== a.laneX) {
          a.targetLaneX = nextLane;
          a.laneCooldown = 0.45;
        }
      }

      const target =
        enemies.find((en) => en.hp > 0 && !en.falling && en.role === "building" && en.mesh.position.z < -10) ||
        enemies.find((en) => en.hp > 0 && !en.falling && en.mesh.position.z < -12);
      if (target && !blockedAhead && !touchingNow && a.laneCooldown <= 0) {
        const desired = pickClearCapLane(target.mesh.position.x, capZ, carBoxes);
        const laneClear = !carBoxes.some(
          (c) => Math.abs(c.x - desired) < (c.r || 3.1) + 0.6 && c.z < capZ + 8 && c.z > capZ - 20
        );
        if (laneClear) a.targetLaneX = desired;
      }

      const desiredX = a.targetLaneX ?? a.laneX;
      const prevX = a.laneX;
      a.laneX += (desiredX - a.laneX) * Math.min(1, dt * 9.5);

      const hopArc = a.hopTimer > 0 ? Math.sin((1 - a.hopTimer / 0.42) * Math.PI) * 3.2 : 0;
      a.mesh.position.set(a.laneX, baseY + hopArc, capZ);
      a.mesh.rotation.y = clamp((a.laneX - prevX) * 18, -0.45, 0.45);
      a.mesh.visible = true;

      const legs = a.mesh.userData?.legs;
      if (legs?.length === 2) {
        const swing = a.hopTimer > 0 ? 0.55 : Math.sin(t * 8.5 + a.phase) * 0.45;
        legs[0].rotation.x = swing;
        legs[1].rotation.x = -swing;
      }

      if (!a.shieldActive) {
        a.cooldown -= dt;
        if (target && a.cooldown <= 0) {
          a.shieldActive = true;
          allyShots.push(createShieldProjectile(THREE, scene, a, target.mesh.position));
        }
      }
    }
  }

  if (toSpawn > 0) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) { spawnEnemy(); toSpawn--; spawnTimer = Math.max(0.5, 1.4 - wave * 0.08); }
  } else if (!enemies.length) startWave(wave + 1, true);

  step(allyShots, (s) => {
    s.age += dt;
    s.mesh.rotation.z += dt * 20;

    const returnAnchor = s.owner?.mesh
      ? s.owner.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0))
      : new THREE.Vector3(0, -16, -36);

    if (s.phase === "out") {
      s.mesh.position.addScaledVector(s.dir, s.speed * dt);
      for (const en of enemies) {
        if (en.hp <= 0 || en.falling) continue;
        if (s.mesh.position.distanceTo(en.mesh.position) < s.radius + en.radius) {
          en.hp -= s.damage;
          burst(en.mesh.position, 0xe9ecef, 7);
          if (--s.hitsLeft <= 0) { s.phase = "return"; break; }
        }
      }
      if (s.age > 1.15 || s.mesh.position.z < -130) s.phase = "return";
    } else {
      const toOwner = returnAnchor.clone().sub(s.mesh.position);
      const dist = toOwner.length();
      if (dist < 2.2 || s.age > s.maxAge) {
        if (s.owner) {
          s.owner.shieldActive = false;
          s.owner.cooldown = 2.0;
          if (s.owner.mesh.userData?.handShield) s.owner.mesh.userData.handShield.visible = true;
        }
        return true;
      }
      toOwner.normalize();
      s.mesh.position.addScaledVector(toOwner, s.speed * 1.15 * dt);
    }
    return false;
  });

  step(bullets, (b) => {
    if (b.homing && enemies.includes(b.homing)) {
      const tp = b.homing.mesh.position;
      b.vx = (tp.x - b.mesh.position.x) * 4;
      b.vy = (tp.y - b.mesh.position.y) * 4;
    }
    move(b, dt);
    const target = enemies.find((en) => !en.falling && b.mesh.position.distanceTo(en.mesh.position) < b.radius + en.radius);
    if (target) { target.hp -= b.damage; burst(b.mesh.position, selected.coreColor, 5); }
    return target || b.mesh.position.z < -150;
  });

  step(enemies, (en) => {
    const p = en.mesh.position;
    if (en.falling) {
      en.fallLife -= dt;
      en.vy -= 28 * dt;
      p.y += en.vy * dt;
      p.z += scrollSpeed * 0.45 * dt;
      en.mesh.rotation.z += dt * 7.5;
      return en.fallLife <= 0 || p.y < -26;
    }
    if (en.hp <= 0) {
      score += en.points; sfx.boom(); saveBest(); burst(p, 0xe8b34b, 12);
      if (en.role !== "building") { en.falling = true; en.vy = -5; en.fallLife = 1.0; return false; }
      return true;
    }
    if (en.role === "building" && en.anchorBuilding) {
      p.x = en.anchorBuilding.position.x + en.laneOffsetX;
      p.z = en.anchorBuilding.position.z;
      if (p.z > 24) return true;
      en.chargeTimer += dt;
      const orb = en.mesh.getObjectByName("scepterOrb");
      if (orb) orb.scale.setScalar(1 + (en.chargeTimer / en.chargeDuration) * 1.4);
      if (en.chargeTimer >= en.chargeDuration) {
        en.chargeTimer = 0;
        const dir = new THREE.Vector3(player.x - p.x, player.y - (p.y + 1.8), -p.z).normalize();
        spawnFoeBolt(p.x, p.y + 1.8, p.z, dir.x * 78, dir.y * 78, dir.z * 78, 28, 0xffaa33, 0.34);
      }
      return false;
    }
    p.z += en.speed * dt;
    p.x += Math.sin(t * 2 + en.phase) * 0.06;
    en.mesh.rotation.z = Math.sin(t * 2 + en.phase) * -0.18;
    en.fireTimer -= dt;
    if (en.fireTimer <= 0 && p.z > -100 && p.z < -15) {
      const dir = new THREE.Vector3(player.x - p.x, player.y - p.y, 18).normalize();
      spawnFoeBolt(p.x, p.y, p.z, dir.x * 64, dir.y * 64, Math.max(48, dir.z * 64), en.big ? 16 : 9, 0xff4d3b, 0.28);
      en.fireTimer = en.big ? 1.5 : 2.2;
    }
    if (p.z <= 6) return false;
    if (Math.hypot(p.x - player.x, p.y - player.y) < en.radius + 1.8) {
      player.hp -= 16; player.regenLock = Math.max(player.regenLock || 0, 2.0); sfx.hit();
    }
    return true;
  });

  step(foeShots, (b) => {
    b.age = (b.age || 0) + dt;
    move(b, dt);
    if (player.invuln <= 0 && b.mesh.position.distanceTo(playerGroup.position) < 2.2) {
      player.hp -= b.damage; player.regenLock = Math.max(player.regenLock || 0, 2.0);
      sfx.hit(); player.invuln = 0.35; burst(playerGroup.position, 0xff5c4d, 6); return true;
    }
    return b.age > 3.2 || b.mesh.position.z > camera.position.z + 2;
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
