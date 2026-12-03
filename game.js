/* ==========================================================
   1. CONFIGURACIÓN DE PERSONAJES Y RUTAS PNG
   ========================================================== */
const CHARACTERS = [
  {
    id: 'cesar',
    name: 'César',
    role: 'Boxeador Flaco',
    faceImg: 'personajes imagenes/cesar.png',
    skinColor: '#171717',
    outlineColor: '#52525b',
    shortsColor: '#dc2626',
    glovesColor: '#ef4444',
    wrapsColor: '#f8fafc',
    maxHp: 115,
    speed: 3.3,
    damage: 15,
    specialName: 'Ráfaga Callejera',
    stats: { fuerza: 78, velocidad: 88, aguante: 68 }
  }
];

const BOSS_ASSETS = {
  francisco: 'personajes imagenes/francisco.png'
};

/* ==========================================================
   2. MOTOR DE SONIDO PROCEDURAL (WEB AUDIO API)
   ========================================================== */
let audioCtx = null;
let isMuted = false;

function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playTone(freqStart, freqEnd, duration, type = 'sine', vol = 0.14, delay = 0) {
  if (isMuted) return;
  ensureAudio();
  if (!audioCtx) return;

  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

function playNoise(duration, filterFreq, vol = 0.14, filterType = 'bandpass', delay = 0) {
  if (isMuted) return;
  ensureAudio();
  if (!audioCtx) return;

  const t = audioCtx.currentTime + delay;
  const bufferSize = Math.floor(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const src = audioCtx.createBufferSource();
  src.buffer = buffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, t);

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  src.start(t);
  src.stop(t + duration);
}

const SFX = {
  whoosh: () => playNoise(0.08, 900, 0.08, 'bandpass'),
  jump: () => playTone(210, 460, 0.12, 'triangle', 0.1),
  hitLight: () => {
    playTone(170, 65, 0.09, 'square', 0.14);
    playNoise(0.06, 1200, 0.12, 'highpass');
  },
  hitUppercut: () => {
    playTone(230, 52, 0.18, 'sawtooth', 0.18);
    playNoise(0.11, 700, 0.18, 'lowpass');
  },
  special: () => {
    playTone(300, 880, 0.22, 'sawtooth', 0.15);
    playNoise(0.18, 1100, 0.15, 'bandpass', 0.04);
  },
  knifeSlash: () => {
    playNoise(0.07, 3200, 0.14, 'highpass');
    playTone(1200, 420, 0.07, 'sine', 0.09);
  },
  batWhack: () => {
    playTone(140, 42, 0.2, 'triangle', 0.24);
    playNoise(0.1, 450, 0.2, 'lowpass');
  },
  paperThrow: () => {
    playNoise(0.12, 2200, 0.12, 'bandpass');
    playTone(540, 290, 0.09, 'sine', 0.06);
  },
  bossCharge: () => {
    playTone(180, 560, 0.45, 'sawtooth', 0.12);
    playTone(240, 740, 0.45, 'triangle', 0.1, 0.4);
    playTone(320, 920, 0.45, 'sawtooth', 0.12, 0.85);
  },
  bossBlast: () => {
    playTone(260, 48, 0.38, 'sawtooth', 0.22);
    playNoise(0.32, 950, 0.2, 'bandpass');
  },
  playerHurt: () => {
    playTone(190, 80, 0.14, 'sawtooth', 0.18);
    playNoise(0.08, 600, 0.14, 'lowpass');
  },
  enemyKO: () => {
    playTone(320, 95, 0.22, 'square', 0.12);
  },
  zoneClear: () => {
    playTone(440, 440, 0.11, 'triangle', 0.13, 0);
    playTone(554, 554, 0.11, 'triangle', 0.13, 0.1);
    playTone(659, 659, 0.22, 'triangle', 0.15, 0.2);
  },
  victory: () => {
    [523, 659, 784, 1046].forEach((f, i) => {
      playTone(f, f, i === 3 ? 0.4 : 0.14, 'triangle', 0.15, i * 0.12);
    });
  },
  gameOver: () => {
    [330, 294, 247, 196].forEach((f, i) => {
      playTone(f, f * 0.96, 0.22, 'sawtooth', 0.12, i * 0.15);
    });
  }
};

/* ==========================================================
   3. CONFIGURACIÓN DE ZONAS Y ENEMIGOS
   ========================================================== */
const ZONE_STEP = 540;
const ZONES = [
  {
    title: 'ZONA 1: LA ESQUINA',
    lockX: 0,
    spawns: [
      { type: 'malandro', side: 1, delay: 0 },
      { type: 'malandro', side: -1, delay: 20 },
      { type: 'navajero', side: 1, delay: 50 },
      { type: 'malandro', side: 1, delay: 80 }
    ]
  },
  {
    title: 'ZONA 2: EL CALLEJÓN',
    lockX: ZONE_STEP,
    spawns: [
      { type: 'navajero', side: 1, delay: 0 },
      { type: 'bateador', side: 1, delay: 25 },
      { type: 'malandro', side: -1, delay: 45 },
      { type: 'navajero', side: -1, delay: 75 },
      { type: 'bateador', side: 1, delay: 100 }
    ]
  },
  {
    title: 'ZONA 3: MINI JEFE',
    lockX: ZONE_STEP * 2,
    spawns: [
      { type: 'capitan', side: 1, delay: 0 },
      { type: 'malandro', side: -1, delay: 35 },
      { type: 'navajero', side: 1, delay: 75 }
    ]
  },
  {
    title: 'ZONA 4: PROFE FRANCISCO',
    lockX: ZONE_STEP * 3,
    spawns: [
      { type: 'francisco', side: 1, delay: 0 },
      { type: 'malandro', side: -1, delay: 50 }
    ]
  }
];

const ENEMY_TYPES = {
  malandro: {
    name: 'Malandro',
    hp: 62,
    speed: 1.55,
    damage: 14,
    scale: 1,
    color: '#334155',
    accent: '#94a3b8',
    range: 46,
    windup: 18,
    cooldown: 48,
    knockback: 10
  },
  navajero: {
    name: 'Navajero',
    hp: 48,
    speed: 2.35,
    damage: 11,
    scale: 0.96,
    color: '#1e293b',
    accent: '#38bdf8',
    range: 44,
    windup: 11,
    cooldown: 32,
    knockback: 7
  },
  bateador: {
    name: 'Bateador',
    hp: 88,
    speed: 1.15,
    damage: 24,
    scale: 1.08,
    color: '#3f2e26',
    accent: '#f97316',
    range: 62,
    windup: 30,
    cooldown: 64,
    knockback: 22
  },
  capitan: {
    name: 'CAPITÁN BATE',
    hp: 210,
    speed: 1.35,
    damage: 28,
    scale: 1.24,
    color: '#4c1d95',
    accent: '#facc15',
    range: 68,
    windup: 26,
    cooldown: 52,
    knockback: 26,
    isBoss: true
  },
  francisco: {
    name: 'PROFE FRANCISCO',
    hp: 270,
    speed: 1.45,
    damage: 18,
    ultiDamage: 26,
    scale: 1.18,
    color: '#1e293b',
    accent: '#ef4444',
    range: 190,
    windup: 24,
    cooldown: 68,
    knockback: 14,
    isBoss: true,
    isFinalBoss: true
  }
};

/* ==========================================================
   4. ESTADO GLOBAL Y REFERENCIAS
   ========================================================== */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const menuScreen = document.getElementById('menu-screen');
const endScreen = document.getElementById('end-screen');
const hud = document.getElementById('hud');
const bossHud = document.getElementById('boss-hud');
const charGrid = document.getElementById('char-grid');
const spRing = document.getElementById('sp-ring-progress');
const btnS = document.getElementById('btn-s');
const btnMute = document.getElementById('btn-mute');
const RING_CIRC = 2 * Math.PI * 28;

let selectedCharIndex = 0;
const loadedFaces = {};

function preloadImage(key, src, onDone) {
  const img = new Image();
  img.onload = () => { loadedFaces[key] = img; if (onDone) onDone(); };
  img.onerror = () => { loadedFaces[key] = null; };
  img.src = src;
}

CHARACTERS.forEach(c => preloadImage(c.id, c.faceImg, renderMenu));
preloadImage('francisco', BOSS_ASSETS.francisco);

let W = 400;
let H = 440;
let LANE_TOP = 240;
let LANE_BOTTOM = 405;

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  W = rect.width;
  H = rect.height;
  LANE_TOP = H * 0.54;
  LANE_BOTTOM = H - 26;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const input = { x: 0, y: 0 };
const keys = {};

let gameState = 'menu';
let player = null;
let enemies = [];
let pendingSpawns = [];
let projectiles = [];
let particles = [];
let popups = [];

let zoneIndex = 0;
let zoneLocked = true;
let cameraX = 0;
let hitstop = 0;
let shake = 0;
let frameCount = 0;
let nextEnemyId = 1;

/* ==========================================================
   5. MENÚ DE SELECCIÓN Y MUTE
   ========================================================== */
function renderMenu() {
  charGrid.innerHTML = '';
  CHARACTERS.forEach((char, idx) => {
    const card = document.createElement('div');
    card.className = `char-card ${idx === selectedCharIndex ? 'selected' : ''}`;
    const hasImg = !!loadedFaces[char.id];

    card.innerHTML = `
      <div class="char-preview">
        ${hasImg
          ? `<img src="${char.faceImg}" alt="${char.name}">`
          : `<div class="fallback-face">${char.name[0]}</div>`
        }
      </div>
      <div class="char-name">${char.name}</div>
      <div class="char-role">${char.role}</div>
      <div class="stat-row"><span>FUE</span><div class="stat-track"><div class="stat-fill" style="width:${char.stats.fuerza}%"></div></div></div>
      <div class="stat-row"><span>VEL</span><div class="stat-track"><div class="stat-fill" style="width:${char.stats.velocidad}%"></div></div></div>
      <div class="stat-row"><span>VID</span><div class="stat-track"><div class="stat-fill" style="width:${char.stats.aguante}%"></div></div></div>
    `;
    card.onclick = () => {
      selectedCharIndex = idx;
      renderMenu();
    };
    charGrid.appendChild(card);
  });
}
renderMenu();

function toggleMute() {
  isMuted = !isMuted;
  btnMute.textContent = isMuted ? '🔇 OFF' : '🔊 SFX';
}
btnMute.addEventListener('pointerdown', e => {
  e.stopPropagation();
  toggleMute();
});

/* ==========================================================
   6. CREACIÓN DE ENTIDADES Y ZONAS
   ========================================================== */
function createPlayer(cfg) {
  return {
    cfg,
    x: 95,
    y: (LANE_TOP + LANE_BOTTOM) / 2,
    vx: 0,
    z: 0,
    vz: 0,
    facing: 1,
    hp: cfg.maxHp,
    maxHp: cfg.maxHp,
    sp: 0,
    comboStep: 0,
    comboResetTimer: 0,
    bufferedAttack: false,
    attackTimer: 0,
    attackDuration: 0,
    attackType: '',
    hitIds: new Set(),
    specialTick: 0,
    hurtTimer: 0,
    invulnTimer: 0,
    walkPhase: 0
  };
}

function startZone(idx) {
  zoneIndex = idx;
  zoneLocked = true;
  const zCfg = ZONES[idx];
  pendingSpawns = zCfg.spawns.map(s => ({ ...s, timer: s.delay }));
  spawnPopup(cameraX + W / 2, H * 0.3, zCfg.title, '#facc15');
  updateHud();
}

function createEnemy(typeKey, side) {
  const base = ENEMY_TYPES[typeKey];
  const spawnX = side >= 0 ? cameraX + W + 34 : cameraX - 34;
  const spawnY = LANE_TOP + 24 + Math.random() * (LANE_BOTTOM - LANE_TOP - 48);

  return {
    id: nextEnemyId++,
    type: typeKey,
    cfg: base,
    x: spawnX,
    y: spawnY,
    z: 0,
    vz: 0,
    vx: 0,
    facing: side >= 0 ? -1 : 1,
    hp: base.hp,
    maxHp: base.hp,
    state: 'chase',
    stateTimer: 0,
    attackCooldown: 28 + Math.random() * 25,
    ultiCounter: 0,
    walkPhase: Math.random() * 10
  };
}

/* ==========================================================
   7. COMBATE DE CÉSAR (COMBO CON MAGNETISMO Y BUFFER)
   ========================================================== */
function findNearestTargetForAssist() {
  let best = null;
  let bestDist = Infinity;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const dx = e.x - player.x;
    const dy = Math.abs(e.y - player.y);
    if (Math.abs(dx) < 98 && dy < 44 && (dx * player.facing > -28)) {
      const d = Math.abs(dx) + dy * 1.4;
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
  }
  return best;
}

function executeComboSwing() {
  player.comboStep = (player.comboStep % 3) + 1;
  player.comboResetTimer = 44;
  player.hitIds = new Set();

  const target = findNearestTargetForAssist();
  if (target) {
    const dy = target.y - player.y;
    player.y += Math.max(-9, Math.min(9, dy * 0.45));
    if (Math.abs(target.x - player.x) < 22) {
      player.facing = target.x >= player.x ? 1 : -1;
    }
  }

  if (player.comboStep === 1) {
    player.attackType = 'jab';
    player.attackDuration = 12;
    player.attackTimer = 12;
    player.vx = player.facing * 3.6;
  } else if (player.comboStep === 2) {
    player.attackType = 'cross';
    player.attackDuration = 14;
    player.attackTimer = 14;
    player.vx = player.facing * 4.2;
  } else {
    player.attackType = 'uppercut';
    player.attackDuration = 20;
    player.attackTimer = 20;
    player.vx = player.facing * 5.6;
  }

  SFX.whoosh();
}

function triggerAttack() {
  ensureAudio();
  if (gameState !== 'playing' || player.hurtTimer > 0) return;

  if (player.z > 0) {
    if (player.attackTimer === 0) {
      player.attackType = 'air';
      player.attackDuration = 16;
      player.attackTimer = 16;
      player.hitIds = new Set();
      SFX.whoosh();
    }
    return;
  }

  if (player.attackTimer > 0) {
    if (player.attackType !== 'special' && player.attackTimer <= 10) {
      player.bufferedAttack = true;
    }
    return;
  }

  executeComboSwing();
}

function triggerJump() {
  ensureAudio();
  if (gameState !== 'playing' || player.hurtTimer > 0) return;
  if (player.z === 0 && player.attackType !== 'special') {
    player.vz = 10.2;
    SFX.jump();
  }
}

function triggerSpecial() {
  ensureAudio();
  if (gameState !== 'playing' || player.sp < 100 || player.hurtTimer > 0) return;

  player.sp = 0;
  player.attackType = 'special';
  player.attackDuration = 28;
  player.attackTimer = 28;
  player.specialTick = 0;
  player.hitIds = new Set();
  player.invulnTimer = 30;
  player.bufferedAttack = false;
  shake = 10;

  SFX.special();
  spawnPopup(player.x, player.y - 78, player.cfg.specialName.toUpperCase() + '!', '#fbbf24');
  spawnParticles(player.x, player.y - 36, '#f59e0b', 20);
  updateHud();
}

/* ==========================================================
   8. ACTUALIZACIÓN PRINCIPAL (60 FPS)
   ========================================================== */
function update() {
  frameCount++;

  if (hitstop > 0) {
    hitstop--;
    return;
  }

  if (shake > 0) shake *= 0.82;
  if (shake < 0.3) shake = 0;

  if (gameState !== 'playing') return;

  for (let i = pendingSpawns.length - 1; i >= 0; i--) {
    pendingSpawns[i].timer--;
    if (pendingSpawns[i].timer <= 0) {
      enemies.push(createEnemy(pendingSpawns[i].type, pendingSpawns[i].side));
      pendingSpawns.splice(i, 1);
    }
  }

  let ix = input.x;
  let iy = input.y;
  if (keys['ArrowLeft'] || keys['KeyA']) ix = -1;
  if (keys['ArrowRight'] || keys['KeyD']) ix = 1;
  if (keys['ArrowUp'] || keys['KeyW']) iy = -1;
  if (keys['ArrowDown'] || keys['KeyS']) iy = 1;

  if (player.hurtTimer > 0) player.hurtTimer--;
  if (player.invulnTimer > 0) player.invulnTimer--;

  if (player.comboResetTimer > 0) {
    player.comboResetTimer--;
    if (player.comboResetTimer === 0 && player.attackTimer === 0) {
      player.comboStep = 0;
    }
  }

  const canMove = player.hurtTimer === 0 && (player.attackTimer === 0 || player.z > 0);
  if (canMove) {
    const len = Math.hypot(ix, iy);
    if (len > 0.1) {
      const nx = ix / Math.max(1, len);
      const ny = iy / Math.max(1, len);
      player.x += nx * player.cfg.speed;
      player.y += ny * (player.cfg.speed * 0.75);
      if (Math.abs(nx) > 0.15) player.facing = nx > 0 ? 1 : -1;
      player.walkPhase += 0.28;
    }
  }

  player.x += player.vx;
  player.vx *= 0.76;
  if (Math.abs(player.vx) < 0.1) player.vx = 0;

  if (player.attackType === 'special' && player.attackTimer > 6) {
    player.x += player.facing * 4.4;
  }

  if (player.z > 0 || player.vz > 0) {
    player.z += player.vz;
    player.vz -= 0.58;
    if (player.z <= 0) {
      player.z = 0;
      player.vz = 0;
    }
  }

  if (player.attackTimer > 0) {
    player.attackTimer--;

    if (player.attackType === 'special') {
      if (player.attackTimer === 22 || player.attackTimer === 14 || player.attackTimer === 6) {
        player.hitIds = new Set();
        checkPlayerHit(player.attackTimer === 6);
      }
    } else if (player.attackTimer <= player.attackDuration - 2 && player.attackTimer >= 3) {
      checkPlayerHit(false);
    }

    if (player.attackTimer === 0) {
      player.attackType = '';
      if (player.bufferedAttack && player.hurtTimer === 0 && player.z === 0) {
        player.bufferedAttack = false;
        executeComboSwing();
      }
    }
  }

  if (player.sp < 100 && frameCount % 16 === 0) {
    player.sp = Math.min(100, player.sp + 1);
    updateHud();
  }

  if (zoneLocked) {
    const targetCam = ZONES[zoneIndex].lockX;
    cameraX += (targetCam - cameraX) * 0.14;
    const minX = cameraX + 24;
    const maxX = cameraX + W - 24;
    player.x = Math.max(minX, Math.min(maxX, player.x));
  } else {
    const nextLock = ZONES[zoneIndex + 1].lockX;
    const desiredCam = Math.max(cameraX, Math.min(nextLock, player.x - W * 0.38));
    cameraX += (desiredCam - cameraX) * 0.16;
    player.x = Math.max(cameraX + 24, Math.min(nextLock + W - 24, player.x));

    if (cameraX >= nextLock - 6) {
      cameraX = nextLock;
      startZone(zoneIndex + 1);
    }
  }
  player.y = Math.max(LANE_TOP, Math.min(LANE_BOTTOM, player.y));

  enemies.forEach(e => updateEnemy(e));

  for (let i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].hp <= 0) {
      SFX.enemyKO();
      spawnParticles(enemies[i].x, enemies[i].y - 36, '#ef4444', 14);
      enemies.splice(i, 1);
    }
  }

  if (zoneLocked && enemies.length === 0 && pendingSpawns.length === 0) {
    if (zoneIndex === ZONES.length - 1) {
      endGame(true);
    } else {
      zoneLocked = false;
      const heal = 20;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      SFX.zoneClear();
      spawnPopup(player.x, player.y - 78, `+${heal} HP`, '#4ade80');
      updateHud();
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.rot += 0.14;
    p.life--;

    const hitX = p.giant ? 32 : 22;
    const hitY = p.giant ? 24 : 18;
    if (player.invulnTimer === 0 &&
        player.z < (p.giant ? 32 : 24) &&
        Math.abs(p.x - player.x) < hitX &&
        Math.abs(p.y - player.y) < hitY) {
      damagePlayer(p.dmg, p.vx >= 0 ? 1 : -1);
      spawnParticles(p.x, p.y - 35, '#f8fafc', 8);
      projectiles.splice(i, 1);
      continue;
    }

    if (p.life <= 0 || p.x < cameraX - 80 || p.x > cameraX + W + 80) {
      projectiles.splice(i, 1);
    }
  }

  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.25;
    p.life--;
  });
  particles = particles.filter(p => p.life > 0);

  popups.forEach(t => {
    t.y -= 0.9;
    t.life--;
  });
  popups = popups.filter(t => t.life > 0);

  updateBossHud();
}

function updateEnemy(e) {
  if (e.z > 0 || e.vz > 0) {
    e.z += e.vz;
    e.vz -= 0.55;
    if (e.z < 0) { e.z = 0; e.vz = 0; }
  }
  e.x += e.vx;
  e.vx *= 0.8;

  if (e.state === 'hurt') {
    e.stateTimer--;
    if (e.stateTimer <= 0) e.state = 'chase';
    e.x = Math.max(cameraX + 14, Math.min(cameraX + W - 14, e.x));
    return;
  }

  if (e.attackCooldown > 0) e.attackCooldown--;

  const dx = player.x - e.x;
  const dy = player.y - e.y;
  e.facing = dx >= 0 ? 1 : -1;

  if (e.cfg.isFinalBoss) {
    if (e.state === 'ultiCharge') {
      e.stateTimer--;
      if (frameCount % 4 === 0) {
        spawnParticles(e.x + (Math.random() - 0.5) * 34, e.y - 45, '#facc15', 2);
      }
      if (e.stateTimer <= 0) {
        fireFranciscoUltimate(e);
        e.state = 'attack';
        e.stateTimer = 22;
        e.attackCooldown = 95;
      }
      return;
    }

    if (e.state === 'chase') {
      const desiredDist = 155;
      const distX = Math.abs(dx);
      const distY = Math.abs(dy);

      if (distX < 90) {
        e.x -= e.facing * e.cfg.speed * 0.95;
        e.walkPhase += 0.2;
      } else if (distX > desiredDist + 30) {
        e.x += e.facing * e.cfg.speed;
        e.walkPhase += 0.2;
      }

      if (distY > 14) {
        e.y += Math.sign(dy) * e.cfg.speed * 0.85;
        e.walkPhase += 0.16;
      }

      if (e.attackCooldown <= 0 && distY < 32) {
        e.ultiCounter++;
        if (e.ultiCounter >= 3) {
          e.ultiCounter = 0;
          e.state = 'ultiCharge';
          e.stateTimer = 96;
          SFX.bossCharge();
        } else {
          e.state = 'windup';
          e.stateTimer = e.cfg.windup;
        }
      }
    } else if (e.state === 'windup') {
      e.stateTimer--;
      if (e.stateTimer <= 0) {
        fireExamSheet(e);
        e.state = 'attack';
        e.stateTimer = 14;
        e.attackCooldown = e.cfg.cooldown;
      }
    } else if (e.state === 'attack') {
      e.stateTimer--;
      if (e.stateTimer <= 0) e.state = 'chase';
    }

    e.x = Math.max(cameraX + 26, Math.min(cameraX + W - 26, e.x));
    e.y = Math.max(LANE_TOP, Math.min(LANE_BOTTOM, e.y));
    return;
  }

  const distX = Math.abs(dx);
  const distY = Math.abs(dy);

  if (e.state === 'chase') {
    const stopDist = e.cfg.range - 6;
    if (distX > stopDist || distY > 18) {
      const targetX = player.x - e.facing * stopDist;
      const mx = targetX - e.x;
      const my = dy;
      const d = Math.hypot(mx, my) || 1;
      e.x += (mx / d) * e.cfg.speed;
      e.y += (my / d) * (e.cfg.speed * 0.72);
      e.walkPhase += 0.22;
    } else if (e.attackCooldown <= 0) {
      e.state = 'windup';
      e.stateTimer = e.cfg.windup;
    }
  } else if (e.state === 'windup') {
    e.stateTimer--;
    if (e.stateTimer <= 0) {
      e.state = 'attack';
      e.stateTimer = 12;

      if (e.type === 'navajero') SFX.knifeSlash();
      else if (e.type === 'bateador' || e.type === 'capitan') SFX.batWhack();
      else SFX.whoosh();

      if (player.invulnTimer === 0 &&
          Math.abs(player.x - e.x) < e.cfg.range + 10 &&
          Math.abs(player.y - e.y) < 26 &&
          player.z < 28) {
        damagePlayer(e.cfg.damage, e.facing, e.cfg.knockback);
      }
    }
  } else if (e.state === 'attack') {
    e.stateTimer--;
    if (e.stateTimer <= 0) {
      e.state = 'chase';
      e.attackCooldown = e.cfg.cooldown;
    }
  }

  e.y = Math.max(LANE_TOP, Math.min(LANE_BOTTOM, e.y));
}

function fireExamSheet(boss) {
  SFX.paperThrow();
  projectiles.push({
    x: boss.x + boss.facing * 20,
    y: boss.y,
    vx: boss.facing * 4.9,
    vy: 0,
    dmg: boss.cfg.damage,
    giant: false,
    rot: 0,
    life: 140
  });
}

function fireFranciscoUltimate(boss) {
  SFX.bossBlast();
  shake = 12;
  const spreadY = [-1.5, -0.75, 0, 0.75, 1.5];
  spreadY.forEach(vy => {
    projectiles.push({
      x: boss.x + boss.facing * 26,
      y: boss.y,
      vx: boss.facing * 5.6,
      vy,
      dmg: boss.cfg.ultiDamage,
      giant: true,
      rot: 0,
      life: 160
    });
  });
}

function checkPlayerHit(isSpecialFinisher) {
  const isSpecial = player.attackType === 'special';
  const isUppercut = player.attackType === 'uppercut';
  const isHeavy = isUppercut || isSpecialFinisher;

  const reachX = isSpecial ? 102 : (isUppercut ? 76 : 70);
  const behindTol = 26;
  const reachY = isSpecial ? 46 : 38;

  const base = player.cfg.damage;
  const dmg = isSpecial
    ? (isSpecialFinisher ? base * 1.45 : base * 0.85)
    : (isUppercut ? base * 1.55 : base);

  let hitAny = false;
  enemies.forEach(e => {
    if (e.hp <= 0 || player.hitIds.has(e.id)) return;

    const dx = e.x - player.x;
    const inFront = isSpecial
      ? Math.abs(dx) < reachX
      : (dx * player.facing > -behindTol && Math.abs(dx) < reachX);
    const inLane = Math.abs(e.y - player.y) < reachY;

    if (inFront && inLane) {
      player.hitIds.add(e.id);
      hitAny = true;

      const finalDmg = Math.round(dmg);
      e.hp -= finalDmg;

      if (e.state !== 'ultiCharge' || isHeavy) {
        e.state = 'hurt';
        e.stateTimer = isHeavy ? 30 : 24;
      }

      if (isHeavy) {
        e.vx = player.facing * 9.5;
        e.vz = 6.0;
      } else {
        e.vx = player.facing * 1.3;
      }

      if (!isSpecial) {
        player.sp = Math.min(100, player.sp + 11);
      }

      spawnParticles(e.x, e.y - 42, isHeavy ? '#fbbf24' : '#ef4444', isHeavy ? 14 : 7);
      spawnPopup(e.x, e.y - 68, `-${finalDmg}`, isHeavy ? '#fbbf24' : '#ffffff');
    }
  });

  if (hitAny) {
    if (isHeavy) SFX.hitUppercut();
    else SFX.hitLight();
    hitstop = isHeavy ? 4 : 2;
    shake = isHeavy ? 7 : 3;
    updateHud();
  }
}

function damagePlayer(amount, dir, knockback = 12) {
  player.hp = Math.max(0, player.hp - amount);
  player.hurtTimer = 15;
  player.invulnTimer = 28;
  player.attackTimer = 0;
  player.attackType = '';
  player.bufferedAttack = false;
  player.vx = dir * (knockback * 0.45);
  shake = 7;

  SFX.playerHurt();
  spawnParticles(player.x, player.y - 40, '#ef4444', 11);
  spawnPopup(player.x, player.y - 72, `-${amount}`, '#f87171');
  updateHud();

  if (player.hp <= 0) endGame(false);
}

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 7,
      vy: (Math.random() - 0.8) * 6,
      size: 2.5 + Math.random() * 3,
      color,
      life: 16 + Math.random() * 10
    });
  }
}

function spawnPopup(x, y, text, color) {
  popups.push({ x, y, text, color, life: 36 });
}

/* ==========================================================
   9. RENDERIZADO DEL MUNDO, PERSONAJES Y PROYECTILES
   ========================================================== */
function draw() {
  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }

  drawStreetBackground();

  if (gameState !== 'menu' && player) {
    ctx.save();
    ctx.translate(-cameraX, 0);

    const entities = [
      { type: 'player', y: player.y, ref: player },
      ...enemies.map(e => ({ type: 'enemy', y: e.y, ref: e }))
    ].sort((a, b) => a.y - b.y);

    entities.forEach(item => {
      if (item.type === 'player') drawCesar(item.ref);
      else drawEnemy(item.ref);
    });

    projectiles.forEach(drawExamProjectile);

    particles.forEach(p => {
      ctx.globalAlpha = Math.max(0, p.life / 24);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    });
    ctx.globalAlpha = 1;

    popups.forEach(t => {
      ctx.globalAlpha = Math.max(0, t.life / 30);
      ctx.font = '900 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    });
    ctx.globalAlpha = 1;

    ctx.restore();

    if (!zoneLocked) {
      const pulse = 0.55 + Math.sin(frameCount * 0.16) * 0.45;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = 'rgba(18, 20, 26, 0.85)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(W - 126, H * 0.34, 112, 34, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.font = '900 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('AVANZA →', W - 70, H * 0.34 + 22);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawStreetBackground() {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, LANE_TOP);
  skyGrad.addColorStop(0, '#141824');
  skyGrad.addColorStop(1, '#262e40');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, LANE_TOP);

  const parallaxFar = cameraX * 0.35;
  const bSpecs = [
    { w: 72, h: 120 }, { w: 94, h: 150 }, { w: 64, h: 95 },
    { w: 88, h: 132 }, { w: 76, h: 108 }, { w: 98, h: 142 }
  ];
  let bx = -(parallaxFar % 492);
  for (let i = 0; i < 12; i++) {
    const s = bSpecs[i % bSpecs.length];
    ctx.fillStyle = '#1b202d';
    ctx.fillRect(bx, LANE_TOP - s.h, s.w - 5, s.h);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.15)';
    for (let wy = LANE_TOP - s.h + 14; wy < LANE_TOP - 28; wy += 20) {
      ctx.fillRect(bx + 10, wy, 10, 8);
      ctx.fillRect(bx + s.w - 28, wy, 10, 8);
    }
    bx += s.w;
  }

  const wallStart = -(cameraX % 320);
  ctx.fillStyle = '#2d3444';
  ctx.fillRect(0, LANE_TOP - 34, W, 18);

  ctx.font = '900 11px system-ui';
  const tags = ['BRAWL', 'UPT', 'KO', 'PARADIGMAS'];
  for (let wx = wallStart; wx < W + 320; wx += 320) {
    const tagIdx = Math.abs(Math.floor((wx + cameraX) / 320)) % tags.length;
    ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
    ctx.fillText(tags[tagIdx], wx + 40, LANE_TOP - 21);

    ctx.fillStyle = '#475569';
    ctx.fillRect(wx + 210, LANE_TOP - 115, 5, 99);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(wx + 196, LANE_TOP - 117, 20, 5);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.06)';
    ctx.beginPath();
    ctx.moveTo(wx + 198, LANE_TOP - 112);
    ctx.lineTo(wx + 214, LANE_TOP - 112);
    ctx.lineTo(wx + 245, LANE_TOP);
    ctx.lineTo(wx + 165, LANE_TOP);
    ctx.fill();
  }

  ctx.fillStyle = '#4b5563';
  ctx.fillRect(0, LANE_TOP - 16, W, 16);
  ctx.fillStyle = '#374151';
  ctx.fillRect(0, LANE_TOP - 3, W, 4);

  ctx.fillStyle = '#3b4252';
  ctx.fillRect(0, LANE_TOP, W, H - LANE_TOP);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
  const midY = (LANE_TOP + LANE_BOTTOM) / 2;
  const dashOffset = -(cameraX % 76);
  for (let lx = dashOffset; lx < W + 76; lx += 76) {
    ctx.fillRect(lx, midY, 40, 4);
  }
}

function drawCesar(p) {
  const cfg = p.cfg;
  const x = p.x;
  const groundY = p.y;
  const y = groundY - p.z;
  const f = p.facing;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, groundY, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  if (p.hurtTimer > 0 && Math.floor(frameCount / 2) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  if (p.attackType === 'special') {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.beginPath();
    ctx.arc(0, -38, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  const walk = Math.sin(p.walkPhase) * 9;
  const hipY = -26;
  const shoulderY = -52;

  function drawLimb(x1, y1, x2, y2, width = 5.5) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = cfg.outlineColor;
    ctx.lineWidth = width + 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = cfg.skinColor;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const lLegX = p.z > 0 ? -8 * f : -5 + walk;
  const rLegX = p.z > 0 ? 10 * f : 5 - walk;
  drawLimb(-3, hipY, lLegX, -2, 5.2);
  drawLimb(3, hipY, rLegX, -2, 5.2);
  drawLimb(0, hipY, 0, shoulderY, 7);

  ctx.fillStyle = cfg.shortsColor;
  ctx.fillRect(-8, hipY - 4, 16, 11);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-8, hipY - 4, 16, 2.5);

  let backHand = { x: -10 * f, y: shoulderY + 10 };
  let frontHand = { x: 14 * f, y: shoulderY + 6 };

  if (p.attackTimer > 0) {
    if (p.attackType === 'jab') {
      frontHand = { x: 38 * f, y: shoulderY + 2 };
    } else if (p.attackType === 'cross') {
      backHand = { x: 40 * f, y: shoulderY + 4 };
      frontHand = { x: 8 * f, y: shoulderY + 12 };
    } else if (p.attackType === 'uppercut') {
      frontHand = { x: 30 * f, y: shoulderY - 20 };
    } else if (p.attackType === 'special') {
      frontHand = { x: 44 * f, y: shoulderY + Math.sin(frameCount * 1.9) * 14 };
      backHand = { x: 34 * f, y: shoulderY - Math.sin(frameCount * 1.9) * 14 };
    } else if (p.attackType === 'air') {
      frontHand = { x: 32 * f, y: shoulderY + 14 };
    }
  }

  drawLimb(0, shoulderY + 2, backHand.x, backHand.y, 4.8);
  drawBoxingGlove(backHand.x, backHand.y, f, cfg);

  const headY = shoulderY - 16;
  const face = loadedFaces[cfg.id];
  if (face) {
    ctx.save();
    ctx.translate(0, headY);
    if (f === -1) ctx.scale(-1, 1);
    ctx.drawImage(face, -18, -18, 36, 36);
    ctx.restore();
  } else {
    ctx.fillStyle = cfg.skinColor;
    ctx.strokeStyle = cfg.outlineColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, headY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(3 * f, headY - 3, 3, 3);
  }

  drawLimb(0, shoulderY + 2, frontHand.x, frontHand.y, 4.8);
  drawBoxingGlove(frontHand.x, frontHand.y, f, cfg);

  ctx.restore();
}

function drawBoxingGlove(gx, gy, facing, cfg) {
  ctx.fillStyle = cfg.wrapsColor;
  ctx.fillRect(gx - 5 * facing - 2, gy - 3, 5, 6);
  ctx.fillStyle = cfg.glovesColor;
  ctx.beginPath();
  ctx.arc(gx, gy, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.arc(gx - 2, gy - 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawEnemy(e) {
  const x = e.x;
  const groundY = e.y;
  const y = groundY - e.z;
  const f = e.facing;
  const s = e.cfg.scale;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, groundY, 17 * s, 5.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  if (e.state === 'ultiCharge') {
    const pulse = 32 + Math.sin(frameCount * 0.45) * 6;
    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.beginPath();
    ctx.arc(0, -38, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  const walk = Math.sin(e.walkPhase) * 7;
  const hipY = -26;
  const shoulderY = -52;

  ctx.lineCap = 'round';
  ctx.strokeStyle = e.state === 'hurt' ? '#f87171' : e.cfg.color;
  ctx.lineWidth = 6;

  ctx.beginPath();
  ctx.moveTo(-3, hipY); ctx.lineTo(-5 + walk, -2);
  ctx.moveTo(3, hipY);  ctx.lineTo(5 - walk, -2);
  ctx.moveTo(0, hipY);  ctx.lineTo(0, shoulderY);
  ctx.stroke();

  if (e.cfg.isFinalBoss) {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(-7, shoulderY, 14, 24);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-2, shoulderY + 2, 4, 17);
  }

  let handX = 14 * f;
  let handY = shoulderY + 8;
  if (e.state === 'windup' || e.state === 'ultiCharge') {
    handX = -10 * f;
    handY = shoulderY - 12;
  } else if (e.state === 'attack') {
    handX = 34 * f;
    handY = shoulderY + 4;
  }

  ctx.strokeStyle = e.state === 'hurt' ? '#f87171' : e.cfg.color;
  ctx.beginPath();
  ctx.moveTo(0, shoulderY + 4);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  if (e.type === 'navajero') {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(handX + 16 * f, handY - 3);
    ctx.stroke();
  } else if (e.type === 'bateador' || e.type === 'capitan') {
    const isSteel = e.type === 'capitan';
    ctx.strokeStyle = isSteel ? '#cbd5e1' : '#b45309';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    const angleX = e.state === 'windup' ? -16 * f : 26 * f;
    const angleY = e.state === 'windup' ? -24 : 2;
    ctx.lineTo(handX + angleX, handY + angleY);
    ctx.stroke();
  } else if (e.cfg.isFinalBoss) {
    ctx.fillStyle = e.state === 'ultiCharge' ? '#fef08a' : '#ffffff';
    ctx.fillRect(handX - 6, handY - 8, 12, 16);
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 9px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('0', handX, handY + 3);
  }

  const headY = shoulderY - 15;
  if (e.cfg.isFinalBoss && loadedFaces.francisco) {
    ctx.save();
    ctx.translate(0, headY);
    if (f === -1) ctx.scale(-1, 1);
    ctx.drawImage(loadedFaces.francisco, -18, -18, 36, 36);
    ctx.restore();
  } else {
    ctx.fillStyle = e.state === 'windup' ? '#facc15' : (e.cfg.isFinalBoss ? '#fde68a' : e.cfg.color);
    ctx.beginPath();
    ctx.arc(0, headY, 12, 0, Math.PI * 2);
    ctx.fill();

    if (e.cfg.isFinalBoss) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(1 * f, headY - 4, 7 * f, 5);
    } else {
      ctx.fillStyle = e.cfg.accent;
      ctx.fillRect(-12, headY - 6, 24, 4);
    }
  }

  ctx.restore();

  if (e.state === 'ultiCharge') {
    const text = '¡TÚ NO HICISTE ESTE PROGRAMA!';
    ctx.save();
    ctx.font = '900 11px system-ui';
    const tw = ctx.measureText(text).width + 18;
    const bx = Math.max(cameraX + 8, Math.min(cameraX + W - tw - 8, x - tw / 2));
    const by = y - 122;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 26, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.fillText(text, bx + tw / 2, by + 17);
    ctx.restore();
  }

  if (!e.cfg.isBoss) {
    const barW = 34;
    const hpRatio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x - barW / 2, y - 82 * s, barW, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x - barW / 2, y - 82 * s, barW * hpRatio, 5);
  }
}

function drawExamProjectile(p) {
  ctx.save();
  ctx.translate(p.x, p.y - 38);
  ctx.rotate(p.rot);

  const w = p.giant ? 30 : 20;
  const h = p.giant ? 38 : 26;

  if (p.giant) {
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 14;
  }

  ctx.fillStyle = p.giant ? '#fef9c3' : '#f8fafc';
  ctx.strokeStyle = p.giant ? '#dc2626' : '#94a3b8';
  ctx.lineWidth = p.giant ? 2.5 : 1.5;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#dc2626';
  ctx.font = p.giant ? '900 15px system-ui' : '900 11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('0', 0, -1);

  ctx.fillStyle = '#1e293b';
  ctx.font = p.giant ? '800 5.5px system-ui' : '800 4.5px system-ui';
  ctx.fillText('PARADIGMAS', 0, p.giant ? 10 : 7);

  ctx.restore();
}

/* ==========================================================
   10. HUD Y FLUJO DE PARTIDA
   ========================================================== */
function updateHud() {
  if (!player) return;
  document.getElementById('hud-name').textContent = player.cfg.name;
  document.getElementById('hud-hp-text').textContent = `${player.hp}/${player.maxHp}`;
  document.getElementById('bar-hp').style.width = `${(player.hp / player.maxHp) * 100}%`;
  document.getElementById('bar-sp').style.width = `${player.sp}%`;
  document.getElementById('hud-zone-text').textContent = `${zoneIndex + 1} / ${ZONES.length}`;

  const avatar = document.getElementById('hud-avatar');
  if (loadedFaces[player.cfg.id]) {
    avatar.src = player.cfg.faceImg;
    avatar.style.display = 'block';
  } else {
    avatar.style.display = 'none';
  }

  const offset = RING_CIRC - (player.sp / 100) * RING_CIRC;
  spRing.style.strokeDashoffset = offset;
  btnS.classList.toggle('ready', player.sp >= 100);
}

function updateBossHud() {
  const boss = enemies.find(e => e.cfg.isBoss && e.hp > 0);
  if (boss) {
    bossHud.style.display = 'block';
    document.getElementById('boss-name').textContent = boss.cfg.name;
    document.getElementById('boss-hp-text').textContent = `${Math.max(0, boss.hp)} / ${boss.maxHp}`;
    document.getElementById('boss-bar-fill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  } else {
    bossHud.style.display = 'none';
  }
}

function startGame() {
  ensureAudio();
  const cfg = CHARACTERS[selectedCharIndex];
  player = createPlayer(cfg);
  enemies = [];
  pendingSpawns = [];
  projectiles = [];
  particles = [];
  popups = [];
  cameraX = 0;
  gameState = 'playing';

  menuScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.style.display = 'flex';

  startZone(0);
  updateHud();
}

function endGame(victory) {
  gameState = victory ? 'victory' : 'gameover';
  bossHud.style.display = 'none';
  document.getElementById('end-title').textContent = victory ? '¡APROBASTE LA CALLE!' : '¡REPROBADO (KO)!';
  document.getElementById('end-subtitle').textContent = victory
    ? `${player.cfg.name} derrotó al Profe Francisco.`
    : 'Te mandaron a reparación en Paradigmas.';
  endScreen.classList.remove('hidden');

  if (victory) SFX.victory();
  else SFX.gameOver();
}

document.getElementById('btn-start').onclick = startGame;
document.getElementById('btn-retry').onclick = startGame;
document.getElementById('btn-menu').onclick = () => {
  gameState = 'menu';
  endScreen.classList.add('hidden');
  hud.style.display = 'none';
  bossHud.style.display = 'none';
  menuScreen.classList.remove('hidden');
};

/* ==========================================================
   11. CONTROLES MULTITÁCTILES + TECLADO
   ========================================================== */
const dpad = document.getElementById('dpad');
const knob = document.getElementById('dpad-knob');
let dpadTouchId = null;

function updateDpad(clientX, clientY) {
  const rect = dpad.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;

  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);

  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }

  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  input.x = Math.abs(dx) > 8 ? dx / maxR : 0;
  input.y = Math.abs(dy) > 8 ? dy / maxR : 0;
}

function resetDpad() {
  dpadTouchId = null;
  input.x = 0;
  input.y = 0;
  knob.style.transform = 'translate(0px, 0px)';
}

dpad.addEventListener('pointerdown', e => {
  e.preventDefault();
  ensureAudio();
  dpad.setPointerCapture(e.pointerId);
  dpadTouchId = e.pointerId;
  updateDpad(e.clientX, e.clientY);
});

dpad.addEventListener('pointermove', e => {
  if (e.pointerId !== dpadTouchId) return;
  updateDpad(e.clientX, e.clientY);
});

dpad.addEventListener('pointerup', e => { if (e.pointerId === dpadTouchId) resetDpad(); });
dpad.addEventListener('pointercancel', e => { if (e.pointerId === dpadTouchId) resetDpad(); });

function bindButton(id, action) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    el.classList.add('pressed');
    action();
  });
  const release = () => el.classList.remove('pressed');
  el.addEventListener('pointerup', release);
  el.addEventListener('pointerleave', release);
  el.addEventListener('pointercancel', release);
}

bindButton('btn-a', triggerAttack);
bindButton('btn-b', triggerJump);
bindButton('btn-s', triggerSpecial);

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyJ' || e.code === 'Space') triggerAttack();
  if (e.code === 'KeyK') triggerJump();
  if (e.code === 'KeyL') triggerSpecial();
  if (e.code === 'KeyM') toggleMute();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

/* ==========================================================
   12. GAME LOOP
   ========================================================== */
function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
loop();