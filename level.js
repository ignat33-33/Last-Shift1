/* ============================================================
   ПОСЛЕДНЯЯ СМЕНА — уровень, геометрия, декорации, объекты
   ============================================================ */
'use strict';

const TS = 40;              // размер тайла в мировых пикселях
const MAPW = 52;
const MAPH = 40;
const WALL = 0;
const FLOOR = 1;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;

function angDiff(a, b) {
  let d = (b - a + Math.PI) % TAU;
  if (d < 0) d += TAU;
  return d - Math.PI;
}
function approachAngle(a, b, maxStep) {
  const d = angDiff(a, b);
  return a + clamp(d, -maxStep, maxStep);
}
function hash2(x, y) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

/* ------------------------------ карта ------------------------------ */
const grid = Array.from({ length: MAPH }, () => new Array(MAPW).fill(WALL));
const roomId = Array.from({ length: MAPH }, () => new Array(MAPW).fill(-1));

const ROOMS = [
  { name: 'Молельная',   short: 'МОЛЕЛЬНАЯ',  x0: 17, y0: 3,  x1: 34, y1: 8,  style: 0 },
  { name: 'Кабинет',     short: 'КАБИНЕТ',    x0: 6,  y0: 4,  x1: 14, y1: 9,  style: 1 },
  { name: 'Щитовая',     short: 'ЩИТОВАЯ',    x0: 36, y0: 4,  x1: 45, y1: 9,  style: 2 },
  { name: 'Кухня',       short: 'КУХНЯ',      x0: 6,  y0: 11, x1: 15, y1: 16, style: 3 },
  { name: 'Душевая',     short: 'ДУШЕВАЯ',    x0: 17, y0: 11, x1: 21, y1: 16, style: 4 },
  { name: 'Прачечная',   short: 'ПРАЧЕЧНАЯ',  x0: 28, y0: 11, x1: 34, y1: 16, style: 4 },
  { name: 'Склад',       short: 'СКЛАД',      x0: 36, y0: 11, x1: 46, y1: 16, style: 2 },
  { name: 'Палата 3',    short: 'ПАЛАТА 3',   x0: 6,  y0: 21, x1: 16, y1: 28, style: 5 },
  { name: 'Палата 7',    short: 'ПАЛАТА 7',   x0: 36, y0: 21, x1: 46, y1: 28, style: 5 },
  { name: 'Вестибюль',   short: 'ВЕСТИБЮЛЬ',  x0: 21, y0: 34, x1: 30, y1: 37, style: 6 },
  { name: 'Сторожка',    short: 'СТОРОЖКА',   x0: 1,  y0: 4,  x1: 4,  y1: 9,  style: 1 },
  { name: 'Архив',       short: 'АРХИВ',      x0: 47, y0: 4,  x1: 50, y1: 9,  style: 2 },
  { name: 'Котельная',   short: 'КОТЕЛЬНАЯ',  x0: 1,  y0: 11, x1: 4,  y1: 16, style: 2 },
  { name: 'Гардеробная', short: 'ГАРДЕРОБНАЯ',x0: 48, y0: 11, x1: 50, y1: 16, style: 4 },
  { name: 'Комната персонала', short: 'ПЕРСОНАЛ', x0: 17, y0: 21, x1: 21, y1: 28, style: 1 },
  { name: 'Ординаторская', short: 'ОРДИНАТОРСКАЯ', x0: 28, y0: 21, x1: 35, y1: 28, style: 5 }
];

const CORRIDORS = [
  { x0: 5,  y0: 30, x1: 46, y1: 32 },   // главный коридор
  { x0: 5,  y0: 18, x1: 46, y1: 19 },   // северный коридор
  { x0: 23, y0: 10, x1: 26, y1: 32 }    // вертикальный коридор
];

const DOORS = [
  [24, 33], [25, 33], [26, 33], [27, 33],
  [10, 29], [11, 29], [40, 29], [41, 29],
  [10, 17], [11, 17], [40, 17], [41, 17],
  [10, 10], [11, 10], [40, 10], [41, 10],
  [25, 9], [26, 9],
  [22, 13], [27, 13],
  [5, 6], [46, 6], [5, 13], [47, 13], [22, 24], [27, 24]
];

function carveRect(x0, y0, x1, y1, rid) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (x <= 0 || y <= 0 || x >= MAPW - 1 || y >= MAPH - 1) continue;
      grid[y][x] = FLOOR;
      roomId[y][x] = rid;
    }
  }
}

function buildMap() {
  ROOMS.forEach((r, i) => carveRect(r.x0, r.y0, r.x1, r.y1, i));
  CORRIDORS.forEach(c => carveRect(c.x0, c.y0, c.x1, c.y1, -2));
  DOORS.forEach(([x, y]) => {
    if (x > 0 && y > 0 && x < MAPW - 1 && y < MAPH - 1) {
      grid[y][x] = FLOOR;
      roomId[y][x] = -2;
    }
  });
}

function solidTile(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) return true;
  return grid[ty][tx] === WALL;
}
function wallAtWorld(x, y) {
  return solidTile(Math.floor(x / TS), Math.floor(y / TS));
}
function isFloorWorld(x, y) { return !wallAtWorld(x, y); }

/* линия видимости по сетке */
function wallBetween(x1, y1, x2, y2) {
  const d = dist(x1, y1, x2, y2);
  const steps = Math.max(2, Math.ceil(d / 9));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (wallAtWorld(lerp(x1, x2, t), lerp(y1, y2, t))) return true;
  }
  return false;
}

/* BFS-путь по тайлам */
function findPath(sx, sy, tx, ty) {
  sx = clamp(sx | 0, 0, MAPW - 1); sy = clamp(sy | 0, 0, MAPH - 1);
  tx = clamp(tx | 0, 0, MAPW - 1); ty = clamp(ty | 0, 0, MAPH - 1);
  if (solidTile(sx, sy) || solidTile(tx, ty)) return [];
  if (sx === tx && sy === ty) return [];

  const N = MAPW * MAPH;
  const prev = new Int32Array(N).fill(-2);
  const queue = new Int32Array(N);
  let head = 0, tail = 0;
  const start = sy * MAPW + sx;
  const target = ty * MAPW + tx;
  prev[start] = -1;
  queue[tail++] = start;
  let found = false;

  while (head < tail) {
    const cur = queue[head++];
    if (cur === target) { found = true; break; }
    const cx = cur % MAPW;
    const cy = (cur / MAPW) | 0;
    const nb = [
      [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]
    ];
    for (let i = 0; i < 4; i++) {
      const nx = nb[i][0], ny = nb[i][1];
      if (nx < 0 || ny < 0 || nx >= MAPW || ny >= MAPH) continue;
      if (grid[ny][nx] === WALL) continue;
      const ni = ny * MAPW + nx;
      if (prev[ni] !== -2) continue;
      prev[ni] = cur;
      queue[tail++] = ni;
    }
  }
  if (!found) return [];

  const out = [];
  let cur = target;
  while (cur !== start) {
    out.push({ x: cur % MAPW, y: (cur / MAPW) | 0 });
    cur = prev[cur];
    if (cur < 0) break;
  }
  out.reverse();
  return out;
}

/* ------------------------------ стили пола ------------------------------ */
const FLOOR_STYLES = [
  { base: [58, 59, 66], alt: [64, 65, 73], line: 'rgba(0,0,0,.25)' },   // молельная
  { base: [67, 57, 46], alt: [73, 62, 50], line: 'rgba(0,0,0,.22)' },   // кабинет
  { base: [55, 61, 66], alt: [59, 66, 71], line: 'rgba(0,0,0,.28)' },   // щитовая
  { base: [58, 63, 68], alt: [50, 56, 61], line: 'rgba(0,0,0,.3)' },    // кухня
  { base: [56, 63, 69], alt: [60, 68, 74], line: 'rgba(0,0,0,.28)' },   // душевая/прачечная
  { base: [65, 58, 50], alt: [70, 63, 55], line: 'rgba(0,0,0,.22)' },   // палаты
  { base: [62, 65, 71], alt: [57, 60, 66], line: 'rgba(0,0,0,.24)' },   // вестибюль
  { base: [54, 58, 63], alt: [58, 62, 67], line: 'rgba(0,0,0,.24)' }    // коридоры
];

function floorStyleAt(tx, ty) {
  const rid = roomId[ty] && roomId[ty][tx];
  if (rid === -2 || rid === -1) return FLOOR_STYLES[7];
  return FLOOR_STYLES[ROOMS[rid].style];
}

/* ------------------------------ декорации ------------------------------ */
const decor = [];
const rugs = [];
const stains = [];
const wallDecals = [];
const lamps = [];

function addDeco(type, tx, ty, extra) {
  decor.push(Object.assign({ type, x: (tx + 0.5) * TS, y: (ty + 0.5) * TS }, extra || {}));
}
function addRug(x, y, w, h, color) { rugs.push({ x: x * TS, y: y * TS, w: w * TS, h: h * TS, color }); }
function addStain(tx, ty, r) {
  stains.push({
    x: (tx + 0.5) * TS + rnd(-8, 8),
    y: (ty + 0.5) * TS + rnd(-8, 8),
    r: r || rnd(14, 34),
    a: rnd(0.05, 0.16),
    hue: Math.random() < 0.4 ? '110,24,20' : '16,18,16'
  });
}

function addLamp(tx, ty) {
  lamps.push({ x: (tx + 0.5) * TS, y: (ty + 0.5) * TS, phase: rnd(0, 10), on: false });
}

function buildDecor() {
  decor.length = 0; rugs.length = 0; stains.length = 0; wallDecals.length = 0; lamps.length = 0;

  /* --- молельная --- */
  addDeco('altar', 25, 4);
  addDeco('pew', 20, 6); addDeco('pew', 30, 6);
  addDeco('pew', 20, 7); addDeco('pew', 30, 7);
  addDeco('candelabra', 18, 4); addDeco('candelabra', 33, 4);
  addDeco('candlestick', 22, 4); addDeco('candlestick', 24, 4);
  addDeco('candlestick', 27, 4); addDeco('candlestick', 29, 4);
  addDeco('bookshelf', 18, 7); addDeco('bookshelf', 33, 7);
  addDeco('curtain', 25.5, 3.4);
  addRug(23.5, 5.2, 4.5, 4.5, 'rgba(62,28,26,.5)');

  /* --- кабинет --- */
  addDeco('desk', 9, 6);
  addDeco('chair', 9, 7);
  addDeco('shelf', 7, 4);
  addDeco('shelf', 12, 4);
  addDeco('cabinet', 13, 6);
  addDeco('table', 8, 8.5, { w: 74, h: 46 });
  addDeco('bookshelf', 6, 7);
  addDeco('filecabinet', 13, 8);
  addDeco('coatrack', 7, 8.6);
  addDeco('paperstack', 10, 6.3);
  addDeco('newspaper', 12, 7.6);
  addDeco('radiator', 9, 9, { w: 70 });
  addRug(9, 6.6, 3.4, 3.4, 'rgba(52,38,30,.55)');

  /* --- щитовая --- */
  addDeco('shelf', 38, 5);
  addDeco('box', 43, 5);
  addDeco('box', 44, 5.2);
  addDeco('cabinet', 37, 8);
  addDeco('table', 43, 8, { w: 86, h: 46 });
  addDeco('gurney', 39, 8.6, { rot: 0 });
  addDeco('cupboard', 37, 5);
  addDeco('toolbox', 39, 6);
  addDeco('ladder', 44, 7);
  addDeco('barrel', 42, 9);
  addDeco('paperstack', 44, 8.3);
  addDeco('radiator', 40, 9, { w: 66 });

  /* --- кухня --- */
  addDeco('counter', 8, 11, { w: 104 });
  addDeco('stove', 14, 11);
  addDeco('sink', 7, 12);
  addDeco('table', 11, 14, { w: 108 });
  addDeco('chair', 9, 14); addDeco('chair', 13, 14);
  addDeco('fridge', 7, 15);
  addDeco('box', 14, 15);
  addDeco('pot', 8, 11);
  addDeco('dishes', 11, 14);
  addDeco('cupboard', 14, 14);
  addDeco('bucket', 6.5, 13);
  addDeco('mop', 15, 12);
  addDeco('newspaper', 10, 11.3);

  /* --- душевая --- */
  addDeco('shower', 18, 12);
  addDeco('shower', 20, 12);
  addDeco('shower', 18, 14);
  addDeco('sink', 20, 15);
  addDeco('bench', 19, 13);
  addDeco('box', 17, 15);
  addDeco('mirror', 20, 14.3);
  addDeco('bucket', 18.5, 15.5);
  addDeco('mop', 21, 13);
  addDeco('curtain', 18, 11.4);
  addDeco('radiator', 19.5, 16, { w: 54 });

  /* --- прачечная --- */
  addDeco('washer', 29, 12);
  addDeco('washer', 31, 12);
  addDeco('washer', 33, 12);
  addDeco('table', 31, 15, { w: 96 });
  addDeco('box', 28, 15);
  addDeco('shelf', 33, 14);
  addDeco('laundrybasket', 30, 14);
  addDeco('laundrybasket', 33, 13);
  addDeco('cart', 32, 12);
  addDeco('mop', 35, 15);
  addDeco('radiator', 31, 16, { w: 58 });

  /* --- палата 3 --- */
  for (let i = 0; i < 3; i++) {
    addDeco('bed', 7 + i * 3, 22);
    addDeco('bed', 7 + i * 3, 25);
  }
  addDeco('nightstand', 15, 23);
  addDeco('iv', 14, 27);
  addDeco('wheelchair', 9, 27.2);
  addDeco('medcab', 15, 22);
  addDeco('cart', 12, 26);
  addDeco('paperstack', 10, 24);
  addDeco('chair', 8, 25);
  addDeco('radiator', 16, 25, { w: 58 });
  addDeco('curtain', 7, 21.4);
  addRug(11, 25, 5, 4, 'rgba(58,44,38,.35)');

  /* --- палата 7 --- */
  for (let i = 0; i < 3; i++) {
    addDeco('bed', 38 + i * 3, 22);
    addDeco('bed', 38 + i * 3, 25);
  }
  addDeco('nightstand', 37, 23);
  addDeco('iv', 46, 27);
  addDeco('cabinet', 45, 21);
  addDeco('medcab', 37, 22);
  addDeco('cart', 42, 26);
  addDeco('cot', 46, 22);
  addDeco('radiator', 46, 24, { w: 48 });
  addDeco('curtain', 36, 21.4);
  addRug(41, 25, 5, 4, 'rgba(58,44,38,.35)');

  /* --- склад --- */
  addDeco('shelf', 38, 11);
  addDeco('shelf', 42, 11);
  addDeco('shelf', 45, 11);
  addDeco('box', 38, 14); addDeco('box', 40, 14); addDeco('box', 43, 14);
  addDeco('box', 37, 15); addDeco('box', 44, 15);
  addDeco('crate', 41, 15);
  addDeco('barrel', 37, 12);
  addDeco('ladder', 45, 13);
  addDeco('toolbox', 39, 13);
  addDeco('cot', 43, 12);
  addDeco('paperstack', 40, 15);
  addDeco('bucket', 46, 16);

  /* --- вестибюль --- */
  addDeco('reception', 25, 34, { w: 150 });
  addDeco('chair', 28, 36); addDeco('chair', 29, 36);
  addDeco('plant', 22, 37);
  addDeco('plant', 21.5, 34.5);
  addDeco('clock', 27, 34);
  addDeco('coatrack', 22, 35);
  addDeco('newspaper', 26, 34.6);
  addDeco('radiator', 29, 37, { w: 54 });
  addDeco('plant', 30, 34.5);
  addRug(25, 36, 6, 3.4, 'rgba(58,32,30,.6)');

  /* --- сторожка --- */
  addDeco('desk', 2, 5);
  addDeco('chair', 3, 6);
  addDeco('shelf', 1, 4);
  addDeco('cot', 4, 8);
  addDeco('paperstack', 3, 5);
  addDeco('coatrack', 1, 8);
  addDeco('radiator', 2, 9, { w: 54 });

  /* --- архив --- */
  addDeco('bookshelf', 47, 5); addDeco('bookshelf', 49, 5);
  addDeco('bookshelf', 47, 7); addDeco('bookshelf', 49, 7);
  addDeco('filecabinet', 48, 8);
  addDeco('paperstack', 49, 6);
  addDeco('ladder', 47, 9);

  /* --- котельная --- */
  addDeco('barrel', 2, 12); addDeco('barrel', 4, 12);
  addDeco('toolbox', 3, 14);
  addDeco('ladder', 1, 15);
  addDeco('radiator', 3, 16, { w: 54 });

  /* --- гардеробная --- */
  addDeco('shelf', 48, 12); addDeco('shelf', 49, 12);
  addDeco('coatrack', 48, 15); addDeco('coatrack', 50, 15);
  addDeco('bench', 49, 14);
  addDeco('box', 50, 12);

  /* --- комната персонала --- */
  addDeco('cot', 18, 22);
  addDeco('table', 20, 25, { w: 70, h: 44 });
  addDeco('chair', 19, 26);
  addDeco('medcab', 21, 22);
  addDeco('paperstack', 18, 25);
  addDeco('mirror', 19, 23);
  addDeco('radiator', 20, 28, { w: 58 });

  /* --- ординаторская --- */
  addDeco('desk', 30, 23);
  addDeco('chair', 30, 24);
  addDeco('bookshelf', 28, 22); addDeco('bookshelf', 34, 22);
  addDeco('filecabinet', 34, 26);
  addDeco('cart', 32, 27);
  addDeco('paperstack', 31, 23);
  addDeco('radiator', 31, 28, { w: 58 });
  addDeco('coatrack', 29, 27);

  /* --- коридоры --- */
  addDeco('bench', 12, 31.5);
  addDeco('bench', 42, 31.5);
  addDeco('gurney', 17, 31, { rot: 0.12 });
  addDeco('wheelchair', 35, 31.2);
  addDeco('plant', 5.5, 31.5);
  addDeco('plant', 46, 31.5);
  addDeco('gurney', 24.8, 27.5, { rot: 1.4 });
  addDeco('bench', 30, 18.6);
  addDeco('bench', 14, 18.6);
  addDeco('cart', 28, 19);
  addDeco('mop', 33, 19);
  addDeco('bucket', 16, 19);
  addDeco('radiator', 40, 19, { w: 62 });
  addDeco('newspaper', 24, 31);
  addDeco('ladder', 43, 18.5);
  addDeco('coatrack', 5.5, 19);

  /* лампы */
  addLamp(9, 30); addLamp(19, 30); addLamp(29, 30); addLamp(39, 30);
  addLamp(9, 18); addLamp(20, 18); addLamp(31, 18); addLamp(42, 18);
  addLamp(25, 34); addLamp(11, 21); addLamp(41, 21); addLamp(25, 10.2);
  addLamp(25, 27);
  addLamp(3, 7); addLamp(49, 7); addLamp(3, 14); addLamp(49, 14);
  addLamp(19, 25); addLamp(31, 25);

  /* пятна */
  const stainSpots = [
    [9, 3.5], [20, 9.2], [39, 10.6], [7.5, 17.5], [22, 15], [26, 17],
    [12, 29.4], [30, 29.4], [26, 32.4], [8, 33], [32, 33.2], [24, 35],
    [17, 27.5], [45, 27.5], [31, 8], [13, 5], [25, 8.6], [40, 18.6]
  ];
  stainSpots.forEach(([x, y]) => addStain(x, y, rnd(16, 40)));
  for (let i = 0; i < 16; i++) addStain(rnd(6, 46), rnd(4, 37), rnd(8, 22));

  /* надписи на стенах */
  wallDecals.push({ type: 'text', x: 14.5 * TS, y: 29.6 * TS, text: 'ОНО СЛЫШИТ', size: 15, rot: 0, color: 'rgba(150,36,30,.75)' });
  wallDecals.push({ type: 'text', x: 33 * TS, y: 29.55 * TS, text: 'не беги', size: 20, rot: 0, color: 'rgba(160,150,130,.28)' });
  wallDecals.push({ type: 'text', x: 36.5 * TS, y: 9.6 * TS, text: 'ТИХО', size: 26, rot: 0, color: 'rgba(150,36,30,.5)' });
  wallDecals.push({ type: 'text', x: 24.9 * TS, y: 9.5 * TS, text: 'оно слушает', size: 14, rot: 0, color: 'rgba(190,175,145,.35)' });
  wallDecals.push({ type: 'circle', x: 25.5 * TS, y: 9.4 * TS, r: 22, color: 'rgba(200,190,160,.22)' });
  wallDecals.push({ type: 'hands', x: 30.6 * TS, y: 20.4 * TS, n: 6 });
  wallDecals.push({ type: 'hands', x: 16.6 * TS, y: 17.4 * TS, n: 4 });
  wallDecals.push({ type: 'text', x: 25.4 * TS, y: 33.5 * TS, text: 'КРОМЕ ОДНОГО', size: 13, rot: 0, color: 'rgba(150,36,30,.55)' });
  wallDecals.push({ type: 'text', x: 41.5 * TS, y: 20.4 * TS, text: '7', size: 30, rot: 0.1, color: 'rgba(150,36,30,.4)' });
  /* таблички и следы на стенах комнат */
  wallDecals.push({ type: 'text', x: 10 * TS, y: 9.6 * TS, text: 'КАБИНЕТ', size: 11, rot: 0, color: 'rgba(175,165,140,.22)' });
  wallDecals.push({ type: 'text', x: 25 * TS, y: 8.65 * TS, text: 'МОЛЕЛЬНАЯ', size: 11, rot: 0, color: 'rgba(175,165,140,.2)' });
  wallDecals.push({ type: 'text', x: 40 * TS, y: 9.6 * TS, text: 'ЩИТОВАЯ', size: 11, rot: 0, color: 'rgba(175,165,140,.22)' });
  wallDecals.push({ type: 'text', x: 10 * TS, y: 16.55 * TS, text: 'КУХНЯ', size: 11, rot: 0, color: 'rgba(175,165,140,.2)' });
  wallDecals.push({ type: 'text', x: 19 * TS, y: 16.55 * TS, text: 'ДУШЕВАЯ', size: 10, rot: 0, color: 'rgba(160,175,175,.2)' });
  wallDecals.push({ type: 'text', x: 31 * TS, y: 16.55 * TS, text: 'ПРАЧЕЧНАЯ', size: 10, rot: 0, color: 'rgba(160,175,175,.2)' });
  wallDecals.push({ type: 'text', x: 11 * TS, y: 28.6 * TS, text: 'ПАЛАТА 3', size: 11, rot: 0, color: 'rgba(175,165,140,.2)' });
  wallDecals.push({ type: 'text', x: 41 * TS, y: 28.6 * TS, text: 'ПАЛАТА 7', size: 11, rot: 0, color: 'rgba(175,165,140,.2)' });
  wallDecals.push({ type: 'text', x: 25 * TS, y: 33.6 * TS, text: 'ВЫХОД', size: 12, rot: 0, color: 'rgba(150,180,150,.28)' });
  wallDecals.push({ type: 'text', x: 11 * TS, y: 21.5 * TS, text: 'ТИШЕ', size: 16, rot: 0, color: 'rgba(150,36,30,.35)' });
  wallDecals.push({ type: 'text', x: 39 * TS, y: 21.5 * TS, text: 'ОН ЖДЁТ', size: 14, rot: 0, color: 'rgba(150,36,30,.35)' });
  wallDecals.push({ type: 'hands', x: 12.4 * TS, y: 24 * TS, n: 5 });
  wallDecals.push({ type: 'hands', x: 39 * TS, y: 26 * TS, n: 5 });
  wallDecals.push({ type: 'text', x: 2.5 * TS, y: 9.6 * TS, text: 'СТОРОЖКА', size: 10, rot: 0, color: 'rgba(175,165,140,.22)' });
  wallDecals.push({ type: 'text', x: 48.5 * TS, y: 9.6 * TS, text: 'АРХИВ', size: 10, rot: 0, color: 'rgba(175,165,140,.22)' });
  wallDecals.push({ type: 'text', x: 2.5 * TS, y: 16.6 * TS, text: 'КОТЕЛЬНАЯ', size: 10, rot: 0, color: 'rgba(175,165,140,.2)' });
  wallDecals.push({ type: 'text', x: 49 * TS, y: 16.6 * TS, text: 'ГАРДЕРОБНАЯ', size: 9, rot: 0, color: 'rgba(160,175,175,.2)' });
  wallDecals.push({ type: 'text', x: 19 * TS, y: 28.6 * TS, text: 'ПЕРСОНАЛ', size: 10, rot: 0, color: 'rgba(175,165,140,.2)' });
  wallDecals.push({ type: 'text', x: 31 * TS, y: 28.6 * TS, text: 'ОРДИНАТОРСКАЯ', size: 9, rot: 0, color: 'rgba(175,165,140,.2)' });
  wallDecals.push({ type: 'text', x: 19 * TS, y: 21.5 * TS, text: 'НЕ БУДИ ЕГО', size: 12, rot: 0, color: 'rgba(150,36,30,.35)' });
}

/* ------------------------------ записки ------------------------------ */
const NOTES = [
  {
    id: 'office', tx: 8, ty: 5, title: 'Журнал дежурного',
    kicker: 'КАБИНЕТ ЗАВЕДУЮЩЕЙ', digitPos: 0, digit: '7',
    text: `Запись девятая. Сегодня они снова пели в молельной. В два часа ночи. Детей нет уже двадцать семь лет, а пели они.\n\nЯ проверил каждую палату — пусто. Только на стенах детские ладошки. Свежие.\n\nКод от главных дверей я меняю каждую смену. Первая цифра — семь. Не записывай код в журнал. Оно читает журнал.`
  },
  {
    id: 'chapel', tx: 25, ty: 5, title: 'У алтаря',
    kicker: 'МОЛЕЛЬНАЯ', digitPos: 1, digit: '4',
    text: `Здесь нет икон. Только стены, выкрашенные белым, и круг углём — а внутри фигура без лица.\n\nПод рисунком детским почерком: «оно слушает».\n\nВторая цифра кода — четыре. И не включай свет над алтарём. Свет его будит.`
  },
  {
    id: 'ward7', tx: 44, ty: 26, title: 'Записка на подушке',
    kicker: 'ПАЛАТА 7', digitPos: 2, digit: '1',
    text: `Кровати заправлены, хотя здесь давно никого не должно быть.\n\nНа подушке — записка детским почерком: «дядя сторож, не прячься в шкафу, оно умеет ждать».\n\nТретья цифра — один. И если слышишь шаги, не беги. Бег оно слышит лучше слов.`
  },
  {
    id: 'kitchen', tx: 7, ty: 12, title: 'Кухонный лист',
    kicker: 'КУХНЯ', digitPos: -1, digit: null,
    text: `В кастрюле каша. Тёплая.\n\nНа столе двенадцать тарелок — ровно по числу детей из старого списка. Ложки лежат одинаково, черенками к окну.\n\nКто-то до сих пор кормит их ужином. Не задерживайся здесь дольше, чем нужно.`
  },
  {
    id: 'bath', tx: 18, ty: 15, title: 'Мокрые буквы',
    kicker: 'ДУШЕВАЯ', digitPos: -1, digit: null,
    text: `Из крана шла чёрная вода, и я всё равно мыл руки — они были в чём-то липком.\n\nЗеркало запотело изнутри. Я протёр его и увидел за спиной высокую тень. Обернулся — никого.\n\nБольше в зеркала здесь не смотрю. И ты не смотри.`
  },
  {
    id: 'corridor', tx: 34, ty: 18, title: 'Нацарапано на стене',
    kicker: 'СЕВЕРНЫЙ КОРИДОР', digitPos: -1, digit: null,
    text: `«ОНО СЛЫШИТ».\n\nНиже, другим почерком: «оно не видит в темноте — но чует свет».\n\nИ совсем мелко, почти в самом полу: «фонарь — это приманка».\n\nЯ всё равно хожу с фонарём. Без него здесь слишком тихо.`
  },
  {
    id: 'storage', tx: 38, ty: 12, title: 'Кладовка',
    kicker: 'СКЛАД', digitPos: -1, digit: null,
    text: `Ящики с игрушками. В каждом — по одной кукле без глаз. На обороте одной написано: «мы не хотели, чтобы оно смотрело».\n\nЕсли найдёшь предохранители, не вставляй их все сразу. Свет привлекает.\n\nХотя кого я обманываю. Темнота привлекает его ещё сильнее.`
  },
  {
    id: 'lobby', tx: 23, ty: 36, title: 'Журнал регистрации',
    kicker: 'ВЕСТИБЮЛЬ', digitPos: -1, digit: null,
    text: `Последняя запись: «14 октября. Смена сдана. Все ушли».\n\nНиже, свежими чернилами: «КРОМЕ ОДНОГО».\n\nКлюч от входной двери не нужен — нужен код. Три цифры спрятаны в записках.\n\nПрости, что втянул тебя в это. — В.`
  },
  {
    id: 'watchorder', tx: 3, ty: 6, title: 'Приказ №17',
    kicker: 'СТОРОЖКА', digitPos: -1, digit: null,
    text: `Смена длится до рассвета. Проверить щитовую, молельную, палаты. Не включать свет без нужды.\n\nЕсли оно найдёт тебя — считай, что у тебя три жизни. Третья смерть в этом здании уже не возвращает сторожа. Он остаётся здесь, и детей становится на одного больше.\n\nПоэтому береги жизни. Они не бесконечны.`
  },
  {
    id: 'archive', tx: 48, ty: 6, title: 'Дело №41',
    kicker: 'АРХИВ', digitPos: -1, digit: null,
    text: `Санаторий «Сосновый бор». 1949—1956. Лечение светом и тишиной.\n\nИз отчёта врача: «Дети перестали плакать, когда в палатах выключили лампы. Они говорили, что в темноте кто-то поёт. Мы решили, что это бред. Мы ошиблись».\n\nПосле 1956 года в деле нет ни одного имени. Только круги на полях.`
  },
  {
    id: 'boiler', tx: 3, ty: 14, title: 'Аварийный журнал',
    kicker: 'КОТЕЛЬНАЯ', digitPos: -1, digit: null,
    text: `Котёл давно холодный, но трубы всё ещё стучат по ночам.\n\nИнженер писал: «Предохранители разнесли по палатам и мастерской. Щитовая без них мертва».\n\nЕсли найдёшь переносную лампу — не ставь её рядом с дверью. Свет его будит, а тень от двери похожа на человека.`
  },
  {
    id: 'cloak', tx: 49, ty: 13, title: 'Список смены',
    kicker: 'ГАРДЕРОБНАЯ', digitPos: -1, digit: null,
    text: `В шкафу висит твоя форма. Она ещё тёплая, хотя смена закончилась двадцать семь лет назад.\n\nВ кармане — старые кроссовки. Поставь их рядом с дверью. В них бегаешь быстрее и почти не шумишь. Но оно всё равно чует свет.\n\nИмя в списке написано поверх старого. Твоё.`
  },
  {
    id: 'staff', tx: 19, ty: 25, title: 'Письмо матери',
    kicker: 'КОМНАТА ПЕРСОНАЛА', digitPos: -1, digit: null,
    text: `«Сынок, если найдёшь это письмо — не ищи меня в молельной. Я ушла к детям сама.\n\nОно не злое. Оно просто не понимает, что мы уже ушли. Оно слушает и ждёт, чтобы кто-нибудь снова включил свет и позвал их по именам».\n\nПисьмо оборвано на полуслове.`
  },
  {
    id: 'doctor', tx: 31, ty: 24, title: 'Последний сеанс',
    kicker: 'ОРДИНАТОРСКАЯ', digitPos: -1, digit: null,
    text: `«Сеанс прекращён. Пациенты не отвечают на свет.\n\nЯ запер дверь и оставил ключ под ковриком. Если вернёшься — не говори им, что ты один. Они считают сторожей, и если услышат, что пришёл только один, поймут, что второй уже здесь».\n\nКлюч под ковриком не нашли.`
  }
];

/* ------------------------------ объекты ------------------------------ */
const objects = [];

function addObject(o) {
  o.x = (o.tx + 0.5) * TS;
  o.y = (o.ty + 0.5) * TS;
  o.phase = rnd(0, 10);
  objects.push(o);
  return o;
}

function setupObjects() {
  objects.length = 0;

  addObject({ kind: 'fuse', tx: 15, ty: 22, r: 50 });
  addObject({ kind: 'fuse', tx: 33, ty: 15, r: 50 });
  addObject({ kind: 'fuse', tx: 45, ty: 15, r: 50 });

  addObject({ kind: 'battery', tx: 22, ty: 36, r: 46 });
  addObject({ kind: 'battery', tx: 13, ty: 14, r: 46 });
  addObject({ kind: 'battery', tx: 9, ty: 27, r: 46 });
  addObject({ kind: 'battery', tx: 38, ty: 8, r: 46 });
  addObject({ kind: 'battery', tx: 44, ty: 31, r: 46 });
  addObject({ kind: 'battery', tx: 48, ty: 8, r: 46 });
  addObject({ kind: 'battery', tx: 19, ty: 27, r: 46 });
  addObject({ kind: 'battery', tx: 34, ty: 27, r: 46 });

  addObject({ kind: 'stunner', tx: 44, ty: 13, r: 52 });
  addObject({ kind: 'lamp', tx: 2, ty: 8, r: 54 });
  addObject({ kind: 'sneakers', tx: 49, ty: 15, r: 54 });

  NOTES.forEach(n => addObject({
    kind: 'note', tx: n.tx, ty: n.ty, r: 46,
    noteId: n.id, digitPos: n.digitPos, digit: n.digit, read: false
  }));

  addObject({ kind: 'locker', tx: 29, ty: 34, r: 56 });
  addObject({ kind: 'locker', tx: 7, ty: 27, r: 56 });
  addObject({ kind: 'locker', tx: 13, ty: 8, r: 56 });
  addObject({ kind: 'locker', tx: 29, ty: 11, r: 56 });
  addObject({ kind: 'locker', tx: 44, ty: 22, r: 56 });
  addObject({ kind: 'locker', tx: 39, ty: 12, r: 56 });
  addObject({ kind: 'locker', tx: 18, ty: 12, r: 56 });
  addObject({ kind: 'locker', tx: 6,  ty: 14, r: 56 });
  addObject({ kind: 'locker', tx: 22, ty: 35, r: 56 });
  addObject({ kind: 'locker', tx: 49, ty: 11, r: 56 });
  addObject({ kind: 'locker', tx: 50, ty: 16, r: 56 });
  addObject({ kind: 'locker', tx: 18, ty: 27, r: 56 });
  addObject({ kind: 'locker', tx: 34, ty: 21, r: 56 });
  addObject({ kind: 'locker', tx: 4, ty: 6, r: 56 });
  addObject({ kind: 'locker', tx: 49, ty: 9, r: 56 });

  addObject({ kind: 'breaker', tx: 40, ty: 4, r: 72 });
  addObject({ kind: 'keypad', tx: 30, ty: 36, r: 64 });
  addObject({ kind: 'exit', tx: 25, ty: 37, r: 86 });
}

/* пешком проверяем связность карты — полезно при отладке */
function levelConnectedFrom(sx, sy) {
  const seen = new Set();
  const q = [[sx, sy]];
  seen.add(sx + ':' + sy);
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (solidTile(nx, ny)) continue;
      const k = nx + ':' + ny;
      if (seen.has(k)) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen;
}

buildMap();
buildDecor();
setupObjects();
