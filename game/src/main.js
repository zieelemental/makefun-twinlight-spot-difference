// main.js — Twinlight: two windows on the same morning.
// A spot-the-difference game over six hand-painted-in-code scenes. Click a
// difference in either picture (or steer the crosshair with the arrow keys
// and press Enter); found differences ring themselves in both pictures at
// once. Hints, a loupe, streaks, a timer, stars and saved progress round
// it out. Everything runs offline from these static files.

import { LEVELS, PANEL_W, PANEL_H, hitTest, isOnFound } from './levels.js';
import { paintScene } from './scenes.js';
import { SoundBank } from './audio.js';

const W = 1280, H = 800;
const PW = 600, PH = 450, PY = 104;
const PX = [24, 656];
const SCALE = PW / PANEL_W; // scene units -> screen pixels (600/560)

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();

// ---------- deterministic screenshot states (?shot=...&seed=...) ----------
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 20261215) >>> 0;
const SHOT_T = 2.4; // frozen animation clock for screenshots

// ---------- persistent progress ----------
const store = {
  read() {
    try { return JSON.parse(localStorage.getItem('twinlight-progress-v1') || '{}'); }
    catch { return {}; }
  },
  write(data) {
    try { localStorage.setItem('twinlight-progress-v1', JSON.stringify(data)); } catch { /* private mode */ }
  },
};
let progress = store.read();
if (shot === 'title') {
  progress = { harbor: { stars: 3, best: 161 }, market: { stars: 2, best: 238 }, observatory: { stars: 0, best: 0 } };
}

// ---------- game state ----------
const state = {
  screen: 'title',
  levelIdx: 0,
  found: new Set(),
  foundOrder: [],
  foundAt: new Map(),
  mistakes: 0,
  hintsLeft: 3,
  hintsUsed: 0,
  hintId: null,
  hintUntil: 0,
  streak: 0,
  bestStreak: 0,
  score: 0,
  penalty: 0,
  startedAt: 0,
  fixedTime: null, // seconds, for screenshot states
  finished: false,
  finalTime: 0,
  stars: 0,
  loupe: false,
  muted: false,
  mouse: { x: -100, y: -100, panel: -1 },
  cross: { panel: 0, x: PANEL_W / 2, y: PANEL_H / 2, visible: false },
  shake: { panel: -1, until: 0 },
  wrongFlash: null,
  toast: null,
  hoverCard: -1,
};
let buttons = [];
let cards = [];

const level = () => LEVELS[state.levelIdx];
const remaining = () => level().diffs.length - state.found.size;

function elapsed(now) {
  if (state.fixedTime !== null) return state.fixedTime;
  if (state.finished) return state.finalTime;
  return Math.max(0, (now - state.startedAt) / 1000 + state.penalty);
}
function fmtTime(sec) {
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function startLevel(idx, preset = null) {
  state.levelIdx = idx;
  state.screen = 'play';
  state.found = new Set(preset?.found || []);
  state.foundOrder = [...(preset?.found || [])];
  state.foundAt = new Map(state.foundOrder.map((id) => [id, -10]));
  state.mistakes = preset?.mistakes || 0;
  state.hintsLeft = preset?.hintsLeft ?? 3;
  state.hintsUsed = 3 - state.hintsLeft;
  state.hintId = preset?.hintId || null;
  state.hintUntil = preset?.hintId ? Number.POSITIVE_INFINITY : 0;
  state.streak = preset?.streak || 0;
  state.bestStreak = state.streak;
  state.score = preset?.score || 0;
  state.penalty = 0;
  state.startedAt = performance.now();
  state.fixedTime = preset?.time ?? null;
  state.finished = false;
  state.loupe = !!preset?.loupe;
  if (preset?.mouse) state.mouse = preset.mouse;
  state.cross = { panel: 0, x: PANEL_W / 2, y: PANEL_H / 2, visible: false };
  state.wrongFlash = null;
  state.toast = null;
}

function applyShot() {
  if (!shot) return;
  if (shot === 'title') { state.screen = 'title'; return; }
  const lvlParam = Number(params.get('level'));
  if (shot === 'play' && lvlParam >= 1 && lvlParam <= LEVELS.length) {
    const lvl = LEVELS[lvlParam - 1];
    startLevel(lvlParam - 1, {
      found: lvl.diffs.slice(0, Number(params.get('f') ?? 3)).map((d) => d.id),
      time: 95, score: 350, streak: 2, hintsLeft: 3,
    });
    return;
  }
  if (shot === 'cover' || shot === 'play') {
    startLevel(0, {
      found: ['sail', 'flag', 'gull', 'fish'],
      time: 83, score: 475, streak: 3, hintsLeft: 3, loupe: true,
      mouse: { x: PX[1] + 336 * SCALE, y: PY + 336 * SCALE, panel: 1 },
    });
  } else if (shot === 'level2' || shot === 'play2') {
    startLevel(1, {
      found: ['moon', 'lantern', 'awning'],
      time: 127, score: 350, streak: 2, hintsLeft: 2, hintId: 'fruit',
    });
  } else if (shot === 'win' || shot === 'end') {
    startLevel(2, {
      found: LEVELS[2].diffs.map((d) => d.id),
      time: 221, score: 1240, streak: 5, hintsLeft: 2,
    });
    finishLevel(true);
  }
}

// ---------- core rules ----------

function attempt(panel, x, y, now) {
  if (state.finished) return;
  sound.ensure();
  const hit = hitTest(level(), state.found, x, y);
  if (hit) {
    state.found.add(hit.id);
    state.foundOrder.push(hit.id);
    state.foundAt.set(hit.id, now / 1000);
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const gained = 100 + 25 * (state.streak - 1);
    state.score += gained;
    if (state.hintId === hit.id) state.hintId = null;
    state.toast = { text: `Found: ${hit.label}  (+${gained})`, until: now + 2600 };
    sound.found(state.streak);
    if (remaining() === 0) finishLevel(false, now);
  } else {
    // Tapping an already-found ring is free; anything else costs time.
    const onFound = isOnFound(level(), state.found, x, y);
    if (onFound) return;
    state.mistakes += 1;
    state.streak = 0;
    state.penalty += 5;
    state.score = Math.max(0, state.score - 30);
    state.shake = { panel, until: now + 380 };
    state.wrongFlash = { panel, x, y, until: now + 650 };
    state.toast = { text: 'Not there — +5 seconds', until: now + 1800 };
    sound.wrong();
  }
}

function useHint(now) {
  if (state.finished || state.hintsLeft <= 0) return;
  const open = level().diffs.filter((d) => !state.found.has(d.id));
  if (!open.length) return;
  sound.ensure();
  state.hintsLeft -= 1;
  state.hintsUsed += 1;
  state.score = Math.max(0, state.score - 50);
  state.hintId = open[Math.floor(Math.random() * open.length)].id;
  state.hintUntil = now + 2400;
  state.toast = { text: 'Hint: look inside the amber rings', until: now + 2200 };
  sound.hint();
}

function finishLevel(fromShot, now = performance.now()) {
  state.finished = true;
  state.finishedAt = now / 1000;
  state.finalTime = state.fixedTime !== null ? state.fixedTime : elapsed(now);
  const faults = state.mistakes + state.hintsUsed;
  state.stars = fromShot ? 3 : faults <= 1 ? 3 : faults <= 4 ? 2 : 1;
  if (!fromShot) {
    state.score += Math.max(0, 600 - Math.floor(state.finalTime) * 2);
    const prev = progress[level().id] || { stars: 0, best: 0 };
    progress[level().id] = {
      stars: Math.max(prev.stars, state.stars),
      best: prev.best ? Math.min(prev.best, Math.floor(state.finalTime)) : Math.floor(state.finalTime),
    };
    store.write(progress);
    sound.win();
  }
}

// ---------- drawing helpers ----------

function rr(x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}
function fillRr(x, y, w, h, r, color) { ctx.fillStyle = color; rr(x, y, w, h, r); ctx.fill(); }
function circ(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function text(str, x, y, size, color, align = 'center', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function logoMark(x, y, s) {
  // Two overlapping windows, one amber one teal: the Twinlight mark.
  ctx.save();
  ctx.globalAlpha = 0.92;
  fillRr(x, y, 30 * s, 30 * s, 8 * s, '#ffb454');
  ctx.globalAlpha = 0.88;
  fillRr(x + 17 * s, y, 30 * s, 30 * s, 8 * s, '#2e8b8b');
  ctx.globalAlpha = 1;
  circ(x + 15 * s, y + 15 * s, 5.5 * s, '#fff6e3');
  circ(x + 32 * s, y + 15 * s, 5.5 * s, '#e6fbff');
  ctx.restore();
}
function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#16203a'); g.addColorStop(0.55, '#10182b'); g.addColorStop(1, '#0c1222');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.045)';
  for (let x = 18; x < W; x += 36) for (let y = 16; y < H; y += 36) {
    ctx.beginPath(); ctx.arc(x + ((y / 36) % 2) * 18, y, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  const glow = ctx.createRadialGradient(W / 2, -80, 60, W / 2, -80, 720);
  glow.addColorStop(0, 'rgba(255,180,84,.16)'); glow.addColorStop(1, 'rgba(255,180,84,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, 420);
}
function button(x, y, w, h, label, action, opts = {}) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  const bg = opts.primary ? (hover ? '#ffc06e' : '#ffb454') : hover ? '#2a3a5e' : '#1d2a47';
  const fg = opts.primary ? '#2c1e08' : opts.dim ? '#8fa3c4' : '#eaf1ff';
  ctx.save();
  if (opts.primary) { ctx.shadowColor = 'rgba(255,180,84,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4; }
  fillRr(x, y, w, h, 12, bg);
  ctx.restore();
  if (!opts.primary) { ctx.strokeStyle = opts.active ? '#ffb454' : 'rgba(150,175,220,.35)'; ctx.lineWidth = opts.active ? 2.4 : 1.4; rr(x, y, w, h, 12); ctx.stroke(); }
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 16.5, fg, 'center', 750);
  buttons.push({ x, y, w, h, action });
}
function starShape(x, y, r, filled, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = filled ? '#ffd166' : 'rgba(160,180,215,.28)';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.46 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  if (filled) { ctx.strokeStyle = 'rgba(255,240,200,.8)'; ctx.lineWidth = 1.4; ctx.stroke(); }
  ctx.restore();
}

// Offscreen panel renders at 2x scene resolution, reused every frame.
const panelCanvas = [document.createElement('canvas'), document.createElement('canvas')];
panelCanvas.forEach((c) => { c.width = PANEL_W * 2; c.height = PANEL_H * 2; });
const thumbCache = new Map();

function renderPanel(panel, t) {
  const c = panelCanvas[panel];
  const g = c.getContext('2d');
  g.setTransform(2, 0, 0, 2, 0, 0);
  const altered = panel === 1 ? new Set(level().diffs.map((d) => d.id)) : new Set();
  paintScene(g, level(), altered, t, seed + state.levelIdx * 101);
  return c;
}
function thumbnail(idx) {
  if (!thumbCache.has(idx)) {
    const c = document.createElement('canvas');
    c.width = PANEL_W * 2; c.height = PANEL_H * 2;
    const g = c.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    paintScene(g, LEVELS[idx], new Set(), SHOT_T, seed + idx * 101);
    thumbCache.set(idx, c);
  }
  return thumbCache.get(idx);
}

function drawMarker(sx, sy, r, order, t, popScale = 1) {
  const pulse = 1 + Math.sin(t * 3.2 + order) * 0.035;
  const rad = r * pulse * popScale;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 6;
  ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.stroke();
  // number badge
  const bx = sx + rad * 0.72, by = sy - rad * 0.72;
  circ(bx, by, 12, '#ff5a4e');
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.stroke();
  text(String(order), bx, by + 0.5, 13.5, '#ffffff');
  ctx.restore();
}

function drawPlay(t, now) {
  const lvl = level();
  // header: identity left, counter centre, clock + score right
  logoMark(28, 22, 1.05);
  text('T W I N L I G H T', 92, 34, 15, '#ffb454', 'left', 800);
  text(lvl.name, 92, 62, 27, '#f4f7ff', 'left', 800);
  text(`Picture ${state.levelIdx + 1} of ${LEVELS.length} · ${lvl.place}`, 92, 86, 14.5, '#93a7c9', 'left', 600);
  // the counter — big enough to read across the room
  const rem = remaining();
  ctx.save();
  ctx.shadowColor = 'rgba(255,90,78,.35)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 5;
  fillRr(472, 14, 336, 76, 20, rem === 0 ? '#1f6e4a' : '#c93b31');
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.6; rr(472, 14, 336, 76, 20); ctx.stroke();
  text(rem === 0 ? 'ALL FOUND!' : `${rem} REMAINING`, 640, 44, 37, '#ffffff', 'center', 850);
  text(`${state.found.size} of ${lvl.diffs.length} differences found`, 640, 74, 15, 'rgba(255,235,225,.92)', 'center', 650);
  // timer + score
  text(fmtTime(elapsed(now)), 1130, 38, 34, '#f4f7ff', 'right', 800);
  text(state.penalty && !state.finished ? `time · +${state.penalty}s penalties` : 'time', 1130, 64, 13, '#93a7c9', 'right', 600);
  text(String(state.score), 1252, 38, 34, '#ffd166', 'right', 800);
  text('score', 1252, 64, 13, '#93a7c9', 'right', 600);
  if (state.streak >= 2 && !state.finished) {
    fillRr(1092, 76, 160, 24, 12, 'rgba(255,150,60,.18)');
    text(`streak ×${state.streak} — keep going`, 1172, 88.5, 13.5, '#ffb454', 'center', 750);
  }

  // panels
  const imgs = [renderPanel(0, t), renderPanel(1, t)];
  for (let panel = 0; panel < 2; panel++) {
    let ox = PX[panel];
    if (state.shake.panel === panel && now < state.shake.until) {
      ox += Math.sin((state.shake.until - now) * 0.09) * 5 * ((state.shake.until - now) / 380);
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
    fillRr(ox - 5, PY - 5, PW + 10, PH + 10, 18, '#22304f');
    ctx.restore();
    ctx.save();
    rr(ox, PY, PW, PH, 13); ctx.clip();
    ctx.drawImage(imgs[panel], ox, PY, PW, PH);
    // found markers, mirrored in both pictures
    state.foundOrder.forEach((id, i) => {
      const d = lvl.diffs.find((q) => q.id === id);
      const age = t - (state.foundAt.get(id) ?? -10);
      const pop = age < 0.35 ? 0.55 + 0.45 * (age / 0.35) + Math.sin((age / 0.35) * Math.PI) * 0.14 : 1;
      drawMarker(ox + d.x * SCALE, PY + d.y * SCALE, Math.max(24, d.r * SCALE * 0.94), i + 1, t, pop);
    });
    // hint rings
    if (state.hintId && now < state.hintUntil) {
      const d = lvl.diffs.find((q) => q.id === state.hintId);
      for (let ring = 0; ring < 2; ring++) {
        const ph = ((t * 0.9 + ring * 0.5) % 1);
        ctx.save();
        ctx.globalAlpha = 0.9 * (1 - ph);
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.arc(ox + d.x * SCALE, PY + d.y * SCALE, (d.r + 12 + ph * 42) * SCALE, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      circ(ox + d.x * SCALE, PY + d.y * SCALE, 4, '#ffd166');
    }
    // wrong-click flash
    if (state.wrongFlash && state.wrongFlash.panel === panel && now < state.wrongFlash.until) {
      const { x, y } = state.wrongFlash;
      const a = (state.wrongFlash.until - now) / 650;
      ctx.save(); ctx.globalAlpha = a;
      ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      const sx = ox + x * SCALE, sy = PY + y * SCALE, s = 15;
      ctx.beginPath();
      ctx.moveTo(sx - s, sy - s); ctx.lineTo(sx + s, sy + s);
      ctx.moveTo(sx + s, sy - s); ctx.lineTo(sx - s, sy + s);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(sx, sy, 26 + (1 - a) * 18, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // keyboard crosshair, mirrored faintly in the twin picture
    if (state.cross.visible && !state.finished) {
      const sx = ox + state.cross.x * SCALE, sy = PY + state.cross.y * SCALE;
      const active = state.cross.panel === panel;
      ctx.save(); ctx.globalAlpha = active ? 1 : 0.4;
      ctx.strokeStyle = active ? '#ffd166' : '#ffffff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(sx, sy, 17, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx - 26, sy); ctx.lineTo(sx - 8, sy);
      ctx.moveTo(sx + 8, sy); ctx.lineTo(sx + 26, sy);
      ctx.moveTo(sx, sy - 26); ctx.lineTo(sx, sy - 8);
      ctx.moveTo(sx, sy + 8); ctx.lineTo(sx, sy + 26);
      ctx.stroke();
      circ(sx, sy, 2.6, active ? '#ffd166' : '#ffffff');
      ctx.restore();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(160,185,225,.4)'; ctx.lineWidth = 1.6; rr(ox, PY, PW, PH, 13); ctx.stroke();
    // picture label chip on the frame
    const chip = panel === 0 ? 'ORIGINAL' : 'ALTERED';
    fillRr(ox + PW / 2 - 58, PY - 13, 116, 26, 13, panel === 0 ? '#2e8b8b' : '#b8552f');
    text(chip, ox + PW / 2, PY + 0.5, 13.5, '#ffffff', 'center', 800);
  }

  // centre column: one pip per difference
  const pipGap = Math.min(40, (PH - 70) / lvl.diffs.length);
  const pipTop = PY + PH / 2 - ((lvl.diffs.length - 1) * pipGap) / 2;
  lvl.diffs.forEach((d, i) => {
    const y = pipTop + i * pipGap;
    const got = state.found.has(d.id);
    circ(640, y, got ? 11 : 8, got ? '#ff5a4e' : 'rgba(150,175,220,.28)');
    if (got) text('✓', 640, y + 0.5, 12, '#ffffff');
  });
  text('vs', 640, PY + 26, 15, '#5f76a3', 'center', 800);

  // loupe over the hovered picture
  if (state.loupe && state.mouse.panel >= 0 && !state.finished) drawLoupe(imgs, t);

  drawBottomBar(t, now);
  if (state.toast && now < state.toast.until && !state.finished) {
    ctx.save();
    ctx.font = '700 16.5px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(state.toast.text).width + 44;
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
    fillRr(640 - w / 2, PY + PH - 52, w, 38, 19, 'rgba(18,28,50,.94)');
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,180,84,.55)'; ctx.lineWidth = 1.6; rr(640 - w / 2, PY + PH - 52, w, 38, 19); ctx.stroke();
    text(state.toast.text, 640, PY + PH - 32.5, 16.5, '#ffe9c9');
  }
  if (state.finished) drawWin(t);
}

function drawLoupe(imgs, t) {
  const panel = state.mouse.panel;
  const mx = state.mouse.x, my = state.mouse.y;
  const R = 84, zoom = 2.1;
  const sceneX = (mx - PX[panel]) / SCALE, sceneY = (my - PY) / SCALE;
  const srcScene = (2 * R) / (zoom * SCALE); // scene units across the loupe
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
  circ(mx, my, R + 5, '#22304f');
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(
    imgs[panel],
    (sceneX - srcScene / 2) * 2, (sceneY - srcScene / 2) * 2, srcScene * 2, srcScene * 2,
    mx - R, my - R, 2 * R, 2 * R,
  );
  // markers stay visible inside the glass
  state.foundOrder.forEach((id, i) => {
    const d = level().diffs.find((q) => q.id === id);
    const lx = mx + (d.x - sceneX) * zoom * SCALE;
    const ly = my + (d.y - sceneY) * zoom * SCALE;
    if (Math.hypot(lx - mx, ly - my) < R + 40) {
      drawMarker(lx, ly, Math.max(24, d.r * SCALE * 0.94) * zoom, i + 1, t);
    }
  });
  // glass sheen
  const sheen = ctx.createLinearGradient(mx - R, my - R, mx + R * 0.4, my + R * 0.4);
  sheen.addColorStop(0, 'rgba(255,255,255,.20)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(mx - R, my - R, 2 * R, 2 * R);
  ctx.restore();
  ctx.strokeStyle = '#ffb454'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(mx, my, R + 2, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mx + (R + 2) * 0.72, my + (R + 2) * 0.72);
  ctx.lineTo(mx + (R + 34) * 0.72, my + (R + 34) * 0.72);
  ctx.stroke();
  fillRr(mx - 24, my + R - 14, 48, 24, 12, '#ffb454');
  text('2.1×', mx, my + R - 1.5, 14, '#2c1e08', 'center', 800);
}

function drawBottomBar(t, now) {
  const lvl = level();
  const y = 572;
  fillRr(24, y, W - 48, 168, 18, 'rgba(24,36,62,.82)');
  ctx.strokeStyle = 'rgba(150,175,220,.25)'; ctx.lineWidth = 1.4; rr(24, y, W - 48, 168, 18); ctx.stroke();

  // left: the finds checklist
  text('YOUR FINDS', 52, y + 28, 14, '#ffb454', 'left', 800);
  text(`${state.found.size}/${lvl.diffs.length}`, 428, y + 28, 14, '#93a7c9', 'right', 700);
  const rows = Math.ceil(lvl.diffs.length / 2);
  lvl.diffs.forEach((d, i) => {
    const col = Math.floor(i / rows), row = i % rows;
    const x = 52 + col * 196, yy = y + 56 + row * 21;
    const order = state.foundOrder.indexOf(d.id);
    if (order >= 0) {
      circ(x + 8, yy, 8.5, '#ff5a4e');
      text(String(order + 1), x + 8, yy + 0.5, 10.5, '#ffffff');
      text(d.label, x + 24, yy, 12.8, '#dbe7fa', 'left', 600);
    } else {
      ctx.strokeStyle = 'rgba(150,175,220,.4)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x + 8, yy, 8, 0, Math.PI * 2); ctx.stroke();
      text('still hiding…', x + 24, yy, 13.5, '#63769c', 'left', 600);
    }
  });

  // middle: controls
  const bx = 478;
  text('CONTROLS', bx, y + 28, 14, '#ffb454', 'left', 800);
  const hintLabel = state.hintsLeft > 0 ? `Hint (H) · ${state.hintsLeft} left` : 'No hints left';
  button(bx, y + 44, 196, 44, `◎  ${hintLabel}`, () => useHint(performance.now()), { size: 15.5 });
  button(bx + 208, y + 44, 196, 44, `⌕  Loupe (L)${state.loupe ? ' · on' : ''}`, () => { state.loupe = !state.loupe; }, { size: 15.5, active: state.loupe });
  button(bx, y + 98, 196, 44, '↻  Restart (R)', () => startLevel(state.levelIdx), { size: 15.5 });
  button(bx + 208, y + 98, 196, 44, '▦  All pictures (Esc)', () => { state.screen = 'title'; }, { size: 15.5 });

  // right: stats
  const sx = 926;
  text('THIS PICTURE', sx, y + 28, 14, '#ffb454', 'left', 800);
  const stats = [
    ['Mistakes', String(state.mistakes)],
    ['Best streak', state.bestStreak ? `×${state.bestStreak}` : '—'],
    ['Hints used', String(state.hintsUsed)],
    ['Sound (M)', state.muted ? 'off' : 'on'],
  ];
  stats.forEach(([k, v], i) => {
    const yy = y + 56 + i * 26;
    text(k, sx, yy, 14.5, '#93a7c9', 'left', 600);
    text(v, 1228, yy, 15.5, '#f4f7ff', 'right', 750);
  });
  // progress segments
  const segW = (302 - (lvl.diffs.length - 1) * 5) / lvl.diffs.length;
  lvl.diffs.forEach((d, i) => {
    fillRr(sx + i * (segW + 5), y + 146, segW, 9, 4.5, state.found.has(d.id) ? '#ff5a4e' : 'rgba(150,175,220,.25)');
  });

  text('Click either picture to mark a difference · Arrow keys steer the crosshair, Tab switches picture, Enter marks · H hint · L loupe · M sound',
    640, 766, 14.5, '#63769c', 'center', 600);
  void t; void now;
}

function drawWin(t) {
  const lvl = level();
  ctx.fillStyle = 'rgba(8,12,26,.62)';
  ctx.fillRect(0, 0, W, H);
  const cw = 560, ch = 452, cx = (W - cw) / 2, cy = 128;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16;
  fillRr(cx, cy, cw, ch, 24, '#182642');
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,180,84,.6)'; ctx.lineWidth = 2; rr(cx, cy, cw, ch, 24); ctx.stroke();
  logoMark(cx + cw / 2 - 24, cy + 30, 1);
  text('PICTURE COMPLETE!', cx + cw / 2, cy + 96, 34, '#f4f7ff', 'center', 850);
  text(`${lvl.name} — every difference found`, cx + cw / 2, cy + 128, 16.5, '#a9bcdf', 'center', 600);
  for (let i = 0; i < 3; i++) {
    const pop = shot ? 1 : Math.min(1, Math.max(0, (t - (state.finishedAt || 0)) - i * 0.18) * 4);
    starShape(cx + cw / 2 + (i - 1) * 74, cy + 182, 30, i < state.stars, 0.35 + 0.65 * pop);
  }
  const rows = [
    ['Time', fmtTime(state.finalTime)],
    ['Score', String(state.score)],
    ['Mistakes', String(state.mistakes)],
    ['Hints used', String(state.hintsUsed)],
    ['Best streak', `×${state.bestStreak}`],
  ];
  rows.forEach(([k, v], i) => {
    const yy = cy + 238 + i * 30;
    text(k, cx + 120, yy, 16, '#93a7c9', 'left', 600);
    text(v, cx + cw - 120, yy, 17.5, '#f4f7ff', 'right', 800);
    if (i < rows.length - 1) { ctx.strokeStyle = 'rgba(150,175,220,.16)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx + 120, yy + 15); ctx.lineTo(cx + cw - 120, yy + 15); ctx.stroke(); }
  });
  const next = (state.levelIdx + 1) % LEVELS.length;
  button(cx + 44, cy + ch - 66, 218, 48, `Next picture  →`, () => startLevel(next), { primary: true, size: 17 });
  button(cx + 276, cy + ch - 66, 118, 48, '↻ Replay', () => startLevel(state.levelIdx), { size: 16 });
  button(cx + 408, cy + ch - 66, 108, 48, '▦ Pictures', () => { state.screen = 'title'; }, { size: 16 });
}

function drawTitle(t) {
  logoMark(44, 34, 1.5);
  text('TWINLIGHT', 140, 56, 52, '#f4f7ff', 'left', 850);
  text('Two windows on the same morning — six pictures, each with an almost-identical twin.',
    142, 94, 16.5, '#a9bcdf', 'left', 600);
  const totalStars = LEVELS.reduce((sum, l) => sum + (progress[l.id]?.stars || 0), 0);
  fillRr(1024, 34, 212, 62, 16, 'rgba(24,36,62,.9)');
  ctx.strokeStyle = 'rgba(255,180,84,.45)'; ctx.lineWidth = 1.6; rr(1024, 34, 212, 62, 16); ctx.stroke();
  starShape(1058, 65, 17, true);
  text(`${totalStars} / ${LEVELS.length * 3} stars`, 1086, 65, 21, '#ffd166', 'left', 800);

  cards = [];
  const cardW = 392, cardH = 246, gap = 24, x0 = 44, y0 = 126;
  LEVELS.forEach((lvl, i) => {
    const x = x0 + (i % 3) * (cardW + gap);
    const y = y0 + Math.floor(i / 3) * (cardH + 18);
    const hover = state.hoverCard === i;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = hover ? 30 : 16; ctx.shadowOffsetY = hover ? 12 : 6;
    fillRr(x, y, cardW, cardH, 18, '#1a2949');
    ctx.restore();
    ctx.save();
    rr(x + 8, y + 8, cardW - 16, 156, 12); ctx.clip();
    const thumb = thumbnail(i);
    // crop a wide slice from the middle of the scene for the card
    ctx.drawImage(thumb, 0, [210, 140, 110, 80, 170, 80][i], PANEL_W * 2, 420, x + 8, y + 8, cardW - 16, 156);
    const fade = ctx.createLinearGradient(0, y + 96, 0, y + 164);
    fade.addColorStop(0, 'rgba(16,24,43,0)'); fade.addColorStop(1, 'rgba(16,24,43,.72)');
    ctx.fillStyle = fade; ctx.fillRect(x + 8, y + 8, cardW - 16, 156);
    ctx.restore();
    fillRr(x + 20, y + 20, 118, 27, 13.5, 'rgba(12,18,36,.78)');
    text(`${lvl.diffs.length} differences`, x + 79, y + 34, 13.5, '#ffe9c9', 'center', 750);
    const prog = progress[lvl.id];
    if (prog?.stars) for (let s = 0; s < 3; s++) starShape(x + cardW - 96 + s * 30, y + 33, 12.5, s < prog.stars);
    text(lvl.name, x + 20, y + 190, 20.5, '#f4f7ff', 'left', 800);
    text(lvl.blurb, x + 20, y + 215, 13.8, '#93a7c9', 'left', 600);
    const foot = prog?.best ? `Best ${fmtTime(prog.best)} · click to play again` : 'Click to play';
    text(foot, x + 20, y + 234, 13, hover ? '#ffb454' : '#63769c', 'left', 700);
    ctx.strokeStyle = hover ? lvl.accent : 'rgba(150,175,220,.28)';
    ctx.lineWidth = hover ? 2.6 : 1.4;
    rr(x, y, cardW, cardH, 18); ctx.stroke();
    cards.push({ x, y, w: cardW, h: cardH, idx: i });
  });

  const hy = 668;
  fillRr(44, hy, W - 88, 92, 18, 'rgba(24,36,62,.82)');
  ctx.strokeStyle = 'rgba(150,175,220,.25)'; ctx.lineWidth = 1.4; rr(44, hy, W - 88, 92, 18); ctx.stroke();
  const steps = [
    ['1 · Compare', 'Two near-identical pictures, side by side.'],
    ['2 · Mark', 'Click a difference — rings in both.'],
    ['3 · Finish', 'Clear the counter. Wrong clicks +5s.'],
    ['Keys', 'Arrows + Enter · H hint · L loupe'],
  ];
  steps.forEach(([head, body], i) => {
    const x = 72 + i * 296;
    text(head, x, hy + 30, 16, '#ffb454', 'left', 800);
    text(body, x, hy + 58, 13.8, '#c4d4ef', 'left', 600);
  });
  void t;
}

// ---------- input ----------

function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * W,
    y: ((ev.clientY - rect.top) / rect.height) * H,
  };
}
function panelAt(x, y) {
  for (let p = 0; p < 2; p++) {
    if (x >= PX[p] && x <= PX[p] + PW && y >= PY && y <= PY + PH) return p;
  }
  return -1;
}

canvas.addEventListener('mousemove', (ev) => {
  const { x, y } = toLogical(ev);
  state.mouse = { x, y, panel: panelAt(x, y) };
  state.hoverCard = -1;
  if (state.screen === 'title') {
    const card = cards.find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
    if (card) state.hoverCard = card.idx;
  }
  canvas.style.cursor = state.hoverCard >= 0 || buttons.some((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
    ? 'pointer' : 'crosshair';
});

canvas.addEventListener('click', (ev) => {
  canvas.focus();
  const { x, y } = toLogical(ev);
  const btn = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (btn) { sound.ensure(); sound.click(); btn.action(); return; }
  if (state.screen === 'title') {
    const card = cards.find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
    if (card) { sound.ensure(); sound.click(); startLevel(card.idx); }
    return;
  }
  const panel = panelAt(x, y);
  if (panel >= 0) {
    attempt(panel, (x - PX[panel]) / SCALE, (y - PY) / SCALE, performance.now());
  }
});

canvas.addEventListener('keydown', (ev) => {
  const now = performance.now();
  const key = ev.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', ' '].includes(key)) ev.preventDefault();
  if (key === 'm' || key === 'M') {
    state.muted = !state.muted;
    sound.ensure(); sound.setMuted(state.muted);
    return;
  }
  if (state.screen === 'title') {
    const n = Number(key);
    if (n >= 1 && n <= LEVELS.length) { sound.ensure(); startLevel(n - 1); }
    if (key === 'Enter') { sound.ensure(); startLevel(0); }
    return;
  }
  const step = ev.shiftKey ? 3 : 15;
  if (key.startsWith('Arrow')) {
    state.cross.visible = true;
    if (key === 'ArrowLeft') state.cross.x = Math.max(6, state.cross.x - step);
    if (key === 'ArrowRight') state.cross.x = Math.min(PANEL_W - 6, state.cross.x + step);
    if (key === 'ArrowUp') state.cross.y = Math.max(6, state.cross.y - step);
    if (key === 'ArrowDown') state.cross.y = Math.min(PANEL_H - 6, state.cross.y + step);
  } else if (key === 'Tab') {
    state.cross.visible = true;
    state.cross.panel = 1 - state.cross.panel;
  } else if (key === 'Enter' || key === ' ') {
    state.cross.visible = true;
    attempt(state.cross.panel, state.cross.x, state.cross.y, now);
  } else if (key === 'h' || key === 'H') useHint(now);
  else if (key === 'l' || key === 'L') state.loupe = !state.loupe;
  else if (key === 'r' || key === 'R') startLevel(state.levelIdx);
  else if (key === 'Escape') state.screen = 'title';
});

// ---------- boot + main loop ----------

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
applyShot();
canvas.focus();

function frame(now) {
  const t = shot ? SHOT_T : now / 1000;
  buttons = [];
  drawBackground();
  if (state.screen === 'title') drawTitle(t);
  else drawPlay(t, shot ? 0 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
