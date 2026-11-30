// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// clearing is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is drawn on canvas — sky, sun and moon, trees, fire, wolves, the
// survivor — and the light of day or the dark of night is laid over the world before the HUD.
import { COST, FIELD, FIRE_LIGHT, FONT, PALETTE, PLAYER, RESOURCE, SHELTER_LIGHT } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixHex(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))}, ${Math.round(lerp(ca[1], cb[1], t))}, ${Math.round(lerp(ca[2], cb[2], t))})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function plainText(value, x, y, size, color, align, baseline) {
    if (!fonts.has(`p${size}`)) fonts.set(`p${size}`, `${size}px ${FONT}`);
    context.font = fonts.get(`p${size}`);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function bar(x, y, w, h, frac, fill, empty) {
    context.fillStyle = empty;
    context.fillRect(x, y, w, h);
    context.fillStyle = fill;
    context.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    context.strokeStyle = 'rgba(0,0,0,0.45)';
    context.lineWidth = 2;
    context.strokeRect(x, y, w, h);
  }

  function drawSky(state) {
    const t = state.dayT;
    const phase = state.phase.name;
    let top;
    let bottom;
    if (phase === 'Day') { top = PALETTE.skyDayTop; bottom = PALETTE.skyDayBottom; }
    else if (phase === 'Dusk') { top = PALETTE.skyDuskTop; bottom = PALETTE.skyDuskBottom; }
    else if (phase === 'Night') { top = PALETTE.skyNightTop; bottom = PALETTE.skyNightBottom; }
    else { top = PALETTE.skyDawnTop; bottom = PALETTE.skyDawnBottom; }
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Sun by day, moon by night, riding an arc across the sky band.
    const arcT = phase === 'Night' ? (t - 0.65) / 0.35 : t / 0.65;
    const sx = 120 + Math.min(1, Math.max(0, arcT)) * (FIELD.width - 240);
    const sy = 150 - Math.sin(Math.min(1, Math.max(0, arcT)) * Math.PI) * 70;
    if (phase === 'Night') {
      for (const s of state.stars) {
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.elapsed * 1.5 + s.tw));
        context.fillStyle = `rgba(255,255,240,${(0.75 * tw).toFixed(2)})`;
        context.fillRect(s.x, s.y, s.r, s.r);
      }
      circle(sx, sy, 30, '#e8e4d0');
      circle(sx - 10, sy - 6, 24, '#d5d1ba');
      circle(sx + 8, sy + 10, 6, '#c9c5ae');
      circle(sx - 14, sy + 12, 4, '#c9c5ae');
    } else {
      const glow = context.createRadialGradient(sx, sy, 10, sx, sy, 90);
      glow.addColorStop(0, 'rgba(255, 236, 160, 0.85)');
      glow.addColorStop(1, 'rgba(255, 236, 160, 0)');
      context.fillStyle = glow;
      context.fillRect(sx - 90, sy - 90, 180, 180);
      circle(sx, sy, 34, phase === 'Dusk' ? '#ff9a3c' : '#ffd94d');
      circle(sx, sy, 26, phase === 'Dusk' ? '#ffb84d' : '#ffe98a');
    }
  }

  function drawGround(state) {
    const night = state.phase.name === 'Night';
    const dusk = state.phase.name === 'Dusk';
    const ground = night ? PALETTE.groundNight : dusk ? mixHex(PALETTE.groundDay, '#7a5a3a', 0.35) : PALETTE.groundDay;
    const groundDark = night ? '#22351f' : dusk ? mixHex(PALETTE.groundDayDark, '#5a4630', 0.35) : PALETTE.groundDayDark;
    // The sky band stays visible above the ground, so the sun, moon and stars can be seen.
    const grad = context.createLinearGradient(0, 170, 0, FIELD.height);
    grad.addColorStop(0, ground);
    grad.addColorStop(1, groundDark);
    context.fillStyle = grad;
    context.fillRect(0, 170, FIELD.width, FIELD.height - 170);

    // The worn dirt clearing at the heart of the camp.
    context.fillStyle = night ? PALETTE.clearingNight : PALETTE.clearing;
    context.beginPath();
    context.ellipse(FIELD.width / 2, FIELD.height / 2 + 50, 260, 150, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = night ? '#5d4c33' : '#a8895c';
    context.beginPath();
    context.ellipse(FIELD.width / 2, FIELD.height / 2 + 50, 200, 108, 0, 0, Math.PI * 2);
    context.fill();

    // Grass tufts and wildflowers, seeded with the world so they never move.
    for (const tuft of state.tufts) {
      context.strokeStyle = night ? 'rgba(40,70,45,0.9)' : 'rgba(52,110,58,0.85)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(tuft.x, tuft.y);
      context.lineTo(tuft.x - 3 * tuft.s, tuft.y - 7 * tuft.s);
      context.moveTo(tuft.x + 2, tuft.y);
      context.lineTo(tuft.x + 2 * tuft.s, tuft.y - 8 * tuft.s);
      context.stroke();
      if ((tuft.x * 7 + tuft.y * 3) % 23 === 0) circle(tuft.x, tuft.y - 6, 2.5, night ? '#7a6a9a' : '#e8e4f2');
    }
  }

  function drawResource(r, state) {
    const night = state.phase.name === 'Night';
    const sway = Math.sin(state.elapsed * 0.8 + r.sway) * 2;
    // Soft shadow.
    context.fillStyle = 'rgba(0,0,0,0.22)';
    context.beginPath();
    context.ellipse(r.x, r.y + RESOURCE[r.kind].radius * 0.8, RESOURCE[r.kind].radius, RESOURCE[r.kind].radius * 0.35, 0, 0, Math.PI * 2);
    context.fill();
    if (r.kind === KIND_TREE) {
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(r.x - 5, r.y - 4, 10, 26);
      circle(r.x + sway, r.y - 26, 24, night ? PALETTE.treeDark : PALETTE.tree);
      circle(r.x - 14 + sway, r.y - 14, 17, night ? PALETTE.treeDark : PALETTE.tree);
      circle(r.x + 15 + sway, r.y - 15, 16, night ? PALETTE.treeDark : PALETTE.tree);
      circle(r.x - 6 + sway, r.y - 32, 8, night ? '#2a6330' : '#3f8a44');
      if (r.hp < r.maxHp) {
        context.fillStyle = 'rgba(0,0,0,0.5)';
        context.fillRect(r.x - 16, r.y - 58, 32, 5);
        context.fillStyle = '#ffd23f';
        context.fillRect(r.x - 16, r.y - 58, 32 * (r.hp / r.maxHp), 5);
      }
    } else if (r.kind === KIND_ROCK) {
      context.fillStyle = night ? PALETTE.rockDark : PALETTE.rock;
      context.beginPath();
      context.moveTo(r.x - 22, r.y + 10);
      context.lineTo(r.x - 14, r.y - 14);
      context.lineTo(r.x + 6, r.y - 20);
      context.lineTo(r.x + 22, r.y + 2);
      context.lineTo(r.x + 14, r.y + 12);
      context.closePath();
      context.fill();
      context.fillStyle = night ? '#7d828a' : '#a9adb3';
      context.beginPath();
      context.moveTo(r.x - 12, r.y - 12);
      context.lineTo(r.x + 4, r.y - 18);
      context.lineTo(r.x + 14, r.y - 4);
      context.lineTo(r.x - 2, r.y - 2);
      context.closePath();
      context.fill();
    } else {
      circle(r.x, r.y - 4, 18, night ? '#2f5c2c' : PALETTE.bush);
      circle(r.x - 12, r.y + 2, 12, night ? '#2f5c2c' : PALETTE.bush);
      circle(r.x + 12, r.y + 2, 12, night ? '#2f5c2c' : PALETTE.bush);
      const berries = r.hp;
      const spots = [[-8, -10], [6, -12], [0, 0], [12, 4], [-12, 4]];
      for (let i = 0; i < berries && i < spots.length; i += 1) circle(r.x + spots[i][0], r.y + spots[i][1], 4, PALETTE.berry);
    }
  }

  function drawFire(state) {
    const fire = state.fire;
    if (!fire.built) return;
    const flick = Math.sin(state.elapsed * 7) * 3 + Math.sin(state.elapsed * 13) * 2;
    // Warm glow on the ground.
    const glow = context.createRadialGradient(fire.x, fire.y, 8, fire.x, fire.y, FIRE_LIGHT);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.5)');
    glow.addColorStop(0.5, 'rgba(255, 140, 40, 0.18)');
    glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    context.fillStyle = glow;
    context.fillRect(fire.x - FIRE_LIGHT, fire.y - FIRE_LIGHT, FIRE_LIGHT * 2, FIRE_LIGHT * 2);
    // Stone ring.
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      circle(fire.x + Math.cos(a) * 26, fire.y + Math.sin(a) * 20, 6, '#8d9299');
    }
    // Crossed logs.
    context.strokeStyle = '#5a3a22';
    context.lineWidth = 6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(fire.x - 14, fire.y + 8);
    context.lineTo(fire.x + 14, fire.y - 6);
    context.moveTo(fire.x + 14, fire.y + 8);
    context.lineTo(fire.x - 14, fire.y - 6);
    context.stroke();
    // Flame: three layered teardrops, flickering with time.
    const flame = (h, w, color) => {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(fire.x, fire.y - h - flick);
      context.quadraticCurveTo(fire.x + w, fire.y - h * 0.4, fire.x + w * 0.55, fire.y);
      context.quadraticCurveTo(fire.x, fire.y + 4, fire.x - w * 0.55, fire.y);
      context.quadraticCurveTo(fire.x - w, fire.y - h * 0.4, fire.x, fire.y - h - flick);
      context.fill();
    };
    flame(34 + flick, 15, PALETTE.fireEdge);
    flame(26 + flick, 11, PALETTE.fireMid);
    flame(17 + flick * 0.6, 7, PALETTE.fireCore);
    // Rising embers, deterministic in time.
    for (let i = 0; i < 6; i += 1) {
      const p = ((state.elapsed * 0.5 + i / 6) % 1);
      const ex = fire.x + Math.sin(i * 2.4 + state.elapsed) * 12 * p;
      const ey = fire.y - 10 - p * 70;
      context.fillStyle = `rgba(255, 190, 80, ${(1 - p).toFixed(2)})`;
      context.fillRect(ex, ey, 3, 3);
    }
  }

  function drawShelter(state) {
    const s = state.shelter;
    if (!s.built) return;
    const night = state.phase.name === 'Night';
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(s.x, s.y + 26, 58, 14, 0, 0, Math.PI * 2);
    context.fill();
    // A-frame of logs with a thatch roof.
    context.strokeStyle = '#6b4a2f';
    context.lineWidth = 7;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(s.x - 44, s.y + 24);
    context.lineTo(s.x, s.y - 34);
    context.lineTo(s.x + 44, s.y + 24);
    context.stroke();
    context.fillStyle = night ? '#8a6a3a' : '#c9a35c';
    context.beginPath();
    context.moveTo(s.x - 40, s.y + 20);
    context.lineTo(s.x, s.y - 30);
    context.lineTo(s.x + 40, s.y + 20);
    context.closePath();
    context.fill();
    context.strokeStyle = '#7d5a2e';
    context.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const y = s.y - 22 + i * 11;
      const half = 34 - i * 8;
      context.beginPath();
      context.moveTo(s.x - half, y);
      context.lineTo(s.x + half, y);
      context.stroke();
    }
    // Warm doorway glow at night.
    if (night) {
      const glow = context.createRadialGradient(s.x, s.y + 10, 2, s.x, s.y + 10, 40);
      glow.addColorStop(0, 'rgba(255, 190, 90, 0.8)');
      glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
      context.fillStyle = glow;
      context.fillRect(s.x - 40, s.y - 30, 80, 80);
    }
    context.fillStyle = '#3a2a18';
    context.beginPath();
    context.moveTo(s.x - 13, s.y + 22);
    context.lineTo(s.x, s.y - 6);
    context.lineTo(s.x + 13, s.y + 22);
    context.closePath();
    context.fill();
  }

  function drawPlayer(state) {
    const p = state.player;
    const bob = p.moving ? Math.sin(state.elapsed * 12) * 2 : 0;
    // Blink while invulnerable after a bite.
    if (p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0) return;
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.ellipse(p.x, p.y + 15, 16, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Cloak body.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.arc(p.x, p.y + 2 + bob * 0.4, 15, 0, Math.PI * 2);
    context.fill();
    context.fillRect(p.x - 15, p.y + 2 + bob * 0.4, 30, 10);
    // Hooded head.
    circle(p.x, p.y - 12 + bob * 0.4, 10, '#c98f4e');
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.arc(p.x, p.y - 13 + bob * 0.4, 11, Math.PI * 0.95, Math.PI * 2.05);
    context.fill();
    // Face toward the facing direction.
    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    circle(p.x + fx * 4, p.y - 12 + fy * 3 + bob * 0.4, 2, '#1c2230');
    // The axe, mid-swing when chopping.
    const swing = p.swing > 0 ? Math.sin((0.22 - p.swing) / 0.22 * Math.PI) * 0.9 : 0;
    const ax = p.x + fx * 18;
    const ay = p.y + 2 + fy * 14 + bob * 0.4;
    context.save();
    context.translate(ax, ay);
    context.rotate(p.facing + swing);
    context.strokeStyle = '#6b4a2f';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(12, 0);
    context.stroke();
    context.fillStyle = '#b9bec7';
    context.beginPath();
    context.moveTo(12, -6);
    context.lineTo(20, 0);
    context.lineTo(12, 6);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawWolf(w, state) {
    const night = state.phase.name === 'Night';
    const run = Math.sin(state.elapsed * 10 + w.phase) * 2;
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.ellipse(w.x, w.y + 12, 20, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Body, head, ears, tail.
    context.fillStyle = night ? PALETTE.wolfDark : PALETTE.wolf;
    context.beginPath();
    context.ellipse(w.x, w.y + run * 0.3, 22, 12, 0, 0, Math.PI * 2);
    context.fill();
    const facing = w.x < FIELD.width / 2 ? 1 : -1;
    circle(w.x + facing * 20, w.y - 6 + run * 0.3, 10, night ? PALETTE.wolfDark : PALETTE.wolf);
    context.beginPath();
    context.moveTo(w.x + facing * 14, w.y - 14);
    context.lineTo(w.x + facing * 18, w.y - 24);
    context.lineTo(w.x + facing * 24, w.y - 13);
    context.closePath();
    context.fill();
    context.strokeStyle = night ? PALETTE.wolfDark : PALETTE.wolf;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(w.x - facing * 20, w.y);
    context.quadraticCurveTo(w.x - facing * 32, w.y - 8, w.x - facing * 30, w.y - 18);
    context.stroke();
    // Snarling muzzle and glowing eyes.
    circle(w.x + facing * 28, w.y - 4, 4, '#4a4d55');
    circle(w.x + facing * 22, w.y - 9, 2.6, '#ffb84d');
    circle(w.x + facing * 18, w.y - 9, 2.2, '#ffb84d');
    if (w.biteAnim > 0) {
      context.strokeStyle = '#fff';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(w.x + facing * 26, w.y - 2);
      context.lineTo(w.x + facing * 34, w.y + 4);
      context.stroke();
    }
  }

  function drawDarkness(state) {
    const dark = state.phase.darkness;
    if (dark <= 0) return;
    context.fillStyle = `rgba(8, 10, 28, ${dark})`;
    // The dark falls on the ground; the sky keeps its own night colours and stars.
    context.fillRect(0, 170, FIELD.width, FIELD.height - 170);
    // Firelight and shelter light punch warm holes in the dark.
    const holes = [];
    if (state.fire.built) holes.push({ x: state.fire.x, y: state.fire.y, r: FIRE_LIGHT + 40 });
    if (state.shelter.built) holes.push({ x: state.shelter.x, y: state.shelter.y, r: SHELTER_LIGHT });
    for (const h of holes) {
      const warm = context.createRadialGradient(h.x, h.y, 6, h.x, h.y, h.r);
      warm.addColorStop(0, 'rgba(255, 170, 70, 0.28)');
      warm.addColorStop(1, 'rgba(255, 170, 70, 0)');
      context.fillStyle = warm;
      context.fillRect(h.x - h.r, h.y - h.r, h.r * 2, h.r * 2);
    }
  }

  function drawHud(state, best) {
    const p = state.player;
    // Top bar.
    context.fillStyle = 'rgba(12, 16, 26, 0.72)';
    context.fillRect(0, 0, FIELD.width, 64);
    // Health with a heart.
    circle(36, 22, 9, PALETTE.health);
    circle(26, 22, 6, PALETTE.health);
    circle(46, 22, 6, PALETTE.health);
    context.fillStyle = PALETTE.health;
    context.beginPath();
    context.moveTo(24, 24);
    context.lineTo(48, 24);
    context.lineTo(36, 38);
    context.closePath();
    context.fill();
    plainText('Health', 58, 26, 15, PALETTE.text, 'left', 'middle');
    bar(118, 14, 190, 18, p.health / PLAYER.maxHealth, PALETTE.health, 'rgba(255,255,255,0.14)');
    plainText(`${Math.ceil(p.health)}`, 314, 26, 15, PALETTE.text, 'left', 'middle');
    // Hunger with a berry.
    circle(36, 50, 8, PALETTE.berry);
    circle(30, 46, 2.5, '#ff8a96');
    plainText('Hunger', 58, 52, 15, PALETTE.text, 'left', 'middle');
    bar(118, 42, 190, 18, p.hunger / PLAYER.maxHunger, PALETTE.hunger, 'rgba(255,255,255,0.14)');
    plainText(`${Math.ceil(p.hunger)}`, 314, 52, 15, PALETTE.text, 'left', 'middle');
    // Day, phase and a little clock.
    const cx = FIELD.width / 2;
    text(`Day ${state.day} — ${state.phase.name}`, cx, 24, 24, PALETTE.text, 'center', 'middle');
    const clockR = 13;
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, 48, clockR, 0, Math.PI * 2);
    context.stroke();
    const hand = -Math.PI / 2 + state.dayT * Math.PI * 2;
    context.strokeStyle = PALETTE.gold;
    context.beginPath();
    context.moveTo(cx, 48);
    context.lineTo(cx + Math.cos(hand) * clockR, 48 + Math.sin(hand) * clockR);
    context.stroke();
    circle(cx + Math.cos(hand) * clockR, 48 + Math.sin(hand) * clockR, 3, PALETTE.gold);
    plainText(state.phase.name === 'Night' ? 'wolves hunt' : state.phase.name === 'Dusk' ? 'night is coming' : 'gather & build', cx + 30, 50, 14, PALETTE.muted, 'left', 'middle');
    // Score and best, top right.
    text(`Score ${state.score}`, FIELD.width - 24, 22, 22, PALETTE.text, 'right', 'middle');
    plainText(`Best ${best} day${best === 1 ? '' : 's'}`, FIELD.width - 24, 48, 15, PALETTE.muted, 'right', 'middle');
    // Toast.
    if (state.toastT > 0 && state.toast) {
      const alpha = Math.min(1, state.toastT);
      context.fillStyle = `rgba(12, 16, 26, ${0.78 * alpha})`;
      const w = 560;
      context.fillRect((FIELD.width - w) / 2, 76, w, 34);
      plainText(state.toast, FIELD.width / 2, 93, 17, PALETTE.text, 'center', 'middle');
    }
  }

  function drawHotbar(state) {
    const slots = [
      { key: '1', label: 'Axe', detail: 'chop / fight', count: null, selected: true },
      { key: '2', label: 'Fire', detail: `${COST.fire.wood} wood + ${COST.fire.stone} stone`, count: state.fire.built ? 'built' : `${state.inv.wood}/${COST.fire.wood} · ${state.inv.stone}/${COST.fire.stone}`, selected: false },
      { key: '3', label: 'Berry', detail: 'eat +30 hunger', count: `${state.inv.berries}`, selected: false },
      { key: '4', label: 'Shelter', detail: `${COST.shelter.wood} wood · needs fire`, count: state.shelter.built ? 'built' : `${state.inv.wood}/${COST.shelter.wood}`, selected: false },
    ];
    const slotW = 190;
    const slotH = 52;
    const gap = 10;
    const total = slots.length * slotW + (slots.length - 1) * gap;
    let x = (FIELD.width - total) / 2;
    const y = FIELD.height - slotH - 14;
    for (const s of slots) {
      context.fillStyle = s.selected ? 'rgba(60, 80, 130, 0.9)' : 'rgba(12, 16, 26, 0.78)';
      context.fillRect(x, y, slotW, slotH);
      context.strokeStyle = s.selected ? PALETTE.gold : 'rgba(255,255,255,0.25)';
      context.lineWidth = s.selected ? 2.5 : 1.5;
      context.strokeRect(x, y, slotW, slotH);
      plainText(`[${s.key}]`, x + 10, y + 14, 13, PALETTE.gold, 'left', 'middle');
      text(s.label, x + 44, y + 17, 17, PALETTE.text, 'left', 'middle');
      plainText(s.detail, x + 10, y + 36, 13, PALETTE.muted, 'left', 'middle');
      if (s.count !== null) plainText(String(s.count), x + slotW - 10, y + 17, 15, PALETTE.text, 'right', 'middle');
      x += slotW + gap;
    }
    // Inventory strip above the hotbar.
    const invY = y - 30;
    plainText(`Wood ${state.inv.wood}    Stone ${state.inv.stone}    Berries ${state.inv.berries}    Wolves driven off ${state.wolvesSlain}`, FIELD.width / 2, invY, 16, PALETTE.text, 'center', 'middle');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10, 13, 22, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      plainText(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.gold, 'center');
  }

  /** Convert a client (mouse) point to clearing coordinates. */
  function fieldPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.x / (window.devicePixelRatio || 1)) / view.scale * (window.devicePixelRatio || 1),
      y: (clientY - rect.top - view.y / (window.devicePixelRatio || 1)) / view.scale * (window.devicePixelRatio || 1),
    };
  }

  /** Paint one frame: sky, ground, world, darkness, HUD, then a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawGround(state);
    // Draw in depth order: shelter and fire first (they sit on the ground), then resources
    // and creatures sorted by y so nearer things overlap farther ones.
    drawShelter(state);
    drawFire(state);
    const drawables = [];
    for (const r of state.resources) if (r.active) drawables.push({ y: r.y, draw: () => drawResource(r, state) });
    for (const w of state.wolves) if (w.active) drawables.push({ y: w.y, draw: () => drawWolf(w, state) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawDarkness(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERWOOD', [
        'Survive the forest, one day at a time.',
        'Gather wood, stone and berries by day. Build a campfire',
        'before dusk — its light is the only thing the wolves fear.',
        'Eat berries when hunger bites. Build a shelter and last.',
        '',
        `Best run: ${best} day${best === 1 ? '' : 's'}`,
        'Move WASD / arrows · Chop & fight Space · Eat berry E',
        'Build campfire 2 · Build shelter 4 · Pause P · Click to walk & gather',
      ], 'Press Space or click to begin');
      return;
    }
    drawHud(state, best);
    drawHotbar(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The forest waits for you.', 'Your campfire still burns.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The forest claims you', [
        `You survived ${state.day} day${state.day === 1 ? '' : 's'} in Emberwood.`,
        `Score ${state.score} · Wolves driven off ${state.wolvesSlain}`,
        `Berries, wood and stone gathered: ${state.gathered}`,
        `Best run: ${best} day${best === 1 ? '' : 's'}`,
      ], 'Press R to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, fieldPoint };
}
