/* ============================================================
   РЕНДЕР — свет, туман, мир, существо, зерно
   ============================================================ */
'use strict';

const cvs = document.getElementById('game');
const ctx = cvs.getContext('2d');
const lcv = document.createElement('canvas');
const lctx = lcv.getContext('2d');
const mm = document.getElementById('minimap');
const mmctx = mm.getContext('2d');

let VW = window.innerWidth;
let VH = window.innerHeight;
let DPR = 1;
let baseZoom = 1;

const cam = { x: 25.5 * TS, y: 34 * TS, z: 1, shake: 0 };
let uiTime = 0;

const grainCanvases = [];
let grainPatterns = [];

function resizeCanvas() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  VW = window.innerWidth;
  VH = window.innerHeight;
  cvs.width = Math.round(VW * DPR);
  cvs.height = Math.round(VH * DPR);
  cvs.style.width = VW + 'px';
  cvs.style.height = VH + 'px';
  lcv.width = cvs.width;
  lcv.height = cvs.height;
  baseZoom = clamp(Math.min(VW, VH) / 760, 0.82, 1.32);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  lctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
  buildGrain();
}

function buildGrain() {
  grainCanvases.length = 0;
  grainPatterns = [];
  for (let n = 0; n < 3; n++) {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 160;
    const g = c.getContext('2d');
    const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v;
      img.data[i + 3] = Math.random() < 0.55 ? 255 : 0;
    }
    g.putImageData(img, 0, 0);
    grainCanvases.push(c);
    grainPatterns.push(ctx.createPattern(c, 'repeat'));
  }
}

window.addEventListener('resize', () => { resizeCanvas(); drawMinimap(); });
resizeCanvas();

/* --------------------------- вспомогательное --------------------------- */
function w2s(x, y, camX, camY) {
  return {
    x: (x - camX) * cam.z + VW / 2,
    y: (y - camY) * cam.z + VH / 2
  };
}

function shadowEllipse(x, y, rx, ry, a) {
  ctx.fillStyle = 'rgba(0,0,0,' + (a == null ? 0.4 : a) + ')';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* --------------------------- пол и стены --------------------------- */
const wallShadeCache = new Map();

function drawFloorTile(tx, ty) {
  const st = floorStyleAt(tx, ty);
  const h = hash2(tx, ty);
  const alt = h > 0.5;
  const jitter = (h - 0.5) * 7;
  let r = (alt ? st.alt[0] : st.base[0]) + jitter;
  let g = (alt ? st.alt[1] : st.base[1]) + jitter;
  let b = (alt ? st.alt[2] : st.base[2]) + jitter;

  const rid = roomId[ty][tx];
  if (rid >= 0) {
    const style = ROOMS[rid].style;
    if (style === 3) {
      const checker = (tx + ty) % 2 === 0;
      if (checker) { r -= 7; g -= 7; b -= 6; }
    }
    if (style === 6) {
      const checker = ((tx * 0.5 + 0.5) | 0) !== ((ty * 0.5 + 0.5) | 0);
      if ((ty === 34 || ty === 37) && Math.abs(tx - 25.5) > 2) { /* полосы */ }
      if (checker) { r += 5; g += 4; b += 2; }
    }
  }

  ctx.fillStyle = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  ctx.fillRect(tx * TS, ty * TS, TS, TS);

  ctx.strokeStyle = st.line;
  ctx.lineWidth = 1;
  ctx.strokeRect(tx * TS + 0.5, ty * TS + 0.5, TS - 1, TS - 1);

  if (h > 0.93) {
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    ctx.fillRect(tx * TS + 5, ty * TS + 5, TS - 10, 2);
  }
}

function drawWallTile(tx, ty) {
  const h = hash2(tx * 3, ty * 5);
  const x = tx * TS, y = ty * TS;
  const base = 18 + (h * 5 | 0);
  ctx.fillStyle = 'rgb(' + base + ',' + (base + 2) + ',' + (base + 5) + ')';
  ctx.fillRect(x, y, TS, TS);

  const upFloor = !solidTile(tx, ty - 1);
  const downFloor = !solidTile(tx, ty + 1);
  const leftFloor = !solidTile(tx - 1, ty);
  const rightFloor = !solidTile(tx + 1, ty);

  if (upFloor) {
    ctx.fillStyle = 'rgba(130,135,145,.14)';
    ctx.fillRect(x, y, TS, 3);
  }
  if (downFloor) {
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(x, y + TS - 5, TS, 5);
    ctx.fillStyle = 'rgba(60,64,72,.28)';
    ctx.fillRect(x, y + TS - 8, TS, 3);
  }
  if (leftFloor) {
    ctx.fillStyle = 'rgba(120,126,136,.08)';
    ctx.fillRect(x, y, 2, TS);
  }
  if (rightFloor) {
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.fillRect(x + TS - 2, y, 2, TS);
  }

  if (h > 0.86) {
    ctx.strokeStyle = 'rgba(0,0,0,.4)';
    ctx.beginPath();
    ctx.moveTo(x + 7, y + 6);
    ctx.lineTo(x + 12, y + 16);
    ctx.lineTo(x + 9, y + 26);
    ctx.stroke();
  }
  if (h < 0.09) {
    ctx.fillStyle = 'rgba(70,90,70,.09)';
    ctx.fillRect(x + 4, y + 10, TS - 8, TS - 20);
  }
}

function drawWorld(camX, camY) {
  const viewL = camX - VW / 2 / cam.z;
  const viewT = camY - VH / 2 / cam.z;
  const viewR = camX + VW / 2 / cam.z;
  const viewB = camY + VH / 2 / cam.z;
  const x0 = clamp(Math.floor(viewL / TS) - 1, 0, MAPW - 1);
  const x1 = clamp(Math.ceil(viewR / TS) + 1, 0, MAPW - 1);
  const y0 = clamp(Math.floor(viewT / TS) - 1, 0, MAPH - 1);
  const y1 = clamp(Math.ceil(viewB / TS) + 1, 0, MAPH - 1);

  /* пол */
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (grid[y][x] === FLOOR) drawFloorTile(x, y);
    }
  }

  /* ковры */
  for (const r of rugs) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = r.color;
    roundRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,150,110,.13)';
    ctx.lineWidth = 3;
    roundRect(r.x - r.w / 2 + 8, r.y - r.h / 2 + 8, r.w - 16, r.h - 16, 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(r.x - r.w / 2 + 14, r.y);
    ctx.lineTo(r.x + r.w / 2 - 14, r.y);
    ctx.stroke();
    ctx.restore();
  }

  /* пятна */
  for (const s of stains) {
    if (s.x < viewL - 60 || s.x > viewR + 60 || s.y < viewT - 60 || s.y > viewB + 60) continue;
    const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
    grad.addColorStop(0, 'rgba(' + s.hue + ',' + s.a + ')');
    grad.addColorStop(0.6, 'rgba(' + s.hue + ',' + s.a * 0.6 + ')');
    grad.addColorStop(1, 'rgba(' + s.hue + ',0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.r, s.r * 0.62, 0.4, 0, TAU);
    ctx.fill();
  }

  /* стены */
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (grid[y][x] === WALL) drawWallTile(x, y);
    }
  }

  /* надписи и рисунки на стенах */
  for (const d of wallDecals) {
    if (d.x < viewL - 100 || d.x > viewR + 100 || d.y < viewT - 100 || d.y > viewB + 100) continue;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot || 0);
    if (d.type === 'text') {
      ctx.fillStyle = d.color || 'rgba(160,40,30,.6)';
      ctx.font = (d.size || 16) + 'px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.text, 0, 0);
    } else if (d.type === 'circle') {
      ctx.strokeStyle = d.color || 'rgba(180,170,150,.2)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, d.r || 20, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 20, 0, 0, TAU);
      ctx.fill();
    } else if (d.type === 'hands') {
      for (let i = 0; i < (d.n || 5); i++) {
        const hx = (i % 3) * 20 - 20 + rnd(-4, 4);
        const hy = Math.floor(i / 3) * 24 - 12 + rnd(-4, 4);
        ctx.fillStyle = 'rgba(120,26,20,.35)';
        for (let f = 0; f < 4; f++) {
          ctx.beginPath();
          ctx.ellipse(hx - 5 + f * 3.4, hy - 7, 1.6, 6, f * 0.15, 0, TAU);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.ellipse(hx, hy, 7, 8, 0.2, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* тёмные углы под стенами (объём) */
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (grid[y][x] !== FLOOR) continue;
      if (solidTile(x, y - 1)) {
        const g = ctx.createLinearGradient(0, y * TS, 0, y * TS + 16);
        g.addColorStop(0, 'rgba(0,0,0,.42)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x * TS, y * TS, TS, 16);
      }
    }
  }
  ctx.restore();
}

/* --------------------------- декорации --------------------------- */
function drawDeco(d) {
  const x = d.x, y = d.y;
  if (x < cam.x - VW / 2 / cam.z - 120 || x > cam.x + VW / 2 / cam.z + 120 ||
      y < cam.y - VH / 2 / cam.z - 120 || y > cam.y + VH / 2 / cam.z + 120) return;

  ctx.save();
  ctx.translate(x, y);
  if (d.rot) ctx.rotate(d.rot);

  switch (d.type) {
    case 'bed': {
      shadowEllipse(2, 8, 28, 40, 0.32);
      ctx.fillStyle = '#2c241d';
      roundRect(-24, -42, 48, 84, 4); ctx.fill();
      ctx.fillStyle = '#5b554a';
      roundRect(-21, -39, 42, 78, 3); ctx.fill();
      ctx.fillStyle = '#736c5e';
      roundRect(-19, -37, 38, 26, 3); ctx.fill();
      ctx.fillStyle = '#8d8677';
      roundRect(-16, -35, 32, 14, 3); ctx.fill();
      ctx.fillStyle = '#4b443b';
      roundRect(-20, 2, 40, 34, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.28)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-20, 2); ctx.lineTo(20, 2); ctx.stroke();
      break;
    }
    case 'desk': {
      shadowEllipse(0, 14, 40, 14, 0.35);
      ctx.fillStyle = '#3a2c21';
      roundRect(-38, -18, 76, 40, 3); ctx.fill();
      ctx.fillStyle = '#54402f';
      roundRect(-35, -16, 70, 34, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-31, -12, 28, 12);
      ctx.strokeRect(4, -12, 26, 12);
      ctx.fillStyle = '#2b2018';
      ctx.fillRect(-30, 18, 8, 10);
      ctx.fillRect(22, 18, 8, 10);
      ctx.fillStyle = '#9c9282';
      ctx.fillRect(-8, -10, 22, 14);
      break;
    }
    case 'chair': {
      shadowEllipse(0, 8, 14, 8, 0.3);
      ctx.fillStyle = '#392c22';
      roundRect(-12, -10, 24, 24, 3); ctx.fill();
      ctx.fillStyle = '#4a3a2c';
      roundRect(-11, -20, 22, 12, 2); ctx.fill();
      break;
    }
    case 'shelf': {
      shadowEllipse(0, 12, 46, 10, 0.3);
      ctx.fillStyle = '#2a211a';
      roundRect(-46, -16, 92, 34, 2); ctx.fill();
      ctx.fillStyle = '#413227';
      for (let i = 0; i < 3; i++) {
        roundRect(-43 + i * 29, -13, 26, 28, 1); ctx.fill();
      }
      ctx.fillStyle = 'rgba(150,130,100,.25)';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(-40 + i * 29, -8, 8, 18);
        ctx.fillRect(-29 + i * 29, -3, 9, 13);
      }
      break;
    }
    case 'cabinet': {
      ctx.fillStyle = '#2b251f';
      roundRect(-24, -18, 48, 36, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(150,130,100,.18)';
      ctx.strokeRect(-21, -15, 18, 30);
      ctx.strokeRect(3, -15, 18, 30);
      break;
    }
    case 'table': {
      const w = d.w || 90, h = d.h || 52;
      shadowEllipse(0, h * 0.18, w * 0.5, h * 0.22, 0.32);
      ctx.fillStyle = '#33271e';
      roundRect(-w / 2, -h / 2, w, h, 3); ctx.fill();
      ctx.fillStyle = '#4e3b2c';
      roundRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 2); ctx.fill();
      break;
    }
    case 'counter': {
      const w = d.w || 100;
      shadowEllipse(0, 12, w / 2, 12, 0.3);
      ctx.fillStyle = '#3a3d3e';
      roundRect(-w / 2, -14, w, 32, 2); ctx.fill();
      ctx.fillStyle = '#565b59';
      roundRect(-w / 2 + 2, -16, w - 4, 12, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.25)';
      for (let i = 1; i < 4; i++) {
        const lx = -w / 2 + (w / 4) * i;
        ctx.beginPath(); ctx.moveTo(lx, -4); ctx.lineTo(lx, 16); ctx.stroke();
      }
      break;
    }
    case 'stove': {
      ctx.fillStyle = '#313537';
      roundRect(-26, -26, 52, 52, 3); ctx.fill();
      ctx.fillStyle = '#1c1f21';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(-12 + (i % 2) * 24, -12 + Math.floor(i / 2) * 24, 7, 0, TAU);
        ctx.fill();
      }
      break;
    }
    case 'sink': {
      ctx.fillStyle = '#3a3d3e';
      roundRect(-22, -14, 44, 30, 3); ctx.fill();
      ctx.fillStyle = '#1b1e20';
      ctx.beginPath(); ctx.ellipse(0, 0, 15, 10, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6c7270';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -20); ctx.stroke();
      break;
    }
    case 'fridge': {
      ctx.fillStyle = '#33383a';
      roundRect(-24, -28, 48, 58, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(180,190,190,.16)';
      ctx.strokeRect(-21, -25, 42, 22);
      ctx.fillStyle = '#555b5b';
      ctx.fillRect(16, -8, 3, 26);
      break;
    }
    case 'shower': {
      ctx.fillStyle = 'rgba(30,36,40,.85)';
      ctx.fillRect(-28, -28, 56, 56);
      ctx.strokeStyle = 'rgba(140,150,150,.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-28, -28, 56, 56);
      ctx.fillStyle = '#1a1d20';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(150,160,160,.25)';
      ctx.beginPath(); ctx.arc(-20, -20, 12, 0, Math.PI / 2); ctx.stroke();
      break;
    }
    case 'washer': {
      shadowEllipse(0, 20, 22, 8, 0.28);
      ctx.fillStyle = '#3d4244';
      roundRect(-23, -23, 46, 46, 4); ctx.fill();
      ctx.fillStyle = '#141718';
      ctx.beginPath(); ctx.arc(0, 2, 14, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(160,180,180,.18)';
      ctx.beginPath(); ctx.arc(0, 2, 10, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(180,190,190,.3)';
      ctx.fillRect(-16, -18, 20, 3);
      break;
    }
    case 'bench': {
      ctx.fillStyle = '#33271d';
      roundRect(-44, -10, 88, 22, 2); ctx.fill();
      ctx.fillStyle = '#4a382a';
      roundRect(-44, -14, 88, 8, 2); ctx.fill();
      break;
    }
    case 'altar': {
      shadowEllipse(0, 16, 66, 18, 0.4);
      ctx.fillStyle = '#2e2c2b';
      roundRect(-68, -26, 136, 52, 3); ctx.fill();
      ctx.fillStyle = '#4b4741';
      roundRect(-64, -23, 128, 44, 2); ctx.fill();
      ctx.fillStyle = '#77705f';
      roundRect(-52, -20, 104, 30, 2); ctx.fill();
      ctx.fillStyle = '#4b2a22';
      ctx.beginPath(); ctx.ellipse(0, -4, 16, 10, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(200,180,140,.4)';
      ctx.beginPath(); ctx.arc(0, -6, 4, 0, TAU); ctx.fill();
      break;
    }
    case 'pew': {
      shadowEllipse(0, 8, 52, 9, 0.3);
      ctx.fillStyle = '#392b20';
      roundRect(-52, -12, 104, 26, 2); ctx.fill();
      ctx.fillStyle = '#51402f';
      roundRect(-52, -16, 104, 8, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.moveTo(-52, 2); ctx.lineTo(52, 2); ctx.stroke();
      break;
    }
    case 'candelabra': {
      ctx.fillStyle = '#211c18';
      ctx.fillRect(-2, -18, 4, 32);
      ctx.fillRect(-12, 12, 24, 4);
      const flick = 0.7 + Math.sin(uiTime * 11 + d.x) * 0.18 + Math.random() * 0.12;
      ctx.fillStyle = 'rgba(255,190,90,' + flick + ')';
      ctx.beginPath(); ctx.ellipse(-10, -20, 2.6, 5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(10, -20, 2.6, 5, 0, 0, TAU); ctx.fill();
      break;
    }
    case 'gurney': {
      shadowEllipse(0, 8, 38, 14, 0.3);
      ctx.fillStyle = '#3b3f42';
      roundRect(-38, -16, 76, 32, 4); ctx.fill();
      ctx.fillStyle = '#6d6c64';
      roundRect(-34, -13, 68, 26, 3); ctx.fill();
      ctx.fillStyle = '#8a887c';
      roundRect(-30, -10, 26, 20, 2); ctx.fill();
      ctx.fillStyle = '#222526';
      ctx.beginPath(); ctx.arc(-28, 20, 4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(28, 20, 4, 0, TAU); ctx.fill();
      break;
    }
    case 'wheelchair': {
      ctx.strokeStyle = '#4a5052';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 4, 15, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#2c3032';
      roundRect(-10, -8, 20, 18, 3); ctx.fill();
      ctx.fillStyle = '#3c4143';
      roundRect(-8, 12, 16, 5, 2); ctx.fill();
      break;
    }
    case 'iv': {
      ctx.strokeStyle = '#585f60';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 22); ctx.stroke();
      ctx.fillStyle = 'rgba(170,190,185,.35)';
      roundRect(-6, -24, 12, 20, 3); ctx.fill();
      ctx.fillStyle = '#3a3f40';
      ctx.fillRect(-10, 20, 20, 3);
      break;
    }
    case 'box': {
      ctx.fillStyle = '#4a3b2b';
      roundRect(-15, -13, 30, 26, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.3)';
      ctx.strokeRect(-15, -13, 30, 26);
      ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.stroke();
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#3b2f24';
      roundRect(-18, -18, 36, 36, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(160,130,90,.25)';
      ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(18, 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(18, -18); ctx.lineTo(-18, 18); ctx.stroke();
      break;
    }
    case 'plant': {
      ctx.fillStyle = '#3a3027';
      roundRect(-10, 4, 20, 16, 3); ctx.fill();
      ctx.fillStyle = '#2e3a2c';
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.3;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 9, -4 + Math.sin(a) * 8, 5, 11, a, 0, TAU);
        ctx.fill();
      }
      break;
    }
    case 'reception': {
      const w = d.w || 140;
      shadowEllipse(0, 20, w / 2, 14, 0.36);
      ctx.fillStyle = '#2b211a';
      roundRect(-w / 2, -18, w, 40, 3); ctx.fill();
      ctx.fillStyle = '#463729';
      roundRect(-w / 2 + 4, -15, w - 8, 12, 2); ctx.fill();
      ctx.fillStyle = '#33281f';
      roundRect(-w / 2 + 6, 0, w - 12, 18, 2); ctx.fill();
      ctx.fillStyle = '#8a8474';
      roundRect(-20, -12, 26, 4, 1); ctx.fill();
      ctx.fillStyle = 'rgba(120,170,120,.25)';
      ctx.fillRect(20, -12, 18, 12);
      break;
    }
    case 'clock': {
      ctx.fillStyle = '#201b17';
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(200,190,160,.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(5, 3); ctx.stroke();
      break;
    }
    case 'bookshelf': {
      shadowEllipse(0, 16, 34, 8, 0.32);
      ctx.fillStyle = '#2b2119';
      roundRect(-30, -18, 60, 40, 2); ctx.fill();
      ctx.fillStyle = '#3d2e22';
      roundRect(-27, -15, 54, 34, 1); ctx.fill();
      ctx.fillStyle = '#241a13';
      for (let s = 0; s < 3; s++) ctx.fillRect(-25, -12 + s * 11, 50, 2);
      const palettes = ['#6a3c32', '#4b5b4a', '#5a4a63', '#7a6240', '#394b57', '#6b4b3a'];
      for (let s = 0; s < 3; s++) {
        for (let i = 0; i < 9; i++) {
          const k = Math.abs(Math.sin(d.x * 0.07 + s * 13 + i * 3.1));
          const bx = -24 + i * 5.4 + (k > 0.7 ? 1 : 0);
          const bw = 3.4 + k * 1.6;
          const bh = 6 + (1 - k) * 2;
          ctx.fillStyle = palettes[Math.floor(k * palettes.length) % palettes.length];
          ctx.fillRect(bx, -10 + s * 11 - bh, bw, bh);
        }
      }
      break;
    }
    case 'filecabinet': {
      shadowEllipse(0, 13, 22, 7, 0.3);
      ctx.fillStyle = '#3a3f40';
      roundRect(-21, -18, 42, 38, 2); ctx.fill();
      ctx.fillStyle = '#4d5354';
      roundRect(-18, -15, 36, 15, 1); ctx.fill();
      roundRect(-18, 2, 36, 15, 1); ctx.fill();
      ctx.fillStyle = '#8b8d85';
      ctx.fillRect(-6, -9, 12, 3);
      ctx.fillRect(-6, 8, 12, 3);
      ctx.fillStyle = '#b8b09a';
      ctx.fillRect(8, 0, 18, 12);
      ctx.strokeStyle = 'rgba(0,0,0,.25)';
      ctx.strokeRect(8, 0, 18, 12);
      break;
    }
    case 'paperstack': {
      ctx.save();
      ctx.rotate(0.2 + Math.sin(d.x) * 0.1);
      ctx.fillStyle = '#9c9582';
      ctx.fillRect(-13, -9, 26, 18);
      ctx.rotate(-0.3);
      ctx.fillStyle = '#b9b09a';
      ctx.fillRect(-12, -8, 24, 16);
      ctx.strokeStyle = 'rgba(70,60,45,.35)';
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.moveTo(-8, -5 + i * 3); ctx.lineTo(7, -5 + i * 3); ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'coatrack': {
      shadowEllipse(0, 11, 14, 6, 0.28);
      ctx.strokeStyle = '#4b3a2b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-13, -14); ctx.lineTo(13, -14); ctx.stroke();
      ctx.fillStyle = '#3d4743';
      ctx.beginPath(); ctx.ellipse(-10, -2, 6, 13, -0.16, 0, TAU); ctx.fill();
      ctx.fillStyle = '#4a3a34';
      ctx.beginPath(); ctx.ellipse(8, -1, 6, 12, 0.18, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2b211a';
      ctx.beginPath(); ctx.arc(0, -20, 4, 0, TAU); ctx.fill();
      break;
    }
    case 'radiator': {
      const w = d.w || 76;
      ctx.fillStyle = '#5a5e5c';
      roundRect(-w / 2, -6, w, 14, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.32)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 9; i++) {
        const x = -w / 2 + (w / 9) * i;
        ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x, 8); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(180,190,185,.16)';
      ctx.fillRect(-w / 2 + 2, -5, w - 4, 3);
      break;
    }
    case 'candlestick': {
      const flick = 0.6 + Math.sin(uiTime * 12 + d.x * 0.3) * 0.2;
      ctx.fillStyle = '#9a8f74';
      roundRect(-2, -4, 4, 14, 1); ctx.fill();
      ctx.fillStyle = '#d8cdae';
      roundRect(-2.5, -11, 5, 8, 1); ctx.fill();
      ctx.fillStyle = 'rgba(255,190,95,' + flick + ')';
      ctx.beginPath(); ctx.ellipse(0, -13, 2.2, 4.4, 0, 0, TAU); ctx.fill();
      break;
    }
    case 'cupboard': {
      shadowEllipse(0, 14, 26, 7, 0.3);
      ctx.fillStyle = '#32271e';
      roundRect(-23, -20, 46, 42, 2); ctx.fill();
      ctx.fillStyle = '#47372a';
      roundRect(-20, -17, 18, 36, 1); ctx.fill();
      roundRect(2, -17, 18, 36, 1); ctx.fill();
      ctx.fillStyle = '#a08b63';
      ctx.fillRect(-5, -2, 2, 6);
      ctx.fillRect(3, -2, 2, 6);
      break;
    }
    case 'bucket': {
      shadowEllipse(0, 8, 10, 4, 0.28);
      ctx.fillStyle = '#4b5152';
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1d2223';
      ctx.beginPath(); ctx.ellipse(0, -1, 7, 5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(170,180,175,.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, -2, 11, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      break;
    }
    case 'mop': {
      ctx.strokeStyle = '#6a5336';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(2, -24); ctx.lineTo(-3, 10); ctx.stroke();
      ctx.fillStyle = '#7d7a67';
      ctx.beginPath(); ctx.ellipse(-4, 13, 9, 6, -0.35, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(40,40,35,.4)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-10 + i * 3, 9); ctx.lineTo(-11 + i * 3, 17); ctx.stroke();
      }
      break;
    }
    case 'mirror': {
      ctx.save();
      ctx.rotate(d.rot || 0);
      ctx.fillStyle = '#2b2620';
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 24, 0, 0, TAU); ctx.fill();
      const mg = ctx.createLinearGradient(-12, -18, 12, 18);
      mg.addColorStop(0, 'rgba(150,165,165,.28)');
      mg.addColorStop(0.5, 'rgba(80,95,100,.22)');
      mg.addColorStop(1, 'rgba(40,48,52,.4)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 19, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(210,220,215,.12)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(9, 10); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'laundrybasket': {
      shadowEllipse(0, 9, 14, 6, 0.3);
      ctx.fillStyle = '#6a563c';
      roundRect(-15, -10, 30, 22, 5); ctx.fill();
      ctx.strokeStyle = 'rgba(35,28,20,.35)';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(-14, i * 4); ctx.lineTo(14, i * 4); ctx.stroke();
      }
      ctx.fillStyle = '#b6b0a0';
      ctx.beginPath(); ctx.ellipse(-5, -8, 7, 4, 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8b7c70';
      ctx.beginPath(); ctx.ellipse(5, -7, 6, 4, -0.2, 0, TAU); ctx.fill();
      break;
    }
    case 'cart': {
      shadowEllipse(0, 12, 20, 6, 0.3);
      ctx.fillStyle = '#4b5455';
      roundRect(-20, -14, 40, 28, 2); ctx.fill();
      ctx.fillStyle = '#777e7a';
      roundRect(-18, -12, 36, 10, 1); ctx.fill();
      roundRect(-18, 2, 36, 10, 1); ctx.fill();
      ctx.fillStyle = 'rgba(150,200,195,.35)';
      for (let i = 0; i < 3; i++) roundRect(-12 + i * 10, -11, 5, 8, 1), ctx.fill();
      ctx.fillStyle = '#222627';
      ctx.beginPath(); ctx.arc(-13, 17, 3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(13, 17, 3, 0, TAU); ctx.fill();
      break;
    }
    case 'medcab': {
      ctx.fillStyle = '#465052';
      roundRect(-20, -22, 40, 46, 2); ctx.fill();
      ctx.fillStyle = 'rgba(150,180,180,.18)';
      roundRect(-17, -19, 15, 40, 1); ctx.fill();
      roundRect(2, -19, 15, 40, 1); ctx.fill();
      ctx.strokeStyle = 'rgba(20,25,25,.5)';
      ctx.strokeRect(-17, -19, 15, 40);
      ctx.strokeRect(2, -19, 15, 40);
      ctx.fillStyle = '#9fb3ac';
      ctx.fillRect(-2, -2, 4, 6);
      for (let s = 0; s < 2; s++) {
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = s ? 'rgba(190,210,200,.3)' : 'rgba(190,160,120,.3)';
          ctx.fillRect(-14 + i * 4.5, -14 + s * 20, 3, 9);
          ctx.fillRect(4 + i * 4.5, -14 + s * 20, 3, 9);
        }
      }
      break;
    }
    case 'barrel': {
      shadowEllipse(0, 10, 15, 6, 0.3);
      ctx.fillStyle = '#3d4340';
      roundRect(-15, -16, 30, 34, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(180,185,175,.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, -16, 14, 5, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-15, -2); ctx.lineTo(15, -2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-15, 8); ctx.lineTo(15, 8); ctx.stroke();
      break;
    }
    case 'ladder': {
      ctx.strokeStyle = '#6a5236';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-12, -24); ctx.lineTo(-9, 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -24); ctx.lineTo(9, 18); ctx.stroke();
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const y = -18 + i * 9;
        ctx.beginPath(); ctx.moveTo(-11 + i * 0.4, y); ctx.lineTo(11 - i * 0.4, y); ctx.stroke();
      }
      break;
    }
    case 'toolbox': {
      shadowEllipse(0, 8, 14, 5, 0.3);
      ctx.fillStyle = '#7a4b2d';
      roundRect(-16, -10, 32, 22, 2); ctx.fill();
      ctx.fillStyle = '#945c36';
      roundRect(-14, -8, 28, 8, 1); ctx.fill();
      ctx.strokeStyle = '#3a2a20';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -10, 6, Math.PI, TAU); ctx.stroke();
      ctx.fillStyle = '#b9a27a';
      ctx.fillRect(-9, 4, 18, 2);
      break;
    }
    case 'cot': {
      shadowEllipse(0, 8, 24, 16, 0.3);
      ctx.fillStyle = '#3c4142';
      roundRect(-20, -28, 40, 58, 3); ctx.fill();
      ctx.fillStyle = '#666d69';
      roundRect(-17, -25, 34, 52, 2); ctx.fill();
      ctx.fillStyle = '#8d9086';
      roundRect(-15, -23, 30, 16, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.3)';
      ctx.beginPath(); ctx.moveTo(-17, -4); ctx.lineTo(17, -4); ctx.stroke();
      break;
    }
    case 'newspaper': {
      ctx.save();
      ctx.rotate(-0.12 + Math.sin(d.x) * 0.08);
      ctx.fillStyle = '#a9a392';
      ctx.fillRect(-16, -10, 32, 20);
      ctx.fillStyle = '#8d8878';
      ctx.fillRect(-2, -10, 2, 20);
      ctx.strokeStyle = 'rgba(60,55,45,.35)';
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 7; i++) {
        const y = -8 + i * 2.6;
        ctx.beginPath(); ctx.moveTo(-14, y); ctx.lineTo(-4, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(14, y); ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'curtain': {
      ctx.fillStyle = 'rgba(82,64,54,.85)';
      roundRect(-24, -8, 48, 18, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(25,20,18,.28)';
      for (let i = 1; i < 6; i++) {
        const x = -24 + (48 / 6) * i;
        ctx.beginPath(); ctx.moveTo(x, -7); ctx.lineTo(x + Math.sin(i) * 2, 9); ctx.stroke();
      }
      break;
    }
    case 'pot': {
      ctx.fillStyle = '#3a3e40';
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5b605e';
      ctx.beginPath(); ctx.ellipse(0, -1, 11, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8a8f88';
      ctx.beginPath(); ctx.arc(0, -2, 2, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2a2d2e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(-20, -5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(20, -5); ctx.stroke();
      break;
    }
    case 'dishes': {
      ctx.fillStyle = '#a9a497';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.ellipse(-8 + i * 8, 2 - i, 8, 5, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(60,55,45,.35)';
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.ellipse(-8 + i * 8, 2 - i, 6, 3.5, 0, 0, TAU); ctx.stroke();
      }
      break;
    }
    default: break;
  }
  ctx.restore();
}

/* --------------------------- объекты --------------------------- */
function drawGlow(x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(' + color + ',' + alpha + ')');
  g.addColorStop(1, 'rgba(' + color + ',0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function drawObject(o) {
  if (o.kind === 'fuse' || o.kind === 'battery' || o.kind === 'note' || o.kind === 'stunner' ||
      o.kind === 'lamp' || o.kind === 'sneakers') {
    if (o.taken) return;
  }
  ctx.save();
  ctx.translate(o.x, o.y);

  switch (o.kind) {
    case 'fuse': {
      const pulse = 0.55 + Math.sin(uiTime * 2.2 + o.phase) * 0.25;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(0, 0, 34, '255,180,90', pulse * 0.25);
      ctx.restore();
      shadowEllipse(0, 6, 10, 4, 0.35);
      ctx.fillStyle = '#8a6a32';
      roundRect(-5, -10, 10, 20, 3); ctx.fill();
      ctx.fillStyle = '#d9c08a';
      ctx.fillRect(-5, -8, 10, 4);
      ctx.fillRect(-5, 4, 10, 4);
      ctx.fillStyle = 'rgba(255,220,150,.65)';
      ctx.fillRect(-2, -3, 4, 6);
      break;
    }
    case 'battery': {
      const pulse = 0.5 + Math.sin(uiTime * 2 + o.phase) * 0.2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(0, 0, 24, '120,190,220', pulse * 0.18);
      ctx.restore();
      shadowEllipse(0, 6, 8, 4, 0.3);
      ctx.fillStyle = '#2c3a3e';
      roundRect(-6, -11, 12, 22, 2); ctx.fill();
      ctx.fillStyle = '#7fb7c1';
      ctx.fillRect(-4, -9, 8, 5);
      ctx.fillStyle = '#c8d7d5';
      ctx.font = 'bold 9px Consolas';
      ctx.textAlign = 'center';
      ctx.fillText('+', 0, 10);
      break;
    }
    case 'stunner': {
      const pulse = 0.55 + Math.sin(uiTime * 3.2 + o.phase) * 0.25;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(0, 0, 34, '120,210,255', pulse * 0.24);
      ctx.restore();
      shadowEllipse(0, 8, 12, 5, 0.34);
      // корпус
      ctx.fillStyle = '#2e3438';
      roundRect(-11, -10, 22, 20, 4); ctx.fill();
      ctx.fillStyle = '#4a5559';
      roundRect(-9, -8, 18, 8, 2); ctx.fill();
      // рукоять
      ctx.fillStyle = '#3a2f26';
      roundRect(-4, 6, 8, 12, 2); ctx.fill();
      // контакты
      ctx.fillStyle = '#9fd8ff';
      ctx.fillRect(-7, -15, 3, 6);
      ctx.fillRect(4, -15, 3, 6);
      // искра
      ctx.strokeStyle = 'rgba(170,230,255,' + (0.45 + pulse * 0.4) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-5, -14); ctx.lineTo(-2, -12); ctx.lineTo(0, -15); ctx.lineTo(2, -12); ctx.lineTo(5, -14);
      ctx.stroke();
      ctx.fillStyle = 'rgba(200,235,255,.85)';
      ctx.font = 'bold 7px Consolas';
      ctx.textAlign = 'center';
      ctx.fillText('⚡', 0, 2);
      break;
    }
    case 'lamp': {
      const pulse = 0.55 + Math.sin(uiTime * 2.6 + o.phase) * 0.2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(0, -6, 40, '255,220,150', pulse * 0.22);
      ctx.restore();
      shadowEllipse(0, 10, 13, 5, 0.35);
      // ручка
      ctx.strokeStyle = '#6a5a3e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -4, 8, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      // колпак
      ctx.fillStyle = '#5d5546';
      ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(11, -2); ctx.lineTo(8, 7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,225,160,.85)';
      ctx.beginPath(); ctx.ellipse(0, 4, 7, 4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#39342c';
      roundRect(-6, 7, 12, 4, 1); ctx.fill();
      break;
    }
    case 'sneakers': {
      const pulse = 0.5 + Math.sin(uiTime * 2 + o.phase) * 0.18;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(0, 0, 24, '150,190,205', pulse * 0.16);
      ctx.restore();
      shadowEllipse(0, 7, 14, 5, 0.32);
      const shoe = (sx, sy, flip) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(flip, 1);
        ctx.fillStyle = '#c8c1ae';
        ctx.beginPath();
        ctx.moveTo(-8, 4); ctx.quadraticCurveTo(-7, -3, -2, -4);
        ctx.lineTo(3, -2); ctx.quadraticCurveTo(9, 0, 10, 5);
        ctx.lineTo(9, 7); ctx.lineTo(-7, 7); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3e4448';
        ctx.fillRect(-8, 5, 18, 2);
        ctx.strokeStyle = '#7e7a6e';
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(-2, -3); ctx.lineTo(1, 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(1, -2); ctx.lineTo(4, 4); ctx.stroke();
        ctx.restore();
      };
      shoe(-5, -2, 1);
      shoe(5, 3, -1);
      break;
    }
    case 'note': {
      const read = o.read;
      const pulse = 0.5 + Math.sin(uiTime * 1.6 + o.phase) * 0.2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (!read) drawGlow(0, 0, 26, '230,215,170', pulse * 0.15);
      ctx.restore();
      ctx.rotate(-0.12 + Math.sin(o.phase) * 0.04);
      ctx.fillStyle = read ? '#8b8574' : '#cfc5a9';
      ctx.fillRect(-9, -12, 18, 24);
      ctx.strokeStyle = 'rgba(90,80,60,.5)';
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-6, -7 + i * 5); ctx.lineTo(6, -7 + i * 5); ctx.stroke();
      }
      break;
    }
    case 'locker': {
      const occupied = player && player.hidden && player.hideId === o.phase;
      shadowEllipse(0, 26, 22, 9, 0.35);
      ctx.fillStyle = occupied ? '#3d3330' : '#2a2f31';
      roundRect(-22, -34, 44, 64, 2); ctx.fill();
      ctx.strokeStyle = occupied ? 'rgba(150,50,40,.5)' : 'rgba(160,170,165,.13)';
      ctx.lineWidth = 1;
      roundRect(-20, -32, 40, 60, 1); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.35)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-16, -24 + i * 12);
        ctx.lineTo(16, -24 + i * 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#6d716c';
      ctx.fillRect(13, -4, 3, 10);
      break;
    }
    case 'breaker': {
      const on = game && game.flags && game.flags.power;
      shadowEllipse(0, 20, 36, 8, 0.3);
      ctx.fillStyle = '#2c3032';
      roundRect(-40, -30, 80, 58, 3); ctx.fill();
      ctx.fillStyle = '#1b1e1f';
      roundRect(-36, -26, 72, 48, 2); ctx.fill();
      const slots = 3;
      for (let i = 0; i < slots; i++) {
        const filled = on;
        ctx.fillStyle = filled ? 'rgba(220,180,100,.9)' : '#0c0e0f';
        roundRect(-28 + i * 20, -16, 12, 24, 1); ctx.fill();
        ctx.strokeStyle = filled ? 'rgba(255,220,140,.35)' : 'rgba(220,180,100,.18)';
        ctx.strokeRect(-28 + i * 20, -16, 12, 24);
        if (filled) {
          ctx.fillStyle = 'rgba(255,235,170,.55)';
          ctx.fillRect(-26 + i * 20, -8, 8, 2);
        }
      }
      ctx.fillStyle = on ? '#6ee07a' : '#4a2a24';
      ctx.beginPath(); ctx.arc(28, -20, 3, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(160,160,150,.3)';
      ctx.font = '7px Consolas';
      ctx.textAlign = 'center';
      ctx.fillText('ЩИТ', 0, 22);
      break;
    }
    case 'keypad': {
      ctx.fillStyle = '#23272a';
      roundRect(-15, -26, 30, 50, 2); ctx.fill();
      ctx.fillStyle = '#0a0c0d';
      roundRect(-11, -21, 22, 12, 1); ctx.fill();
      ctx.fillStyle = game && game.flags && game.flags.power ? '#8ee08e' : '#3a2a24';
      ctx.fillRect(-9, -19, 18, 3);
      ctx.fillStyle = '#565e5f';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(-8 + (i % 3) * 6, -3 + Math.floor(i / 3) * 7, 4, 4);
      }
      break;
    }
    case 'exit': {
      const unlocked = game && game.flags && game.flags.doorOpen;
      ctx.save();
      ctx.translate(0, 22);
      /* дверной проём в стене */
      ctx.fillStyle = '#08090b';
      ctx.fillRect(-58, -30, 116, 42);
      ctx.fillStyle = unlocked ? '#3b3a31' : '#31271f';
      ctx.fillRect(-54, -28, 51, 38);
      ctx.fillRect(3, -28, 51, 38);
      ctx.strokeStyle = 'rgba(0,0,0,.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-54, -28, 51, 38);
      ctx.strokeRect(3, -28, 51, 38);
      ctx.fillStyle = '#82745a';
      ctx.beginPath(); ctx.arc(-10, -10, 2.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(10, -10, 2.5, 0, TAU); ctx.fill();
      ctx.fillStyle = unlocked ? 'rgba(210,230,220,.7)' : 'rgba(150,40,32,.5)';
      ctx.font = 'bold 8px Consolas';
      ctx.textAlign = 'center';
      ctx.fillText(unlocked ? 'ВЫХОД' : 'ЗАПЕРТО', 0, -36);
      if (unlocked) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(0, -14, 70, '190,210,200', 0.22);
        ctx.restore();
      }
      ctx.restore();
      break;
    }
    default: break;
  }
  ctx.restore();
}

/* --------------------------- игрок и существо --------------------------- */
function drawPlayer() {
  const p = player;
  if (!p || p.hidden) return;
  ctx.save();
  ctx.translate(p.x, p.y + 4);
  const fx = Math.cos(p.ang);
  const fy = Math.sin(p.ang);
  const lean = p.moving ? 1.4 : 0.4;

  const moving = p.moving;
  const sprint = p.sprinting;
  const cycle = p.stepPhase * (sprint ? 8.5 : 6.2);
  const walk = moving ? Math.sin(cycle) : 0;
  const walk2 = moving ? Math.sin(cycle + Math.PI) : 0;
  const bob = moving ? Math.sin(cycle * 2) * 1.2 : Math.sin(uiTime * 1.4) * 0.45;

  shadowEllipse(0, 10, 15, 7, 0.42);
  ctx.translate(fx * lean, bob + fy * lean * 0.5);
  // герой всегда стоит прямо — direction показывает только наклон и фонарь

  // legs
  const legSwing = moving ? walk * 6 : 0;
  ctx.strokeStyle = '#2a2d31';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.5, 2); ctx.quadraticCurveTo(-4.5 + walk * 0.8, 10, -4 + walk * 3, 17 + walk * 1.2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(3.5, 2); ctx.quadraticCurveTo(4.5 + walk2 * 0.8, 10, 4 + walk2 * 3, 17 + walk2 * 1.2); ctx.stroke();
  ctx.fillStyle = '#1a1b1d';
  ctx.save(); ctx.translate(-4 + walk * 3, 18 + walk * 1.2); ctx.rotate(walk * 0.08); roundRect(-3.5,-2,7,9,2); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(4 + walk2 * 3, 18 + walk2 * 1.2); ctx.rotate(walk2 * 0.08); roundRect(-3.5,-2,7,9,2); ctx.fill(); ctx.restore();

  // coat lower
  ctx.fillStyle = '#2f353a';
  ctx.beginPath();
  ctx.moveTo(-9, 11); ctx.quadraticCurveTo(-11, 4, -8, -2); ctx.lineTo(8, -2);
  ctx.quadraticCurveTo(11, 4, 9, 11); ctx.quadraticCurveTo(0, 14 + (moving ? Math.abs(walk) * 0.8 : 0), -9, 11);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-2,-1); ctx.quadraticCurveTo(-3,6,-2,11); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2,-1); ctx.quadraticCurveTo(3,6,2,11); ctx.stroke();
  // belt
  ctx.fillStyle = '#3a2f24'; ctx.fillRect(-8,2,16,3);
  ctx.fillStyle = '#8a7a58'; ctx.fillRect(-1.5,1.5,3,4);

  // arms
  const armSwing = moving ? walk * 4.5 : Math.sin(uiTime * 1.2) * 0.6;
  ctx.strokeStyle = '#3a4046'; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(-8,-6); ctx.quadraticCurveTo(-12, 0 + armSwing*0.2, -10, 6 - armSwing*0.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8,-6); ctx.quadraticCurveTo(12, 0 - armSwing*0.2, 10, 7 + armSwing*0.3); ctx.stroke();
  ctx.fillStyle = '#9e8a74';
  ctx.beginPath(); ctx.arc(-10, 7 - armSwing*0.25, 2.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(10, 8 + armSwing*0.25, 2.2, 0, TAU); ctx.fill();

  // torso/shoulders
  ctx.fillStyle = '#424951';
  ctx.beginPath(); ctx.ellipse(0, -4, 10.5, 7.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#383f46';
  ctx.beginPath(); ctx.moveTo(-5,-8); ctx.lineTo(0,-4); ctx.lineTo(5,-8); ctx.quadraticCurveTo(0,-10,-5,-8); ctx.fill();

  // head
  ctx.fillStyle = '#2b2a28';
  ctx.beginPath(); ctx.arc(0, -13, 6.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b39c84';
  ctx.beginPath(); ctx.ellipse(0, -13.2, 5.3, 5.8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a2521';
  ctx.beginPath(); ctx.arc(0, -14.5, 5.8, Math.PI*1.05, Math.PI*1.95, false);
  ctx.quadraticCurveTo(2,-15.5,0,-17.2); ctx.quadraticCurveTo(-2,-15.5,-5.6,-14.2); ctx.fill();
  ctx.fillStyle = '#a8917b';
  ctx.beginPath(); ctx.ellipse(5.4,-13,1.3,2.1,0.15,0,TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-5.4,-13,1.3,2.1,-0.15,0,TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,40,.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0,-14.2); ctx.lineTo(0.8,-11.8); ctx.stroke();

  // взгляд по направлению движения — без поворота всей фигуры
  ctx.fillStyle = 'rgba(28,23,20,.92)';
  ctx.beginPath(); ctx.ellipse(fx * 3.1, -13 + fy * 2.4, 2.1, 1.4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(225,210,175,.75)';
  ctx.beginPath(); ctx.arc(fx * 3.4, -13.5 + fy * 2.4, 0.7, 0, TAU); ctx.fill();

  // flashlight
  ctx.save();
  ctx.translate(fx * 8, 4 + fy * 5 - armSwing * 0.15);
  ctx.rotate(p.ang + Math.PI / 2 - 0.12);
  ctx.fillStyle = '#6a6760'; roundRect(-2.2,-4,4.4,8,1.2); ctx.fill();
  ctx.fillStyle = '#8a867c'; roundRect(-2.8,-6.5,5.6,3.5,1); ctx.fill();
  if (p.flashOn) {
    ctx.fillStyle = '#fff6cf'; ctx.fillRect(-2.2,-7.2,4.4,1.6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(0,-8,0,0,-8,14);
    lg.addColorStop(0,'rgba(255,240,190,.55)'); lg.addColorStop(1,'rgba(255,240,190,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(0,-8,14,0,TAU); ctx.fill(); ctx.restore();
  } else {
    ctx.fillStyle = '#55534f'; ctx.fillRect(-2.2,-7.2,4.4,1.6);
  }
  ctx.restore();

  if (p.lampOn) {
    ctx.save();
    ctx.translate(-fx * 7, 6 - fy * 4);
    ctx.globalCompositeOperation = 'lighter';
    const lg2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 22);
    lg2.addColorStop(0, 'rgba(255,218,145,.45)');
    lg2.addColorStop(1, 'rgba(255,218,145,0)');
    ctx.fillStyle = lg2;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#5d5546';
    ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(5, -3); ctx.lineTo(4, 4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,225,160,.9)';
    ctx.beginPath(); ctx.ellipse(0, 2, 3.4, 2.1, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawMonster() {
  const m = monster;
  if (!m || m.state === 'dormant') return;
  const chase = m.state === 'chase';
  const stunned = m.state === 'stunned';
  const t = uiTime;
  const pulse = 0.5 + Math.sin(t * 2.4) * 0.5;
  const twitch = stunned ? (Math.sin(t * 45) * 1.5) : ((Math.sin(t * 17.3 + m.x * 0.01) * 0.5 + Math.sin(t * 23.1) * 0.5) * (chase ? 2.8 : 1.2));
  const breath = stunned ? 1 + Math.sin(t * 10) * 0.01 : (1 + Math.sin(t * (chase ? 5.5 : 2.2)) * 0.035);
  const sway = stunned ? Math.sin(t * 18) * 0.8 : (Math.sin(t * (chase ? 6 : 2.2)) * (chase ? 2.2 : 1.2));

  ctx.save();
  ctx.translate(m.x, m.y);
  const mfX = Math.cos(m.ang);
  const mfY = Math.sin(m.ang);
  const stepCycle = m.stepPhase * 2.6;
  const stepSwing = m.moving && !stunned ? Math.sin(stepCycle) * 7 : Math.sin(t * 1.4) * 1.2;

  // sickly floor stain / aura
  const auraR = 86 + pulse * 10;
  const aura = ctx.createRadialGradient(0, 6, 6, 0, 6, auraR);
  aura.addColorStop(0, 'rgba(10,8,10,.72)');
  aura.addColorStop(0.35, 'rgba(20,8,10,' + (0.34 + (chase ? 0.12 : 0)) + ')');
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath(); ctx.ellipse(0, 10, auraR * 0.85, auraR * 0.55, 0, 0, TAU); ctx.fill();

  // dark mist tendrils on floor
  ctx.save();
  ctx.globalAlpha = 0.45;
  for (let i = 0; i < 5; i++) {
    const a = t * 0.35 + i * 1.25;
    const rr = 34 + i * 9 + Math.sin(t * 1.3 + i) * 6;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * (14 + i * 3), 16 + Math.sin(a * 1.4) * 6, rr, rr * 0.34, a * 0.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  shadowEllipse(0, 28, 30, 11, 0.55);

  // шаги: монстр идёт, а не вращается на месте
  ctx.save();
  ctx.strokeStyle = '#070709';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const swing = side > 0 ? stepSwing : -stepSwing;
    const hx = side * 7 + swing + mfX * 3;
    const hy = 42 + Math.abs(swing) * 0.2 + mfY * 2;
    ctx.beginPath();
    ctx.moveTo(side * 6, 22);
    ctx.quadraticCurveTo(side * 7 + swing * 0.4, 34, hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#0b0b0d';
    ctx.beginPath(); ctx.ellipse(hx + mfX * 3, hy + 2, 7, 3.4, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();

  // dragging trail when chasing
  if (chase) {
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = '#0a0808';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    const back = m.ang + Math.PI;
    for (let i = 0; i < 3; i++) {
      const len = 26 + i * 14 + Math.sin(t * 6 + i) * 4;
      const off = (i - 1) * 10;
      ctx.beginPath();
      ctx.moveTo(Math.cos(m.ang + Math.PI/2) * off, 24);
      ctx.quadraticCurveTo(Math.cos(back) * len * 0.5 + Math.sin(t*8+i)*5, 30 + i*4, Math.cos(back) * len + Math.cos(m.ang + Math.PI/2) * off, 34 + i * 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // корпус остаётся вертикальным: направление задаёт лишь лёгкий наклон
  ctx.translate(sway + twitch * 0.15 + mfX * 2.6, mfY * 1.6);
  ctx.transform(breath, 0, mfX * 0.035, 1 / (0.98 + (breath - 1) * 0.4), 0, 0);

  // hanging arms / claws (long, reaching)
  const armReach = chase ? 18 : 8;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.strokeStyle = '#0a0a0c';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    const shoulderY = -8;
    const shoulderX = side * 13;
    const elbowX = side * (24 + Math.sin(t * 2.6 + side) * 3);
    const elbowY = 8 + Math.sin(t * 3.2 * (side > 0 ? 1 : 1.1)) * 3;
    const handX = side * (18 + Math.sin(t * 4.2 + side) * 4);
    const handY = 34 + armReach + Math.sin(t * (chase ? 7 : 2.8) + side * 0.8) * (chase ? 8 : 3);
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.quadraticCurveTo(elbowX, elbowY, handX, handY);
    ctx.stroke();
    // forearm joint bulge
    ctx.fillStyle = '#111114';
    ctx.beginPath(); ctx.ellipse(elbowX - side*2, elbowY, 3.2, 4.2, side*0.3, 0, TAU); ctx.fill();
    // fingers / claws
    ctx.strokeStyle = '#1a1414';
    ctx.lineWidth = 1.4;
    for (let f = -2; f <= 2; f++) {
      const fx = handX + f * 2.2 * side * 0.4 + f * 1.5;
      const fy = handY;
      const droop = 8 + Math.abs(f) * 2 + Math.sin(t * 5 + f + side) * 2;
      ctx.beginPath();
      ctx.moveTo(handX + f * 1.4, fy - 2);
      ctx.quadraticCurveTo(fx + side * 2, fy + droop * 0.55, fx + side * 1.2, fy + droop);
      ctx.stroke();
    }
    ctx.restore();
  }

  // body (thin, corpse-like)
  const bodyGrad = ctx.createLinearGradient(0, -28, 0, 36);
  bodyGrad.addColorStop(0, '#141316');
  bodyGrad.addColorStop(0.45, '#0a0a0c');
  bodyGrad.addColorStop(1, '#050506');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-10, 30);
  ctx.quadraticCurveTo(-18, 14, -15, -2);
  ctx.quadraticCurveTo(-13, -16, -8, -24);
  ctx.quadraticCurveTo(-3, -31, 0, -32);
  ctx.quadraticCurveTo(3, -31, 8, -24);
  ctx.quadraticCurveTo(13, -16, 15, -2);
  ctx.quadraticCurveTo(18, 14, 10, 30);
  ctx.quadraticCurveTo(0, 37, -10, 30);
  ctx.closePath();
  ctx.fill();

  // ribs / exposed torso
  ctx.strokeStyle = 'rgba(90,80,78,.22)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    const yy = -10 + i * 7;
    const ww = 8 - i * 0.8;
    ctx.beginPath();
    ctx.moveTo(-ww, yy);
    ctx.quadraticCurveTo(0, yy + 2.5, ww, yy);
    ctx.stroke();
  }
  // spine hint
  ctx.strokeStyle = 'rgba(120,110,100,.14)';
  ctx.beginPath(); ctx.moveTo(0,-24); ctx.lineTo(0, 18); ctx.stroke();

  // hanging rags / flesh strips
  ctx.fillStyle = '#0b0a0b';
  for (let i = 0; i < 7; i++) {
    const bx = -12 + i * 4;
    const len = 8 + (i % 3) * 6 + Math.sin(t * 2.2 + i) * 2;
    const sway2 = Math.sin(t * (chase ? 5 : 2) + i * 0.9) * (chase ? 4 : 2);
    ctx.beginPath();
    ctx.moveTo(bx - 2, 18 + (i % 2) * 3);
    ctx.quadraticCurveTo(bx + sway2, 24 + len * 0.5, bx + 1 + sway2 * 0.5, 26 + len);
    ctx.quadraticCurveTo(bx + 2, 24 + len * 0.4, bx + 2, 18 + (i % 2) * 3);
    ctx.fill();
  }

  // neck (too long, bent)
  ctx.strokeStyle = '#101012';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(3 + Math.sin(t * 2.8) * 1.5, -34, -1 + Math.sin(t * 3.5) * 2, -44);
  ctx.stroke();

  // head (skull-like, hanging low)
  const hx = -1 + Math.sin(t * 3.5) * 1.8 + twitch * 0.2 + mfX * 3;
  const hy = -48 + Math.sin(t * 2.1) * 1.2 + mfY * 2;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(Math.sin(t * 3.1) * 0.09 + (chase ? 0.06 : 0.18));

  // skull back
  ctx.fillStyle = '#141416';
  ctx.beginPath();
  ctx.ellipse(0, 0, 10.5, 13.5, 0, 0, TAU);
  ctx.fill();

  // jaw
  ctx.fillStyle = '#101012';
  ctx.beginPath();
  ctx.moveTo(-7, 2);
  ctx.quadraticCurveTo(-9, 10 + (chase ? Math.sin(t*12)*2 : Math.sin(t*1.8)*1.2), -4, 16);
  ctx.quadraticCurveTo(0, 18, 4, 16);
  ctx.quadraticCurveTo(9, 10 + (chase ? Math.sin(t*12)*2 : Math.sin(t*1.8)*1.2), 7, 2);
  ctx.quadraticCurveTo(0, 5, -7, 2);
  ctx.fill();

  // face hollow
  ctx.fillStyle = '#060607';
  ctx.beginPath();
  ctx.ellipse(0, -1, 7.8, 10, 0, 0, TAU);
  ctx.fill();

  // nose cavity
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.moveTo(0, -1); ctx.lineTo(-2, 4); ctx.lineTo(2, 4); ctx.closePath();
  ctx.fill();

  // eye sockets
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(-4.2, -4.2, 3.3, 2.4, -0.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(4.2, -4.2, 3.3, 2.4, 0.2, 0, TAU); ctx.fill();

  // eyes
  const eyeColor = stunned ? '120,210,255' : (chase ? '255,95,70' : '236,232,210');
  const eyeCore = stunned ? '210,245,255' : (chase ? '255,180,150' : '255,252,235');
  ctx.save();
  ctx.shadowColor = stunned ? 'rgba(120,220,255,1)' : (chase ? 'rgba(255,50,30,1)' : 'rgba(240,235,200,.95)');
  ctx.shadowBlur = stunned ? 28 : (chase ? 26 : 12);
  ctx.fillStyle = 'rgba(' + eyeColor + ',0.95)';
  ctx.beginPath(); ctx.ellipse(-4.2, -4.0, 1.8, stunned ? 0.8 : 2.8, -0.12, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(4.2, -4.0, 1.8, stunned ? 0.8 : 2.8, 0.12, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(' + eyeCore + ',0.95)';
  ctx.beginPath(); ctx.arc(-4.2, -4.3, 0.8, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(4.2, -4.3, 0.8, 0, TAU); ctx.fill();
  ctx.restore();
  if (stunned) {
    ctx.strokeStyle = 'rgba(150,230,255,' + (0.35 + Math.sin(t*30)*0.25) + ')';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-12, -10); ctx.lineTo(-6, -14); ctx.lineTo(-2, -9); ctx.lineTo(3, -15); ctx.lineTo(10, -8);
    ctx.stroke();
  }

  // teeth
  ctx.fillStyle = 'rgba(210,200,176,.82)';
  const mouthOpen = chase ? (2 + Math.sin(t * 12) * 1.8) : (0.6 + Math.sin(t * 1.8) * 0.6);
  for (let i = 0; i < 6; i++) {
    const tx = -5 + i * 2.1;
    ctx.beginPath();
    ctx.moveTo(tx, 4.5);
    ctx.lineTo(tx + 1.4, 4.5);
    ctx.lineTo(tx + 0.7, 9.5 + (i % 2) * 1.8 + mouthOpen);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const tx = -4.2 + i * 2.1;
    ctx.beginPath();
    ctx.moveTo(tx, 15.2);
    ctx.lineTo(tx + 1.3, 15.2);
    ctx.lineTo(tx + 0.65, 11.5 - (i % 2) * 1.2 - mouthOpen * 0.3);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // extra static filaments around body
  ctx.strokeStyle = stunned ? 'rgba(90,160,190,.25)' : 'rgba(15,12,13,.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * (stunned ? 0.8 : 0.2);
    const len = 16 + Math.sin(t * 2 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, -4 + Math.sin(a) * 10);
    ctx.quadraticCurveTo(Math.cos(a) * (16 + len * 0.3), Math.sin(a) * 14 + Math.sin(t * 4 + i) * 4, Math.cos(a) * (18 + len * 0.4), 8 + Math.sin(a) * 18);
    ctx.stroke();
  }

  if (stunned) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sg = ctx.createRadialGradient(0, -10, 0, 0, -10, 55);
    sg.addColorStop(0, 'rgba(120,210,255,' + (0.10 + Math.sin(t*18)*0.04) + ')');
    sg.addColorStop(1, 'rgba(120,210,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(0, -10, 55, 0, TAU); ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/* глаза, светящиеся в темноте — рисуем после слоя тьмы */
function drawMonsterEyes(camX, camY) {
  if (!monster || monster.state === 'dormant' || !player) return;
  const d = dist(player.x, player.y, monster.x, monster.y);
  if (monster.state !== 'chase' && d > 760) return;
  if (wallBetween(player.x, player.y, monster.x, monster.y)) return;
  const s = w2s(monster.x, monster.y, camX, camY);
  if (s.x < -80 || s.x > VW + 80 || s.y < -80 || s.y > VH + 80) return;

  const chase = monster.state === 'chase';
  const mfX = Math.cos(monster.ang);
  const mfY = Math.sin(monster.ang);
  const pulse = 0.6 + Math.sin(uiTime * (chase ? 8 : 4.5)) * 0.35;
  const blink = Math.sin(uiTime * 0.9 + monster.x * 0.01) > 0.985 ? 0.08 : 1;
  const y = s.y + (-50 + mfY * 2) * cam.z;
  const faceX = s.x + mfX * 3 * cam.z;
  const spread = 4.4 * cam.z;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // outer glow
  drawGlow(faceX, y, 34 * cam.z, chase ? '255,70,40' : '235,228,190', 0.22 * pulse * blink);
  // each eye
  for (const side of [-1, 1]) {
    const ex = faceX + side * spread;
    drawGlow(ex, y, 10 * cam.z, chase ? '255,90,60' : '240,235,210', 0.35 * pulse * blink);
    ctx.fillStyle = chase ? 'rgba(255,120,95,' + (0.95 * blink) + ')' : 'rgba(245,242,220,' + (0.85 * blink) + ')';
    ctx.beginPath();
    ctx.ellipse(ex, y, 2.1 * cam.z, 3.2 * cam.z * blink, side * 0.12, 0, TAU);
    ctx.fill();
    // tiny pupil
    ctx.fillStyle = chase ? 'rgba(255,210,200,' + (0.95 * blink) + ')' : 'rgba(255,255,245,' + (0.9 * blink) + ')';
    ctx.beginPath();
    ctx.arc(ex, y - 0.3 * cam.z, 0.75 * cam.z, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function castConeRays(ox, oy, ang, spread, count, maxD) {
  const pts = [];
  for (let i = 0; i <= count; i++) {
    const a = ang - spread + (spread * 2) * (i / count);
    let d = 0;
    const step = 7;
    while (d < maxD) {
      d += step;
      if (wallAtWorld(ox + Math.cos(a) * d, oy + Math.sin(a) * d)) break;
    }
    const dd = Math.max(0, d - step * 0.5);
    pts.push({ x: ox + Math.cos(a) * dd, y: oy + Math.sin(a) * dd, d: dd });
  }
  return pts;
}

function drawLighting(camX, camY) {
  const menu = game && game.state === 'menu';
  const origin = menu ? { x: 25 * TS, y: 34.6 * TS } : (player || { x: 0, y: 0 });
  const flash = !menu && player && player.flashOn && !player.hidden;
  const lamp = !menu && player && player.hasLamp && player.lampOn && !player.hidden && player.battery > 0;
  const z = cam.z;

  lctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  lctx.clearRect(0, 0, VW, VH);
  lctx.fillStyle = 'rgba(2,4,7,0.972)';
  lctx.fillRect(0, 0, VW, VH);
  lctx.globalCompositeOperation = 'destination-out';

  const sx = (origin.x - camX) * z + VW / 2;
  const sy = (origin.y - camY) * z + VH / 2;

  /* мягкий ближний свет */
  let g = lctx.createRadialGradient(sx, sy, 0, sx, sy, 150 * z);
  g.addColorStop(0, 'rgba(0,0,0,.5)');
  g.addColorStop(0.55, 'rgba(0,0,0,.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = g;
  lctx.fillRect(0, 0, VW, VH);

  g = lctx.createRadialGradient(sx, sy, 0, sx, sy, 62 * z);
  g.addColorStop(0, 'rgba(0,0,0,.95)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = g;
  lctx.fillRect(0, 0, VW, VH);

  /* переносная лампа: мягкий свет вокруг, с учётом стен */
  if (lamp) {
    const radius = 255;
    const rays = castConeRays(origin.x, origin.y, 0, Math.PI, 56, radius);
    if (rays.length) {
      lctx.save();
      lctx.beginPath();
      lctx.moveTo(sx, sy);
      for (const ray of rays) {
        lctx.lineTo((ray.x - camX) * z + VW / 2, (ray.y - camY) * z + VH / 2);
      }
      lctx.closePath();
      lctx.clip();
      const warm = lctx.createRadialGradient(sx, sy, 4, sx, sy, radius * z);
      warm.addColorStop(0, 'rgba(255,255,255,.94)');
      warm.addColorStop(0.42, 'rgba(255,255,255,.68)');
      warm.addColorStop(0.78, 'rgba(255,255,255,.28)');
      warm.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = warm;
      lctx.fillRect(0, 0, VW, VH);
      lctx.restore();
    }
  }

  /* улучшенный фонарь: узкий яркий луч и мягкий широкий ореол */
  if (flash) {
    const flick = Math.min(1.6, Math.max(0,
      (game.flashFlicker == null ? 1 : game.flashFlicker) *
      (0.95 + Math.sin(uiTime * 6.7) * 0.025)
    ));
    const drawCone = (spread, range, count, stops) => {
      const pts = castConeRays(origin.x, origin.y, player.ang, spread, count, range);
      if (!pts.length) return;
      lctx.save();
      lctx.beginPath();
      lctx.moveTo(sx, sy);
      for (const p of pts) {
        lctx.lineTo((p.x - camX) * z + VW / 2, (p.y - camY) * z + VH / 2);
      }
      lctx.closePath();
      lctx.clip();
      const gg = lctx.createRadialGradient(sx, sy, 6, sx, sy, range * z);
      for (const stop of stops) {
        const a = Math.min(1, stop[1] * flick);
        gg.addColorStop(stop[0], 'rgba(255,255,255,' + a + ')');
      }
      lctx.fillStyle = gg;
      lctx.fillRect(0, 0, VW, VH);
      lctx.restore();
    };
    drawCone(0.92, 350, 26, [
      [0, 0.46], [0.4, 0.3], [0.75, 0.12], [1, 0]
    ]);
    drawCone(0.5, 540, 38, [
      [0, 1], [0.28, 0.96], [0.6, 0.7], [0.86, 0.3], [1, 0]
    ]);
  }

  /* лампы после включения питания */
  if (!menu && game && game.flags && game.flags.power) {
    const flickerAll = game.flicker > 0 ? (0.35 + Math.random() * 0.6) : 1;
    for (const lp of lamps) {
      if (lp.x < camX - VW / z || lp.x > camX + VW / z || lp.y < camY - VH / z || lp.y > camY + VH / z) continue;
      const lx = (lp.x - camX) * z + VW / 2;
      const ly = (lp.y - camY) * z + VH / 2;
      const flick = (0.82 + Math.sin(uiTime * 3.7 + lp.phase) * 0.12 + Math.random() * 0.06) * flickerAll;
      const rg = lctx.createRadialGradient(lx, ly, 0, lx, ly, 210 * z);
      rg.addColorStop(0, 'rgba(0,0,0,' + (0.72 * flick) + ')');
      rg.addColorStop(0.5, 'rgba(0,0,0,' + (0.3 * flick) + ')');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = rg;
      lctx.fillRect(0, 0, VW, VH);
    }
  }

  /* свечи в молельной */
  for (const cd of [{ x: 18.5 * TS, y: 4.5 * TS }, { x: 33.5 * TS, y: 4.5 * TS }]) {
    if (cd.x < camX - VW / z || cd.x > camX + VW / z || cd.y < camY - VH / z || cd.y > camY + VH / z) continue;
    const cx = (cd.x - camX) * z + VW / 2;
    const cy = (cd.y - camY) * z + VH / 2;
    const flick = 0.7 + Math.sin(uiTime * 9 + cd.x) * 0.2;
    const rg = lctx.createRadialGradient(cx, cy, 0, cx, cy, 62 * z);
    rg.addColorStop(0, 'rgba(0,0,0,' + (0.55 * flick) + ')');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = rg;
    lctx.fillRect(0, 0, VW, VH);
  }

  lctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(lcv, 0, 0, VW, VH);
}

/* --------------------------- эффекты поверх --------------------------- */
function drawPostFx() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  /* холодный оттенок */
  ctx.fillStyle = 'rgba(10,16,24,0.14)';
  ctx.fillRect(0, 0, VW, VH);

  /* виньетка */
  const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.28, VW / 2, VH / 2, Math.max(VW, VH) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.65, 'rgba(0,0,0,.25)');
  g.addColorStop(1, 'rgba(0,0,0,.78)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);

  /* опасность: красноватая кромка */
  if (game && game.state === 'playing' && game.danger > 0.25) {
    const dg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.7);
    dg.addColorStop(0, 'rgba(0,0,0,0)');
    dg.addColorStop(1, 'rgba(90,8,8,' + ((game.danger - 0.25) * 0.5) + ')');
    ctx.fillStyle = dg;
    ctx.fillRect(0, 0, VW, VH);
  }

  /* зерно */
  if (grainPatterns.length) {
    const pat = grainPatterns[(uiTime * 18 | 0) % grainPatterns.length];
    ctx.save();
    ctx.globalAlpha = 0.055;
    ctx.fillStyle = pat;
    ctx.translate(-Math.random() * 160, -Math.random() * 160);
    ctx.fillRect(0, 0, VW + 160, VH + 160);
    ctx.restore();
  }

  /* лёгкая дымка */
  ctx.fillStyle = 'rgba(100,110,120,0.012)';
  ctx.fillRect(0, 0, VW, VH);
}

function drawJumpscare(t) {
  const a = clamp(t / 0.35, 0, 1);
  const fade = clamp((t - 1.2) / 0.8, 0, 1);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,' + (0.72 + a * 0.24 - fade * 0.15) + ')';
  ctx.fillRect(0, 0, VW, VH);

  const shakeX = (Math.random() - 0.5) * 26 * (1 - fade * 0.5);
  const shakeY = (Math.random() - 0.5) * 26 * (1 - fade * 0.5);
  const s = (0.45 + clamp(t / 0.7, 0, 1) * 1.25) * (1 + fade * 0.18);
  const scale = Math.min(VW, VH) / 700;

  ctx.save();
  ctx.translate(VW / 2 + shakeX, VH / 2 + 28 * scale + shakeY);
  ctx.scale(s * scale * 1.55, s * scale * 1.55);

  // black mass / shoulders
  ctx.fillStyle = '#050506';
  ctx.beginPath();
  ctx.moveTo(-260, 320);
  ctx.quadraticCurveTo(-240, 120, -140, 40);
  ctx.quadraticCurveTo(-110, -80, -80, -150);
  ctx.quadraticCurveTo(0, -260, 80, -150);
  ctx.quadraticCurveTo(110, -80, 140, 40);
  ctx.quadraticCurveTo(240, 120, 260, 320);
  ctx.closePath();
  ctx.fill();

  // head
  ctx.fillStyle = '#0b0b0e';
  ctx.beginPath();
  ctx.ellipse(0, -10, 148, 188, 0, 0, TAU);
  ctx.fill();

  // face hollow
  const face = ctx.createRadialGradient(0, 10, 10, 0, 20, 170);
  face.addColorStop(0, '#020203');
  face.addColorStop(0.7, '#0a0a0d');
  face.addColorStop(1, '#141418');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(0, 0, 118, 152, 0, 0, TAU);
  ctx.fill();

  // cracks
  ctx.strokeStyle = 'rgba(70,60,55,.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-18,-120); ctx.lineTo(-34,-70); ctx.lineTo(-22,-30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(28,-110); ctx.lineTo(48,-55); ctx.lineTo(38,-10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,-140); ctx.lineTo(8,-95); ctx.stroke();

  // sockets
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(-58, -48, 38, 24, -0.18, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(58, -48, 38, 24, 0.18, 0, TAU); ctx.fill();

  // eyes
  ctx.save();
  ctx.shadowColor = 'rgba(255,70,35,.95)';
  ctx.shadowBlur = 45;
  ctx.fillStyle = '#fff4d8';
  ctx.beginPath(); ctx.ellipse(-58, -46, 24, 13, -0.15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(58, -46, 24, 13, 0.15, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#160606';
  ctx.beginPath(); ctx.ellipse(-56, -45, 8.5, 11, -0.1, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(60, -45, 8.5, 11, 0.1, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,70,45,.95)';
  ctx.beginPath(); ctx.arc(-56, -46, 3.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(60, -46, 3.2, 0, TAU); ctx.fill();

  // nose hole
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.moveTo(0,-10); ctx.lineTo(-12,26); ctx.quadraticCurveTo(0,32,12,26); ctx.closePath(); ctx.fill();

  // mouth
  ctx.fillStyle = '#020101';
  ctx.beginPath();
  ctx.ellipse(0, 92, 72, 70, 0, 0, TAU);
  ctx.fill();
  // gums
  ctx.fillStyle = '#2a0d0c';
  ctx.beginPath(); ctx.ellipse(0, 58, 56, 18, 0, 0, Math.PI); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 126, 56, 16, 0, Math.PI, TAU); ctx.fill();

  // teeth
  ctx.fillStyle = '#e6dcc5';
  for (let i = 0; i < 9; i++) {
    const x = -56 + i * 14;
    const len = 16 + ((i * 7) % 18) + (i % 2 ? 8 : 0);
    ctx.beginPath();
    ctx.moveTo(x, 54);
    ctx.lineTo(x + 11, 54);
    ctx.lineTo(x + 5.5, 54 + len);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 8; i++) {
    const x = -49 + i * 14;
    const len = 12 + ((i * 5) % 14);
    ctx.beginPath();
    ctx.moveTo(x, 132);
    ctx.lineTo(x + 10, 132);
    ctx.lineTo(x + 5, 132 - len);
    ctx.closePath();
    ctx.fill();
  }

  // grime / blood
  ctx.strokeStyle = 'rgba(90,14,12,.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-52 + i * 35, 132);
    ctx.quadraticCurveTo(-48 + i * 35 + Math.sin(t*3+i)*3, 160, -46 + i * 35, 190 + i*8);
    ctx.stroke();
  }

  ctx.restore();

  // red vignette / flash
  const rg = ctx.createRadialGradient(VW / 2, VH / 2, 40, VW / 2, VH / 2, Math.max(VW, VH) * 0.72);
  rg.addColorStop(0, 'rgba(120,10,8,' + (0.08 + (1-a)*0.06) + ')');
  rg.addColorStop(1, 'rgba(60,2,2,' + (0.5 + a * 0.25) + ')');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, VW, VH);

  // screen tear lines
  ctx.strokeStyle = 'rgba(255,120,100,.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const y = (Math.sin(t * 14 + i * 8) * 0.5 + 0.5) * VH;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y + (Math.random()-0.5)*8); ctx.stroke();
  }
}
function drawMinimap() {
  if (!mmctx) return;
  const w = mm.width, h = mm.height;
  mmctx.clearRect(0, 0, w, h);
  mmctx.fillStyle = '#040507';
  mmctx.fillRect(0, 0, w, h);

  const cell = Math.min((w - 10) / MAPW, (h - 10) / MAPH);
  const ox = (w - cell * MAPW) / 2;
  const oy = (h - cell * MAPH) / 2;

  if (!game || !game.explored) return;
  const ex = game.explored;

  for (let y = 0; y < MAPH; y++) {
    for (let x = 0; x < MAPW; x++) {
      if (!ex[y * MAPW + x]) continue;
      if (grid[y][x] === WALL) continue;
      const rid = roomId[y][x];
      let col = '#3a4045';
      if (rid >= 0) {
        const style = ROOMS[rid].style;
        col = ['#4a4240', '#4a4036', '#3e464a', '#414a4c', '#3f4a4e', '#4c453c', '#474b4f'][style] || '#40464a';
      }
      mmctx.fillStyle = col;
      mmctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.4, cell + 0.4);
    }
  }

  if (game.flags && game.flags.doorOpen) {
    mmctx.fillStyle = '#9ad0a2';
    mmctx.fillRect(ox + 25 * cell, oy + 37 * cell, cell * 2, cell);
  }

  if (player && !player.hidden) {
    const px = ox + (player.x / TS) * cell;
    const py = oy + (player.y / TS) * cell;
    mmctx.fillStyle = '#d7d0b5';
    mmctx.beginPath(); mmctx.arc(px, py, 2.2, 0, TAU); mmctx.fill();
    mmctx.strokeStyle = 'rgba(200,220,210,.6)';
    mmctx.lineWidth = 1;
    mmctx.beginPath();
    mmctx.moveTo(px, py);
    mmctx.lineTo(px + Math.cos(player.ang) * 6, py + Math.sin(player.ang) * 6);
    mmctx.stroke();
  } else if (player) {
    const px = ox + (player.x / TS) * cell;
    const py = oy + (player.y / TS) * cell;
    mmctx.fillStyle = '#c8a45e';
    mmctx.beginPath(); mmctx.arc(px, py, 2.2, 0, TAU); mmctx.fill();
  }

  /* маркер ближайшей цели */
  if (game.goalTarget) {
    const gx = ox + (game.goalTarget.x / TS) * cell;
    const gy = oy + (game.goalTarget.y / TS) * cell;
    const pulse = 0.6 + Math.sin(uiTime * 4) * 0.4;
    mmctx.save();
    mmctx.translate(gx, gy);
    mmctx.rotate(Math.PI / 4);
    mmctx.strokeStyle = 'rgba(224,185,106,' + (0.55 + pulse * 0.4) + ')';
    mmctx.lineWidth = 1.4;
    mmctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
    mmctx.fillStyle = 'rgba(192,57,43,' + (0.35 + pulse * 0.35) + ')';
    mmctx.fillRect(-1.7, -1.7, 3.4, 3.4);
    mmctx.restore();
  }
}

/* --------------------------- общий кадр --------------------------- */
function render(dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#020304';
  ctx.fillRect(0, 0, VW, VH);

  if (!game) return;

  if (game.state === 'menu') {
    cam.z = baseZoom * 1.18;
    cam.x = 25 * TS + Math.sin(uiTime * 0.055) * 26;
    cam.y = 34.4 * TS + Math.cos(uiTime * 0.043) * 12;
    ctx.save();
    ctx.translate(VW / 2, VH / 2);
    ctx.scale(cam.z, cam.z);
    ctx.translate(-cam.x, -cam.y);
    drawWorld(cam.x, cam.y);
    drawDecoList();
    ctx.restore();
    drawLighting(cam.x, cam.y);
    drawPostFx();
    return;
  }

  const shake = cam.shake;
  const camX = cam.x + (Math.random() - 0.5) * shake;
  const camY = cam.y + (Math.random() - 0.5) * shake;

  ctx.save();
  ctx.translate(VW / 2, VH / 2);
  ctx.scale(cam.z, cam.z);
  ctx.translate(-camX, -camY);
  drawWorld(camX, camY);
  drawEntities();
  ctx.restore();

  drawLighting(camX, camY);
  drawMonsterEyes(camX, camY);
  drawPostFx();

  if (game.state === 'dying') drawJumpscare(game.deathTimer);
}

function drawDecoList() {
  const sorted = decor.slice().sort((a, b) => a.y - b.y);
  for (const d of sorted) drawDeco(d);
}

function drawEntities() {
  const list = [];
  for (const d of decor) list.push({ y: d.y, kind: 'deco', ref: d });
  for (const o of objects) list.push({ y: o.y, kind: 'obj', ref: o });
  if (player && !player.hidden) list.push({ y: player.y, kind: 'player', ref: player });
  if (monster && monster.state !== 'dormant') list.push({ y: monster.y, kind: 'monster', ref: monster });

  list.sort((a, b) => a.y - b.y);

  for (const e of list) {
    if (e.kind === 'deco') drawDeco(e.ref);
    else if (e.kind === 'obj') drawObject(e.ref);
    else if (e.kind === 'player') drawPlayer();
    else if (e.kind === 'monster') drawMonster();
  }
}
