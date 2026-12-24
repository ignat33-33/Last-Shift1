/* ============================================================
   ПОСЛЕДНЯЯ СМЕНА — игровая логика
   ============================================================ */
'use strict';

const $ = (sel) => document.querySelector(sel);
const el = {
  hud: $('#hud'),
  start: $('#startScreen'),
  startBtn: $('#startBtn'),
  continueBtn: $('#continueBtn'),
  noteScreen: $('#noteScreen'),
  noteKicker: $('#noteKicker'),
  noteTitle: $('#noteTitle'),
  noteBody: $('#noteBody'),
  noteClose: $('#noteClose'),
  keypadScreen: $('#keypadScreen'),
  keypadGrid: $('#keypadGrid'),
  keypadDisplay: $('#keypadDisplay'),
  keypadError: $('#keypadError'),
  keypadClose: $('#keypadClose'),
  keypadState: $('#keypadState'),
  pause: $('#pauseScreen'),
  resumeBtn: $('#resumeBtn'),
  pauseRestart: $('#pauseRestart'),
  death: $('#deathScreen'),
  retryBtn: $('#retryBtn'),
  deathText: $('#deathText'),
  win: $('#winScreen'),
  winText: $('#winText'),
  winRestart: $('#winRestart'),
  prompt: $('#prompt'),
  subtitle: $('#subtitle'),
  hint: $('#hint'),
  damage: $('#damage'),
  fade: $('#fade'),
  objList: $('#objList'),
  objectivesPanel: $('#objectivesPanel'),
  objToggle: $('#objToggle'),
  objCompactGoal: $('#objCompactGoal'),
  codeBox: $('#codeBox'),
  codeDigits: $('#codeDigits'),
  goalBox: $('#goalBox'),
  goalArrow: $('#goalArrow'),
  goalName: $('#goalName'),
  goalDist: $('#goalDist'),
  roomBanner: $('#roomBanner'),
  roomBannerText: $('#roomBannerText'),
  batteryBar: $('#batteryBar'),
  staminaBar: $('#staminaBar'),
  fuseCount: $('#fuseCount'),
  livesCount: $('#livesCount'),
  lampCount: $('#lampCount'),
  sneakCount: $('#sneakCount'),
  retryBtnText: $('#retryBtnText'),
  deathHint: $('#deathHint'),
  deathKicker: $('#deathKicker'),
  deathTitle: $('#deathTitle')
};

const CODE = '741';

const WHISPERS = [
  '…не оборачивайся…',
  '…дядя сторож…',
  '…мы тебя видим…',
  '…здесь так холодно…',
  '…останься с нами…',
  '…зачем ты включил свет…'
];

const PATROL_POINTS = [
  [25, 6], [10, 6], [40, 6], [10, 13], [31, 13],
  [11, 24], [41, 24], [25, 31], [25, 35], [15, 31], [36, 31], [24, 18.5],
  [3, 6], [48, 6], [3, 14], [49, 14], [19, 25], [31, 25]
];

const game = {
  state: 'menu',
  time: 0,
  lives: 3,
  gameOver: false,
  storySeen: {},
  flags: {
    power: false,
    doorOpen: false,
    monsterAwake: false,
    firstFuse: false,
    firstChase: false,
    firstNote: false,
    codeAnnounced: false
  },
  timers: [],
  subs: [],
  subCur: null,
  explored: new Uint8Array(MAPW * MAPH),
  exploreTimer: 0,
  hudTimer: 0,
  miniTimer: 0,
  danger: 0,
  flashFlicker: 1,
  flicker: 0,
  deathTimer: 0,
  winTimer: 0,
  heartTimer: 0,
  whisperTimer: 30,
  ambTimer: 20,
  hintTimer: 24,
  notesRead: 0,
  nearest: null,
  promptHtml: '',
  keypadInput: '',
  keypadErrorT: 0,
  shake: 0,
  goalTarget: null,
  goalName: '',
  currentRoom: '',
  roomBannerTimer: 0,
  storyBannerTimer: 0
};

const player = {
  x: (25.5) * TS,
  y: (36.5) * TS,
  r: 10,
  ang: -Math.PI / 2,
  battery: 100,
  flashOn: true,
  flashWasOn: true,
  stamina: 100,
  sprinting: false,
  moving: false,
  stepDist: 0,
  stepPhase: 0,
  staminaDelay: 0,
  fusesFound: 0,
  hidden: false,
  hideId: -1,
  hideSaw: false,
  code: [null, null, null],
  hasStunner: false,
  stunCharges: 0,
  stunCooldown: 0,
  hasLamp: false,
  lampOn: false,
  hasSneakers: false,
  moveVX: 0,
  moveVY: 0,
  graceTimer: 0
};

const monster = {
  x: 25.5 * TS,
  y: 6.5 * TS,
  ang: Math.PI / 2,
  state: 'dormant',
  path: [],
  pathI: 0,
  repath: 0,
  target: null,
  lastSeen: null,
  lastHeard: -99,
  sightLost: 0,
  investTimer: 0,
  searchTimer: 0,
  searchPoint: null,
  searchRepath: 0,
  idleTimer: 0,
  huntTimer: 10,
  speedMul: 1,
  stunTimer: 0,
  stunFlash: 0,
  stepPhase: 0,
  stepSoundPhase: 0,
  moving: false
};

const keys = {};

/* ============================ СТАРТ / СБРОС ============================ */
function resetGame() {
  game.time = 0;
  game.state = 'playing';
  game.lives = 3;
  game.gameOver = false;
  game.storySeen = {};
  game.flags = {
    power: false, doorOpen: false, monsterAwake: false,
    firstFuse: false, firstChase: false, firstNote: false, codeAnnounced: false
  };
  game.timers = [];
  game.subs = [];
  game.subCur = null;
  game.explored = new Uint8Array(MAPW * MAPH);
  game.exploreTimer = 0;
  game.hudTimer = 0;
  game.miniTimer = 0;
  game.danger = 0;
  game.flashFlicker = 1;
  game.flicker = 0;
  game.deathTimer = 0;
  game.winTimer = 0;
  game.heartTimer = 0;
  game.whisperTimer = 30;
  game.ambTimer = 20;
  game.hintTimer = 24;
  game.notesRead = 0;
  game.nearest = null;
  game.promptHtml = '';
  game.keypadInput = '';
  game.shake = 0;
  game.goalTarget = null;
  game.goalName = '';
  game.currentRoom = '';
  game.roomBannerTimer = 0;
  game.storyBannerTimer = 0;
  el.roomBanner.classList.remove('show');

  player.x = 25.5 * TS;
  player.y = 36.5 * TS;
  player.ang = -Math.PI / 2;
  player.battery = 100;
  player.flashOn = true;
  player.flashWasOn = true;
  player.stamina = 100;
  player.sprinting = false;
  player.moving = false;
  player.stepDist = 0;
  player.stepPhase = 0;
  player.staminaDelay = 0;
  player.fusesFound = 0;
  player.hidden = false;
  player.hideId = -1;
  player.hideSaw = false;
  player.code = [null, null, null];
  player.hasStunner = false;
  player.stunCharges = 0;
  player.stunCooldown = 0;
  player.hasLamp = false;
  player.lampOn = false;
  player.hasSneakers = false;
  player.moveVX = 0;
  player.moveVY = 0;
  player.graceTimer = 0;

  monster.x = 25.5 * TS;
  monster.y = 6.5 * TS;
  monster.ang = Math.PI / 2;
  monster.state = 'dormant';
  monster.path = [];
  monster.pathI = 0;
  monster.repath = 0;
  monster.target = null;
  monster.lastSeen = null;
  monster.lastHeard = -99;
  monster.sightLost = 0;
  monster.investTimer = 0;
  monster.searchTimer = 0;
  monster.searchPoint = null;
  monster.searchRepath = 0;
  monster.idleTimer = 0;
  monster.huntTimer = rnd(7, 11);
  monster.stepSoundPhase = 0;
  monster.speedMul = 1;
  monster.stunTimer = 0;
  monster.stunFlash = 0;
  monster.stepPhase = 0;
  monster.moving = false;

  for (const o of objects) {
    o.taken = false;
    o.read = false;
    o.hiddenPlayer = false;
  }
  for (const l of lamps) l.on = false;

  if (el.deathKicker) el.deathKicker.textContent = 'ОНО НАШЛО ТЕБЯ';
  if (el.deathTitle) el.deathTitle.textContent = 'ТИШИНА';
  if (el.deathText) el.deathText.textContent = 'Последнее, что ты слышишь — собственное дыхание. Оно стихает. Где-то далеко, в молельной, снова начинают петь дети.';
  if (el.retryBtnText) el.retryBtnText.textContent = 'ПОПРОБОВАТЬ СНОВА';
  if (el.deathHint) el.deathHint.textContent = 'прогресс сохранится, но фонарь сядет';
  el.death.classList.remove('gameover');

  cam.x = player.x;
  cam.y = player.y;
  cam.z = baseZoom;
  cam.shake = 0;

  exitLockerSilent();
  updateObjectives();
  updateBars();
  setPrompt('');
  drawMinimap();
  el.hint.style.opacity = '1';
  el.hint.style.transition = 'opacity 1.5s';
}

function startGame(opts) {
  const cont = opts && opts.continue;
  Sound.init();
  for (const k in keys) keys[k] = false;
  resetGame();
  const loaded = cont ? loadProgress() : false;
  if (!cont) clearProgress();
  game.state = 'playing';
  el.start.classList.add('hidden');
  el.hud.classList.remove('hidden');
  el.death.classList.add('hidden');
  el.win.classList.add('hidden');
  el.pause.classList.add('hidden');
  el.noteScreen.classList.add('hidden');
  el.keypadScreen.classList.add('hidden');
  el.fade.classList.remove('show', 'white');
  if (window.Sound && Sound.setTension) Sound.setTension(0);

  updateBars();
  updateObjectives();
  drawMinimap();

  if (loaded && cont) {
    showRoomBanner(roomNameAt(player.x, player.y), true);
    say('Ты вернулся. Всё осталось на своих местах.', 3.8);
    if (game.flags.monsterAwake && !game.flags.power) {
      after(4, () => say('Оно всё ещё где-то здесь. Двигайся тихо.', 3.8));
    } else if (game.flags.power && !game.flags.doorOpen) {
      after(4, () => say('Свет горит. Осталось узнать код и открыть дверь.', 4));
    } else if (game.flags.doorOpen) {
      after(4, () => say('Дверь открыта. Уходи, пока оно не очнулось.', 3.8));
    }
  } else {
    storyMoment('start', 'ГЛАВА I · ПОСЛЕДНЯЯ СМЕНА',
      'У тебя три жизни. Третья смерть в этом здании — и ты останешься здесь вместо сторожа.');
    say('Дверь за спиной захлопнулась. Ключ остался внутри.', 4.2);
    after(4.6, () => say('Санаторий «Сосновый бор». Связи нет, свет погас.', 4));
    after(9.2, () => say('Смотри на список задач слева и следуй за стрелкой.', 4.5));
    after(14.2, () => say('Первый шаг — найди три предохранителя и включи питание в щитовой.', 5));
  }
}

/* ============================ СУБТИТРЫ / ТАЙМЕРЫ ============================ */
function say(text, dur) {
  game.subs.push({ text, dur: dur || 4 });
  if (game.subs.length > 4) game.subs.shift();
  if (!game.subCur) showNextSub();
}

function showNextSub() {
  const n = game.subs.shift();
  if (!n) {
    game.subCur = null;
    el.subtitle.classList.remove('show');
    return;
  }
  game.subCur = { text: n.text, t: n.dur };
  el.subtitle.textContent = n.text;
  el.subtitle.classList.add('show');
}

function clearSubs() {
  game.subs = [];
  game.subCur = null;
  el.subtitle.classList.remove('show');
}

function updateSubs(dt) {
  if (!game.subCur) {
    if (game.subs.length) showNextSub();
    return;
  }
  game.subCur.t -= dt;
  if (game.subCur.t <= 0) {
    game.subCur = null;
    if (game.subs.length) showNextSub();
    else el.subtitle.classList.remove('show');
  }
}

function after(sec, fn) {
  game.timers.push({ t: sec, fn });
}

function updateTimers(dt) {
  for (let i = game.timers.length - 1; i >= 0; i--) {
    const timer = game.timers[i];
    timer.t -= dt;
    if (timer.t <= 0) {
      game.timers.splice(i, 1);
      try { timer.fn(); } catch (e) { console.warn(e); }
    }
  }
}

/* сюжетные вставки — показываем один раз за прохождение */
function storyMoment(id, title, text) {
  if (!game.storySeen) game.storySeen = {};
  if (game.storySeen[id]) return;
  game.storySeen[id] = true;
  game.storyBannerTimer = 3.4;
  showRoomBanner(title, true);
  say(text, 5.4);
}

/* ============================ ИГРОК ============================ */
function circleHitsWall(x, y, r) {
  const x0 = Math.floor((x - r) / TS);
  const x1 = Math.floor((x + r) / TS);
  const y0 = Math.floor((y - r) / TS);
  const y1 = Math.floor((y + r) / TS);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!solidTile(tx, ty)) continue;
      const cx = clamp(x, tx * TS, tx * TS + TS);
      const cy = clamp(y, ty * TS, ty * TS + TS);
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy < r * r) return true;
    }
  }
  return false;
}

function updatePlayer(dt) {
  if (player.graceTimer > 0) player.graceTimer = Math.max(0, player.graceTimer - dt);
  if (player.hidden) {
    player.moving = false;
    player.sprinting = false;
    player.stamina = Math.min(100, player.stamina + 26 * dt);
    return;
  }

  let ix = 0, iy = 0;
  if (keys['KeyW'] || keys['ArrowUp']) iy -= 1;
  if (keys['KeyS'] || keys['ArrowDown']) iy += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) ix += 1;
  const len = Math.hypot(ix, iy);
  if (len > 0) { ix /= len; iy /= len; }

  const wantSprint = (keys['ShiftLeft'] || keys['ShiftRight']) && len > 0 && player.stamina > 2;
  player.sprinting = wantSprint;
  player.moving = len > 0;

  const shoeBoost = player.hasSneakers ? 1.32 : 1;
  const speed = (wantSprint ? 166 : 96) * shoeBoost;
  player.moveVX = ix;
  player.moveVY = iy;
  if (len > 0) {
    const nx = player.x + ix * speed * dt;
    if (!circleHitsWall(nx, player.y, player.r)) player.x = nx;
    const ny = player.y + iy * speed * dt;
    if (!circleHitsWall(player.x, ny, player.r)) player.y = ny;
    player.ang = approachAngle(player.ang, Math.atan2(iy, ix), dt * 10);
  }

  if (wantSprint) {
    player.stamina = Math.max(0, player.stamina - 20 * dt);
    player.staminaDelay = 0.75;
  } else {
    player.staminaDelay = Math.max(0, player.staminaDelay - dt);
    if (player.staminaDelay <= 0) {
      player.stamina = Math.min(100, player.stamina + 14 * dt);
    }
  }

  let drain = 0;
  if (player.flashOn) drain += 0.42;
  if (player.lampOn) drain += 0.32;
  if (drain > 0 && player.battery > 0) {
    player.battery = Math.max(0, player.battery - drain * dt);
    if (player.battery === 0) {
      const wasFlash = player.flashOn, wasLamp = player.lampOn;
      player.flashOn = false;
      player.lampOn = false;
      say(wasFlash && wasLamp ? 'Свет погас — и фонарь, и лампа.' : (wasFlash || wasLamp ? 'Свет погас. Теперь только глаза.' : 'Батарейки кончились.'), 3.5);
      Sound.beep(180);
      updateBars();
    }
  }
  if (player.stunCooldown > 0) player.stunCooldown = Math.max(0, player.stunCooldown - dt);
  game.flashFlicker = player.battery < 20
    ? (0.5 + Math.random() * 0.5)
    : (0.94 + Math.sin(uiTime * 6) * 0.04);

  if (player.moving) {
    player.stepDist += speed * dt;
    player.stepPhase += dt * (wantSprint ? 2.3 : 1.4);
    const stepLen = wantSprint ? 34 : 44;
    if (player.stepDist > stepLen) {
      player.stepDist = 0;
      Sound.footstep(wantSprint);
    }
  } else {
    player.stepPhase += dt * 0.8;
  }
}

/* ============================ СУЩЕСТВО ============================ */
function setMonsterPath(wx, wy) {
  const path = findPath(
    Math.floor(monster.x / TS), Math.floor(monster.y / TS),
    clamp(Math.floor(wx / TS), 0, MAPW - 1), clamp(Math.floor(wy / TS), 0, MAPH - 1)
  );
  monster.path = path;
  monster.pathI = 0;
}

function moveMonster(dt, speed) {
  if (!monster.path.length) return false;
  let wp = monster.path[monster.pathI];
  if (!wp) { monster.path = []; return true; }
  const tx = wp.x * TS + TS / 2;
  const ty = wp.y * TS + TS / 2;
  const d = dist(monster.x, monster.y, tx, ty);
  if (d < 5) {
    monster.pathI++;
    if (monster.pathI >= monster.path.length) {
      monster.path = [];
      monster.pathI = 0;
      return true;
    }
    wp = monster.path[monster.pathI];
  }
  const a = Math.atan2(ty - monster.y, tx - monster.x);
  const step = Math.min(d, speed * dt);
  monster.x += Math.cos(a) * step;
  monster.y += Math.sin(a) * step;
  monster.ang = approachAngle(monster.ang, a, dt * 7);
  monster.stepPhase += step / 15;
  monster.moving = step > 0.1;
  return false;
}

function monsterCanSee() {
  if (player.hidden || player.graceTimer > 0) return false;
  const d = dist(monster.x, monster.y, player.x, player.y);
  const range = 300 + (player.flashOn ? 85 : 0) + (player.lampOn ? 65 : 0) + (monster.state === 'chase' ? 60 : 0);
  if (d > range) return false;
  if (wallBetween(monster.x, monster.y, player.x, player.y)) return false;
  const a = Math.atan2(player.y - monster.y, player.x - monster.x);
  const diff = Math.abs(angDiff(monster.ang, a));
  // близко спереди/сбоку видит, но прямо "сквозь затылок" на дистанции — нет
  return diff < 1.3 || d < 90;
}

function choosePatrolPoint() {
  // патрулирует преимущественно рядом с игроком, но не навязчиво
  let best = null;
  let bestScore = -1e9;
  for (let i = 0; i < 14; i++) {
    const p = pick(PATROL_POINTS);
    const wx = (p[0] + 0.5) * TS, wy = (p[1] + 0.5) * TS;
    if (solidTile(Math.floor(wx / TS), Math.floor(wy / TS))) continue;
    const dm = dist(monster.x, monster.y, wx, wy);
    if (dm < 170) continue;
    const dp = dist(player.x, player.y, wx, wy);
    const score = 240 - Math.abs(dp - 460) * 0.28 + (wallBetween(player.x, player.y, wx, wy) ? 70 : 0) + rnd(0, 45);
    if (score > bestScore) { bestScore = score; best = p; }
  }
  if (!best) best = pick(PATROL_POINTS);
  monster.target = { x: (best[0] + 0.5) * TS, y: (best[1] + 0.5) * TS };
  setMonsterPath(monster.target.x, monster.target.y);
  monster.idleTimer = 0;
}

function pickSearchPoint() {
  const base = monster.searchPoint || monster.lastSeen || { x: monster.x, y: monster.y };
  for (let i = 0; i < 20; i++) {
    const tx = Math.floor(base.x / TS) + rndi(-5, 5);
    const ty = Math.floor(base.y / TS) + rndi(-5, 5);
    if (solidTile(tx, ty)) continue;
    const wx = (tx + 0.5) * TS, wy = (ty + 0.5) * TS;
    if (dist(monster.x, monster.y, wx, wy) < 45) continue;
    monster.target = { x: wx, y: wy };
    setMonsterPath(wx, wy);
    return;
  }
  choosePatrolPoint();
}

function alertMonster(wx, wy) {
  if (game.state !== 'playing' || player.graceTimer > 0) return;
  if (monster.state === 'dormant' || monster.state === 'chase') return;
  monster.state = 'investigate';
  monster.target = { x: wx, y: wy };
  monster.investTimer = 10;
  monster.huntTimer = rnd(9, 14);
  setMonsterPath(wx, wy);
}

/* периодически выходить на след игрока, чтобы встречи были не случайными */
function huntPlayer() {
  const px = Math.floor(player.x / TS), py = Math.floor(player.y / TS);
  let best = null, bestScore = -1e9;
  for (let i = 0; i < 24; i++) {
    const tx = px + rndi(-6, 6), ty = py + rndi(-6, 6);
    if (tx < 1 || ty < 1 || tx >= MAPW - 1 || ty >= MAPH - 1) continue;
    if (solidTile(tx, ty)) continue;
    const wx = (tx + 0.5) * TS, wy = (ty + 0.5) * TS;
    const dp = dist(player.x, player.y, wx, wy);
    if (dp < 170 || dp > 340) continue;
    const score = (wallBetween(player.x, player.y, wx, wy) ? 60 : 0) - Math.abs(dp - 250) * 0.2 + rnd(0, 25);
    if (score > bestScore) { bestScore = score; best = { x: wx, y: wy }; }
  }
  if (!best) best = { x: player.x, y: player.y };
  monster.state = 'investigate';
  monster.target = best;
  monster.investTimer = 12;
  monster.huntTimer = rnd(8, 13);
  setMonsterPath(best.x, best.y);
  if (dist(monster.x, monster.y, player.x, player.y) < 650) Sound.growl(false);
}

/* монстр появляется не в прямой видимости, но не в самом дальнем углу карты */
function spawnMonsterAway() {
  let best = null;
  let bestScore = -1e9;
  for (const p of PATROL_POINTS) {
    const wx = (p[0] + 0.5) * TS;
    const wy = (p[1] + 0.5) * TS;
    if (solidTile(Math.floor(wx / TS), Math.floor(wy / TS))) continue;
    const d = dist(wx, wy, player.x, player.y);
    if (d < 380) continue;
    const behindWall = wallBetween(player.x, player.y, wx, wy);
    const score = (behindWall ? 280 : 0) + (d > 420 ? 120 : 0) - Math.abs(d - 620) * 0.4;
    if (score > bestScore) { bestScore = score; best = { x: wx, y: wy }; }
  }
  if (!best) best = { x: 25.5 * TS, y: 6.5 * TS };
  monster.x = best.x;
  monster.y = best.y;
  monster.ang = Math.atan2(best.y - player.y, best.x - player.x);
  monster.path = [];
  monster.pathI = 0;
  monster.target = null;
  monster.lastSeen = null;
  monster.sightLost = 0;
  monster.investTimer = 0;
  monster.searchTimer = 0;
  monster.searchPoint = null;
  monster.repath = 0;
  monster.idleTimer = 0.7;
  monster.huntTimer = rnd(5, 8);
  monster.speedMul = game.flags.power ? 1.12 : 1;
  monster.stunTimer = 0;
  monster.stunFlash = 0;
  monster.stepPhase = 0;
  monster.stepSoundPhase = 0;
  monster.moving = false;
  player.graceTimer = Math.max(player.graceTimer, 2.8);
  return best;
}

function awakenMonster() {
  if (game.flags.monsterAwake) return;
  game.flags.monsterAwake = true;
  monster.state = 'patrol';
  spawnMonsterAway();
  monster.idleTimer = 0.8;
  game.shake = Math.max(game.shake, 7);
  Sound.stinger();
  after(0.6, () => Sound.growl(true));
  say('Где-то в глубине здания что-то шевельнулось.', 4.5);
  after(4.6, () => say('Оно больше не спит.', 3.2));
  game.whisperTimer = 20;
}

function stunMonster(source) {
  if (!monster || monster.state === 'dormant') return false;
  const d = dist(monster.x, monster.y, player.x, player.y);
  const a = Math.atan2(monster.y - player.y, monster.x - player.x);
  const facing = Math.abs(angDiff(player.ang, a));
  const inCone = d < 185 && facing < 0.85;
  const close = d < 110;
  if (!inCone && !close) return false;
  if (wallBetween(player.x, player.y, monster.x, monster.y)) return false;

  monster.state = 'stunned';
  monster.stunTimer = 6.5;
  monster.stunFlash = 0.8;
  monster.path = [];
  monster.target = null;
  monster.sightLost = 0;
  monster.searchPoint = null;
  game.shake = Math.max(game.shake, 9);
  cam.shake = Math.max(cam.shake, 9);
  Sound.stinger();
  after(0.1, () => Sound.slam());
  say(source === 'locker' ? 'Шкаф треснул под ударом. Оно отшатнулось — у тебя есть секунды.' : 'Разряд ударил в тварь. Оно рухнуло и воет — беги.', 3.6);
  return true;
}

function tryUseStunner() {
  if (!player.hasStunner || player.stunCharges <= 0) { say('Шокер разряжен. Остались только ноги и шкафы.', 2.2); return; }
  if (player.stunCooldown > 0) { say('Шокер ещё перезаряжается.', 1.4); return; }
  if (monster.state === 'dormant') { say('Пока тихо. Береги заряд.', 2.0); return; }
  if (monster.state === 'stunned') { say('Оно уже оглушено — беги!', 1.6); return; }

  const d = dist(monster.x, monster.y, player.x, player.y);
  const a = Math.atan2(monster.y - player.y, monster.x - player.x);
  const facing = Math.abs(angDiff(player.ang, a));
  const inCone = d < 185 && facing < 0.85;
  const close = d < 110;
  if ((!inCone && !close) || wallBetween(player.x, player.y, monster.x, monster.y)) {
    player.stunCooldown = 0.8;
    Sound.beep(260);
    say('Слишком далеко или плохой угол. Нужно оказаться ближе и смотреть на него.', 2.6);
    return;
  }

  player.stunCooldown = 2.5;
  player.stunCharges -= 1;
  Sound.beep(1200);
  Sound.slam();
  game.flashFlicker = 1.8;
  stunMonster('stunner');
  updateObjectives();
  updateBars();
  persistProgress();
}

function updateMonster(dt) {
  if (monster.state === 'dormant' || game.state !== 'playing') return;
  if (monster.stunFlash > 0) monster.stunFlash = Math.max(0, monster.stunFlash - dt);

  if (monster.state === 'stunned') {
    monster.stunTimer -= dt;
    monster.ang += dt * 0.4;
    if (monster.stunTimer <= 0) {
      monster.state = 'search';
      monster.searchTimer = rnd(4, 7);
      monster.searchPoint = { x: player.x, y: player.y };
      monster.searchRepath = 0;
      pickSearchPoint();
      say('Оно приходит в себя. Не стой рядом.', 3);
    }
    return;
  }

  const grace = player.graceTimer > 0;
  const dPlayer = dist(monster.x, monster.y, player.x, player.y);
  const sees = !grace && monsterCanSee();

  /* шаги монстра: слышно, когда он рядом */
  const mStep = Math.floor(monster.stepPhase / 2);
  if (monster.moving && mStep !== monster.stepSoundPhase) {
    monster.stepSoundPhase = mStep;
    if (dPlayer < 430) Sound.footstep(false);
  }

  if (sees) {
    monster.lastSeen = { x: player.x, y: player.y };
    monster.sightLost = 0;
    monster.huntTimer = rnd(10, 16);
    if (monster.state !== 'chase') {
      monster.state = 'chase';
      monster.repath = 0;
      Sound.growl(true);
      game.shake = Math.max(game.shake, 5);
      if (!game.flags.firstChase) {
        game.flags.firstChase = true;
        say('Тебя заметили. Не стой на месте.', 3.4);
      }
    }
  } else {
    monster.sightLost += dt;
  }

  /* слух */
  if (!grace && !player.hidden && monster.state !== 'chase') {
    const shoeQuiet = player.hasSneakers ? 0.6 : 1;
    const noiseR = (player.sprinting ? 520 : (player.moving ? 215 : 70)) * shoeQuiet;
    if (dPlayer < noiseR && game.time - monster.lastHeard > 1.6) {
      monster.lastHeard = game.time;
      if (monster.state === 'patrol' || monster.state === 'search' || monster.state === 'investigate') {
        monster.state = 'investigate';
        monster.target = { x: player.x, y: player.y };
        monster.investTimer = 8;
        setMonsterPath(player.x, player.y);
      }
    }
  }

  /* если долго никого не видел — идёт на поиски поблизости от игрока */
  if (!grace && !player.hidden && monster.state !== 'chase') {
    monster.huntTimer -= dt;
    if (monster.huntTimer <= 0) {
      if (dPlayer < 300) monster.huntTimer = rnd(6, 10);
      else huntPlayer();
    }
  }

  if (!grace && !player.hidden && dPlayer < 22 && !wallBetween(monster.x, monster.y, player.x, player.y)) { die(); return; }

  switch (monster.state) {
    case 'patrol': {
      if (monster.path.length) {
        moveMonster(dt, 68 * monster.speedMul);
        if (!monster.path.length) monster.idleTimer = rnd(0.7, 1.9);
      } else {
        monster.idleTimer -= dt;
        if (monster.idleTimer <= 0) choosePatrolPoint();
      }
      break;
    }
    case 'investigate': {
      monster.investTimer -= dt;
      if (monster.path.length) moveMonster(dt, 96 * monster.speedMul);
      if (!monster.path.length || monster.investTimer <= 0) {
        monster.state = 'search';
        monster.searchTimer = rnd(3.5, 6);
        monster.searchPoint = monster.target || monster.lastSeen || { x: monster.x, y: monster.y };
        monster.searchRepath = 0;
        pickSearchPoint();
      }
      break;
    }
    case 'search': {
      monster.searchTimer -= dt;
      if (monster.path.length) {
        moveMonster(dt, 82 * monster.speedMul);
      } else {
        monster.searchRepath -= dt;
        if (monster.searchRepath <= 0) {
          pickSearchPoint();
          monster.searchRepath = rnd(1.2, 2.4);
        }
      }
      if (monster.searchTimer <= 0) {
        monster.state = 'patrol';
        monster.idleTimer = 0.4;
      }
      break;
    }
    case 'chase': {
      if (player.hidden) {
        if (!grace && player.hideSaw && dPlayer < 62 &&
            !wallBetween(monster.x, monster.y, player.x, player.y)) { die(); return; }
        if (monster.sightLost > 1.6) {
          monster.state = 'search';
          monster.searchTimer = rnd(4, 6);
          monster.searchPoint = monster.lastSeen || { x: player.x, y: player.y };
          monster.searchRepath = 0;
          pickSearchPoint();
        }
      } else {
        monster.repath -= dt;
        if (monster.repath <= 0) {
          monster.repath = 0.28;
          setMonsterPath(player.x, player.y);
        }
        if (!grace && dPlayer < 78) {
          const a = Math.atan2(player.y - monster.y, player.x - monster.x);
          const step = 122 * monster.speedMul * dt;
          if (!wallAtWorld(monster.x + Math.cos(a) * step, monster.y + Math.sin(a) * step)) {
            monster.x += Math.cos(a) * step;
            monster.y += Math.sin(a) * step;
          }
          monster.ang = approachAngle(monster.ang, a, dt * 10);
        } else {
          moveMonster(dt, 122 * monster.speedMul);
        }
        const killD = dist(monster.x, monster.y, player.x, player.y);
        if (!grace && killD < 24 && !wallBetween(monster.x, monster.y, player.x, player.y)) { die(); return; }
        if (monster.sightLost > 2.7) {
          monster.state = 'investigate';
          monster.target = monster.lastSeen ? { ...monster.lastSeen } : { x: player.x, y: player.y };
          monster.investTimer = 7;
          setMonsterPath(monster.target.x, monster.target.y);
        }
      }
      break;
    }
  }
}

/* ============================ УБЕЖИЩА ============================ */
function enterLocker(o) {
  if (player.hidden) return;
  player.hidden = true;
  player.hideId = o.phase;
  o.hiddenPlayer = true;
  player.flashWasOn = player.flashOn;
  player.flashOn = false;
  player.moving = false;
  player.sprinting = false;
  // игрок остаётся там, где нажал E — никакого телепорта в центр шкафа

  const wasChasing = monster.state === 'chase';
  player.hideSaw = wasChasing &&
    !wallBetween(monster.x, monster.y, o.x, o.y) &&
    dist(monster.x, monster.y, o.x, o.y) < 340;

  Sound.locker();
  if (player.hideSaw) {
    say('Оно видело, как ты прятался. Не оставайся здесь.', 3.2);
    setMonsterPath(o.x, o.y);
    game.shake = Math.max(game.shake, 4);
  } else {
    say(pick(['Тишина. Только твоё дыхание.', 'Шкаф пахнет пылью и старой одеждой.', 'Здесь тебя не видно. Пока что.']), 3);
  }
  updateObjectives();
}

function exitLocker() {
  if (!player.hidden) return;
  player.hidden = false;
  for (const o of objects) if (o.kind === 'locker') o.hiddenPlayer = false;
  player.hideId = -1;
  player.hideSaw = false;
  player.flashOn = player.flashWasOn;
  Sound.locker();
  // позиция не меняется: вышел из шкафа — остался на том же месте
}

function exitLockerSilent() {
  player.hidden = false;
  player.hideId = -1;
  player.hideSaw = false;
  for (const o of objects) if (o.kind === 'locker') o.hiddenPlayer = false;
}

/* ============================ ВЗАИМОДЕЙСТВИЕ ============================ */
function getNearestInteractable() {
  let best = null;
  let bd = 1e9;
  for (const o of objects) {
    if ((o.kind === 'fuse' || o.kind === 'battery' || o.kind === 'stunner' || o.kind === 'lamp' || o.kind === 'sneakers') && o.taken) continue;
    const r = o.r || 50;
    const d = dist(player.x, player.y, o.x, o.y);
    if (d < r && d < bd) { bd = d; best = o; }
  }
  return best;
}

function promptFor(o) {
  if (!o) return '';
  const found = player.code.filter(v => v !== null).length;
  switch (o.kind) {
    case 'fuse': return '<b>E</b> Взять предохранитель · ' + player.fusesFound + ' / 3';
    case 'battery': return '<b>E</b> Взять батарейку';
    case 'stunner': return '<b>E</b> Взять самодельный шокер';
    case 'lamp': return '<b>E</b> Взять переносную лампу';
    case 'sneakers': return '<b>E</b> Взять старые кроссовки';
    case 'note':
      if (o.read) return '<b>E</b> Перечитать записку';
      return '<b>E</b> Прочитать записку' + (o.digitPos >= 0 ? ' · цифра кода' : '');
    case 'locker': return '<b>E</b> Спрятаться в шкафу';
    case 'breaker':
      if (game.flags.power) return '<b>E</b> Осмотреть щиток';
      if (player.fusesFound >= 3) return '<b>E</b> Вставить 3 предохранителя';
      return '<b>E</b> Осмотреть щиток · не хватает ' + (3 - player.fusesFound);
    case 'keypad':
      if (!game.flags.power) return '<b>E</b> Панель доступа · нет питания';
      if (found >= 3) return '<b>E</b> Ввести код';
      return '<b>E</b> Ввести код · известно ' + found + ' / 3';
    case 'exit':
      return '<b>E</b> ' + (game.flags.doorOpen ? 'Выйти на улицу' : 'Входная дверь заперта');
    default: return '';
  }
}

function setPrompt(html) {
  if (game.promptHtml === html) return;
  game.promptHtml = html;
  if (!html) {
    el.prompt.classList.add('hidden');
    el.prompt.innerHTML = '';
  } else {
    el.prompt.innerHTML = html;
    el.prompt.classList.remove('hidden');
  }
}

function updatePrompt() {
  if (game.state !== 'playing') { setPrompt(''); return; }
  if (player.hidden) { setPrompt('<b>E</b> Выйти из шкафа'); return; }
  const o = getNearestInteractable();
  game.nearest = o;
  setPrompt(promptFor(o));
}

function interact() {
  if (game.state !== 'playing') return;
  if (player.hidden) { exitLocker(); return; }

  const o = getNearestInteractable();
  if (!o) return;

  switch (o.kind) {
    case 'fuse': {
      o.taken = true;
      player.fusesFound = Math.min(3, player.fusesFound + 1);
      Sound.pickup();
      say('Предохранитель. Керамический, ещё тёплый.', 3);
      if (!game.flags.firstFuse) {
        game.flags.firstFuse = true;
        storyMoment('awake', 'ГЛАВА II · ПРОБУЖДЕНИЕ',
          'Предохранитель был не деталью. Он был кнопкой. Где-то в глубине здания что-то открыло глаза.');
        after(1.2, awakenMonster);
      }
      updateObjectives();
      persistProgress();
      break;
    }
    case 'battery': {
      o.taken = true;
      player.battery = Math.min(100, player.battery + 42);
      Sound.pickup();
      say('Батарейка. Ещё немного света.', 2.6);
      updateBars();
      persistProgress();
      break;
    }
    case 'lamp': {
      o.taken = true;
      player.hasLamp = true;
      player.lampOn = true;
      Sound.pickup();
      say('Переносная лампа. Жми L — она осветит всё вокруг. Но свет привлекает.', 4.4);
      storyMoment('lamp', 'ГЛАВА III · СВЕТ В КАРМАНЕ',
        'Лампа старая, но работает. Она освещает пространство вокруг, а не только узкий луч фонаря.');
      updateObjectives();
      updateBars();
      persistProgress();
      break;
    }
    case 'sneakers': {
      o.taken = true;
      player.hasSneakers = true;
      Sound.pickup();
      say('Кроссовки сторожа. Теперь ты бегаешь быстрее и почти не шумишь.', 4.2);
      storyMoment('shoes', 'ГЛАВА IV · ТИХИЕ ШАГИ',
        'В них легко уйти от твари. Но помни: она слышит дыхание и видит свет.');
      updateObjectives();
      updateBars();
      persistProgress();
      break;
    }
    case 'stunner': {
      o.taken = true;
      player.hasStunner = true;
      player.stunCharges = Math.max(player.stunCharges, 0) + 2;
      Sound.pickup();
      say('Самодельный шокер. Два заряда — чтобы выиграть секунды, не жизнь.', 4.2);
      after(4.4, () => say('Нажми ПРОБЕЛ, когда тварь близко перед тобой. Это оглушит её ненадолго.', 4.5));
      updateObjectives();
      updateBars();
      persistProgress();
      break;
    }
    case 'note': {
      openNote(o);
      break;
    }
    case 'locker': {
      enterLocker(o);
      break;
    }
    case 'breaker': {
      if (game.flags.power) {
        say('Питание в норме. Свет держится.', 2.8);
      } else if (player.fusesFound >= 3) {
        powerOn();
      } else {
        const need = 3 - player.fusesFound;
        say('В щитке три гнезда. Не хватает ' + need + ' ' + plural(need, 'предохранителя', 'предохранителей', 'предохранителя') + '.', 3.5);
        Sound.beep(220);
      }
      break;
    }
    case 'keypad': {
      if (game.flags.doorOpen) {
        say('Дверь уже открыта. Уходи.', 2.6);
      } else if (!game.flags.power) {
        say('Панель не работает. Сначала нужно электричество.', 3.2);
        Sound.beep(180);
      } else {
        openKeypad();
      }
      break;
    }
    case 'exit': {
      if (game.flags.doorOpen) {
        finishGame();
      } else if (!game.flags.power) {
        say('Заперто. Панель справа тоже мертва — нет электричества.', 3.4);
      } else {
        say('Заперто. Код — на панели справа.', 3);
      }
      break;
    }
    default: break;
  }
}

function plural(n, one, many, few) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
  return many;
}

function powerOn() {
  if (game.flags.power) return;
  game.flags.power = true;
  for (const l of lamps) l.on = true;
  monster.speedMul = 1.12;
  Sound.powerOn();
  game.flicker = 1.6;
  game.shake = Math.max(game.shake, 7);
  say('Щиток загудел. В коридорах загорелся свет.', 4);
  storyMoment('power', 'ГЛАВА V · СВЕТ В КОРИДОРАХ',
    'Лампы зажглись сами. Свет стал твоим союзником — и одновременно признаком, что оно знает, где ты.');
  after(2.8, () => say('Панель у входной двери должна работать. Осталось узнать код.', 4.5));
  const breaker = objects.find(o => o.kind === 'breaker');
  if (breaker) alertMonster(breaker.x, breaker.y);
  updateObjectives();
  persistProgress();
}

/* ============================ ЗАПИСКИ ============================ */
function openNote(o) {
  const data = NOTES.find(n => n.id === o.noteId);
  if (!data) return;
  o.read = true;
  if (!game.flags.firstNote) {
    game.flags.firstNote = true;
  }
  if (data.digitPos >= 0 && player.code[data.digitPos] === null) {
    player.code[data.digitPos] = data.digit;
    const found = player.code.filter(v => v !== null).length;
    if (found < 3) {
      say('Цифра запомнилась сама собой: ' + data.digit + '.', 2.6);
    }
  }
  game.notesRead = objects.filter(x => x.kind === 'note' && x.read).length;

  el.noteKicker.textContent = data.kicker;
  el.noteTitle.textContent = data.title;
  el.noteBody.textContent = data.text;
  el.noteScreen.classList.remove('hidden');
  game.state = 'note';
  setPrompt('');
  Sound.paper();
  updateObjectives();
  persistProgress();
}

function closeNote() {
  if (game.state !== 'note') return;
  el.noteScreen.classList.add('hidden');
  game.state = 'playing';
  const found = player.code.filter(v => v !== null).length;
  if (found === 3 && !game.flags.codeAnnounced) {
    game.flags.codeAnnounced = true;
    say('Код: семь, четыре, один. Код: ' + CODE.split('').join(' ') + '.', 4.5);
  }
  if (game.notesRead === NOTES.length && !game.flags.allNotes) {
    game.flags.allNotes = true;
    storyMoment('allNotes', 'ГЛАВА VI · ЧТО ОСТАЛОСЬ',
      'Ты прочитал всё, что оставили люди. Оно не охотится на тебя. Оно просто считает детей — и ждёт, когда сторож вернётся.');
  }
  updateObjectives();
}

/* ============================ ПАНЕЛЬ КОДА ============================ */
function buildKeypad() {
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];
  el.keypadGrid.innerHTML = '';
  for (const k of labels) {
    const b = document.createElement('button');
    b.textContent = k;
    b.dataset.key = k;
    if (k === 'C') b.classList.add('danger');
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (k === 'OK') kpEnter();
      else if (k === 'C') kpClear();
      else kpDigit(k);
    });
    el.keypadGrid.appendChild(b);
  }
}

function renderKeypad() {
  const input = game.keypadInput || '';
  const chars = [];
  for (let i = 0; i < 3; i++) chars.push(input[i] || '·');
  el.keypadDisplay.textContent = chars.join(' ');
}

function getKpInput() { return game.keypadInput || ''; }

function kpDigit(d) {
  if (game.state !== 'keypad') return;
  if (getKpInput().length >= 3) return;
  game.keypadInput += d;
  Sound.beep(700 + d * 40);
  el.keypadError.classList.remove('show');
  renderKeypad();
}

function kpClear() {
  game.keypadInput = '';
  Sound.beep(300);
  el.keypadError.classList.remove('show');
  renderKeypad();
}

function kpEnter() {
  if (game.state !== 'keypad') return;
  if (getKpInput().length < 3) return;
  if (getKpInput() === CODE) {
    game.flags.doorOpen = true;
    Sound.unlock();
    el.keypadState.classList.add('ok');
    el.keypadDisplay.textContent = CODE.split('').join(' ');
    say('Замок щёлкнул. Входная дверь открыта. Уходи.', 4);
    storyMoment('door', 'ГЛАВА VII · ВЫХОД',
      'Последняя дверь открыта. Оно услышало замок — теперь у тебя есть только несколько секунд.');
    setTimeout(closeKeypad, 800);
    updateObjectives();
    persistProgress();
    if (monster.state !== 'dormant') {
      const exit = objects.find(o => o.kind === 'exit');
      alertMonster(exit ? exit.x : player.x, exit ? exit.y : player.y);
    }
  } else {
    Sound.wrong();
    el.keypadError.classList.add('show');
    const kp = el.keypadScreen.querySelector('.keypad');
    if (kp) { kp.classList.remove('shake'); void kp.offsetWidth; kp.classList.add('shake'); }
    game.keypadInput = '';
    renderKeypad();
    game.keypadErrorT = 1.4;
    if (monster.state !== 'dormant') {
      say('Где-то в глубине здания слышат твой шум.', 3);
      alertMonster(player.x, player.y);
    }
  }
}

function openKeypad() {
  game.state = 'keypad';
  game.keypadInput = '';
  el.keypadState.classList.remove('ok');
  el.keypadError.classList.remove('show');
  renderKeypad();
  el.keypadScreen.classList.remove('hidden');
  setPrompt('');
  Sound.beep(620);
}

function closeKeypad() {
  if (game.state !== 'keypad') return;
  el.keypadScreen.classList.add('hidden');
  game.state = 'playing';
}

/* ============================ СМЕРТЬ / ПОБЕДА ============================ */
function die() {
  if (game.state !== 'playing' || game.gameOver || player.graceTimer > 0) return;
  game.lives = Math.max(0, game.lives - 1);
  if (game.lives <= 0) game.gameOver = true;
  updateBars();
  game.state = 'dying';
  game.deathTimer = 0;
  game.danger = 1;
  game.timers = [];
  clearSubs();
  for (const k in keys) keys[k] = false;
  player.hidden = false;
  player.hideSaw = false;
  player.moving = false;
  player.sprinting = false;
  for (const o of objects) if (o.kind === 'locker') o.hiddenPlayer = false;
  setPrompt('');
  Sound.stinger();
  Sound.growl(true);
  game.shake = 18;
  cam.shake = 18;
  el.damage.classList.add('hit');
  setTimeout(() => el.damage.classList.remove('hit'), 500);
}

function showDeathScreen() {
  game.state = 'dead';
  if (window.Sound && Sound.setTension) Sound.setTension(0);
  el.hud.classList.add('hidden');
  el.death.classList.remove('hidden');
  el.death.classList.toggle('gameover', game.gameOver);
  if (game.gameOver) {
    if (el.deathKicker) el.deathKicker.textContent = 'ЖИЗНЕЙ НЕ ОСТАЛОСЬ';
    if (el.deathTitle) el.deathTitle.textContent = 'ТЫ ОСТАЛСЯ ЗДЕСЬ';
    if (el.deathText) el.deathText.textContent = 'Третий раз. Оно больше не отпускает. Утро застанет на твоём месте другого сторожа, а в списке детей прибавится одно имя — твоё.';
    if (el.retryBtnText) el.retryBtnText.textContent = 'НАЧАТЬ ЗАНОВО';
    if (el.deathHint) el.deathHint.textContent = 'прогресс удалён · всё придётся собирать сначала';
    clearProgress();
  } else {
    if (el.deathKicker) el.deathKicker.textContent = 'ОНО НАШЛО ТЕБЯ';
    if (el.deathTitle) el.deathTitle.textContent = 'ТИШИНА';
    if (el.deathText) el.deathText.textContent = 'Последнее, что ты слышишь — собственное дыхание. Оно стихает. Где-то далеко, в молельной, снова начинают петь дети.';
    if (el.retryBtnText) el.retryBtnText.textContent = 'ПОПРОБОВАТЬ СНОВА (' + game.lives + ')';
    if (el.deathHint) el.deathHint.textContent = 'осталось жизней: ' + game.lives + ' · прогресс сохранится, но фонарь сядет';
    persistProgress();
  }
  clearSubs();
}

function retry() {
  if (game.gameOver) {
    clearProgress();
    startGame({ continue: false });
    return;
  }
  for (const k in keys) keys[k] = false;
  el.death.classList.add('hidden');
  el.fade.classList.add('show');
  setTimeout(() => el.fade.classList.remove('show'), 500);

  player.x = 25.5 * TS;
  player.y = 36.5 * TS;
  player.ang = -Math.PI / 2;
  player.hidden = false;
  player.hideId = -1;
  player.hideSaw = false;
  for (const o of objects) if (o.kind === 'locker') o.hiddenPlayer = false;
  player.stamina = 100;
  player.battery = Math.max(0, Math.max(22, player.battery - 35));
  player.flashOn = player.battery > 0 && player.flashOn;
  player.lampOn = player.lampOn && player.battery > 0;
  player.flashWasOn = player.flashOn;
  player.moving = false;
  player.sprinting = false;
  player.stunCooldown = 0;
  player.moveVX = 0;
  player.moveVY = 0;
  player.stepDist = 0;

  monster.state = game.flags.monsterAwake ? 'patrol' : 'dormant';
  spawnMonsterAway();
  player.graceTimer = Math.max(player.graceTimer, 2.6);

  cam.x = player.x;
  cam.y = player.y;
  cam.z = baseZoom;
  cam.shake = 0;
  game.shake = 0;
  game.deathTimer = 0;
  game.storyBannerTimer = 0;
  game.danger = 0;
  game.heartTimer = 0;
  game.timers = [];
  game.subs = [];
  game.subCur = null;
  game.state = 'playing';

  el.hud.classList.remove('hidden');
  setPrompt('');
  updateBars();
  updateObjectives();
  persistProgress();
  say('Ты приходишь в себя у входной двери. Давай несколько секунд — и не попадайся на глаза.', 4.6);
}

function finishGame() {
  if (game.state !== 'playing') return;
  game.state = 'winning';
  game.winTimer = 0;
  setPrompt('');
  Sound.win();
  el.fade.classList.add('white');
  el.fade.classList.add('show');
  game.shake = 0;
  clearProgress();
}

function showWinScreen() {
  game.state = 'won';
  if (window.Sound && Sound.setTension) Sound.setTension(0);
  el.hud.classList.add('hidden');
  el.fade.classList.remove('show', 'white');
  el.win.classList.remove('hidden');
  el.winText.innerHTML = buildEpilogue();
  clearSubs();
}

function buildEpilogue() {
  const n = game.notesRead;
  let html = '';
  html += '<p>Дверь поддалась с третьего толчка. Холодный воздух ударил в лицо, и на секунду показалось, что весь этот дом выдохнул вместе с тобой.</p>';
  html += '<p>За спиной погас последний свет. На крыльце не было твоих следов — только цепочка маленьких босых отпечатков, уходящая в лес.</p>';
  if (n >= 5) {
    html += '<p>Ты прочитал достаточно, чтобы понять: детей не убивали. Их оставили здесь одних — с тем, что умеет слушать. И оно слушает до сих пор.</p>';
  }
  if (n >= 7) {
    html += '<p>В кармане ты нашёл записку, которой не было раньше. Детским почерком: «спасибо, что не остался». Подпись — твоим именем.</p>';
  } else if (n < 5) {
    html += '<p>Ты ушёл, так и не узнав, что здесь произошло. Иногда по ночам тебе всё ещё кажется, что за дверью кто-то тихо считает шаги.</p>';
  }
  html += '<p class="sig">Санаторий «Сосновый бор». Смена окончена.</p>';
  return html;
}

/* ============================ ПАУЗА ============================ */
function pauseGame() {
  if (game.state !== 'playing') return;
  for (const k in keys) keys[k] = false;
  if (typeof resetTouchMove === 'function') resetTouchMove();
  if (typeof touchInput !== 'undefined') { touchInput.run = false; keys['ShiftLeft'] = false; }
  game.state = 'paused';
  el.pause.classList.remove('hidden');
  setPrompt('');
  if (window.Sound && Sound.setTension) Sound.setTension(0);
  if (window.Sound && Sound.ctx && Sound.ctx.state === 'running') Sound.ctx.suspend().catch(()=>{});
}

function resumeGame() {
  if (game.state !== 'paused') return;
  el.pause.classList.add('hidden');
  game.state = 'playing';
  if (window.Sound && Sound.ctx && Sound.ctx.state === 'suspended') Sound.ctx.resume().catch(()=>{});
}

/* ============================ HUD ============================ */
function updateBars() {
  el.batteryBar.style.width = clamp(player.battery, 0, 100) + '%';
  el.batteryBar.classList.toggle('low', player.battery < 20);
  el.staminaBar.style.width = clamp(player.stamina, 0, 100) + '%';
  el.staminaBar.classList.toggle('low', player.stamina < 22);

  const lives = clamp(game.lives, 0, 3);
  if (el.livesCount) {
    el.livesCount.textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives);
    el.livesCount.classList.toggle('low', lives <= 1);
  }
  if (el.lampCount) {
    el.lampCount.textContent = !player.hasLamp ? '—' : (player.lampOn ? 'ВКЛ' : 'ВЫКЛ');
    el.lampCount.classList.toggle('ready', player.hasLamp && player.lampOn);
  }
  if (el.sneakCount) el.sneakCount.textContent = player.hasSneakers ? 'ЕСТЬ' : '—';
}

function roomNameAt(x, y) {
  const tx = clamp(Math.floor(x / TS), 0, MAPW - 1);
  const ty = clamp(Math.floor(y / TS), 0, MAPH - 1);
  const rid = roomId[ty] ? roomId[ty][tx] : -1;
  if (rid >= 0) return ROOMS[rid].name;
  return 'Коридор';
}

function uniqueRooms(list) {
  const out = [];
  for (const r of list) {
    if (r && r !== 'Коридор' && !out.includes(r)) out.push(r);
  }
  return out;
}

function findGoal() {
  const found = player.code.filter(v => v !== null).length;
  const fuses = objects.filter(o => o.kind === 'fuse' && !o.taken);
  const digitNotes = objects.filter(o => o.kind === 'note' && o.digitPos !== undefined && o.digitPos >= 0 && !o.read);

  if (!game.flags.power) {
    if (player.fusesFound < 3 && fuses.length) {
      let best = fuses[0], bd = 1e9;
      for (const f of fuses) {
        const d = dist(player.x, player.y, f.x, f.y);
        if (d < bd) { bd = d; best = f; }
      }
      return { x: best.x, y: best.y, name: 'Взять предохранитель', room: roomNameAt(best.x, best.y) };
    }
    const breaker = objects.find(o => o.kind === 'breaker');
    if (breaker) return { x: breaker.x, y: breaker.y, name: 'Включить питание', room: 'Щитовая' };
  }

  if (found < 3 && digitNotes.length) {
    let best = digitNotes[0], bd = 1e9;
    for (const n of digitNotes) {
      const d = dist(player.x, player.y, n.x, n.y);
      if (d < bd) { bd = d; best = n; }
    }
    return { x: best.x, y: best.y, name: 'Найти записку с цифрой', room: roomNameAt(best.x, best.y) };
  }

  if (found >= 3 && !game.flags.doorOpen) {
    const kp = objects.find(o => o.kind === 'keypad');
    if (kp) return { x: kp.x, y: kp.y, name: 'Ввести код на панели', room: 'Вестибюль' };
  }

  const exit = objects.find(o => o.kind === 'exit');
  if (exit) return { x: exit.x, y: exit.y, name: 'Выйти на улицу', room: 'Вестибюль' };
  return null;
}

function updateGoal() {
  const goal = findGoal();
  game.goalTarget = goal;
  if (!goal || game.state === 'menu') {
    el.goalBox.classList.add('hidden');
    return;
  }
  el.goalBox.classList.remove('hidden');
  el.goalName.textContent = goal.name;
  if (el.objCompactGoal) el.objCompactGoal.textContent = goal.name;

  const d = dist(player.x, player.y, goal.x, goal.y);
  const meters = Math.max(1, Math.round(d / TS * 1.4));
  el.goalDist.textContent = goal.room + ' · ' + meters + ' м';

  const ang = Math.atan2(goal.y - player.y, goal.x - player.x);
  el.goalArrow.style.transform = 'rotate(' + (ang * 180 / Math.PI + 90) + 'deg)';
}

function showRoomBanner(name, force) {
  if (!name || name === 'Коридор') return;
  if (!force && name === game.currentRoom) return;
  game.currentRoom = name;
  el.roomBannerText.textContent = name;
  el.roomBanner.classList.add('show');
  game.roomBannerTimer = 2.8;
}

function updateRoomBanner(dt) {
  if (game.storyBannerTimer > 0) {
    game.storyBannerTimer -= dt;
    if (game.storyBannerTimer > 0) return;
    game.currentRoom = '';
  }
  const name = roomNameAt(player.x, player.y);
  const inRoom = name !== 'Коридор';
  if (inRoom && name !== game.currentRoom) {
    showRoomBanner(name, true);
  } else if (!inRoom && game.currentRoom !== '') {
    game.currentRoom = '';
  }

  if (game.roomBannerTimer > 0) {
    game.roomBannerTimer -= dt;
    if (game.roomBannerTimer <= 0) el.roomBanner.classList.remove('show');
  }
}

function updateObjectives() {
  const found = player.code.filter(v => v !== null).length;

  const fusesLeft = objects.filter(o => o.kind === 'fuse' && !o.taken);
  const fuseRooms = uniqueRooms(fusesLeft.map(o => roomNameAt(o.x, o.y)));

  const digitNotesLeft = objects.filter(o => o.kind === 'note' && o.digitPos !== undefined && o.digitPos >= 0 && !o.read);
  const noteRooms = uniqueRooms(digitNotesLeft.map(o => roomNameAt(o.x, o.y)));
  const stunner = objects.find(o => o.kind === 'stunner' && !o.taken);
  const lampObj = objects.find(o => o.kind === 'lamp' && !o.taken);
  const sneakerObj = objects.find(o => o.kind === 'sneakers' && !o.taken);

  const powerDone = game.flags.power;
  const fusesDone = powerDone || player.fusesFound >= 3;
  const codeDone = found === 3;
  const doorDone = game.flags.doorOpen;
  const outDone = game.state === 'won';

  const items = [
    {
      text: '1. Собрать предохранители',
      sub: fusesDone
        ? (powerDone ? 'готово' : 'все три предохранителя у тебя')
        : 'осталось ' + (3 - player.fusesFound) + ' · ' + (fuseRooms.length ? fuseRooms.join(', ') : 'обыщи здание'),
      done: fusesDone
    },
    {
      text: '2. Включить питание',
      sub: powerDone
        ? 'щиток работает'
        : (player.fusesFound >= 3 ? 'щитовая — наверху, за складом' : 'нужны все 3 предохранителя'),
      done: powerDone
    },
    {
      text: '3. Узнать код из записок',
      sub: codeDone
        ? 'код известен полностью'
        : 'найдено ' + found + ' / 3 · ' + (noteRooms.length ? noteRooms.join(', ') : 'записки дежурного'),
      done: codeDone
    },
    {
      text: '4. Открыть входную дверь',
      sub: doorDone
        ? 'дверь открыта'
        : (powerDone ? 'панель доступа в вестибюле' : 'сначала включи питание'),
      done: doorDone
    },
    {
      text: '5. Выбраться наружу',
      sub: outDone ? 'ты снаружи' : (doorDone ? 'дверь открыта — уходи' : ''),
      done: outDone
    },
    {
      text: 'Доп. Шокер',
      sub: player.hasStunner ? ('заряды: ' + player.stunCharges + ' · ПРОБЕЛ рядом с монстром') : (stunner ? 'лежит в ' + roomNameAt(stunner.x, stunner.y) : 'потерян'),
      done: player.hasStunner && player.stunCharges === 0,
      optional: true
    },
    {
      text: 'Доп. Лампа [L]',
      sub: player.hasLamp
        ? (player.lampOn ? 'горит · светит во все стороны' : 'выключена · нажми L')
        : (lampObj ? 'лежит в ' + roomNameAt(lampObj.x, lampObj.y) : 'потеряна'),
      done: player.hasLamp && player.lampOn,
      optional: true
    },
    {
      text: 'Доп. Кроссовки',
      sub: player.hasSneakers ? 'бег быстрее, шаги тише' : (sneakerObj ? 'лежат в ' + roomNameAt(sneakerObj.x, sneakerObj.y) : 'потеряны'),
      done: player.hasSneakers,
      optional: true
    }
  ];

  let activeFound = false;
  let html = '';
  for (const item of items) {
    let cls = item.optional ? 'optional ' : '';
    if (item.done) cls += 'done';
    else if (!activeFound && !item.optional) { cls += 'active'; activeFound = true; }
    html += '<li class="' + cls.trim() + '">' + item.text +
      (item.sub ? '<span class="obj-sub">' + item.sub + '</span>' : '') + '</li>';
  }
  el.objList.innerHTML = html;

  el.codeBox.classList.toggle('hidden', found === 0);
  el.codeDigits.textContent = player.code.map(v => v === null ? '·' : v).join(' ');
  el.fuseCount.textContent = (game.flags.power ? 3 : player.fusesFound) + ' / 3';
  const stunEl = document.getElementById('stunCount');
  if (stunEl) {
    stunEl.textContent = player.hasStunner ? ('⚡ ' + player.stunCharges) : '—';
    stunEl.classList.toggle('ready', player.hasStunner && player.stunCharges > 0);
  }
  updateGoal();
}

function updateExplore(dt) {
  game.exploreTimer -= dt;
  if (game.exploreTimer > 0) return;
  game.exploreTimer = 0.14;
  const px = Math.floor(player.x / TS);
  const py = Math.floor(player.y / TS);
  const R = 7;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > R * R) continue;
      const tx = px + dx, ty = py + dy;
      if (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) continue;
      if (grid[ty][tx] === WALL) continue;
      game.explored[ty * MAPW + tx] = 1;
    }
  }
}

/* ============================ ФОНОВЫЕ СОБЫТИЯ ============================ */
function updateAmbience(dt) {
  if (monster.state === 'dormant') return;
  game.ambTimer -= dt;
  if (game.ambTimer > 0) return;
  game.ambTimer = rnd(20, 38);
  const r = Math.random();
  if (r < 0.36) {
    Sound.slam();
    say(pick([
      'Где-то наверху хлопнула дверь.',
      'В стене что-то зашуршало.',
      'Скрипнула половица — хотя ты стоишь на месте.',
      'Вдалеке звякнуло стекло.'
    ]), 2.8);
  } else if (r < 0.7) {
    Sound.whisper();
    say(pick(WHISPERS), 2.8);
  } else {
    game.flicker = 0.7;
  }
}

function updateWhispers(dt) {
  if (monster.state === 'dormant') return;
  game.whisperTimer -= dt;
  if (game.whisperTimer > 0) return;
  game.whisperTimer = rnd(24, 46);
  Sound.whisper();
  if (Math.random() < 0.55) say(pick(WHISPERS), 2.8);
}

/* ============================ ОБНОВЛЕНИЕ ============================ */
function updateAudio(dt) {
  if (!monster || game.state !== 'playing') return;
  const md = monster.state === 'dormant' ? 9999 : dist(player.x, player.y, monster.x, monster.y);
  const baseDanger = monster.state === 'dormant' ? 0 : clamp(1 - md / 720, 0, 1);
  const chaseBoost = monster.state === 'chase' ? 0.35 : 0;
  const losBoost = (monster.state !== 'dormant' && monsterCanSee()) ? 0.12 : 0;
  game.danger = clamp(baseDanger * 0.9 + chaseBoost + losBoost, 0, 1);

  Sound.setTension(game.danger);

  if (game.danger > 0.04) {
    game.heartTimer -= dt;
    if (game.heartTimer <= 0) {
      Sound.heart(game.danger);
      game.heartTimer = lerp(1.45, 0.34, game.danger);
    }
  } else {
    game.heartTimer = 0;
  }

  // occasional nearby breath/growl cue
  if (monster.state !== 'dormant' && md < 260 && Math.random() < dt * (monster.state === 'chase' ? 0.55 : 0.12)) {
    Sound.growl(monster.state === 'chase');
  }
}

function updateCamera(dt) {
  const targetZoom = player.hidden
    ? baseZoom * 1.45
    : baseZoom * (player.sprinting ? 1.015 : 1);
  cam.z = lerp(cam.z, targetZoom, 1 - Math.exp(-dt * 2.6));

  const look = player.hidden ? 0 : 26;
  cam.x = lerp(cam.x, player.x + Math.cos(player.ang) * look, 1 - Math.exp(-dt * 4.2));
  cam.y = lerp(cam.y, player.y + Math.sin(player.ang) * look, 1 - Math.exp(-dt * 4.2));
  cam.shake = Math.max(0, cam.shake - dt * 22);
  game.shake = Math.max(0, game.shake - dt * 9);
}

function updateHud(dt) {
  game.hudTimer -= dt;
  game.miniTimer -= dt;
  if (game.hudTimer <= 0) {
    game.hudTimer = 0.14;
    updateBars();
    updateObjectives();
    el.fuseCount.textContent = (game.flags.power ? 3 : player.fusesFound) + ' / 3';
  }
  if (game.miniTimer <= 0) {
    game.miniTimer = 0.25;
    drawMinimap();
  }
  if (game.hintTimer > 0) {
    game.hintTimer -= dt;
    if (game.hintTimer <= 0) el.hint.style.opacity = '0';
  }
  if (game.keypadErrorT > 0) {
    game.keypadErrorT -= dt;
    if (game.keypadErrorT <= 0) el.keypadError.classList.remove('show');
  }
}

function persistProgress() {
  try {
    if (game.gameOver) return;
    const seen = [];
    for (let i = 0; i < game.explored.length; i++) if (game.explored[i]) seen.push(i);
    const data = {
      v: 3,
      lives: game.lives,
      gameOver: false,
      story: { ...(game.storySeen || {}) },
      f: { ...game.flags },
      p: {
        x: player.x,
        y: player.y,
        ang: player.ang,
        fusesFound: player.fusesFound,
        battery: player.battery,
        code: player.code.slice(),
        hasStunner: player.hasStunner,
        stunCharges: player.stunCharges,
        hasLamp: player.hasLamp,
        lampOn: player.lampOn,
        hasSneakers: player.hasSneakers
      },
      taken: objects.filter(o =>
        (o.kind === 'fuse' || o.kind === 'battery' || o.kind === 'stunner' || o.kind === 'lamp' || o.kind === 'sneakers') && o.taken
      ).map(o => o.kind + ':' + o.tx + ':' + o.ty),
      read: objects.filter(o => o.kind === 'note' && o.read).map(o => o.noteId),
      explored: seen
    };
    localStorage.setItem('lastshift-save', JSON.stringify(data));
  } catch (e) {}
}

function hasSavedProgress() {
  try {
    const raw = localStorage.getItem('lastshift-save');
    if (!raw) return false;
    const d = JSON.parse(raw);
    return !!d && (d.v === 1 || d.v === 2 || d.v === 3) && !d.gameOver;
  } catch (e) {
    clearProgress();
    return false;
  }
}

function loadProgress() {
  try {
    const raw = localStorage.getItem('lastshift-save');
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || (d.v !== 1 && d.v !== 2 && d.v !== 3)) return false;
    if (d.gameOver) return false;
    if (d.story && typeof d.story === 'object') game.storySeen = { ...d.story };
    if (typeof d.lives === 'number') game.lives = clamp(Math.round(d.lives), 1, 3);
    game.gameOver = false;
    if (d.f) Object.assign(game.flags, d.f);
    if (d.p) {
      const sx = Number.isFinite(d.p.x) ? d.p.x : 25.5 * TS;
      const sy = Number.isFinite(d.p.y) ? d.p.y : 36.5 * TS;
      const onFloor = !solidTile(Math.floor(sx / TS), Math.floor(sy / TS));
      if (onFloor) {
        player.x = clamp(sx, TS * 1.5, (MAPW - 1.5) * TS);
        player.y = clamp(sy, TS * 1.5, (MAPH - 1.5) * TS);
      } else {
        player.x = 25.5 * TS; player.y = 36.5 * TS;
      }
      if (typeof d.p.ang === 'number' && Number.isFinite(d.p.ang)) player.ang = d.p.ang;
      cam.x = player.x;
      cam.y = player.y;
      cam.z = baseZoom;
      cam.shake = 0;
      player.fusesFound = clamp(Math.round(Number(d.p.fusesFound) || 0), 0, 3);
      player.battery = clamp(Number(d.p.battery), 0, 100);
      if (!Number.isFinite(player.battery)) player.battery = 100;
      if (Array.isArray(d.p.code)) {
        player.code = [0,1,2].map(i => {
          const v = d.p.code[i];
          return (typeof v === 'string' && /^[0-9]$/.test(v)) ? v : null;
        });
      }
      player.hasStunner = !!d.p.hasStunner;
      player.stunCharges = clamp(Math.round(Number(d.p.stunCharges)), 0, 2);
      if (!Number.isFinite(player.stunCharges)) player.stunCharges = player.hasStunner ? 2 : 0;
      player.hasLamp = !!d.p.hasLamp;
      player.lampOn = !!d.p.lampOn && player.battery > 0;
      player.hasSneakers = !!d.p.hasSneakers;
    }
    const taken = new Set(d.taken || []);
    const takeable = (k) => k === 'fuse' || k === 'battery' || k === 'stunner' || k === 'lamp' || k === 'sneakers';
    for (const o of objects) {
      if (takeable(o.kind) && taken.has(o.kind + ':' + o.tx + ':' + o.ty)) o.taken = true;
      if (o.kind === 'note' && Array.isArray(d.read) && d.read.includes(o.noteId)) o.read = true;
    }
    game.notesRead = objects.filter(x => x.kind === 'note' && x.read).length;
    if (Array.isArray(d.explored)) {
      for (const idx of d.explored) if (idx >= 0 && idx < game.explored.length) game.explored[idx] = 1;
    }
    if (game.flags.power) {
      for (const l of lamps) l.on = true;
      monster.speedMul = 1.12;
    }
    if (game.flags.monsterAwake) {
      monster.state = 'patrol';
      spawnMonsterAway();
      player.graceTimer = Math.max(player.graceTimer, 2.6);
    }
    game.storyBannerTimer = 0;
    updateBars();
    return true;
  } catch (e) {
    clearProgress();
    return false;
  }
}

function clearProgress() {
  try { localStorage.removeItem('lastshift-save'); } catch (e) {}
}

function refreshStartMenu() {
  if (!el.continueBtn) return;
  const can = hasSavedProgress();
  el.continueBtn.classList.toggle('hidden', !can);
  el.startBtn.textContent = can ? 'НОВАЯ СМЕНА' : 'НАЧАТЬ СМЕНУ';
}

function update(dt) {
  uiTime += dt;

  if (game.state === 'playing') {
    game.time += dt;
    game.flicker = Math.max(0, game.flicker - dt);
    updatePlayer(dt);
    updateMonster(dt);
    if (game.state === 'playing') {
      updateTimers(dt);
      updateSubs(dt);
      updateAmbience(dt);
      updateWhispers(dt);
      updateExplore(dt);
      updateRoomBanner(dt);
      updatePrompt();
    }
    updateCamera(dt);
    updateAudio(dt);
    updateHud(dt);
  } else if (game.state === 'dying') {
    game.deathTimer += dt;
    cam.shake = Math.max(0, cam.shake - dt * 14);
    if (game.deathTimer > 2.15) showDeathScreen();
  } else if (game.state === 'winning') {
    game.winTimer += dt;
    cam.shake = 0;
    if (game.winTimer > 2.1) showWinScreen();
  }
}

/* ============================ TOUCH / MOBILE ============================ */
const touchInput = {
  active: false,
  moveId: null,
  moveX: 0,
  moveY: 0,
  run: false
};

function isTouchDevice() {
  return (window.matchMedia && (matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 900px)').matches)) ||
    navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
}

function syncTouchMode() {
  const on = isTouchDevice();
  document.body.classList.toggle('is-touch', on);
  if (on) {
    if (el.hint) el.hint.textContent = 'Джойстик — движение · БЕГ — быстрее · E — действие · F — фонарь · L — лампа · ⚡ — шокер';
    const sc = document.querySelector('.start-controls');
    if (sc) sc.textContent = 'Джойстик — движение · БЕГ — быстрее · E — действие/укрытие · F — фонарь · L — лампа · ⚡ — шокер';
  }
  return on;
}

function resetTouchMove() {
  touchInput.moveId = null;
  touchInput.moveX = 0;
  touchInput.moveY = 0;
  keys['KeyW'] = false;
  keys['KeyA'] = false;
  keys['KeyS'] = false;
  keys['KeyD'] = false;
  const stick = document.getElementById('joyStick');
  if (stick) stick.style.transform = 'translate(0px, 0px)';
}

function applyTouchMove(dx, dy) {
  const dead = 0.22;
  keys['KeyA'] = dx < -dead;
  keys['KeyD'] = dx > dead;
  keys['KeyW'] = dy < -dead;
  keys['KeyS'] = dy > dead;
}

function setupTouchControls() {
  syncTouchMode();
  const root = document.getElementById('touchControls');
  if (!root) return;

  const joy = document.getElementById('joyBase');
  const stick = document.getElementById('joyStick');
  const runBtn = document.getElementById('touchRun');
  const actBtn = document.getElementById('touchInteract');
  const flashBtn = document.getElementById('touchFlash');
  const lampBtn = document.getElementById('touchLamp');
  const stunBtn = document.getElementById('touchStun');
  const pauseBtn = document.getElementById('touchPause');

  const prevent = (e) => { e.preventDefault(); };

  if (joy && stick) {
    const updateJoy = (clientX, clientY) => {
      const r = joy.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const max = r.width * 0.34;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const clamped = Math.min(max, dist);
      dx = (dx / dist) * clamped;
      dy = (dy / dist) * clamped;
      stick.style.transform = `translate(${dx}px, ${dy}px)`;
      touchInput.moveX = dx / max;
      touchInput.moveY = dy / max;
      applyTouchMove(touchInput.moveX, touchInput.moveY);
    };

    joy.addEventListener('pointerdown', (e) => {
      prevent(e);
      touchInput.moveId = e.pointerId;
      joy.setPointerCapture?.(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });
    joy.addEventListener('pointermove', (e) => {
      if (touchInput.moveId !== e.pointerId) return;
      prevent(e);
      updateJoy(e.clientX, e.clientY);
    });
    const joyEnd = (e) => {
      if (touchInput.moveId !== e.pointerId) return;
      prevent(e);
      resetTouchMove();
    };
    joy.addEventListener('pointerup', joyEnd);
    joy.addEventListener('pointercancel', joyEnd);
    joy.addEventListener('lostpointercapture', () => resetTouchMove());
  }

  const bindHold = (btn, onDown, onUp) => {
    if (!btn) return;
    let pid = null;
    btn.addEventListener('pointerdown', (e) => {
      prevent(e);
      pid = e.pointerId;
      btn.setPointerCapture?.(e.pointerId);
      btn.classList.add('active');
      onDown();
    });
    const end = (e) => {
      if (pid !== null && e.pointerId !== pid) return;
      prevent(e);
      pid = null;
      btn.classList.remove('active');
      if (onUp) onUp();
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('lostpointercapture', () => { pid = null; btn.classList.remove('active'); if (onUp) onUp(); });
  };

  const bindTap = (btn, fn) => {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      prevent(e);
      btn.classList.add('active');
    });
    btn.addEventListener('pointerup', (e) => {
      prevent(e);
      btn.classList.remove('active');
      fn();
    });
    btn.addEventListener('pointercancel', () => btn.classList.remove('active'));
    btn.addEventListener('pointerleave', () => btn.classList.remove('active'));
  };

  bindHold(runBtn,
    () => { touchInput.run = true; keys['ShiftLeft'] = true; },
    () => { touchInput.run = false; keys['ShiftLeft'] = false; }
  );

  bindTap(actBtn, () => {
    if (game.state === 'note') { closeNote(); return; }
    if (game.state === 'playing') interact();
  });

  bindTap(flashBtn, () => {
    if (game.state !== 'playing' || player.hidden) return;
    if (player.battery > 0) {
      player.flashOn = !player.flashOn;
      Sound.beep(player.flashOn ? 520 : 300);
      if (player.flashOn && game.flags.monsterAwake && dist(monster.x, monster.y, player.x, player.y) < 420) {
        alertMonster(player.x, player.y);
      }
    }
  });

  bindTap(lampBtn, () => {
    if (game.state !== 'playing' || player.hidden) return;
    if (!player.hasLamp) { say('Лампы у тебя нет. Поищи её в сторожке.', 2.4); return; }
    if (!player.lampOn && player.battery <= 0) { say('Нет заряда для лампы.', 2.2); return; }
    player.lampOn = !player.lampOn;
    Sound.beep(player.lampOn ? 760 : 340);
    if (player.lampOn && game.flags.monsterAwake && dist(monster.x, monster.y, player.x, player.y) < 420) {
      alertMonster(player.x, player.y);
    }
    say(player.lampOn ? 'Лампа загорелась. Стало видно все стороны — и оно тоже может заметить.' : 'Лампа погасла. Тьма вернулась.', 2.6);
    updateBars();
    updateObjectives();
    persistProgress();
  });

  bindTap(stunBtn, () => {
    if (game.state !== 'playing' || player.hidden) return;
    tryUseStunner();
  });

  bindTap(pauseBtn, () => {
    if (game.state === 'playing') pauseGame();
    else if (game.state === 'paused') resumeGame();
    else if (game.state === 'note') closeNote();
    else if (game.state === 'keypad') closeKeypad();
  });

  // prevent page scrolling/zoom gestures over controls
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((evt) => {
    root.addEventListener(evt, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  });

  // prevent page scroll/zoom gestures during gameplay (but allow note text scroll)
  document.addEventListener('touchmove', (e) => {
    if (e.target && e.target.closest && e.target.closest('.paper')) return;
    if (game.state === 'playing' || game.state === 'paused' || game.state === 'note' || game.state === 'keypad') {
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false });
}

setupTouchControls();
window.addEventListener('resize', () => { syncTouchMode(); });

/* сворачиваемая панель задач (удобно на телефоне в альбомной ориентации) */
if (el.objToggle && el.objectivesPanel) {
  el.objToggle.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.objToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const collapsed = el.objectivesPanel.classList.toggle('collapsed');
    el.objToggle.textContent = collapsed ? '▸' : '▾';
    el.objToggle.setAttribute('aria-expanded', String(!collapsed));
  });
}

/* ============================ PWA / УСТАНОВКА ============================ */
(function setupPWA() {
  const installBtn = document.getElementById('installBtn');
  const installHint = document.getElementById('installHint');
  let deferredPrompt = null;

  const isStandalone = () =>
    (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ||
    navigator.standalone === true;

  const showInstallHint = () => {
    if (installHint && !isStandalone()) installHint.classList.remove('hidden');
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn && !isStandalone()) installBtn.classList.remove('hidden');
    if (installHint) installHint.classList.add('hidden');
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) { showInstallHint(); return; }
      const choice = deferredPrompt;
      deferredPrompt = null;
      installBtn.classList.add('hidden');
      try { choice.prompt(); await choice.userChoice; } catch (_) {}
    });
  }

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (installBtn) installBtn.classList.add('hidden');
    if (installHint) installHint.classList.add('hidden');
  });

  if (isStandalone()) {
    if (installBtn) installBtn.classList.add('hidden');
    if (installHint) installHint.classList.add('hidden');
  } else if (isTouchDevice()) {
    setTimeout(() => { if (!deferredPrompt) showInstallHint(); }, 1500);
  }

  // Service Worker включается только на https / localhost (file:// работает без него)
  if ('serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();

/* ============================ ВВОД ============================ */
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.repeat) return;
  keys[e.code] = true;
  // не обрабатываем игровой ввод вне активных состояний
  if (game.state === 'menu' || game.state === 'dead' || game.state === 'won') return;

  if (game.state === 'keypad') {
    if (/^Digit\d$/.test(e.code)) { kpDigit(e.code.slice(5)); return; }
    if (/^Numpad\d$/.test(e.code)) { kpDigit(e.code.slice(-1)); return; }
    if (e.code === 'Backspace') { kpClear(); return; }
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { kpEnter(); return; }
  }

  if (e.code === 'KeyE') {
    if (game.state === 'note') closeNote();
    else if (game.state === 'playing') interact();
    return;
  }

  if (e.code === 'KeyF' && game.state === 'playing' && !player.hidden) {
    if (player.battery > 0) {
      player.flashOn = !player.flashOn;
      Sound.beep(player.flashOn ? 520 : 300);
      if (player.flashOn && game.flags.monsterAwake && dist(monster.x, monster.y, player.x, player.y) < 420) {
        alertMonster(player.x, player.y);
      }
    }
    return;
  }

  if (e.code === 'Space' && game.state === 'playing' && !player.hidden) {
    tryUseStunner();
    return;
  }

  if (e.code === 'KeyL' && game.state === 'playing' && !player.hidden) {
    if (!player.hasLamp) { say('Лампы у тебя нет. Поищи её в сторожке.', 2.4); return; }
    if (!player.lampOn && player.battery <= 0) { say('Нет заряда для лампы.', 2.2); return; }
    player.lampOn = !player.lampOn;
    Sound.beep(player.lampOn ? 760 : 340);
    if (player.lampOn && game.flags.monsterAwake && dist(monster.x, monster.y, player.x, player.y) < 420) {
      alertMonster(player.x, player.y);
    }
    say(player.lampOn ? 'Лампа загорелась. Стало видно все стороны — и оно тоже может заметить.' : 'Лампа погасла. Тьма вернулась.', 2.6);
    updateBars();
    updateObjectives();
    persistProgress();
    return;
  }

  if (e.code === 'Escape') {
    if (game.state === 'playing') pauseGame();
    else if (game.state === 'paused') resumeGame();
    else if (game.state === 'note') closeNote();
    else if (game.state === 'keypad') closeKeypad();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  if (typeof resetTouchMove === 'function') resetTouchMove();
  if (typeof touchInput !== 'undefined') { touchInput.run = false; }
  if (game.state === 'playing') pauseGame();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    for (const k in keys) keys[k] = false;
    if (game.state === 'playing') pauseGame();
  }
});

/* ============================ КНОПКИ / UI ============================ */
el.startBtn.addEventListener('click', () => startGame({ continue: false }));
if (el.continueBtn) el.continueBtn.addEventListener('click', () => startGame({ continue: true }));
el.noteClose.addEventListener('click', closeNote);
el.keypadClose.addEventListener('click', closeKeypad);
el.resumeBtn.addEventListener('click', resumeGame);
el.pauseRestart.addEventListener('click', () => startGame({ continue: false }));
el.retryBtn.addEventListener('click', retry);
el.winRestart.addEventListener('click', () => startGame({ continue: false }));

buildKeypad();
refreshStartMenu();

/* ============================ ЦИКЛ ============================ */
let lastT = performance.now();

function frame(now) {
  try {
    const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    if (game.state === 'menu') {
      uiTime += dt;
      render(dt);
    } else if (game.state === 'playing' || game.state === 'dying' || game.state === 'winning') {
      update(dt);
      render(dt);
    } else {
      /* пауза, записка, панель, смерть, победа — мир замер */
      render(0);
    }
  } catch (err) {
    console.error('Frame error:', err);
    // не даём игре "вылететь" — сбрасываем опасные состояния и продолжаем цикл
    try {
      for (const k in keys) keys[k] = false;
      if (game.state === 'playing') {
        game.state = 'paused';
        el.pause.classList.remove('hidden');
        setPrompt('');
      }
    } catch (_) {}
  } finally {
    requestAnimationFrame(frame);
  }
}

requestAnimationFrame(frame);

/* отладочный доступ из консоли */
window.__lastShift = {
  game, player, monster, objects, NOTES, keys,
  findPath, levelConnectedFrom,
  update, render, interact, die, retry, closeNote, closeKeypad, finishGame,
  persistProgress, loadProgress, clearProgress, refreshStartMenu, storyMoment
};
