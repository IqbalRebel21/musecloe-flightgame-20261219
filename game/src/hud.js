// HUD, cockpit, hangar and debrief — big readable instruments, dark glass
// panels, mission pips, minimap of the real archipelago.
import { AIRCRAFT, SORTIES, SKIES, STRIPS, COUNTS } from './data.js';
import { groundHeight } from './world.js';
import { drawAircraft } from './aircraft.js';

const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
export function panel(ctx, x, y, w, h, r = 12, alpha = 0.62) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = `rgba(8,16,30,${alpha})`; ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,255,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
}
function text(ctx, s, x, y, size, color = '#fff', weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

// ---------------------------------------------------------------- minimap
let minimapCache = null;
function minimapBase(w, h) {
  if (minimapCache) return minimapCache;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const wx = (px / w - 0.5) * 17000;
      const wy = (0.5 - py / h) * 17000 + 1600;
      const gh = groundHeight(wx, wy);
      let r, gg, b;
      if (gh < 0) { r = 14; gg = 74; b = 112; }
      else if (gh < 4) { r = 236; gg = 217; b = 168; }
      else if (gh > 420) { r = 240; gg = 246; b = 252; }
      else if (gh > 200) { r = 122; gg = 106; b = 94; }
      else { const t = gh / 200; r = 46 + t * 60; gg = 132 - t * 20; b = 70; }
      const i = (py * w + px) * 4;
      img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  minimapCache = c;
  return c;
}
const mapXY = (x, y, mx, my, w, h) => [mx + (x / 17000 + 0.5) * w, my + (0.5 - (y - 1600) / 17000) * h];

export function drawMinimap(ctx, x, y, w, h, state, time) {
  panel(ctx, x - 4, y - 4, w + 8, h + 8, 12, 0.55);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.clip();
  ctx.drawImage(minimapBase(170, 128), x, y, w, h);
  // strips
  for (const s of STRIPS) {
    const [sx, sy] = mapXY(s.x, s.y, x, y, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(s.hdg * Math.PI / 180);
    ctx.fillRect(-1.6, -6, 3.2, 12); ctx.restore();
  }
  // objectives
  const goals = state.mission?.goals || [];
  goals.forEach((gObj, i) => {
    if (gObj.done) return;
    const [gx, gy] = mapXY(gObj.x, gObj.y, x, y, w, h);
    const isNext = i === state.mission.next;
    ctx.beginPath(); ctx.arc(gx, gy, isNext ? 4.6 + Math.sin(time * 4) * 1.1 : 3, 0, 6.29);
    ctx.fillStyle = isNext ? '#ffcf3f' : 'rgba(120,225,255,0.9)'; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  });
  // plane arrow
  const [px, py] = mapXY(state.plane.x, state.plane.y, x, y, w, h);
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.plane.hdg);
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
  ctx.closePath(); ctx.fillStyle = '#ff5a3c'; ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'ARCHIPELAGO', x + 8, y + 11, 10, 'rgba(255,255,255,0.85)', 800);
}

// ---------------------------------------------------------------- flight HUD
export function drawHUD(ctx, W, H, state, time, opts = {}) {
  const p = state.plane, m = state.mission;
  // Compass tape (top centre)
  const cw = 440, cx0 = W / 2 - cw / 2;
  panel(ctx, cx0, 14, cw, 46, 12, 0.58);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx0 + 4, 16, cw - 8, 42, 9); ctx.clip();
  const hdgDeg = ((p.hdg * 180 / Math.PI) % 360 + 360) % 360;
  for (let d = -58; d <= 58; d += 5) {
    const deg = Math.round((hdgDeg + d) / 5) * 5;
    const x = W / 2 + (deg - hdgDeg) * 3.1;
    const norm = ((deg % 360) + 360) % 360;
    const major = norm % 30 === 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x, 46); ctx.lineTo(x, major ? 34 : 40); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[norm] || String(norm / 10).padStart(2, '0');
      text(ctx, label, x, 26, 14, norm === 0 ? '#ffcf3f' : '#fff', 800, 'center');
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, 62); ctx.lineTo(W / 2 + 8, 62); ctx.lineTo(W / 2, 50);
  ctx.closePath(); ctx.fillStyle = '#ffcf3f'; ctx.fill();
  panel(ctx, W / 2 + cw / 2 - 74, 20, 66, 34, 9, 0.85);
  text(ctx, `${String(Math.round(hdgDeg)).padStart(3, '0')}°`, W / 2 + cw / 2 - 41, 37, 19, '#ffcf3f', 800, 'center');

  if (opts.cockpit) {
    // Cockpit: gauges carry the data; keep compass, warnings, popups only.
    drawWarningsPopups(ctx, W, H, state, time);
    return;
  }
  // SPD panel (left) + ALT panel (right): big digits, tape ticks, bars.
  const gaugePanel = (x, label, value, unit, frac, barCol, sub) => {
    panel(ctx, x, H * 0.34, 138, 118, 14, 0.60);
    text(ctx, label, x + 16, H * 0.34 + 22, 14, '#9fd8ff', 800);
    text(ctx, value, x + 16, H * 0.34 + 56, 40, '#ffffff', 800);
    text(ctx, unit, x + 16 + ctx.measureText(value).width + 8, H * 0.34 + 64, 15, '#cfe8ff', 700);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x + 16, H * 0.34 + 82, 106, 9, 4); ctx.fill();
    ctx.fillStyle = barCol;
    ctx.beginPath(); ctx.roundRect(x + 16, H * 0.34 + 82, 106 * Math.min(1, Math.max(0, frac)), 9, 4); ctx.fill();
    text(ctx, sub, x + 16, H * 0.34 + 104, 12.5, '#cfe8ff', 600);
  };
  gaugePanel(18, 'SPEED', String(Math.round(p.speed)), 'kt', p.speed / 280,
    p.speed < p.ac.stall * 1.12 ? '#ff5040' : '#4ade80',
    `STALL ${p.ac.stall} · THR ${Math.round(p.throttle * 100)}%`);
  const altFt = Math.max(0, Math.round(p.z * 3.281));
  gaugePanel(W - 156, 'ALTITUDE', String(altFt), 'ft', p.z / 1200, '#38bdf8',
    `VS ${p.vs >= 0 ? '+' : ''}${Math.round(p.vs * 197)} fpm`);

  // Mission panel (bottom left)
  if (m) {
    panel(ctx, 18, H - 132, 292, 114, 14, 0.62);
    text(ctx, m.sortie.name.toUpperCase(), 36, H - 108, 17, '#ffcf3f', 800);
    text(ctx, m.objectiveText, 36, H - 84, 14.5, '#ffffff', 600);
    // goal pips
    m.goals.forEach((gObj, i) => {
      const x = 42 + i * 24, y = H - 56;
      ctx.beginPath(); ctx.arc(x, y, 8, 0, 6.29);
      ctx.fillStyle = gObj.done ? '#4ade80' : (i === m.next ? '#ffcf3f' : 'rgba(255,255,255,0.22)');
      ctx.fill();
      if (i === m.next && !gObj.done) {
        ctx.beginPath(); ctx.arc(x, y, 11 + Math.sin(time * 4) * 2, 0, 6.29);
        ctx.strokeStyle = 'rgba(255,207,63,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      }
    });
    const tLeft = Math.max(0, m.par - m.elapsed);
    text(ctx, `SCORE ${m.score}`, 36, H - 30, 16, '#ffffff', 800);
    text(ctx, `⏱ ${Math.floor(m.elapsed / 60)}:${String(Math.floor(m.elapsed % 60)).padStart(2, '0')} / par ${Math.floor(m.par / 60)}:${String(m.par % 60).padStart(2, '0')}`,
      292 - 8, H - 30, 13.5, tLeft > 0 ? '#9fd8ff' : '#ff9a8a', 700, 'right');
  }

  // Fuel / hull mini bars above minimap
  const mx = W - 196, my = H - 196;
  panel(ctx, mx, my - 46, 178, 40, 10, 0.58);
  const miniBar = (y, label, frac, col) => {
    text(ctx, label, mx + 12, y, 11.5, '#cfe8ff', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(mx + 52, y - 5, 112, 10, 5); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(mx + 52, y - 5, 112 * Math.min(1, Math.max(0, frac)), 10, 5); ctx.fill();
  };
  miniBar(my - 33, 'FUEL', p.fuel / 100, p.fuel < 20 ? '#ff5040' : '#fbbf24');
  miniBar(my - 16, 'HULL', p.hull / p.ac.hull, p.hull < p.ac.hull * 0.35 ? '#ff5040' : '#4ade80');
  drawMinimap(ctx, mx + 4, my, 170, 128, state, time);

  // Gear / flap indicators near centre bottom
  const ind = (x, label, on, col) => {
    panel(ctx, x, H - 52, 74, 34, 9, 0.6);
    ctx.beginPath(); ctx.arc(x + 16, H - 35, 6, 0, 6.29);
    ctx.fillStyle = on ? col : 'rgba(255,255,255,0.25)'; ctx.fill();
    text(ctx, label, x + 28, H - 35, 13, on ? '#fff' : '#9fb6c9', 800);
  };
  ind(W / 2 - 120, 'GEAR', p.gear, '#4ade80');
  ind(W / 2 - 38, 'FLAP', p.flaps, '#38bdf8');
  ind(W / 2 + 44, p.ac.glider ? 'GLIDE' : 'ENG', p.fuel > 0 || p.ac.glider, '#fbbf24');

  drawWarningsPopups(ctx, W, H, state, time);
}

function drawWarningsPopups(ctx, W, H, state, time) {
  const p = state.plane;
  // Warnings
  const warns = [];
  if (p.stalled) warns.push(['⚠ STALL — NOSE DOWN', '#ff5040']);
  if (p.fuel < 15 && !p.ac.glider) warns.push(['⚠ LOW FUEL', '#fbbf24']);
  if (!p.gear && p.z - Math.max(0, groundHeight(p.x, p.y)) < 90 && p.vs < -2) warns.push(['⚠ GEAR UP', '#fbbf24']);
  warns.forEach(([s, col], i) => {
    if (Math.sin(time * 6) < -0.35 && col === '#ff5040') return;
    const w = ctx.measureText(s).width + 90;
    panel(ctx, W / 2 - w / 2, 76 + i * 42, w, 36, 10, 0.72);
    text(ctx, s, W / 2, 95 + i * 42, 19, col, 800, 'center');
  });

  // Score popups / toasts
  (state.popups || []).forEach((pop, i) => {
    const age = time - pop.t0;
    if (age > 2.2) return;
    const a = age < 0.18 ? age / 0.18 : Math.max(0, 1 - (age - 1.5) / 0.7);
    ctx.globalAlpha = a;
    const y = H * 0.30 - age * 34 - i * 6;
    ctx.font = `800 34px ${FONT}`;
    const w = ctx.measureText(pop.text).width + 44;
    panel(ctx, W / 2 - w / 2, y - 26, w, 52, 14, 0.66);
    text(ctx, pop.text, W / 2, y, 34, pop.color || '#ffcf3f', 800, 'center');
    ctx.globalAlpha = 1;
  });
}

// Target diamond marker projected by main.
export function drawTargetMarker(ctx, pt, distM, label) {
  if (!pt) return;
  const s = 15;
  ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 3;
  ctx.strokeRect(-s / 1.4, -s / 1.4, s * 1.42, s * 1.42);
  ctx.restore();
  ctx.beginPath(); ctx.arc(pt.x, pt.y, 3, 0, 6.29); ctx.fillStyle = '#ffcf3f'; ctx.fill();
  const dist = distM > 1000 ? `${(distM / 1000).toFixed(1)} km` : `${Math.round(distM)} m`;
  ctx.font = `800 15px ${FONT}`;
  const w = ctx.measureText(`${label} ${dist}`).width + 22;
  panel(ctx, pt.x - w / 2, pt.y + 20, w, 26, 8, 0.66);
  text(ctx, `${label} ${dist}`, pt.x, pt.y + 33, 15, '#fff', 800, 'center');
}

// ---------------------------------------------------------------- cockpit
function gauge(ctx, x, y, r, label, drawFace) {
  ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 6.29);
  ctx.fillStyle = '#1b2432'; ctx.fill();
  ctx.strokeStyle = 'rgba(180,215,255,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29);
  ctx.fillStyle = '#0a1220'; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.clip();
  drawFace();
  ctx.restore();
  text(ctx, label, x, y + r + 13, 11, '#9fd8ff', 800, 'center');
}
function needle(ctx, x, y, r, ang, col = '#ffcf3f') {
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(ang) * r * 0.18, y - Math.sin(ang) * r * 0.18);
  ctx.lineTo(x + Math.cos(ang) * r * 0.86, y + Math.sin(ang) * r * 0.86);
  ctx.strokeStyle = col; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 6.29); ctx.fillStyle = '#e8eef5'; ctx.fill();
}
function ticks(ctx, x, y, r, n, a0, a1, labels) {
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n;
    const major = i % (n / (labels.length - 1)) === 0;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * (major ? 0.78 : 0.86), y + Math.sin(a) * r * (major ? 0.78 : 0.86));
    ctx.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
    ctx.strokeStyle = '#dbeafe'; ctx.lineWidth = major ? 2.4 : 1.2; ctx.stroke();
    if (major) {
      const li = Math.round(i / (n / (labels.length - 1)));
      text(ctx, labels[li], x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.26, '#fff', 800, 'center');
    }
  }
}

export function drawCockpit(ctx, W, H, state, time) {
  const p = state.plane;
  const dashY = H * 0.662;
  // Window pillars + top frame: slim A-pillars so the glass stays wide.
  const pillar = (dir) => {
    const x0 = dir > 0 ? 0 : W;
    const g = ctx.createLinearGradient(x0, 0, x0 + dir * W * 0.09, 0);
    g.addColorStop(0, '#0d141f'); g.addColorStop(0.75, '#232f42'); g.addColorStop(1, '#39485e');
    ctx.beginPath();
    ctx.moveTo(x0, 0); ctx.lineTo(x0 + dir * W * 0.042, 0);
    ctx.lineTo(x0 + dir * W * 0.088, dashY); ctx.lineTo(x0, H * 0.78);
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    // Pillar trim highlight + grab handle + rivets, so the corners read as
    // cockpit structure rather than empty black.
    ctx.beginPath();
    ctx.moveTo(x0 + dir * W * 0.042, 0); ctx.lineTo(x0 + dir * W * 0.088, dashY);
    ctx.strokeStyle = 'rgba(255,205,130,0.5)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 + dir * W * 0.020, H * 0.20);
    ctx.quadraticCurveTo(x0 + dir * W * 0.052, H * 0.30, x0 + dir * W * 0.040, H * 0.42);
    ctx.strokeStyle = 'rgba(190,215,240,0.38)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
    ctx.fillStyle = 'rgba(210,228,248,0.5)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x0 + dir * W * (0.016 + i * 0.008), H * (0.10 + i * 0.115), 2.1, 0, 6.29); ctx.fill();
    }
  };
  pillar(1); pillar(-1);
  ctx.fillStyle = '#141c28';
  ctx.fillRect(0, 0, W, H * 0.030);
  // Soft glass reflections: two faint diagonal sheens off-centre.
  for (const [fx, fw, fa] of [[0.16, 0.10, 0.07], [0.78, 0.07, 0.055]]) {
    const g = ctx.createLinearGradient(W * fx, 0, W * (fx + fw), 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,244,220,${fa})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.beginPath();
    ctx.moveTo(W * fx, H * 0.03); ctx.lineTo(W * (fx + fw), H * 0.03);
    ctx.lineTo(W * (fx + fw - 0.10), dashY); ctx.lineTo(W * (fx - 0.10), dashY);
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
  }

  // Dashboard body with glareshield lip
  const dg = ctx.createLinearGradient(0, dashY, 0, H);
  dg.addColorStop(0, '#2b3648'); dg.addColorStop(0.12, '#1c2635'); dg.addColorStop(1, '#0d141f');
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, dashY + H * 0.10);
  ctx.quadraticCurveTo(W * 0.5, dashY - H * 0.055, W, dashY + H * 0.10);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fillStyle = dg; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, dashY + H * 0.10);
  ctx.quadraticCurveTo(W * 0.5, dashY - H * 0.055, W, dashY + H * 0.10);
  ctx.strokeStyle = 'rgba(255,205,130,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  // Panel plate
  panel(ctx, W * 0.085, dashY + H * 0.038, W * 0.83, H * 0.292, 18, 0.5);

  const cy = dashY + H * 0.142, R = H * 0.076;
  const xs = [0.272, 0.397, 0.522, 0.647, 0.772].map(f => W * f);
  const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25;

  // Airspeed
  gauge(ctx, xs[0], cy, R, 'AIRSPEED kt', () => {
    ctx.beginPath(); ctx.arc(xs[0], cy, R * 0.88, A0 + (A1 - A0) * p.ac.stall / 300, A0 + (A1 - A0) * 0.62);
    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = R * 0.14; ctx.stroke();
    ctx.beginPath(); ctx.arc(xs[0], cy, R * 0.88, A0, A0 + (A1 - A0) * p.ac.stall / 300);
    ctx.strokeStyle = '#ff5040'; ctx.stroke();
    ticks(ctx, xs[0], cy, R, 30, A0, A1, ['0', '6', '12', '18', '24', '30']);
    needle(ctx, xs[0], cy, R, A0 + (A1 - A0) * Math.min(1, p.speed / 300));
  });
  // Attitude
  gauge(ctx, xs[1], cy, R, 'ATTITUDE', () => {
    ctx.save(); ctx.translate(xs[1], cy); ctx.rotate(-(p.bank || 0));
    const pitchPx = (p.pitch || 0) * R * 1.5;
    ctx.fillStyle = '#3d9be9'; ctx.fillRect(-R, -R + pitchPx, R * 2, R - pitchPx);
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(-R, pitchPx, R * 2, R);
    ctx.fillStyle = '#fff'; ctx.fillRect(-R, pitchPx - 1.4, R * 2, 2.8);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const k of [-0.48, -0.24, 0.24, 0.48]) {
      const wdt = Math.abs(k) > 0.3 ? R * 0.34 : R * 0.52;
      ctx.fillRect(-wdt / 2, pitchPx + k * R - 1, wdt, 2);
    }
    ctx.restore();
    ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xs[1] - R * 0.55, cy); ctx.lineTo(xs[1] - R * 0.16, cy);
    ctx.lineTo(xs[1], cy + R * 0.14); ctx.lineTo(xs[1] + R * 0.16, cy);
    ctx.lineTo(xs[1] + R * 0.55, cy); ctx.stroke();
  });
  // Altimeter
  const altFt = Math.max(0, p.z * 3.281);
  gauge(ctx, xs[2], cy, R, 'ALTIMETER ft', () => {
    ticks(ctx, xs[2], cy, R, 50, -Math.PI / 2, Math.PI * 1.5, ['0', '2', '4', '6', '8', '0']);
    needle(ctx, xs[2], cy, R * 0.62, -Math.PI / 2 + (altFt / 1000) * Math.PI * 2 / 10, '#9fd8ff');
    needle(ctx, xs[2], cy, R, -Math.PI / 2 + ((altFt % 1000) / 1000) * Math.PI * 2);
    text(ctx, String(Math.round(altFt)), xs[2], cy + R * 0.46, R * 0.27, '#ffcf3f', 800, 'center');
  });
  // Heading
  const hdgDeg = ((p.hdg * 180 / Math.PI) % 360 + 360) % 360;
  gauge(ctx, xs[3], cy, R, 'HEADING', () => {
    ctx.save(); ctx.translate(xs[3], cy); ctx.rotate(-p.hdg);
    const dirs = [['N', '#ff5040'], ['3', '#fff'], ['6', '#fff'], ['E', '#fff'], ['12', '#fff'], ['15', '#fff'],
                  ['S', '#fff'], ['21', '#fff'], ['24', '#fff'], ['W', '#fff'], ['30', '#fff'], ['33', '#fff']];
    dirs.forEach(([lab, col], i) => {
      const a = -Math.PI / 2 + i * Math.PI / 6;
      text(ctx, lab, Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72, R * 0.3, col, 800, 'center');
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88);
      ctx.lineTo(Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97);
      ctx.strokeStyle = '#dbeafe'; ctx.lineWidth = 2; ctx.stroke();
    });
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(xs[3] - 7, cy - R - 2); ctx.lineTo(xs[3] + 7, cy - R - 2); ctx.lineTo(xs[3], cy - R + 9);
    ctx.closePath(); ctx.fillStyle = '#ffcf3f'; ctx.fill();
    // little plane symbol
    ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xs[3], cy - R * 0.34); ctx.lineTo(xs[3], cy + R * 0.34);
    ctx.moveTo(xs[3] - R * 0.4, cy + R * 0.05); ctx.lineTo(xs[3] + R * 0.4, cy + R * 0.05);
    ctx.stroke();
  });
  // Vertical speed
  gauge(ctx, xs[4], cy, R, 'VERT SPD', () => {
    ticks(ctx, xs[4], cy, R, 20, Math.PI * 0.5, Math.PI * 2.5, ['0', '5', '10', '15', '20']);
    const fpm = Math.max(-2000, Math.min(2000, p.vs * 197));
    needle(ctx, xs[4], cy, R, Math.PI * 0.5 + (fpm / 2000) * Math.PI * 0.92, '#4ade80');
    text(ctx, `${fpm >= 0 ? '+' : ''}${Math.round(fpm)}`, xs[4], cy + R * 0.46, R * 0.25, '#4ade80', 800, 'center');
  });

  // Right strip gauges: fuel / throttle / hull / rpm
  const sx = W * 0.828;
  const strips = [
    ['FUEL', p.fuel / 100, '#fbbf24'], ['THR', p.throttle, '#38bdf8'],
    ['HULL', p.hull / p.ac.hull, '#4ade80'], ['RPM', p.ac.glider ? 0 : 0.25 + p.throttle * 0.75, '#f472b6'],
  ];
  strips.forEach(([lab, frac, col], i) => {
    const y = dashY + H * 0.072 + i * H * 0.050;
    text(ctx, lab, sx, y, 12, '#9fd8ff', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(sx + 42, y - 7, W * 0.052, 14, 7); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(sx + 42, y - 7, W * 0.052 * Math.min(1, Math.max(0, frac)), 14, 7); ctx.fill();
  });
  // Annunciators left
  const lamps = [
    ['GEAR', p.gear, '#4ade80'], ['FLAP', p.flaps, '#38bdf8'],
    ['STALL', p.stalled, '#ff5040'], ['FUEL', p.fuel < 15 && !p.ac.glider, '#fbbf24'],
  ];
  lamps.forEach(([lab, on, col], i) => {
    const x = W * 0.108, y = dashY + H * 0.066 + i * H * 0.053;
    ctx.beginPath(); ctx.roundRect(x, y - 14, 80, 28, 8);
    ctx.fillStyle = on ? col : 'rgba(255,255,255,0.08)'; ctx.fill();
    text(ctx, lab, x + 40, y, 13, on ? '#0a1220' : '#7d93ab', 800, 'center');
  });
  // Yoke (low, mostly below the panel edge)
  const yx = W * 0.522, yy = H * 1.015;
  ctx.save(); ctx.translate(yx, yy); ctx.rotate((p.bank || 0) * 0.7);
  ctx.strokeStyle = 'rgba(10,15,22,0.92)'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, W * 0.046, Math.PI * 1.10, Math.PI * 1.90); ctx.stroke();
  ctx.restore();
  // Throttle lever right of the yoke
  const tx = W * 0.712, ty = H * 0.945;
  ctx.fillStyle = '#0a0f16';
  ctx.beginPath(); ctx.roundRect(tx - 8, ty - H * 0.062, 16, H * 0.092, 8); ctx.fill();
  const knobY = ty + H * 0.014 - p.throttle * H * 0.068;
  ctx.beginPath(); ctx.arc(tx, knobY, 13, 0, 6.29);
  ctx.fillStyle = '#e8492f'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'THR', tx + 30, ty, 11, '#9fd8ff', 800);
}

// ---------------------------------------------------------------- hangar
const TYPE_LABEL = { rings: '◎ RINGS', drop: '▣ MAIL DROP', photo: '◉ PHOTO', ferry: '✈ FERRY', landing: '▼ LANDING', mixed: '★ MIXED' };
export function drawHangar(ctx, W, H, sel, time) {
  // dim the living world behind
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(6,14,28,0.30)');
  g.addColorStop(0.55, 'rgba(6,14,28,0.50)');
  g.addColorStop(1, 'rgba(4,10,20,0.78)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  text(ctx, 'SKYWARD ARCHIPELAGO', W / 2, 42, 46, '#ffffff', 900, 'center');
  ctx.fillStyle = '#ffcf3f'; ctx.fillRect(W / 2 - 210, 68, 420, 3);
  text(ctx, `${COUNTS.aircraft} aircraft · ${COUNTS.sorties} sorties · ${COUNTS.skies} skies · ${COUNTS.strips} island strips · ${COUNTS.combos} combinations`,
    W / 2, 88, 16.5, '#cfe8ff', 700, 'center');

  // Aircraft cards 4×2
  const gx = 24, gy = 112, cw = 204, ch = 196, gap = 12;
  AIRCRAFT.forEach((ac, i) => {
    const x = gx + (i % 4) * (cw + gap), y = gy + Math.floor(i / 4) * (ch + gap);
    const selected = i === sel.aircraft;
    panel(ctx, x, y, cw, ch, 14, selected ? 0.82 : 0.58);
    if (selected) {
      ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 14);
      ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 3; ctx.stroke();
    }
    // card sky backdrop
    const sky = SKIES[i % SKIES.length];
    const bg = ctx.createLinearGradient(0, y, 0, y + 104);
    bg.addColorStop(0, sky.mid); bg.addColorStop(1, sky.hor);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x + 5, y + 5, cw - 10, 100, 10); ctx.clip();
    ctx.fillStyle = bg; ctx.fillRect(x + 5, y + 5, cw - 10, 100);
    ctx.beginPath(); ctx.arc(x + cw - 34, y + 30, 15, 0, 6.29);
    ctx.fillStyle = sky.sunC; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(20,60,40,0.55)';
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 105); ctx.quadraticCurveTo(x + cw * 0.4, y + 66, x + cw - 5, y + 92);
    ctx.lineTo(x + cw - 5, y + 105); ctx.closePath(); ctx.fill();
    ctx.translate(x + cw / 2, y + 54);
    ctx.rotate(-0.05);
    drawAircraft(ctx, ac, 148, { time, throttle: 0.65, gear: true, dark: 0.62 + sky.amb * 0.45 });
    ctx.restore();
    text(ctx, ac.name, x + 14, y + 122, 19, '#ffffff', 800);
    text(ctx, ac.role, x + cw - 14, y + 122, 13, '#9fd8ff', 700, 'right');
    const bars = [['SPD', ac.cruise / 280], ['TURN', ac.turn / 50], ['HULL', ac.hull / 170]];
    bars.forEach(([lab, frac], bi) => {
      const by = y + 142 + bi * 17;
      text(ctx, lab, x + 14, by, 11, '#cfe8ff', 800);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.roundRect(x + 58, by - 4.5, cw - 74, 9, 4); ctx.fill();
      ctx.fillStyle = ['#38bdf8', '#4ade80', '#fbbf24'][bi];
      ctx.beginPath(); ctx.roundRect(x + 58, by - 4.5, (cw - 74) * Math.min(1, frac), 9, 4); ctx.fill();
    });
  });

  // Sortie list
  const lx = gx + 4 * (cw + gap) + 4, lw = W - lx - 24;
  panel(ctx, lx, gy, lw, ch * 2 + gap, 14, 0.66);
  text(ctx, 'SORTIES', lx + 16, gy + 22, 17, '#ffcf3f', 800);
  text(ctx, '↑ ↓ choose', lx + lw - 16, gy + 22, 12.5, '#9fd8ff', 600, 'right');
  SORTIES.forEach((s, i) => {
    const y = gy + 48 + i * 29.5;
    const selected = i === sel.sortie;
    if (selected) {
      ctx.beginPath(); ctx.roundRect(lx + 8, y - 13.5, lw - 16, 27, 8);
      ctx.fillStyle = 'rgba(255,207,63,0.20)'; ctx.fill();
      ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    const skyDot = SKIES[s.sky];
    ctx.beginPath(); ctx.arc(lx + 24, y, 7, 0, 6.29);
    ctx.fillStyle = skyDot.mid; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, s.name, lx + 40, y, 15.5, selected ? '#ffffff' : '#dbeafe', selected ? 800 : 600);
    text(ctx, TYPE_LABEL[s.type], lx + lw - 16, y, 11.5, '#9fd8ff', 700, 'right');
  });

  // Bottom detail + controls strip
  const by = gy + ch * 2 + gap + 14;
  panel(ctx, 24, by, W - 48, H - by - 16, 14, 0.72);
  const ac = AIRCRAFT[sel.aircraft], so = SORTIES[sel.sortie];
  text(ctx, `${ac.name} — ${ac.desc}`, 44, by + 26, 17, '#ffffff', 700);
  text(ctx, `${so.name}: ${so.brief}  (${SKIES[so.sky].name}, par ${Math.floor(so.par / 60)}:${String(so.par % 60).padStart(2, '0')})`,
    44, by + 52, 15.5, '#cfe8ff', 600);
  text(ctx, `Cruise ${ac.cruise} kt · Stall ${ac.stall} kt · Turn ${ac.turn}°/s · Hull ${ac.hull}${ac.glider ? ' · No engine — ridge lift' : ac.water ? ' · Water landings OK' : ''}    ·    ${so.goals} goals · ${TYPE_LABEL[so.type]}`,
    44, by + 78, 14.5, '#9fd8ff', 600);
  text(ctx, '◀ ▶ aircraft · ↑ ↓ sortie · ENTER fly · Arrows/WASD pitch & bank · Shift/Ctrl throttle · G gear · F flaps · Space drop · C camera · M sound',
    W / 2, by + 104, 14.5, '#ffcf3f', 700, 'center');
}

// ---------------------------------------------------------------- overlays
export function drawDebrief(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(4,10,20,0.55)'; ctx.fillRect(0, 0, W, H);
  const m = state.mission;
  const w = 520, h = 330, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 20, 0.88);
  text(ctx, m.won ? 'SORTIE COMPLETE' : 'SORTIE FAILED', W / 2, y + 52, 36, m.won ? '#4ade80' : '#ff7a66', 900, 'center');
  text(ctx, m.sortie.name, W / 2, y + 92, 19, '#cfe8ff', 700, 'center');
  text(ctx, `SCORE  ${m.score}`, W / 2, y + 142, 34, '#ffcf3f', 800, 'center');
  text(ctx, `Time ${Math.floor(m.elapsed / 60)}:${String(Math.floor(m.elapsed % 60)).padStart(2, '0')} · Goals ${m.goals.filter(gObj => gObj.done).length}/${m.goals.length} · Hull ${Math.max(0, Math.round(state.plane.hull))}`,
    W / 2, y + 186, 17, '#ffffff', 600, 'center');
  text(ctx, m.rank, W / 2, y + 232, 26, '#ffffff', 800, 'center');
  text(ctx, 'ENTER — fly again      ESC — hangar', W / 2, y + 286, 16, '#9fd8ff', 700, 'center');
}
export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(4,10,20,0.5)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 230, H / 2 - 110, 460, 220, 20, 0.88);
  text(ctx, 'PAUSED', W / 2, H / 2 - 58, 38, '#ffffff', 900, 'center');
  text(ctx, 'Arrows/WASD pitch & bank · Shift/Ctrl throttle', W / 2, H / 2 - 6, 15.5, '#cfe8ff', 600, 'center');
  text(ctx, 'G gear · F flaps · Space drop crate · C camera', W / 2, H / 2 + 22, 15.5, '#cfe8ff', 600, 'center');
  text(ctx, 'P resume · ESC hangar · M sound', W / 2, H / 2 + 58, 15.5, '#ffcf3f', 700, 'center');
}
