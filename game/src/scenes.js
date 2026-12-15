// scenes.js — every Twinlight picture is painted here in code: six rich,
// flat-illustration scenes drawn with canvas paths, seeded scatter and a
// shared animation clock. paintScene(ctx, level, altered, t, seed) draws
// one 560x420 picture; `altered` is the set of difference ids that are
// "switched on" for the right-hand picture (empty for the left), and each
// painter checks has('id') exactly where that detail changes. Both panels
// get the same t and seed, so birds, water and lamps move identically and
// only the planted differences ever differ.

import { PANEL_W, PANEL_H } from './levels.js';

// ---------- small drawing helpers ----------

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}
function fillRr(ctx, x, y, w, h, r, color) { ctx.fillStyle = color; rr(ctx, x, y, w, h, r); ctx.fill(); }
function circ(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function ell(ctx, x, y, rx, ry, color, rot = 0) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
}
function poly(ctx, pts, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
function seg(ctx, x1, y1, x2, y2, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function skyGrad(ctx, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, PANEL_H);
  for (const [p, c] of stops) g.addColorStop(p, c);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
}
function label(ctx, text, x, y, size, color, align = 'center', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}
function cloud(ctx, x, y, s, color, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
  for (const [dx, dy, r] of [[0, 0, 22], [24, 4, 17], [-25, 5, 16], [8, -9, 16], [-10, -7, 14]]) {
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function starField(ctx, seed, count, maxY, t) {
  const rng = makeRng(seed);
  for (let i = 0; i < count; i++) {
    const x = rng() * PANEL_W, y = rng() * maxY, r = 0.7 + rng() * 1.5;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + i * 1.93);
    ctx.save(); ctx.globalAlpha = tw;
    circ(ctx, x, y, r, '#ffffff');
    if (r > 1.8) { seg(ctx, x - 5, y, x + 5, y, 'rgba(255,255,255,.55)', 1); seg(ctx, x, y - 5, x, y + 5, 'rgba(255,255,255,.55)', 1); }
    ctx.restore();
  }
}
function gull(ctx, x, y, s, flap, color = '#ffffff') {
  const w = Math.sin(flap) * 5 * s;
  ctx.strokeStyle = color; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 13 * s, y - w); ctx.quadraticCurveTo(x - 5 * s, y + 3 * s, x, y);
  ctx.quadraticCurveTo(x + 5 * s, y + 3 * s, x + 13 * s, y - w);
  ctx.stroke();
  ell(ctx, x, y + 1.5 * s, 5 * s, 2.6 * s, color);
}
function pine(ctx, x, yBase, h, dark, light) {
  fillRr(ctx, x - 3, yBase - 12, 6, 14, 2, '#5b4030');
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const w = (h * 0.52) * (1 - i * 0.19);
    const yTop = yBase - 10 - (h - 10) * ((i + 1) / tiers);
    const yBot = yBase - 10 - (h - 10) * (i / tiers) + 8;
    poly(ctx, [[x - w / 2, yBot], [x + w / 2, yBot], [x, yTop]], i % 2 ? light : dark);
  }
}
function roundTree(ctx, x, yBase, s, greens) {
  fillRr(ctx, x - 4 * s, yBase - 46 * s, 8 * s, 48 * s, 3 * s, '#6b4a33');
  seg(ctx, x, yBase - 34 * s, x - 22 * s, yBase - 58 * s, '#6b4a33', 5 * s);
  seg(ctx, x, yBase - 38 * s, x + 20 * s, yBase - 62 * s, '#6b4a33', 5 * s);
  const blobs = [[0, -86, 40], [-34, -66, 29], [34, -68, 30], [-14, -104, 28], [18, -102, 27], [0, -64, 30]];
  blobs.forEach(([dx, dy, r], i) => circ(ctx, x + dx * s, yBase + dy * s, r * s, greens[i % greens.length]));
  const rng = makeRng((x * 31 + yBase) | 0);
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2, d = rng() * 42 * s;
    circ(ctx, x + Math.cos(a) * d, yBase - 84 * s + Math.sin(a) * d * 0.72, 2.2 * s, 'rgba(255,255,220,.35)');
  }
}
function lampPost(ctx, x, yBase, h, lit, glow = 'rgba(255,205,110,.35)') {
  seg(ctx, x, yBase, x, yBase - h, '#2c3444', 4);
  fillRr(ctx, x - 7, yBase - 4, 14, 5, 2, '#2c3444');
  if (lit) { const g = ctx.createRadialGradient(x, yBase - h - 8, 2, x, yBase - h - 8, 34); g.addColorStop(0, glow); g.addColorStop(1, 'rgba(255,205,110,0)'); ctx.fillStyle = g; circ(ctx, x, yBase - h - 8, 34, g); }
  poly(ctx, [[x - 9, yBase - h - 14], [x + 9, yBase - h - 14], [x + 6, yBase - h + 4], [x - 6, yBase - h + 4]], lit ? '#ffe3a1' : '#8b93a5');
  poly(ctx, [[x - 11, yBase - h - 14], [x + 11, yBase - h - 14], [x, yBase - h - 24]], '#2c3444');
}
function person(ctx, x, yBase, s, coat, skin = '#f2c49b', hat = null) {
  ell(ctx, x, yBase + 2, 13 * s, 3.5 * s, 'rgba(0,0,0,.18)');
  poly(ctx, [[x - 9 * s, yBase], [x + 9 * s, yBase], [x + 6 * s, yBase - 34 * s], [x - 6 * s, yBase - 34 * s]], coat);
  circ(ctx, x, yBase - 42 * s, 8 * s, skin);
  if (hat) { ell(ctx, x, yBase - 48 * s, 12 * s, 3.4 * s, hat); fillRr(ctx, x - 7 * s, yBase - 57 * s, 14 * s, 9 * s, 3 * s, hat); }
  else { ctx.fillStyle = '#4a3428'; ctx.beginPath(); ctx.arc(x, yBase - 44 * s, 8 * s, Math.PI, Math.PI * 2); ctx.fill(); }
}
function cat(ctx, x, y, s, color = '#3a3f52') {
  ell(ctx, x, y, 15 * s, 8 * s, color);
  circ(ctx, x + 13 * s, y - 7 * s, 7.5 * s, color);
  poly(ctx, [[x + 7 * s, y - 12 * s], [x + 10 * s, y - 19 * s], [x + 13 * s, y - 12 * s]], color);
  poly(ctx, [[x + 14 * s, y - 13 * s], [x + 18 * s, y - 19 * s], [x + 19 * s, y - 11 * s]], color);
  ctx.strokeStyle = color; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 14 * s, y - 2 * s);
  ctx.quadraticCurveTo(x - 24 * s, y - 8 * s, x - 21 * s, y - 17 * s); ctx.stroke();
  circ(ctx, x + 15.5 * s, y - 8 * s, 1.3 * s, '#ffd166');
}
function stringLights(ctx, x1, y1, x2, y2, sag, count, t, skipIndex = -1) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const p = i / 24;
    pts.push([x1 + (x2 - x1) * p, y1 + (y2 - y1) * p + Math.sin(p * Math.PI) * sag]);
  }
  ctx.strokeStyle = 'rgba(20,16,34,.75)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.stroke();
  const colors = ['#ffd166', '#ff8fa3', '#8fd0ff', '#b8f1cc', '#ffb454'];
  for (let i = 0; i < count; i++) {
    if (i === skipIndex) continue;
    const p = (i + 0.5) / count;
    const x = x1 + (x2 - x1) * p, y = y1 + (y2 - y1) * p + Math.sin(p * Math.PI) * sag;
    const glow = 0.75 + 0.25 * Math.sin(t * 2.4 + i * 1.7);
    ctx.save(); ctx.globalAlpha = 0.35 * glow;
    circ(ctx, x, y + 7, 9, colors[i % colors.length]);
    ctx.restore();
    seg(ctx, x, y, x, y + 4, 'rgba(20,16,34,.8)', 1.4);
    circ(ctx, x, y + 8, 4, colors[i % colors.length]);
    circ(ctx, x - 1.2, y + 6.6, 1.3, 'rgba(255,255,255,.85)');
  }
}
function windowGrid(ctx, x, y, cols, rows, dx, dy, w, h, litRatio, seed, litColor = '#ffd98a', darkColor = '#3d4a63') {
  const rng = makeRng(seed);
  for (let rI = 0; rI < rows; rI++) for (let cI = 0; cI < cols; cI++) {
    fillRr(ctx, x + cI * dx, y + rI * dy, w, h, 2, rng() < litRatio ? litColor : darkColor);
  }
}
function steam(ctx, x, y, t, scale = 1, alpha = 0.5) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.55 + i / 3) % 1;
    ctx.lineWidth = (2 + ph * 3) * scale;
    ctx.globalAlpha = alpha * (1 - ph);
    ctx.beginPath();
    const bx = x + (i - 1) * 9 * scale;
    ctx.moveTo(bx, y - ph * 34 * scale);
    ctx.quadraticCurveTo(bx + 6 * scale, y - (ph * 34 + 9) * scale, bx, y - (ph * 34 + 18) * scale);
    ctx.stroke();
  }
  ctx.restore();
}
function crate(ctx, x, y, w, h, wood = '#a9744f') {
  fillRr(ctx, x, y, w, h, 3, wood);
  ctx.strokeStyle = 'rgba(80,48,26,.55)'; ctx.lineWidth = 2;
  rr(ctx, x + 2, y + 2, w - 4, h - 4, 2); ctx.stroke();
  seg(ctx, x + 2, y + 2, x + w - 2, y + h - 2, 'rgba(80,48,26,.4)', 2);
  seg(ctx, x + w - 2, y + 2, x + 2, y + h - 2, 'rgba(80,48,26,.4)', 2);
}
function barrel(ctx, x, yBase, s, color = '#8a5a3b') {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 13 * s, yBase);
  ctx.quadraticCurveTo(x - 17 * s, yBase - 22 * s, x - 12 * s, yBase - 42 * s);
  ctx.lineTo(x + 12 * s, yBase - 42 * s);
  ctx.quadraticCurveTo(x + 17 * s, yBase - 22 * s, x + 13 * s, yBase);
  ctx.closePath(); ctx.fill();
  ell(ctx, x, yBase - 42 * s, 12 * s, 3.6 * s, '#c08b5e');
  for (const dy of [-8, -34]) { ctx.strokeStyle = 'rgba(50,32,20,.6)'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(x - 15 * s, yBase + dy * s); ctx.quadraticCurveTo(x, yBase + (dy - 3) * s, x + 15 * s, yBase + dy * s); ctx.stroke(); }
}

// ---------- Level 1: harbour at dawn ----------

function paintHarbor(ctx, has, t, seed) {
  skyGrad(ctx, [[0, '#7fb2dd'], [0.42, '#c9d9e8'], [0.62, '#ffd9a8'], [0.72, '#ffb98a']]);
  // sun + halo, low over the water
  const sg = ctx.createRadialGradient(408, 252, 6, 408, 252, 120);
  sg.addColorStop(0, 'rgba(255,214,140,.9)'); sg.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = sg; ctx.fillRect(280, 120, 280, 200);
  circ(ctx, 408, 252, 30, '#ffd98a'); circ(ctx, 408, 252, 24, '#ffe9b8');
  cloud(ctx, 150, 62, 1.05, 'rgba(255,244,230,.92)');
  cloud(ctx, 330, 42, 0.8, 'rgba(255,244,230,.8)');
  cloud(ctx, 500, 96, 0.7, 'rgba(255,238,224,.75)');
  // gulls (one is a difference)
  gull(ctx, 300 + Math.sin(t * 0.7) * 8, 92, 1, t * 6);
  gull(ctx, 356 + Math.sin(t * 0.7 + 2) * 8, 116, 0.8, t * 6 + 2);
  if (!has('gull')) gull(ctx, 438, 74, 1.05, t * 6 + 4);
  gull(ctx, 196, 128, 0.7, t * 6 + 1, 'rgba(255,255,255,.85)');
  // distant hills + shore houses
  poly(ctx, [[0, 268], [90, 224], [190, 252], [300, 232], [430, 258], [560, 240], [560, 300], [0, 300]], '#7d94a8');
  poly(ctx, [[0, 286], [140, 252], [300, 276], [470, 256], [560, 274], [560, 310], [0, 310]], '#5f7d90');
  const houses = [[428, 228, '#e8b4a0'], [462, 220, '#f2d5a7'], [498, 226, '#b7cdd8'], [528, 234, '#e5c3c3']];
  houses.forEach(([x, y, c], i) => {
    fillRr(ctx, x, y, 30, 34, 2, c);
    poly(ctx, [[x - 3, y + 2], [x + 15, y - 13], [x + 33, y + 2]], '#7a4a3d');
    windowGrid(ctx, x + 5, y + 8, 2, 2, 13, 13, 8, 9, 0.45, seed + i * 7, '#ffe3a1', '#54677c');
  });
  // the shore-house window that lights up (difference) — house at 462,220
  if (has('window')) { ctx.save(); ctx.globalAlpha = 0.35; circ(ctx, 485, 234, 16, '#ffd98a'); ctx.restore(); }
  fillRr(ctx, 480, 228, 11, 12, 2, has('window') ? '#ffe9a8' : '#54677c');
  // sea
  const sea = ctx.createLinearGradient(0, 282, 0, 420);
  sea.addColorStop(0, '#e8a87c'); sea.addColorStop(0.25, '#7fa8bf'); sea.addColorStop(1, '#4a7d99');
  ctx.fillStyle = sea; ctx.fillRect(0, 282, PANEL_W, PANEL_H - 282);
  // sun path sparkles (identical both panels)
  const rng = makeRng(seed + 99);
  for (let i = 0; i < 90; i++) {
    const y = 288 + rng() * 96;
    const spread = 14 + (y - 288) * 0.55;
    const x = 408 + (rng() - 0.5) * 2 * spread;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + i * 1.37));
    ctx.save(); ctx.globalAlpha = tw * 0.85;
    fillRr(ctx, x, y, 7 + rng() * 13, 2.2, 1, '#ffe2ae');
    ctx.restore();
  }
  for (let i = 0; i < 46; i++) {
    const x = rng() * PANEL_W, y = 290 + rng() * 110;
    ctx.save(); ctx.globalAlpha = 0.16 + 0.14 * Math.sin(t * 1.8 + i);
    fillRr(ctx, x, y, 12 + rng() * 20, 2, 1, '#ffffff');
    ctx.restore();
  }
  // lighthouse on rocks, left
  poly(ctx, [[18, 330], [52, 292], [108, 292], [138, 330], [150, 356], [8, 356]], '#5d6b7a');
  poly(ctx, [[30, 330], [62, 302], [104, 304], [126, 330]], '#71808f');
  const lx = 82;
  poly(ctx, [[lx - 21, 300], [lx + 21, 300], [lx + 14, 118], [lx - 14, 118]], '#f4efe4');
  ctx.save();
  ctx.beginPath(); ctx.moveTo(lx - 21, 300); ctx.lineTo(lx + 21, 300); ctx.lineTo(lx + 14, 118); ctx.lineTo(lx - 14, 118); ctx.closePath(); ctx.clip();
  fillRr(ctx, lx - 24, 250, 48, 26, 0, '#d9534f');
  if (!has('stripe')) fillRr(ctx, lx - 24, 156, 48, 26, 0, '#d9534f'); // stripe difference
  fillRr(ctx, lx - 24, 206, 48, 10, 0, 'rgba(0,0,0,.08)');
  ctx.restore();
  fillRr(ctx, lx - 7, 226, 14, 20, 6, '#3d4a63'); // door
  fillRr(ctx, lx - 5, 132, 10, 12, 2, '#ffd98a');
  fillRr(ctx, lx - 17, 104, 34, 16, 3, '#2c3444'); // gallery
  fillRr(ctx, lx - 11, 84, 22, 21, 3, '#ffe9a8'); // lamp room
  seg(ctx, lx - 11, 84, lx - 11, 105, '#2c3444', 2); seg(ctx, lx + 11, 84, lx + 11, 105, '#2c3444', 2);
  poly(ctx, [[lx - 15, 84], [lx + 15, 84], [lx, 66]], '#d9534f');
  // flag on the lighthouse (difference: colour), waving identically
  seg(ctx, lx, 66, lx, 40, '#2c3444', 2.6);
  const wave = Math.sin(t * 3.2) * 3;
  poly(ctx, [[lx, 40], [lx + 27, 45 + wave], [lx, 54]], has('flag') ? '#3f7fbf' : '#e2483d');
  // light beam shimmer
  ctx.save(); ctx.globalAlpha = 0.10 + 0.05 * Math.sin(t * 1.4);
  poly(ctx, [[lx + 12, 90], [300, 52], [306, 96], [lx + 12, 100]], '#fff3c4');
  ctx.restore();
  // big sailboat, centre
  const bob = Math.sin(t * 1.5) * 2.2;
  ell(ctx, 238, 322, 74, 7, 'rgba(30,60,80,.35)');
  seg(ctx, 262, 300 + bob, 262, 108 + bob, '#5b4030', 4.5); // mast
  // main sail (difference: colour)
  poly(ctx, [[256, 116 + bob], [256, 292 + bob], [172, 292 + bob]], has('sail') ? '#2e8b8b' : '#f6ead2');
  ctx.strokeStyle = 'rgba(90,64,40,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(256, 116 + bob); ctx.lineTo(172, 292 + bob); ctx.stroke();
  if (has('sail')) { seg(ctx, 232, 196 + bob, 198, 196 + bob, 'rgba(255,255,255,.5)', 5); seg(ctx, 240, 244 + bob, 186, 244 + bob, 'rgba(255,255,255,.5)', 5); }
  // jib
  poly(ctx, [[268, 128 + bob], [268, 292 + bob], [330, 292 + bob]], '#f9f3e2');
  seg(ctx, 262, 108 + bob, 336, 296 + bob, 'rgba(60,44,30,.6)', 1.6);
  seg(ctx, 262, 108 + bob, 176, 296 + bob, 'rgba(60,44,30,.6)', 1.6);
  // mast lantern (difference: lit / out)
  if (!has('lantern')) { ctx.save(); ctx.globalAlpha = 0.4; circ(ctx, 262, 100 + bob, 15, '#ffd98a'); ctx.restore(); }
  circ(ctx, 262, 100 + bob, 6, has('lantern') ? '#7d8798' : '#ffe9a8');
  ctx.strokeStyle = '#2c3444'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(262, 100 + bob, 6, 0, Math.PI * 2); ctx.stroke();
  // hull
  poly(ctx, [[168, 296 + bob], [342, 296 + bob], [318, 326 + bob], [196, 326 + bob]], '#8a4b38');
  fillRr(ctx, 168, 292 + bob, 174, 9, 3, '#6e3a2c');
  for (let i = 0; i < 4; i++) circ(ctx, 212 + i * 30, 310 + bob, 5.5, '#ffd98a');
  person(ctx, 292, 294 + bob, 0.82, '#31556e', '#e8b48c', '#e8c85a');
  // small rowboat right
  const bob2 = Math.sin(t * 1.5 + 2.4) * 2;
  ell(ctx, 466, 352, 46, 5, 'rgba(30,60,80,.3)');
  poly(ctx, [[422, 332 + bob2], [510, 332 + bob2], [492, 352 + bob2], [440, 352 + bob2]], '#3f6d8e');
  fillRr(ctx, 422, 328 + bob2, 88, 8, 3, '#335a76');
  seg(ctx, 466, 330 + bob2, 434, 356 + bob2, '#8a6a48', 3.4);
  person(ctx, 470, 330 + bob2, 0.78, '#b8552f', '#f2c49b', null);
  // buoy (difference: colour)
  const bb = Math.sin(t * 2 + 1) * 2.4;
  poly(ctx, [[404, 288 + bb], [419, 318 + bb], [389, 318 + bb]], has('buoy') ? '#f2c14e' : '#d9534f');
  fillRr(ctx, 395, 301 + bb, 18, 6, 2, '#f4efe4');
  circ(ctx, 404, 286 + bb, 4, '#2c3444');
  ell(ctx, 404, 322 + bb, 21, 3.4, 'rgba(255,255,255,.35)');
  // dock foreground
  poly(ctx, [[0, 420], [0, 372], [560, 386], [560, 420]], '#7a5a40');
  for (let i = 0; i < 12; i++) seg(ctx, i * 50 + 6, 374 + i * 1.1, i * 50 - 8, 420, 'rgba(60,40,24,.45)', 3);
  seg(ctx, 0, 372, 560, 386, '#96714f', 5);
  // pier sign (difference: number)
  seg(ctx, 336, 384, 336, 352, '#5b4030', 5);
  fillRr(ctx, 300, 322, 72, 34, 5, '#31556e');
  ctx.strokeStyle = '#f4efe4'; ctx.lineWidth = 2; rr(ctx, 304, 326, 64, 26, 4); ctx.stroke();
  label(ctx, has('sign') ? 'PIER 6' : 'PIER 9', 336, 340, 17, '#f6ead2');
  // crates, fish, barrels
  crate(ctx, 96, 362, 52, 42); crate(ctx, 108, 330, 40, 34);
  if (!has('fish')) { // fish on the crate (difference)
    ell(ctx, 128, 352, 17, 7, '#9fc6d8');
    poly(ctx, [[143, 352], [156, 343], [156, 361]], '#7fb2c9');
    circ(ctx, 118, 350, 2.2, '#2c3444');
    seg(ctx, 128, 346, 128, 358, 'rgba(44,52,68,.4)', 2);
  }
  barrel(ctx, 470, 410, 0.95); barrel(ctx, 436, 414, 0.8, '#7c4f33');
  if (has('barrel')) barrel(ctx, 512, 408, 0.95, '#96603c'); // extra barrel (difference)
  cat(ctx, 206, 398, 0.9, '#454b61');
  lampPost(ctx, 384, 398, 58, true);
  // rope coils + buckets
  ctx.strokeStyle = '#c9a876'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(268, 404, 17, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(268, 402, 11, 4, 0, 0, Math.PI * 2); ctx.stroke();
  poly(ctx, [[24, 392], [46, 392], [42, 412], [28, 412]], '#b8552f');
}

// ---------- Level 2: night market ----------

function stall(ctx, x, yBase, w, awningA, awningB, bodyColor) {
  fillRr(ctx, x, yBase - 92, w, 92, 4, bodyColor);
  fillRr(ctx, x - 4, yBase - 34, w + 8, 12, 3, '#6e4a33'); // counter
  seg(ctx, x + 6, yBase - 92, x + 6, yBase - 128, '#4a3428', 4);
  seg(ctx, x + w - 6, yBase - 92, x + w - 6, yBase - 128, '#4a3428', 4);
  // striped awning with scalloped edge
  const stripes = 7, sw = (w + 22) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? awningB : awningA;
    ctx.beginPath();
    ctx.moveTo(x - 11 + i * sw, yBase - 128);
    ctx.lineTo(x - 11 + (i + 1) * sw, yBase - 128);
    ctx.lineTo(x - 16 + (i + 1) * sw, yBase - 100);
    ctx.lineTo(x - 16 + i * sw, yBase - 100);
    ctx.closePath(); ctx.fill();
    circ(ctx, x - 16 + (i + 0.5) * sw, yBase - 100, sw / 2, i % 2 ? awningB : awningA);
  }
}

function paintMarket(ctx, has, t, seed) {
  skyGrad(ctx, [[0, '#191d3d'], [0.55, '#2c2a55'], [1, '#453a63']]);
  starField(ctx, seed + 5, 70, 150, t);
  // moon (difference: crescent flips)
  ctx.save(); ctx.globalAlpha = 0.25; circ(ctx, 486, 56, 40, '#ffeec2'); ctx.restore();
  circ(ctx, 486, 56, 24, '#ffeec2');
  circ(ctx, has('moon') ? 474 : 498, 50, 20, '#20244a');
  // backdrop buildings
  const blocks = [[0, 70, 92, 190, '#262b4d'], [86, 46, 76, 214, '#2e3358'], [392, 58, 84, 202, '#262b4d'], [472, 84, 88, 176, '#2e3358']];
  blocks.forEach(([x, y, w, h, c], i) => {
    fillRr(ctx, x, y, w, h, 3, c);
    windowGrid(ctx, x + 10, y + 14, Math.floor((w - 16) / 20), 6, 20, 26, 11, 14, 0.5, seed + i * 13);
  });
  // upstairs window that goes dark (difference)
  fillRr(ctx, 50, 78, 12, 15, 2, has('window') ? '#3d4a63' : '#ffd98a');
  if (!has('window')) { ctx.save(); ctx.globalAlpha = 0.3; circ(ctx, 56, 85, 16, '#ffd98a'); ctx.restore(); }
  // string lights across the street (one bulb is a difference)
  stringLights(ctx, -6, 108, 566, 92, 30, 13, t, has('bulb') ? 10 : -1);
  stringLights(ctx, -6, 158, 300, 138, 30, 8, t + 1.3);
  stringLights(ctx, 300, 138, 566, 154, 30, 8, t + 2.1);
  // hanging lanterns row
  const lanterns = [[64, 168, '#ff8fa3'], [150, 118, null], [238, 164, '#ffd166'], [420, 160, '#8fd0ff'], [508, 196, '#ffb454']];
  lanterns.forEach(([x, y, c]) => {
    const sway = Math.sin(t * 1.6 + x) * 2;
    seg(ctx, x, y - 34, x + sway, y - 14, 'rgba(10,10,24,.8)', 1.6);
    const color = c || (has('lantern') ? '#7fe0a8' : '#ff6b6b'); // lantern colour difference
    ctx.save(); ctx.globalAlpha = 0.32; circ(ctx, x + sway, y, 26, color); ctx.restore();
    ell(ctx, x + sway, y, 15, 17, color);
    ctx.strokeStyle = 'rgba(90,30,30,.35)'; ctx.lineWidth = 1.6;
    for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.ellipse(x + sway, y, Math.abs(dx) + 3, 17, 0, 0, Math.PI * 2); ctx.stroke(); }
    fillRr(ctx, x + sway - 6, y - 20, 12, 5, 2, '#8a5a2b');
    seg(ctx, x + sway, y + 17, x + sway, y + 27, '#e8c85a', 2.4);
  });
  // ground: cobbled street
  ctx.fillStyle = '#3a3358'; ctx.fillRect(0, 330, PANEL_W, 90);
  const rng = makeRng(seed + 31);
  for (let i = 0; i < 110; i++) {
    const x = rng() * PANEL_W, y = 336 + rng() * 78;
    ell(ctx, x, y, 9 + rng() * 12, 3.4 + rng() * 2.4, rng() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.16)');
  }
  ctx.save(); ctx.globalAlpha = 0.14; ell(ctx, 280, 386, 260, 26, '#ffb454'); ctx.restore();
  // left stall: fruit (awning stripes + fruit are differences)
  stall(ctx, 30, 348, 150, has('awning') ? '#3f7fbf' : '#d9534f', '#f6ead2', '#54406b');
  crate(ctx, 44, 322, 52, 30); crate(ctx, 104, 322, 52, 30);
  const fruitColor = has('fruit') ? '#d64545' : '#f2994a';
  const fruitDark = has('fruit') ? '#b03333' : '#d97c2e';
  for (const cx of [70, 130]) for (let i = 0; i < 9; i++) {
    const fx = cx - 18 + (i % 3) * 18, fy = 318 - Math.floor(i / 3) * 13;
    circ(ctx, fx, fy, 9, i % 2 ? fruitColor : fruitDark);
    seg(ctx, fx, fy - 8, fx + 3, fy - 13, '#4a7d4f', 2);
    circ(ctx, fx - 3, fy - 3, 2.4, 'rgba(255,255,255,.5)');
  }
  person(ctx, 105, 322, 0.95, '#2e8b8b', '#e8b48c', '#f2d5a7');
  // middle stall: noodles (price is a difference)
  stall(ctx, 214, 352, 150, '#2e8b8b', '#f6ead2', '#5d4468');
  fillRr(ctx, 238, 196, 102, 30, 5, '#2c2140');
  label(ctx, 'NOODLES', 289, 211, 17, '#ffd166');
  fillRr(ctx, 254, 228, 68, 26, 4, '#f6ead2');
  label(ctx, has('price') ? '12 coins' : '5 coins', 288, 241, 14.5, '#8a3b2e');
  // steaming pot + bowls
  fillRr(ctx, 238, 292, 46, 30, 5, '#9aa5b5');
  ell(ctx, 261, 292, 23, 6, '#c7d0dc');
  steam(ctx, 261, 284, t, 1, 0.65);
  for (let i = 0; i < 3; i++) {
    const bx = 302 + i * 22;
    poly(ctx, [[bx - 9, 310], [bx + 9, 310], [bx + 5, 320], [bx - 5, 320]], '#f4efe4');
    ell(ctx, bx, 310, 9, 2.8, '#f2c14e');
  }
  person(ctx, 330, 326, 0.95, '#b8552f', '#f2c49b', null);
  // right stall: tea + vendor hat (difference)
  stall(ctx, 398, 348, 142, '#7a5fa8', '#f6ead2', '#4c3a63');
  fillRr(ctx, 408, 186, 88, 28, 5, '#2c2140');
  label(ctx, 'TEA · BUNS', 452, 201, 14.5, '#ffd166');
  for (let i = 0; i < 4; i++) { // bamboo steamers
    fillRr(ctx, 416, 312 - i * 15, 40, 14, 4, i % 2 ? '#c9a876' : '#b8935e');
    seg(ctx, 416, 312 - i * 15, 456, 312 - i * 15, 'rgba(90,64,40,.5)', 2);
  }
  steam(ctx, 436, 252, t + 0.7, 0.9, 0.55);
  for (let i = 0; i < 3; i++) circ(ctx, 486 + i * 18, 316, 8, '#f6e3c2'); // buns
  person(ctx, 402, 330, 1.0, '#31556e', '#e8b48c', has('hat') ? '#d9534f' : '#f2c14e');
  // banner flags on the right building (one missing is a difference)
  seg(ctx, 486, 128, 556, 142, 'rgba(10,10,24,.8)', 1.6);
  const flagCols = ['#ff8fa3', '#ffd166', '#8fd0ff', '#b8f1cc'];
  for (let i = 0; i < 4; i++) {
    if (has('banner') && i === 1) continue;
    const fx = 492 + i * 17, fy = 130 + i * 3.4;
    poly(ctx, [[fx, fy], [fx + 14, fy + 2], [fx + 7, fy + 17]], flagCols[i]);
  }
  // crowd silhouettes in front
  const crowd = [[58, 414, '#232038'], [128, 420, '#2b2547'], [212, 412, '#232038'], [300, 420, '#2b2547'], [388, 414, '#232038'], [520, 418, '#2b2547']];
  crowd.forEach(([x, y, c], i) => person(ctx, x, y, 1.12, c, '#574a78', i % 3 === 0 ? '#3a3358' : null));
  // market cat (difference) on a crate
  crate(ctx, 446, 356, 48, 34);
  if (!has('cat')) cat(ctx, 470, 348, 1.0, '#2e2a45');
  barrel(ctx, 196, 408, 0.85, '#6e4a33');
}

// ---------- Level 3: observatory hill ----------

function paintObservatory(ctx, has, t, seed) {
  skyGrad(ctx, [[0, '#0e1430'], [0.55, '#1d2a52'], [0.8, '#31456e'], [1, '#3d5a78']]);
  starField(ctx, seed + 11, 150, 260, t);
  // milky way band
  const rng = makeRng(seed + 77);
  for (let i = 0; i < 130; i++) {
    const p = rng();
    const x = 40 + p * 480, y = 150 - p * 120 + (rng() - 0.5) * 46;
    ctx.save(); ctx.globalAlpha = 0.12 + rng() * 0.3;
    circ(ctx, x, y, 1 + rng() * 2.2, '#cfe4ff');
    ctx.restore();
  }
  // the plough constellation (an extra star is a difference)
  const plough = [[74, 84], [104, 74], [134, 76], [158, 92], [150, 118], [116, 122], [92, 108]];
  ctx.strokeStyle = 'rgba(160,200,255,.45)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); plough.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  plough.forEach(([x, y]) => { circ(ctx, x, y, 3, '#ffffff'); circ(ctx, x, y, 6, 'rgba(160,200,255,.25)'); });
  if (has('star')) { circ(ctx, 120, 58, 3.4, '#ffe9a8'); circ(ctx, 120, 58, 8, 'rgba(255,217,138,.3)'); seg(ctx, 104, 74, 120, 58, 'rgba(255,217,138,.5)', 1.4); }
  // comet (difference)
  if (!has('comet')) {
    const cx = 442 + Math.sin(t * 0.6) * 4, cy = 66;
    const g = ctx.createLinearGradient(cx, cy, cx - 120, cy - 44);
    g.addColorStop(0, 'rgba(190,230,255,.85)'); g.addColorStop(1, 'rgba(190,230,255,0)');
    ctx.fillStyle = g;
    poly(ctx, [[cx, cy - 5], [cx - 124, cy - 52], [cx - 104, cy - 18], [cx, cy + 6]], g);
    circ(ctx, cx, cy, 7, '#eaf6ff'); circ(ctx, cx, cy, 13, 'rgba(160,210,255,.35)');
  }
  // moon, upper left of the dome
  ctx.save(); ctx.globalAlpha = 0.22; circ(ctx, 512, 128, 34, '#ffeec2'); ctx.restore();
  circ(ctx, 512, 128, 19, '#ffeec2'); circ(ctx, 504, 122, 16, '#1a2650');
  // hills
  poly(ctx, [[0, 300], [120, 262], [280, 288], [420, 258], [560, 286], [560, 420], [0, 420]], '#22354f');
  poly(ctx, [[0, 420], [0, 344], [170, 316], [360, 338], [560, 322], [560, 420]], '#1a2c42');
  // pines (one grows taller — difference)
  pine(ctx, 60, 330, has('pine') ? 168 : 118, '#16302e', '#1e423c');
  pine(ctx, 116, 344, 92, '#16302e', '#1e423c');
  pine(ctx, 500, 338, 128, '#16302e', '#1e423c');
  pine(ctx, 536, 352, 96, '#122826', '#1a3833');
  pine(ctx, 452, 330, 78, '#16302e', '#1e423c');
  // owl on a branch (difference)
  seg(ctx, 462, 196, 522, 178, '#3a2c22', 6);
  seg(ctx, 492, 188, 506, 168, '#3a2c22', 4);
  if (!has('owl')) {
    ell(ctx, 486, 168, 13, 17, '#8a6a4a');
    ell(ctx, 486, 174, 8.5, 11, '#c9a876');
    circ(ctx, 486, 150, 10.5, '#8a6a4a');
    poly(ctx, [[477, 143], [480, 134], [484, 142]], '#8a6a4a');
    poly(ctx, [[488, 142], [493, 134], [495, 143]], '#8a6a4a');
    const blink = (t % 3.4) > 3.25 ? 0.4 : 2.6;
    circ(ctx, 481.5, 150, 3.4, '#ffe9a8'); circ(ctx, 490.5, 150, 3.4, '#ffe9a8');
    ell(ctx, 481.5, 150, 1.5, blink, '#1c1c28'); ell(ctx, 490.5, 150, 1.5, blink, '#1c1c28');
    poly(ctx, [[483, 155], [489, 155], [486, 159]], '#e8a33d');
  }
  // observatory building + dome
  fillRr(ctx, 158, 252, 170, 96, 5, '#d8d2c2');
  fillRr(ctx, 158, 252, 170, 14, 5, '#b9b09a');
  for (let i = 0; i < 5; i++) seg(ctx, 176 + i * 34, 266, 176 + i * 34, 348, 'rgba(120,110,90,.35)', 2);
  // dome
  ctx.fillStyle = '#8fa5b8';
  ctx.beginPath(); ctx.arc(243, 254, 82, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,80,100,.45)'; ctx.lineWidth = 2;
  for (const dx of [-56, -28, 0, 28, 56]) {
    ctx.beginPath(); ctx.moveTo(243 + dx, 254);
    ctx.quadraticCurveTo(243 + dx * 0.92, 196, 243 + dx * 0.34, 178 + Math.abs(dx) * 0.34); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(243, 254, 82, Math.PI, Math.PI * 2); ctx.stroke();
  fillRr(ctx, 156, 248, 174, 10, 3, '#6e8296');
  // telescope slit + tube poking out
  poly(ctx, [[252, 176], [272, 182], [262, 252], [244, 252]], '#2c3e55');
  ctx.save(); ctx.translate(262, 196); ctx.rotate(-0.62);
  fillRr(ctx, -9, -64, 18, 74, 6, '#e8e2d2');
  fillRr(ctx, -11, -70, 22, 14, 4, '#b8552f');
  circ(ctx, 0, -63, 6, '#8fd0ff');
  ctx.restore();
  // dome window (difference: lit / dark) + side windows
  fillRr(ctx, 188, 216, 17, 21, 8, has('domewin') ? '#46586e' : '#ffd98a');
  if (!has('domewin')) { ctx.save(); ctx.globalAlpha = 0.3; circ(ctx, 196, 226, 18, '#ffd98a'); ctx.restore(); }
  windowGrid(ctx, 176, 282, 2, 2, 34, 30, 16, 20, 0.75, seed + 3, '#ffd98a', '#46586e');
  windowGrid(ctx, 282, 282, 1, 2, 34, 30, 16, 20, 0.5, seed + 9, '#ffd98a', '#46586e');
  // door (difference: colour)
  fillRr(ctx, 248, 296, 30, 52, 13, has('door') ? '#2e8b8b' : '#b8552f');
  circ(ctx, 270, 324, 3, '#ffd166');
  fillRr(ctx, 240, 346, 46, 7, 3, '#9a917c');
  // path with lamps (one lamp out — difference)
  poly(ctx, [[252, 420], [276, 420], [266, 352], [258, 352]], '#8a7a5e');
  poly(ctx, [[120, 420], [252, 420], [258, 388], [170, 384]], '#7d6e55');
  lampPost(ctx, 236, 398, 46, true);
  lampPost(ctx, 330, 398, 46, !has('lamp'));
  lampPost(ctx, 150, 404, 42, true);
  // signpost (difference: arrow flips + word)
  seg(ctx, 96, 386, 96, 318, '#5b4030', 6);
  if (has('sign')) {
    poly(ctx, [[96, 322], [52, 322], [40, 333], [52, 344], [96, 344]], '#e8e2d2');
    label(ctx, 'SOUTH', 72, 333, 12.5, '#3d3428');
  } else {
    poly(ctx, [[96, 322], [140, 322], [152, 333], [140, 344], [96, 344]], '#e8e2d2');
    label(ctx, 'NORTH', 120, 333, 12.5, '#3d3428');
  }
  poly(ctx, [[96, 350], [58, 350], [48, 359], [58, 368], [96, 368]], '#cbbf9f');
  label(ctx, 'HILL', 76, 359, 11, '#3d3428');
  // little telescope on a tripod (difference: colour)
  seg(ctx, 420, 348, 398, 396, '#3a3f52', 4);
  seg(ctx, 420, 348, 442, 396, '#3a3f52', 4);
  seg(ctx, 420, 348, 420, 398, '#3a3f52', 4);
  ctx.save(); ctx.translate(420, 330); ctx.rotate(-0.55);
  fillRr(ctx, -42, -10, 84, 20, 8, has('scope') ? '#d9534f' : '#31556e');
  fillRr(ctx, 34, -12, 16, 24, 4, '#e8c85a');
  circ(ctx, 46, 0, 6.5, '#8fd0ff');
  fillRr(ctx, -50, -6, 12, 12, 3, '#2c3444');
  ctx.restore();
  person(ctx, 382, 398, 0.95, '#7a5fa8', '#f2c49b', '#2c3444');
  // fireflies + grass tufts
  const frng = makeRng(seed + 55);
  for (let i = 0; i < 26; i++) {
    const x = 20 + frng() * 520, y = 330 + frng() * 74;
    const a = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.3 + i * 2.1));
    ctx.save(); ctx.globalAlpha = a * 0.8; circ(ctx, x + Math.sin(t + i) * 5, y, 2, '#ffe98a'); ctx.restore();
  }
  ctx.strokeStyle = 'rgba(90,160,130,.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  const grng = makeRng(seed + 61);
  for (let i = 0; i < 60; i++) {
    const x = grng() * PANEL_W, y = 356 + grng() * 58;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 2, y - 8, x + 5, y - 11); ctx.stroke();
  }
}

// ---------- Level 4: city park ----------

function paintPark(ctx, has, t, seed) {
  skyGrad(ctx, [[0, '#6db7e8'], [0.5, '#a8d8f0'], [0.78, '#dff2e2']]);
  circ(ctx, 66, 58, 26, '#ffd94d'); circ(ctx, 66, 58, 33, 'rgba(255,217,77,.3)');
  cloud(ctx, 190, 52, 0.95, 'rgba(255,255,255,.95)');
  cloud(ctx, 392, 84, 0.75, 'rgba(255,255,255,.9)');
  if (has('cloud')) cloud(ctx, 290, 56, 0.62, 'rgba(255,255,255,.95)'); // small cloud (difference)
  // kite (difference: colour), string down to the child
  const kx = 452 + Math.sin(t * 1.1) * 7, ky = 72 + Math.cos(t * 1.4) * 5;
  ctx.strokeStyle = 'rgba(60,60,80,.55)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(kx, ky + 26);
  ctx.quadraticCurveTo(kx - 60, ky + 110, 372, 330); ctx.stroke();
  poly(ctx, [[kx, ky - 30], [kx + 24, ky], [kx, ky + 34], [kx - 24, ky]], has('kite') ? '#7a5fa8' : '#e2483d');
  poly(ctx, [[kx, ky - 30], [kx + 24, ky], [kx, ky]], has('kite') ? '#9a7fc0' : '#f2994a');
  seg(ctx, kx, ky - 30, kx, ky + 34, 'rgba(255,255,255,.6)', 2);
  for (let i = 0; i < 4; i++) {
    const tx = kx - 4 - i * 7 + Math.sin(t * 3 + i) * 3, ty = ky + 40 + i * 13;
    poly(ctx, [[tx - 6, ty], [tx + 6, ty], [tx, ty + 9]], ['#ffd166', '#8fd0ff', '#ff8fa3', '#b8f1cc'][i]);
  }
  // balloons (one escaped — difference)
  const bx = 120 + Math.sin(t * 0.9) * 4;
  seg(ctx, bx, 118, 132, 210, 'rgba(60,60,80,.5)', 1.3);
  ell(ctx, bx - 16, 96, 14, 17, '#3f7fbf');
  ell(ctx, bx + 15, 90, 14, 17, '#f2c14e');
  if (!has('balloon')) ell(ctx, bx, 74, 15, 18, '#e2483d');
  circ(ctx, bx - 20, 90, 3.4, 'rgba(255,255,255,.55)');
  circ(ctx, bx + 11, 84, 3.4, 'rgba(255,255,255,.55)');
  // skyline
  const towers = [[8, 150, 52, 120], [66, 118, 44, 152], [330, 132, 48, 138], [384, 104, 40, 166], [500, 142, 54, 128]];
  towers.forEach(([x, y, w, h], i) => {
    fillRr(ctx, x, y, w, h, 3, ['#a8bfd4', '#93aec6', '#b4c9da'][i % 3]);
    windowGrid(ctx, x + 7, y + 10, Math.floor((w - 12) / 15), Math.floor((h - 18) / 20), 15, 20, 9, 12, 0.22, seed + i * 17, '#ffe9a8', '#d7e6f2');
  });
  // lawn
  const lawn = ctx.createLinearGradient(0, 262, 0, 420);
  lawn.addColorStop(0, '#7cc46a'); lawn.addColorStop(1, '#4f9a52');
  ctx.fillStyle = lawn; ctx.fillRect(0, 262, PANEL_W, 158);
  ell(ctx, 110, 300, 130, 20, 'rgba(255,255,255,.10)');
  ell(ctx, 452, 318, 120, 18, 'rgba(0,0,0,.07)');
  // winding path
  poly(ctx, [[236, 420], [330, 420], [306, 330], [300, 272], [262, 272], [258, 336]], '#e8d9b8');
  const prng = makeRng(seed + 23);
  for (let i = 0; i < 26; i++) ell(ctx, 252 + prng() * 66, 282 + prng() * 130, 6 + prng() * 7, 2.6, 'rgba(160,135,95,.35)');
  // trees
  roundTree(ctx, 92, 318, 1.15, ['#3f9155', '#54a866', '#2f7d47']);
  roundTree(ctx, 196, 296, 0.8, ['#54a866', '#3f9155', '#6cb877']);
  roundTree(ctx, 516, 306, 0.95, ['#2f7d47', '#54a866', '#3f9155']);
  // fountain
  ell(ctx, 282, 330, 52, 13, '#b9cdd8');
  ell(ctx, 282, 326, 52, 13, '#8fd0e8');
  fillRr(ctx, 276, 288, 12, 38, 4, '#a8bfd4');
  ell(ctx, 282, 290, 24, 7, '#b9cdd8'); ell(ctx, 282, 288, 24, 7, '#8fd0e8');
  circ(ctx, 282, 276, 6, '#a8bfd4');
  ctx.strokeStyle = 'rgba(190,230,250,.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const dx of [-34, -18, 18, 34]) {
    ctx.beginPath(); ctx.moveTo(282, 278);
    ctx.quadraticCurveTo(282 + dx * 0.7, 288, 282 + dx, 322 + Math.sin(t * 5 + dx) * 1.6); ctx.stroke();
  }
  for (let i = 0; i < 10; i++) circ(ctx, 246 + i * 8, 324 + Math.sin(t * 6 + i * 1.8) * 2, 1.8, 'rgba(255,255,255,.8)');
  // pond with ducks (one duck is a difference)
  ell(ctx, 150, 356, 104, 40, '#6db7d8');
  ell(ctx, 150, 352, 96, 35, '#8fd0e8');
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(108 + i * 44, 342 + i * 12, 15 + Math.sin(t * 2 + i) * 3, 4, 0, 0, Math.PI * 2); ctx.stroke();
  }
  const duck = (x, y, s, flip) => {
    const bob = Math.sin(t * 2.2 + x) * 1.6;
    ell(ctx, x, y + bob, 15 * s, 8.5 * s, '#f6f0dc');
    circ(ctx, x + 12 * s * flip, y - 8 * s + bob, 6.5 * s, '#2e8b6e');
    poly(ctx, [[x + 17 * s * flip, y - 9 * s + bob], [x + 25 * s * flip, y - 6 * s + bob], [x + 17 * s * flip, y - 4 * s + bob]], '#f2994a');
    ell(ctx, x - 3 * s, y - 1 * s + bob, 8 * s, 4.5 * s, '#e2d5b8', -0.3 * flip);
    circ(ctx, x + 13.5 * s * flip, y - 10 * s + bob, 1.4 * s, '#1c1c28');
  };
  duck(104, 348, 1, 1);
  duck(206, 366, 0.85, -1);
  if (!has('duck')) duck(168, 322, 0.92, 1);
  // reeds + lily pads
  ctx.strokeStyle = '#3f9155'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const rx of [58, 66, 238, 248]) { ctx.beginPath(); ctx.moveTo(rx, 380); ctx.quadraticCurveTo(rx + 3, 352, rx + 7, 338); ctx.stroke(); }
  ell(ctx, 128, 374, 13, 5, '#54a866'); ell(ctx, 190, 384, 11, 4.4, '#3f9155');
  circ(ctx, 128, 370, 4, '#ff8fa3');
  // bench + reader (hat is a difference)
  fillRr(ctx, 348, 268, 80, 8, 3, '#8a5a3b');
  fillRr(ctx, 348, 282, 80, 7, 3, '#a9744f');
  seg(ctx, 356, 289, 356, 306, '#4a4a55', 4); seg(ctx, 420, 289, 420, 306, '#4a4a55', 4);
  person(ctx, 388, 282, 0.92, '#31556e', '#e8b48c', has('hat') ? '#e2483d' : '#f6ead2');
  fillRr(ctx, 376, 252, 24, 17, 2, '#f4efe4'); // open book
  seg(ctx, 388, 252, 388, 269, 'rgba(90,80,60,.5)', 1.6);
  // picnic blanket + basket
  poly(ctx, [[368, 392], [452, 392], [466, 414], [354, 414]], '#e2483d');
  ctx.save(); ctx.beginPath(); ctx.moveTo(368, 392); ctx.lineTo(452, 392); ctx.lineTo(466, 414); ctx.lineTo(354, 414); ctx.closePath(); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 5; i++) ctx.fillRect(362 + i * 22, 390, 10, 26);
  ctx.restore();
  crate(ctx, 388, 366, 38, 28, '#b8935e');
  ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(407, 368, 15, Math.PI, Math.PI * 2); ctx.stroke();
  circ(ctx, 436, 384, 7, '#d64545'); circ(ctx, 448, 388, 6, '#f2994a');
  person(ctx, 372, 356, 0.8, '#e8a33d', '#f2c49b', null); // kite child
  seg(ctx, 372, 330, 372, 312, '#e8b48c', 4);
  // ice-cream cart (umbrella is a difference)
  fillRr(ctx, 448, 262, 62, 46, 5, '#f4efe4');
  fillRr(ctx, 448, 262, 62, 14, 5, '#ff8fa3');
  circ(ctx, 464, 318, 10, '#4a4a55'); circ(ctx, 496, 318, 10, '#4a4a55');
  circ(ctx, 464, 318, 4, '#c7d0dc'); circ(ctx, 496, 318, 4, '#c7d0dc');
  seg(ctx, 479, 262, 479, 206, '#8a6a48', 4);
  const umbA = has('umbrella') ? '#3f7fbf' : '#e2483d';
  for (let i = 0; i < 6; i++) {
    const a1 = Math.PI + (i / 6) * Math.PI, a2 = Math.PI + ((i + 1) / 6) * Math.PI;
    ctx.fillStyle = i % 2 ? '#f6ead2' : umbA;
    ctx.beginPath(); ctx.moveTo(479, 208);
    ctx.lineTo(479 + Math.cos(a1) * 52, 208 + Math.sin(a1) * 30);
    ctx.lineTo(479 + Math.cos(a2) * 52, 208 + Math.sin(a2) * 30);
    ctx.closePath(); ctx.fill();
  }
  label(ctx, 'ICES', 479, 292, 13, '#b8556e');
  person(ctx, 528, 312, 0.9, '#2e8b8b', '#c98d64', '#f6ead2');
  // flower bed (colour is a difference)
  ell(ctx, 330, 378, 62, 17, '#5d4630');
  const frng = makeRng(seed + 41);
  const petal = has('flowers') ? '#b48ce8' : '#ff7a8a';
  for (let i = 0; i < 30; i++) {
    const x = 282 + frng() * 96, y = 366 + frng() * 22;
    seg(ctx, x, y + 7, x, y, '#3f9155', 2);
    for (let p = 0; p < 5; p++) circ(ctx, x + Math.cos(p * 1.256) * 3.4, y + Math.sin(p * 1.256) * 3.4, 3, petal);
    circ(ctx, x, y, 2.2, '#ffd94d');
  }
  // dog with bandana (colour is a difference)
  ell(ctx, 84, 376, 24, 13, '#c98d5a');
  circ(ctx, 106, 362, 11, '#c98d5a');
  ell(ctx, 100, 354, 5, 9, '#a9744f', 0.5);
  poly(ctx, [[96, 370], [114, 370], [105, 384]], has('dog') ? '#2e8b8b' : '#e2483d');
  circ(ctx, 110, 360, 2, '#1c1c28'); circ(ctx, 116, 366, 3, '#1c1c28');
  for (const dx of [-16, -6, 12, 20]) fillRr(ctx, 84 + dx - 3, 384, 6, 16, 3, '#b07a4a');
  ctx.strokeStyle = '#c98d5a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(62, 368);
  ctx.quadraticCurveTo(48, 356 + Math.sin(t * 7) * 4, 44, 344 + Math.sin(t * 7) * 5); ctx.stroke();
  // park sign (number is a difference)
  seg(ctx, 512, 392, 512, 344, '#4a5a4a', 5);
  fillRr(ctx, 486, 314, 52, 32, 5, '#2f5d3a');
  label(ctx, has('sign') ? 'GATE 3' : 'GATE 8', 512, 331, 13.5, '#f6ead2');
  // birds
  gull(ctx, 250 + Math.sin(t * 0.8) * 10, 118, 0.75, t * 6, '#4a6a8a');
  gull(ctx, 310 + Math.sin(t * 0.8 + 2) * 10, 138, 0.6, t * 6 + 2, '#4a6a8a');
}

// ---------- Level 5: little train station ----------

function paintStation(ctx, has, t, seed) {
  skyGrad(ctx, [[0, '#8fc3e8'], [0.5, '#cfe6f2'], [0.75, '#f6e3c2']]);
  cloud(ctx, 120, 48, 0.9, 'rgba(255,255,255,.92)');
  cloud(ctx, 452, 40, 0.7, 'rgba(255,255,255,.85)');
  // hills + distant village
  poly(ctx, [[0, 210], [110, 158], [240, 196], [380, 150], [560, 192], [560, 260], [0, 260]], '#8ab07e');
  poly(ctx, [[0, 244], [160, 206], [340, 232], [560, 214], [560, 280], [0, 280]], '#6f9a66');
  const vrng = makeRng(seed + 7);
  for (let i = 0; i < 7; i++) {
    const x = 24 + vrng() * 500, y = 196 + vrng() * 26;
    fillRr(ctx, x, y, 17, 13, 2, '#f2e3c8');
    poly(ctx, [[x - 2, y + 1], [x + 8.5, y - 8], [x + 19, y + 1]], '#a8553d');
  }
  // station building, left
  fillRr(ctx, 18, 150, 150, 150, 4, '#e8d9b8');
  poly(ctx, [[8, 152], [93, 112], [178, 152]], '#8a4b38');
  fillRr(ctx, 18, 150, 150, 10, 3, '#c9b489');
  windowGrid(ctx, 34, 196, 3, 2, 42, 44, 24, 30, 0.6, seed + 19, '#ffe3a1', '#7d94a8');
  fillRr(ctx, 78, 246, 32, 54, 12, '#31556e');
  circ(ctx, 102, 274, 3, '#ffd166');
  // clock on the gable (hands are a difference)
  circ(ctx, 104, 92, 27, '#f6ead2');
  ctx.strokeStyle = '#31556e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(104, 92, 27, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    seg(ctx, 104 + Math.cos(a) * 21, 92 + Math.sin(a) * 21, 104 + Math.cos(a) * 24.5, 92 + Math.sin(a) * 24.5, '#31556e', 2);
  }
  const hourA = has('clock') ? (8.15 / 12) * Math.PI * 2 - Math.PI / 2 : (7.17 / 12) * Math.PI * 2 - Math.PI / 2;
  const minA = has('clock') ? (9 / 60) * Math.PI * 2 - Math.PI / 2 : (10 / 60) * Math.PI * 2 - Math.PI / 2;
  seg(ctx, 104, 92, 104 + Math.cos(hourA) * 13, 92 + Math.sin(hourA) * 13, '#2c3444', 4.4);
  seg(ctx, 104, 92, 104 + Math.cos(minA) * 19, 92 + Math.sin(minA) * 19, '#2c3444', 3);
  circ(ctx, 104, 92, 3.4, '#b8552f');
  seg(ctx, 104, 65, 104, 52, '#31556e', 4);
  // poster on the wall (sun colour is a difference)
  fillRr(ctx, 36, 192, 48, 62, 3, '#f4efe4');
  fillRr(ctx, 40, 196, 40, 38, 2, '#a8d8f0');
  circ(ctx, 60, 212, 10, has('poster') ? '#e2483d' : '#ffd94d');
  poly(ctx, [[40, 234], [56, 218], [68, 228], [80, 220], [80, 234]], '#54a866');
  label(ctx, 'VISIT', 60, 243, 10.5, '#31556e');
  // destination board (text is a difference)
  seg(ctx, 238, 300, 238, 118, '#4a4a55', 5); seg(ctx, 362, 300, 362, 118, '#4a4a55', 5);
  fillRr(ctx, 216, 62, 168, 46, 7, '#22304a');
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; rr(ctx, 221, 67, 158, 36, 5); ctx.stroke();
  label(ctx, has('board') ? 'to MILLTOWN' : 'to BRAMBLEWICK', 300, 80, 16.5, '#ffe9a8');
  label(ctx, 'departs 7:10 · platform 1', 300, 97, 11.5, '#bcd2e8', 'center', 600);
  // platform canopy
  poly(ctx, [[168, 158], [560, 138], [560, 156], [168, 178]], '#7a4a3d');
  poly(ctx, [[168, 178], [560, 156], [560, 164], [168, 186]], '#5d382c');
  for (const px of [196, 330, 464, 544]) seg(ctx, px, 300, px, 168, '#4a4a55', 5);
  // platform lamp (difference: lit / out)
  if (!has('lamp')) {
    ctx.save(); ctx.globalAlpha = 0.20;
    poly(ctx, [[514, 132], [534, 132], [556, 300], [492, 300]], '#ffd98a');
    ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.35; ell(ctx, 524, 300, 34, 7, '#ffd98a'); ctx.restore();
  }
  lampPost(ctx, 524, 300, 168, !has('lamp'));
  // the train: locomotive + carriage
  ell(ctx, 380, 316, 190, 9, 'rgba(0,0,0,.18)');
  // carriage
  fillRr(ctx, 196, 176, 196, 104, 10, '#31556e');
  fillRr(ctx, 196, 176, 196, 20, 9, '#27455c');
  fillRr(ctx, 196, 238, 196, 13, 4, has('stripe') ? '#e8a33d' : '#d9534f'); // stripe difference
  for (let i = 0; i < 5; i++) {
    const wx = 210 + i * 37;
    fillRr(ctx, wx, 202, 27, 30, 5, '#cfe8f5');
    fillRr(ctx, wx, 202, 27, 9, 4, 'rgba(255,255,255,.65)');
    if (i === 0 && has('passenger')) { // passenger appears (difference)
      circ(ctx, wx + 13.5, 218, 7.5, '#e8b48c');
      poly(ctx, [[wx + 4, 232], [wx + 23, 232], [wx + 19, 222], [wx + 8, 222]], '#7a5fa8');
      ell(ctx, wx + 13.5, 211, 9, 3.4, '#e2483d');
    } else if (i === 2) {
      circ(ctx, wx + 13.5, 219, 7, '#c98d64');
      poly(ctx, [[wx + 5, 232], [wx + 22, 232], [wx + 18, 223], [wx + 9, 223]], '#2e8b8b');
    }
  }
  // locomotive
  fillRr(ctx, 392, 196, 132, 84, 10, '#2e6e5e');
  fillRr(ctx, 392, 196, 132, 16, 8, '#24584b');
  fillRr(ctx, 402, 150, 52, 52, 7, '#2e6e5e'); // cab
  fillRr(ctx, 410, 158, 36, 30, 5, '#cfe8f5');
  circ(ctx, 428, 176, 8, '#e8b48c'); // driver
  ell(ctx, 428, 168, 10, 3.6, '#22304a');
  poly(ctx, [[396, 150], [458, 150], [448, 138], [406, 138]], '#22304a');
  fillRr(ctx, 486, 162, 20, 36, 5, '#22304a'); // chimney
  fillRr(ctx, 482, 156, 28, 10, 4, '#22304a');
  circ(ctx, 466, 196, 13, '#e8c85a'); // dome
  fillRr(ctx, 392, 252, 132, 12, 4, '#d9534f');
  label(ctx, has('number') ? '24' : '42', 498, 226, 17, '#ffe9a8'); // number difference (on loco)
  circ(ctx, 528, 232, 9, '#ffe9a8'); // headlamp
  ctx.save(); ctx.globalAlpha = 0.3; circ(ctx, 528, 232, 20, '#ffe9a8'); ctx.restore();
  // steam puffs, identical both panels
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.42 + i / 5) % 1;
    ctx.save(); ctx.globalAlpha = 0.75 * (1 - ph);
    cloud(ctx, 496 + ph * 46, 140 - ph * 62, 0.5 + ph * 0.9, '#ffffff');
    ctx.restore();
  }
  // wheels + rods
  for (const [wx, wr] of [[228, 17], [282, 17], [352, 17], [428, 21], [492, 21]]) {
    circ(ctx, wx, 296, wr, '#22304a');
    circ(ctx, wx, 296, wr * 0.55, '#8a94a5');
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const a = sIdx * Math.PI / 2 + 0.4;
      seg(ctx, wx, 296, wx + Math.cos(a) * wr * 0.9, 296 + Math.sin(a) * wr * 0.9, '#5d6b7a', 3.4);
    }
    circ(ctx, wx, 296, 4, '#ffd166');
  }
  seg(ctx, 428, 296, 492, 296, '#c7d0dc', 4);
  // platform surface + tracks
  ctx.fillStyle = '#b8a888'; ctx.fillRect(0, 300, PANEL_W, 52);
  seg(ctx, 0, 306, 560, 306, '#f2e3c8', 4);
  const trng = makeRng(seed + 29);
  for (let i = 0; i < 60; i++) ell(ctx, trng() * 560, 312 + trng() * 34, 7 + trng() * 9, 2.4, 'rgba(90,74,52,.18)');
  ctx.fillStyle = '#6e6252'; ctx.fillRect(0, 352, PANEL_W, 68);
  for (let i = 0; i < 14; i++) fillRr(ctx, i * 42 + 4, 366, 30, 10, 2, '#54483a');
  for (let i = 0; i < 14; i++) fillRr(ctx, i * 42 + 24, 396, 30, 10, 2, '#54483a');
  seg(ctx, 0, 364, 560, 364, '#c7d0dc', 4); seg(ctx, 0, 394, 560, 394, '#c7d0dc', 4);
  seg(ctx, 0, 368, 560, 368, 'rgba(0,0,0,.25)', 2); seg(ctx, 0, 398, 560, 398, 'rgba(0,0,0,.25)', 2);
  // bench, luggage (suitcase colour is a difference), trolley
  fillRr(ctx, 96, 318, 76, 8, 3, '#8a5a3b'); fillRr(ctx, 96, 332, 76, 7, 3, '#a9744f');
  seg(ctx, 104, 339, 104, 352, '#4a4a55', 4); seg(ctx, 164, 339, 164, 352, '#4a4a55', 4);
  fillRr(ctx, 122, 326, 56, 34, 6, has('suitcase') ? '#2e8b8b' : '#b8552f');
  seg(ctx, 122, 343, 178, 343, 'rgba(0,0,0,.3)', 3);
  ctx.strokeStyle = '#5d4030'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(150, 326, 11, Math.PI, Math.PI * 2); ctx.stroke();
  fillRr(ctx, 132, 332, 15, 10, 2, '#f6ead2'); label(ctx, 'B.W', 139.5, 337.5, 7.5, '#8a3b2e');
  fillRr(ctx, 186, 336, 40, 26, 5, '#7a5fa8');
  seg(ctx, 186, 349, 226, 349, 'rgba(0,0,0,.3)', 3);
  person(ctx, 66, 352, 1.0, '#7a4a3d', '#f2c49b', '#31556e');
  // guard with flag (colour is a difference)
  person(ctx, 330, 356, 1.02, '#22304a', '#e8b48c', '#22304a');
  seg(ctx, 342, 326, 342, 300, '#5d4030', 3);
  const fw = Math.sin(t * 3.6) * 2.4;
  poly(ctx, [[342, 300], [366, 305 + fw], [342, 314]], has('flag') ? '#3fbf6e' : '#e2483d');
  // pigeons (one is a difference)
  const pigeon = (x, y, s, peck) => {
    const bob = Math.max(0, Math.sin(t * 3.4 + peck)) * 3;
    ell(ctx, x, y, 11 * s, 7 * s, '#9aa5b5');
    circ(ctx, x + 10 * s, y - 6 * s + bob, 4.6 * s, '#6e8296');
    poly(ctx, [[x + 14 * s, y - 6 * s + bob], [x + 19 * s, y - 4 * s + bob], [x + 14 * s, y - 3 * s + bob]], '#e8a33d');
    poly(ctx, [[x - 10 * s, y - 2 * s], [x - 19 * s, y - 7 * s], [x - 17 * s, y + 2 * s]], '#7d8b9c');
    seg(ctx, x - 2 * s, y + 6 * s, x - 2 * s, y + 11 * s, '#d97c8a', 2);
    seg(ctx, x + 4 * s, y + 6 * s, x + 4 * s, y + 11 * s, '#d97c8a', 2);
  };
  pigeon(448, 356, 1, 0);
  if (!has('pigeon')) pigeon(486, 368, 0.9, 2.2);
  pigeon(258, 366, 0.85, 4.1);
}

// ---------- Level 6: corner bakery interior ----------

function paintBakery(ctx, has, t, seed) {
  // warm wall + wainscot + floor
  skyGrad(ctx, [[0, '#f6e3c8'], [0.62, '#f2d5ae'], [1, '#e8c49a']]);
  ctx.fillStyle = '#b8c9b0'; ctx.fillRect(0, 300, PANEL_W, 54);
  seg(ctx, 0, 300, 560, 300, '#93a98c', 4);
  ctx.fillStyle = '#a9744f'; ctx.fillRect(0, 354, PANEL_W, 66);
  for (let i = 0; i < 10; i++) seg(ctx, i * 62, 354, i * 62 - 22, 420, 'rgba(80,48,26,.4)', 3);
  seg(ctx, 0, 386, 560, 386, 'rgba(80,48,26,.3)', 2.4);
  // wallpaper dots
  const wrng = makeRng(seed + 3);
  for (let i = 0; i < 90; i++) circ(ctx, wrng() * 560, wrng() * 292, 2.4, 'rgba(190,140,90,.20)');
  // bunting across the top (one flag missing — difference)
  ctx.strokeStyle = 'rgba(120,84,52,.7)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-4, 26); ctx.quadraticCurveTo(280, 66, 564, 22); ctx.stroke();
  const buntCols = ['#e2483d', '#f2c14e', '#2e8b8b', '#ff8fa3', '#7a5fa8'];
  for (let i = 0; i < 13; i++) {
    if (has('bunting') && i === 9) continue;
    const p = (i + 0.5) / 13;
    const x = -4 + 568 * p, y = 26 + Math.sin(p * Math.PI) * 26 - p * 4;
    poly(ctx, [[x - 11, y], [x + 11, y], [x, y + 21]], buntCols[i % buntCols.length]);
  }
  // big window, left, with street view + OPEN/CLOSED sign (difference)
  fillRr(ctx, 34, 84, 196, 216, 8, '#8a5a3b');
  const wg = ctx.createLinearGradient(0, 92, 0, 292);
  wg.addColorStop(0, '#a8d8f0'); wg.addColorStop(1, '#dff2e2');
  ctx.fillStyle = wg; fillRr(ctx, 44, 94, 176, 196, 5, wg);
  circ(ctx, 84, 126, 17, '#ffd94d');
  cloud(ctx, 168, 122, 0.55, 'rgba(255,255,255,.9)');
  poly(ctx, [[44, 290], [44, 238], [96, 214], [150, 236], [220, 220], [220, 290]], '#8ab07e');
  fillRr(ctx, 158, 196, 40, 34, 3, '#e8b4a0');
  poly(ctx, [[154, 198], [178, 182], [202, 198]], '#a8553d');
  windowGrid(ctx, 166, 206, 2, 1, 16, 16, 10, 12, 0.5, seed + 8, '#ffe3a1', '#7d94a8');
  roundTree(ctx, 76, 252, 0.62, ['#54a866', '#3f9155', '#6cb877']);
  seg(ctx, 132, 94, 132, 290, '#8a5a3b', 7);
  seg(ctx, 44, 192, 220, 192, '#8a5a3b', 7);
  // hanging sign in the window
  seg(ctx, 182, 196, 196, 214, 'rgba(90,64,40,.8)', 1.6);
  seg(ctx, 214, 196, 200, 214, 'rgba(90,64,40,.8)', 1.6);
  fillRr(ctx, 164, 214, 68, 30, 6, has('sign') ? '#8a3b2e' : '#2f5d3a');
  label(ctx, has('sign') ? 'CLOSED' : 'OPEN', 198, 230, 15, '#f6ead2');
  // cat asleep on the sill (difference)
  fillRr(ctx, 28, 298, 208, 12, 4, '#a9744f');
  if (!has('cat')) {
    const breathe = Math.sin(t * 1.8) * 1.2;
    ell(ctx, 128, 292, 34, 13 + breathe * 0.4, '#e8975a');
    circ(ctx, 158, 286, 12, '#e8975a');
    poly(ctx, [[149, 277], [152, 266], [157, 275]], '#e8975a');
    poly(ctx, [[160, 275], [165, 266], [167, 276]], '#e8975a');
    ctx.strokeStyle = 'rgba(160,90,40,.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const dx of [-16, -4, 8]) { ctx.beginPath(); ctx.moveTo(128 + dx, 282); ctx.quadraticCurveTo(128 + dx + 3, 292, 128 + dx, 300); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(96, 296); ctx.quadraticCurveTo(78, 292, 80, 280 + breathe); ctx.stroke();
    seg(ctx, 152, 288, 158, 288, 'rgba(90,50,20,.8)', 2);
    seg(ctx, 162, 288, 168, 288, 'rgba(90,50,20,.8)', 2);
    label(ctx, 'z', 176, 268 + Math.sin(t * 1.8) * 2, 13, 'rgba(120,84,52,.75)');
    label(ctx, 'z', 186, 254 + Math.sin(t * 1.8 + 1) * 2, 17, 'rgba(120,84,52,.55)');
  }
  // shelves with jars (one jar flavour — difference)
  for (const sy of [150, 216]) {
    fillRr(ctx, 252, sy + 44, 150, 8, 3, '#8a5a3b');
    seg(ctx, 262, sy + 52, 262, sy + 64, '#6e4a33', 4);
    seg(ctx, 392, sy + 52, 392, sy + 64, '#6e4a33', 4);
  }
  const jarCols = ['#d64545', '#f2994a', '#7a5fa8', '#e8c85a', '#b8556e', '#54a866'];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) {
    const jx = 268 + i * 30, jy = 150 + row * 66;
    let col = jarCols[(row * 5 + i) % jarCols.length];
    if (row === 0 && i === 0 && has('jar')) col = '#3fbf6e'; // the changed jar (top-left)
    fillRr(ctx, jx - 11, jy + 12, 22, 32, 5, 'rgba(255,255,255,.55)');
    fillRr(ctx, jx - 9, jy + 20, 18, 22, 4, col);
    fillRr(ctx, jx - 12, jy + 6, 24, 8, 3, '#b8935e');
    circ(ctx, jx - 4, jy + 27, 2.6, 'rgba(255,255,255,.6)');
  }
  // bread loaves on the lower shelf end
  for (let i = 0; i < 3; i++) {
    ell(ctx, 272 + i * 34, 252, 15, 9, '#d99a55');
    seg(ctx, 264 + i * 34, 248, 272 + i * 34, 252, 'rgba(140,90,40,.7)', 2.4);
    seg(ctx, 274 + i * 34, 247, 282 + i * 34, 251, 'rgba(140,90,40,.7)', 2.4);
  }
  // menu board (a price is a difference)
  fillRr(ctx, 420, 80, 122, 108, 7, '#33413a');
  ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 5; rr(ctx, 420, 80, 122, 108, 7); ctx.stroke();
  label(ctx, '— MENU —', 481, 98, 14, '#ffe9c9');
  const menu = [['Sourdough', '6'], ['Croissant', '4'], ['Berry tart', has('menu') ? '12' : '5'], ['Cocoa', '3']];
  menu.forEach(([item, price], i) => {
    label(ctx, item, 434, 120 + i * 17, 12.5, '#e8f0e2', 'left', 600);
    label(ctx, price, 528, 120 + i * 17, 12.5, '#ffd166', 'right', 700);
  });
  // wall clock (hands are a difference)
  circ(ctx, 352, 92, 23, '#f6ead2');
  ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(352, 92, 23, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    seg(ctx, 352 + Math.cos(a) * 17, 92 + Math.sin(a) * 17, 352 + Math.cos(a) * 20, 92 + Math.sin(a) * 20, '#8a5a3b', 2);
  }
  const hA = has('clock') ? (10.5 / 12) * Math.PI * 2 - Math.PI / 2 : (9.5 / 12) * Math.PI * 2 - Math.PI / 2;
  const mA = (30 / 60) * Math.PI * 2 - Math.PI / 2;
  seg(ctx, 352, 92, 352 + Math.cos(hA) * 11, 92 + Math.sin(hA) * 11, '#4a3428', 4);
  seg(ctx, 352, 92, 352 + Math.cos(mA) * 16, 92 + Math.sin(mA) * 16, '#4a3428', 2.8);
  circ(ctx, 352, 92, 3, '#b8552f');
  // pendant lamps (one shade colour — difference)
  const pendants = [[140, '#2e8b8b'], [280, null], [452, '#e8a33d']];
  pendants.forEach(([x, c]) => {
    seg(ctx, x, 0, x, 44, 'rgba(90,64,40,.85)', 2.6);
    const shade = c || (has('lamp') ? '#7a5fa8' : '#e2483d');
    ctx.save(); ctx.globalAlpha = 0.16; poly(ctx, [[x - 24, 72], [x + 24, 72], [x + 52, 168], [x - 52, 168]], '#ffd98a'); ctx.restore();
    poly(ctx, [[x - 26, 72], [x + 26, 72], [x + 12, 44], [x - 12, 44]], shade);
    circ(ctx, x, 74, 6, '#ffe9a8');
    ctx.save(); ctx.globalAlpha = 0.35; circ(ctx, x, 74, 15, '#ffd98a'); ctx.restore();
  });
  // display counter with cakes (the cherry is a difference)
  fillRr(ctx, 196, 300, 216, 62, 6, '#7a4a3d');
  fillRr(ctx, 196, 300, 216, 12, 5, '#96603c');
  fillRr(ctx, 206, 252, 196, 50, 6, 'rgba(200,230,245,.38)');
  ctx.strokeStyle = 'rgba(140,180,200,.8)'; ctx.lineWidth = 2.4; rr(ctx, 206, 252, 196, 50, 6); ctx.stroke();
  seg(ctx, 222, 296, 258, 258, 'rgba(255,255,255,.5)', 5);
  // cake stand centre
  seg(ctx, 250, 300, 250, 282, '#c7d0dc', 4);
  ell(ctx, 250, 282, 30, 6, '#e8e2d2');
  fillRr(ctx, 226, 256, 48, 26, 5, '#f6d7e0');
  fillRr(ctx, 226, 256, 48, 10, 5, '#ff8fa3');
  for (let i = 0; i < 5; i++) circ(ctx, 232 + i * 9, 266, 3.4, '#fff0f4');
  if (!has('cherry')) { circ(ctx, 250, 250, 6.5, '#c9184a'); seg(ctx, 250, 245, 256, 238, '#4a7d4f', 2); circ(ctx, 248, 248, 2, 'rgba(255,255,255,.7)'); }
  // tarts + croissants in the case
  for (let i = 0; i < 3; i++) {
    ell(ctx, 306 + i * 34, 290, 14, 7, '#d99a55');
    circ(ctx, 306 + i * 34, 285, 6, ['#d64545', '#7a5fa8', '#f2994a'][i]);
  }
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = '#d99a55'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(300 + i * 36, 268, 11, Math.PI * 0.15, Math.PI * 0.95); ctx.stroke();
  }
  // baker behind the counter
  person(ctx, 446, 334, 1.08, '#f4efe4', '#c98d64', null);
  fillRr(ctx, 431, 274, 30, 17, 6, '#ffffff');
  ell(ctx, 446, 274, 18, 9, '#ffffff');
  fillRr(ctx, 433, 318, 26, 15, 4, '#ff8fa3');
  // cafe table foreground: teapot (colour is a difference) + cups
  ell(ctx, 452, 372, 66, 15, '#f4efe4');
  seg(ctx, 452, 372, 452, 412, '#8a5a3b', 6);
  ell(ctx, 452, 414, 30, 6, '#6e4a33');
  const pot = has('teapot') ? '#2e8b8b' : '#e2483d';
  ell(ctx, 428, 348, 21, 16, pot);
  poly(ctx, [[446, 342], [462, 334], [464, 342], [448, 350]], pot);
  ctx.strokeStyle = pot; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(406, 348, 10, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  circ(ctx, 428, 331, 5, '#f2c14e');
  steam(ctx, 460, 330, t + 0.4, 0.7, 0.5);
  for (const cx of [472, 496]) {
    fillRr(ctx, cx - 10, 352, 20, 13, 4, '#ffffff');
    ell(ctx, cx, 352, 10, 3.4, '#8a5a3b');
  }
  circ(ctx, 452, 362, 9, '#f6d7e0'); circ(ctx, 452, 358, 4, '#c9184a');
  // chair + plant (bloom colour is a difference)
  fillRr(ctx, 96, 352, 52, 9, 4, '#8a5a3b');
  seg(ctx, 104, 361, 104, 398, '#6e4a33', 5); seg(ctx, 140, 361, 140, 398, '#6e4a33', 5);
  fillRr(ctx, 96, 316, 9, 40, 4, '#8a5a3b'); fillRr(ctx, 96, 322, 40, 8, 4, '#a9744f');
  poly(ctx, [[494, 414], [530, 414], [524, 378], [500, 378]], '#b8552f');
  fillRr(ctx, 496, 370, 32, 10, 3, '#96603c');
  const bloom = has('plant') ? '#8fd0ff' : '#ff7a8a';
  const prng = makeRng(seed + 13);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.34;
    const ex = 512 + Math.cos(a) * 34, ey = 372 + Math.sin(a) * 40;
    ctx.strokeStyle = '#4a7d4f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(512, 374); ctx.quadraticCurveTo(512 + Math.cos(a) * 16, 372 + Math.sin(a) * 22, ex, ey); ctx.stroke();
    ell(ctx, ex, ey, 8, 4.6, '#54a866', a);
    if (i % 2 === 0) { circ(ctx, ex, ey - 4, 5.5, bloom); circ(ctx, ex, ey - 4, 2.2, '#ffd94d'); }
  }
  void prng;
}

// ---------- dispatch ----------

const PAINTERS = {
  harbor: paintHarbor,
  market: paintMarket,
  observatory: paintObservatory,
  park: paintPark,
  station: paintStation,
  bakery: paintBakery,
};

export function paintScene(ctx, level, altered, t, seed) {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, PANEL_W, PANEL_H); ctx.clip();
  PAINTERS[level.id](ctx, (id) => altered.has(id), t, seed);
  ctx.restore();
}
