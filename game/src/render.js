// render.js — the 3D view: a perspective camera (chase or cockpit) over a filled
// heightfield mesh with fog, sea, runways, ring gates, towns, trees, turbines,
// boats and clouds. Everything is projected from world metres each frame; the
// painter order (far rows first) keeps the islands solid without a GPU.
import { STRIPS } from './data.js';
import { hash2, stripLocal, terrainHeight } from './world.js';
import { RING_RADIUS, currentObjective } from './missions.js';
import { clamp, drawAircraft, shade } from './aircraft.js';

/** Camera basis from heading/pitch/roll; chase sits behind+above, cockpit at the nose. */
export function makeCamera(plane, mode, w, h) {
  const chase = mode === 'chase';
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const dist = chase ? 34 : 0;
  const cam = {
    x: plane.x - fx * dist, z: plane.z - fz * dist,
    y: plane.y + (chase ? 11 : 3.2),
    heading: plane.heading, pitch: plane.pitch * 0.82 - (chase ? 0.055 : 0),
    roll: plane.roll * (chase ? 0.55 : 0.92),
    focal: h * 0.92, cx: w / 2, cy: h * (chase ? 0.46 : 0.5), w, h,
  };
  const ch = Math.cos(cam.heading), sh = Math.sin(cam.heading);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  cam.fwd = { x: sh * cp, y: sp, z: ch * cp };
  cam.right = { x: ch, y: 0, z: -sh };
  cam.up = { x: -sh * sp, y: cp, z: -ch * sp };
  return cam;
}

/** Project a world point; returns screen x/y, depth, and scale (px per metre). */
export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  let rx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  let ry = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  const depth = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
  if (depth < 1.5) return null;
  const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  const px = rx * cr - ry * sr, py = rx * sr + ry * cr;
  return { x: cam.cx + (px / depth) * cam.focal, y: cam.cy - (py / depth) * cam.focal,
    depth, scale: cam.focal / depth };
}

function parseColor(color) {
  if (color.startsWith('#')) {
    const n = parseInt(color.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  const m = color.match(/\d+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [136, 136, 136];
}

function mixColor(colorA, colorB, t) {
  const a = parseColor(colorA), b = parseColor(colorB);
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function fogged(sky, color, depth) {
  const t = clamp((depth - sky.fogNear) / (sky.fogFar - sky.fogNear), 0, 1);
  return t <= 0 ? color : mixColor(color, sky.fog, t * 0.92);
}

/** Sky gradient, sun/moon disc with glow, stars at night, distant island silhouettes. */
export function drawSky(ctx, cam, sky, time) {
  const { w, h } = cam;
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  grad.addColorStop(0, sky.skyTop); grad.addColorStop(0.55, sky.skyMid); grad.addColorStop(1, sky.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  if (sky.night > 0.4) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const sx = hash2(i, 7) * w, sy = hash2(i, 13) * h * 0.5;
      ctx.globalAlpha = 0.3 + hash2(i, 21) * 0.7;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Sun/moon placed by azimuth relative to heading, so turning sweeps it across.
  let rel = sky.sunAz - cam.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < 1.5) {
    const sx = cam.cx + Math.tan(rel) * cam.focal;
    const sy = cam.cy - Math.tan(sky.sunEl - cam.pitch) * cam.focal;
    const r = sky.night > 0.6 ? 30 : 44;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 4.2);
    glow.addColorStop(0, sky.night > 0.6 ? 'rgba(220,230,255,0.5)' : 'rgba(255,236,180,0.75)');
    glow.addColorStop(1, 'rgba(255,236,180,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - r * 4.2, sy - r * 4.2, r * 8.4, r * 8.4);
    ctx.fillStyle = sky.sun;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    if (sky.night > 0.6) { // moon crescent shadow
      ctx.fillStyle = sky.skyMid;
      ctx.beginPath(); ctx.arc(sx + r * 0.42, sy - r * 0.2, r * 0.85, 0, Math.PI * 2); ctx.fill();
    }
  }
  void time;
}

/**
 * Terrain mesh: a grid snapped around the pilot, filled quads far-to-near,
 * coloured by altitude band with slope shading, patchwork fields near towns,
 * and distance fog. Sea quads get moving glints so water reads as water.
 */
export function drawTerrain(ctx, cam, sky, time) {
  const step = 95, extent = 3400;
  const ox = Math.round(cam.x / step) * step, oz = Math.round(cam.z / step) * step;
  const n = Math.floor(extent / step);
  // Project the vertex grid once.
  const verts = [];
  for (let j = -n; j <= n; j++) {
    const row = [];
    for (let i = -n; i <= n; i++) {
      const x = ox + i * step, z = oz + j * step;
      const hgt = terrainHeight(x, z);
      row.push({ x, z, h: hgt, p: project(cam, x, Math.max(hgt, 0), z) });
    }
    verts.push(row);
  }
  const quads = [];
  for (let j = 0; j < verts.length - 1; j++) {
    for (let i = 0; i < verts[j].length - 1; i++) {
      const a = verts[j][i], b = verts[j][i + 1], c = verts[j + 1][i + 1], d = verts[j + 1][i];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const depth = (a.p.depth + b.p.depth + c.p.depth + d.p.depth) / 4;
      if (depth > sky.fogFar + 900) continue;
      const minX = Math.min(a.p.x, b.p.x, c.p.x, d.p.x), maxX = Math.max(a.p.x, b.p.x, c.p.x, d.p.x);
      const minY = Math.min(a.p.y, b.p.y, c.p.y, d.p.y), maxY = Math.max(a.p.y, b.p.y, c.p.y, d.p.y);
      if (maxX < -60 || minX > cam.w + 60 || maxY < -60 || minY > cam.h + 60) continue;
      quads.push({ a, b, c, d, depth, h: (a.h + b.h + c.h + d.h) / 4,
        slope: Math.abs(a.h - c.h) + Math.abs(b.h - d.h) });
    }
  }
  quads.sort((p, q) => q.depth - p.depth);
  for (const q of quads) {
    const col = terrainColor(sky, q, time);
    ctx.fillStyle = col;
    ctx.strokeStyle = col; // stroke seals hairline gaps between quads
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(q.a.p.x, q.a.p.y); ctx.lineTo(q.b.p.x, q.b.p.y);
    ctx.lineTo(q.c.p.x, q.c.p.y); ctx.lineTo(q.d.p.x, q.d.p.y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function terrainColor(sky, q, time) {
  const h = q.h;
  let col;
  if (h < 1.5) {
    // Sea: depth tint with a soft travelling swell, never a checkerboard.
    const swell = 0.5 + 0.5 * Math.sin(q.a.x * 0.004 + q.a.z * 0.006 + time * 0.9);
    col = mixColor(h < -14 ? sky.seaDeep : sky.sea, '#bfe8f8', swell * 0.13);
  } else if (h < 9) col = sky.sand;
  else if (h < 60) {
    // Patchwork fields: checker of grass tones on gentle lowland.
    const cell = hash2(Math.round(q.a.x / 190), Math.round(q.a.z / 190));
    col = cell > 0.66 ? mixColor(sky.grass, '#d8c25e', 0.45) : cell > 0.33 ? sky.grass : mixColor(sky.grass, sky.forest, 0.4);
  } else if (h < 170) col = mixColor(sky.grass, sky.forest, clamp((h - 60) / 110, 0, 1));
  else if (h < 300) col = mixColor(sky.forest, sky.rock, clamp((h - 170) / 130, 0, 1));
  else col = mixColor(sky.rock, sky.snow, clamp((h - 300) / 130, 0, 1));
  if (q.slope > 46 && h > 40) col = mixColor(col, sky.rock, 0.55); // cliff faces read as rock
  const shadeAmt = clamp(Math.round((q.a.h - q.c.h) * 0.55), -26, 26);
  col = shade(col, shadeAmt); // slope shading from the quad's own height drop
  return fogged(sky, col, q.depth);
}

/** Runways: asphalt slab, threshold bars, centreline dashes, edge + approach lights. */
export function drawRunways(ctx, cam, sky, time) {
  for (const s of STRIPS) {
    const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
    const rx = Math.cos(s.heading), rz = -Math.sin(s.heading);
    const corner = (along, across, lift = 0) => project(cam,
      s.x + fx * along + rx * across, s.elev + lift, s.z + fz * along + rz * across);
    const L = s.length / 2, W = s.width / 2;
    const pts = [corner(-L, -W), corner(-L, W), corner(L, W), corner(L, -W)];
    if (pts.some((p) => !p)) continue;
    ctx.fillStyle = sky.night > 0.5 ? '#232a33' : '#3c434c';
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, pts[0].scale * 1.1);
    ctx.stroke();
    // Centreline dashes + threshold piano keys.
    ctx.fillStyle = '#f5f2e4';
    for (let d = -L + 60; d < L - 40; d += 90) {
      const p1 = corner(d, -1.6), p2 = corner(d, 1.6), p3 = corner(d + 42, 1.6), p4 = corner(d + 42, -1.6);
      if (!p1 || !p2 || !p3 || !p4) continue;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
      ctx.closePath(); ctx.fill();
    }
    for (const end of [-L + 26, L - 26]) {
      for (let k = -2; k <= 2; k++) {
        const p1 = corner(end - 16, k * W * 0.34 - 2.4), p2 = corner(end - 16, k * W * 0.34 + 2.4);
        const p3 = corner(end + 16, k * W * 0.34 + 2.4), p4 = corner(end + 16, k * W * 0.34 - 2.4);
        if (!p1 || !p2 || !p3 || !p4) continue;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
        ctx.closePath(); ctx.fill();
      }
    }
    // Edge lights (lit at dusk/night, amber dots by day) + PAPI-style approach lights.
    const lit = sky.night > 0.12;
    for (let d = -L; d <= L; d += 95) {
      for (const side of [-W - 4, W + 4]) {
        const p = corner(d, side, 1.2);
        if (!p || p.depth > 4200) continue;
        ctx.fillStyle = lit ? '#ffd76a' : '#e8e2cc';
        ctx.save();
        if (lit) { ctx.shadowColor = '#ffca4a'; ctx.shadowBlur = 10; }
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.5, 1.2, 4.5), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    // Name board beside the threshold.
    const board = corner(-L + 40, W + 26, 7);
    if (board && board.depth < 2600) {
      const fs = clamp(board.scale * 15, 9, 30);
      ctx.font = `800 ${fs}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      const tw = ctx.measureText(s.name.toUpperCase()).width + fs * 0.9;
      ctx.fillStyle = 'rgba(10,22,36,0.82)';
      ctx.fillRect(board.x - tw / 2, board.y - fs * 0.95, tw, fs * 1.5);
      ctx.fillStyle = '#ffd76a';
      ctx.fillText(s.name.toUpperCase(), board.x, board.y + fs * 0.22);
    }
    void time;
  }
}

/** Objective gates: gold pulsing ring for the current target, cyan for later ones,
 *  a light pillar + pad for drops/photos, and a beacon over the landing strip. */
export function drawObjectives(ctx, cam, sky, state, time) {
  const current = currentObjective(state);
  for (const obj of state.objectives) {
    if (obj.done) continue;
    const isCurrent = obj === current;
    if (obj.kind === 'ring') drawRing(ctx, cam, obj, isCurrent, time, sky);
    else if (obj.kind === 'drop' || obj.kind === 'photo') drawPad(ctx, cam, obj, isCurrent, time);
    else if (obj.kind === 'land' && isCurrent) drawBeacon(ctx, cam, obj, time);
  }
}

function drawRing(ctx, cam, obj, isCurrent, time, sky) {
  const centre = project(cam, obj.x, obj.y, obj.z);
  if (!centre || centre.depth > 6500) return;
  // Ring plane faces the previous objective direction; approximated facing camera
  // travel: build circle points in the plane perpendicular to view-ish heading.
  const pts = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    // Circle in world: horizontal axis across heading, vertical axis up.
    const px = obj.x + Math.cos(a) * RING_RADIUS * Math.cos(cam.heading);
    const pz = obj.z - Math.cos(a) * RING_RADIUS * Math.sin(cam.heading);
    const py = obj.y + Math.sin(a) * RING_RADIUS;
    const p = project(cam, px, py, pz);
    if (!p) return;
    pts.push(p);
  }
  const pulse = isCurrent ? 1 + Math.sin(time * 4.5) * 0.16 : 1;
  ctx.save();
  ctx.strokeStyle = isCurrent ? '#ffc21f' : 'rgba(64,224,255,0.75)';
  ctx.lineWidth = clamp(centre.scale * 3.4, 2, 13) * pulse;
  ctx.shadowColor = isCurrent ? '#ffae00' : '#22c8ee';
  ctx.shadowBlur = isCurrent ? 22 : 8;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = clamp(centre.scale * 1.1, 1, 4);
  ctx.shadowBlur = 0;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  // Chevrons on the ring point the way through.
  if (isCurrent && centre.depth < 2400) {
    ctx.fillStyle = '#ffc21f';
    for (let i = 0; i < 4; i++) {
      const a = time * 1.8 + i * Math.PI / 2;
      const p = pts[Math.floor(((a % (Math.PI * 2)) / (Math.PI * 2)) * 36 + 36) % 36];
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(centre.scale * 2.6, 2, 8), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  void sky;
}

function drawPad(ctx, cam, obj, isCurrent, time) {
  const base = project(cam, obj.x, obj.y + 1, obj.z);
  if (!base || base.depth > 6000) return;
  // Light pillar so the pad is findable from altitude.
  const top = project(cam, obj.x, obj.y + 260, obj.z);
  if (top) {
    const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
    grad.addColorStop(0, 'rgba(255,210,80,0)');
    grad.addColorStop(1, isCurrent ? 'rgba(255,210,80,0.5)' : 'rgba(120,220,255,0.3)');
    ctx.fillStyle = grad;
    const wdt = clamp(base.scale * 26, 3, 60);
    ctx.fillRect(base.x - wdt / 2, top.y, wdt, base.y - top.y);
  }
  const r = clamp(base.scale * 62, 4, 150) * (1 + Math.sin(time * 3.4) * 0.07);
  ctx.save();
  ctx.strokeStyle = isCurrent ? '#ffd21f' : 'rgba(120,220,255,0.8)';
  ctx.lineWidth = clamp(base.scale * 3, 2, 9);
  ctx.shadowColor = '#ffae00'; ctx.shadowBlur = isCurrent ? 16 : 4;
  ctx.beginPath(); ctx.ellipse(base.x, base.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(base.x, base.y, r * 0.55, r * 0.19, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawBeacon(ctx, cam, obj, time) {
  const base = project(cam, obj.x, obj.y + 2, obj.z);
  const top = project(cam, obj.x, obj.y + 420, obj.z);
  if (!base || !top || base.depth > 7000) return;
  const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
  grad.addColorStop(0, 'rgba(80,255,170,0)');
  grad.addColorStop(1, `rgba(80,255,170,${0.34 + Math.sin(time * 3) * 0.12})`);
  ctx.fillStyle = grad;
  const wdt = clamp(base.scale * 34, 3, 70);
  ctx.fillRect(base.x - wdt / 2, top.y, wdt, base.y - top.y);
}

/** Scenery: towns with lit windows, trees, turbines, boats, lighthouse, clouds.
 *  Sorted far-to-near so nearer props paint over farther ones. */
export function drawScenery(ctx, cam, sky, scenery, time) {
  const items = [];
  const push = (kind, obj, y) => {
    const p = project(cam, obj.x, y, obj.z);
    if (p && p.depth < 5200 && p.x > -220 && p.x < cam.w + 220 && p.y > -260 && p.y < cam.h + 160) {
      items.push({ kind, obj, p });
    }
  };
  for (const b of scenery.buildings) push('building', b, b.y);
  for (const t of scenery.trees) push('tree', t, t.y);
  for (const t of scenery.turbines) push('turbine', t, t.y);
  for (const b of scenery.boats) push('boat', b, 0);
  push('lighthouse', { x: -950, z: -1250 }, terrainHeight(-950, -1250));
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const it of items) {
    if (it.kind === 'building') drawBuilding(ctx, cam, sky, it.obj, it.p);
    else if (it.kind === 'tree') drawTree(ctx, sky, it.obj, it.p);
    else if (it.kind === 'turbine') drawTurbine(ctx, sky, it.obj, it.p, time);
    else if (it.kind === 'boat') drawBoat(ctx, sky, it.obj, it.p);
    else drawLighthouse(ctx, sky, it.p, time);
  }
  drawClouds(ctx, cam, sky, scenery.clouds, time);
}

function drawBuilding(ctx, cam, sky, b, base) {
  const top = project(cam, b.x, b.y + b.hgt, b.z);
  if (!top) return;
  const wdt = clamp(base.scale * b.w, 1.5, 190);
  const tone = b.tone;
  const face = sky.night > 0.5 ? mixColor('#2a3242', '#46536a', tone)
    : mixColor(sky.city, '#8a94a4', tone * 0.7);
  // Side face (offset) then front face: a cheap extruded block.
  const off = wdt * 0.34;
  ctx.fillStyle = shade(face, -32); // shaded side face
  ctx.beginPath();
  ctx.moveTo(base.x + wdt / 2, base.y); ctx.lineTo(base.x + wdt / 2 + off, base.y - off * 0.5);
  ctx.lineTo(top.x + wdt / 2 + off, top.y - off * 0.5); ctx.lineTo(top.x + wdt / 2, top.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = fogged(sky, face, base.depth); // sunlit front face, fogged with distance
  ctx.fillRect(base.x - wdt / 2, top.y, wdt, base.y - top.y);
  ctx.fillStyle = shade(face, 28); // bright roof slab
  ctx.beginPath();
  ctx.moveTo(base.x - wdt / 2, top.y); ctx.lineTo(base.x - wdt / 2 + off, top.y - off * 0.5);
  ctx.lineTo(base.x + wdt / 2 + off, top.y - off * 0.5); ctx.lineTo(base.x + wdt / 2, top.y);
  ctx.closePath(); ctx.fill();
  // Window grid; lit warm at night/dusk, glassy by day.
  if (wdt > 9 && base.y - top.y > 14) {
    const cols = Math.max(2, Math.floor(wdt / 13)), rows = Math.max(2, Math.floor((base.y - top.y) / 15));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = hash2(Math.round(b.x) + c * 31, Math.round(b.z) + r * 57) > (sky.night > 0.3 ? 0.42 : 0.86);
        ctx.fillStyle = lit ? (sky.night > 0.3 ? '#ffd98a' : 'rgba(190,225,245,0.9)') : 'rgba(24,36,52,0.55)';
        ctx.fillRect(base.x - wdt / 2 + 3 + c * (wdt - 6) / cols, top.y + 4 + r * (base.y - top.y - 8) / rows,
          Math.max(2, (wdt - 6) / cols - 3), Math.max(2, (base.y - top.y - 8) / rows - 4));
      }
    }
  }
  if (sky.night > 0.5 && b.hgt > 142) { // aircraft warning beacon, tallest towers only
    ctx.fillStyle = '#ff4444';
    ctx.save(); ctx.shadowColor = '#ff2222'; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(top.x + off / 2, top.y - off * 0.5 - 3, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawTree(ctx, sky, t, base) {
  const s = clamp(base.scale * 17 * t.s, 1, 64);
  if (s < 2.2) return;
  ctx.strokeStyle = sky.night > 0.5 ? '#241a12' : '#5d4028';
  ctx.lineWidth = Math.max(1, s * 0.1);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.quadraticCurveTo(base.x + t.lean * s, base.y - s * 0.7, base.x + t.lean * s * 1.6, base.y - s * 1.25);
  ctx.stroke();
  const topX = base.x + t.lean * s * 1.6, topY = base.y - s * 1.25;
  if (t.palm) {
    ctx.strokeStyle = fogged(sky, sky.forest, base.depth);
    ctx.lineWidth = Math.max(1.2, s * 0.09);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + t.lean * 4;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + Math.cos(a) * s * 0.75, topY - s * 0.42 + Math.abs(Math.sin(a)) * s * 0.2,
        topX + Math.cos(a) * s * 1.05, topY + s * 0.12);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = fogged(sky, sky.forest, base.depth);
    for (const [ox, oy, r] of [[0, -0.35, 0.62], [-0.4, -0.05, 0.45], [0.42, -0.02, 0.48]]) {
      ctx.beginPath(); ctx.arc(topX + ox * s, topY + oy * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(topX - s * 0.18, topY - s * 0.52, s * 0.3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTurbine(ctx, sky, t, base, time) {
  const s = clamp(base.scale * 62, 2, 210);
  if (s < 5) return;
  ctx.strokeStyle = sky.night > 0.5 ? '#5a6a7a' : '#e8edf2';
  ctx.lineWidth = clamp(s * 0.045, 1.2, 6);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - s); ctx.stroke();
  const hubY = base.y - s;
  ctx.lineWidth = clamp(s * 0.03, 1, 4);
  for (let i = 0; i < 3; i++) {
    const a = time * 1.7 + t.phase + i * Math.PI * 2 / 3;
    ctx.beginPath();
    ctx.moveTo(base.x, hubY);
    ctx.lineTo(base.x + Math.cos(a) * s * 0.52, hubY + Math.sin(a) * s * 0.52);
    ctx.stroke();
  }
  ctx.fillStyle = '#f2f5f8';
  ctx.beginPath(); ctx.arc(base.x, hubY, clamp(s * 0.05, 1.5, 6), 0, Math.PI * 2); ctx.fill();
}

function drawBoat(ctx, sky, b, base) {
  const s = clamp(base.scale * 30 * b.s, 1.5, 90);
  if (s < 3) return;
  ctx.fillStyle = b.tone > 0.5 ? '#e8e2d2' : '#b8433a';
  ctx.beginPath();
  ctx.moveTo(base.x - s * 0.55, base.y); ctx.lineTo(base.x + s * 0.55, base.y);
  ctx.lineTo(base.x + s * 0.36, base.y + s * 0.2); ctx.lineTo(base.x - s * 0.36, base.y + s * 0.2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(250,250,246,0.95)';
  ctx.beginPath();
  ctx.moveTo(base.x, base.y - s * 0.95); ctx.lineTo(base.x, base.y - s * 0.05);
  ctx.lineTo(base.x + s * 0.42, base.y - s * 0.05); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  if (sky.night > 0.5) {
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(base.x, base.y - s * 0.12, 2.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLighthouse(ctx, sky, base, time) {
  const s = clamp(base.scale * 58, 3, 220);
  if (s < 7) return;
  const wdt = s * 0.24;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#c73e2e' : '#f2eee2';
    const y0 = base.y - (i * s) / 5, y1 = base.y - ((i + 1) * s) / 5;
    const w0 = wdt * (1 - i * 0.09), w1 = wdt * (1 - (i + 1) * 0.09);
    ctx.beginPath();
    ctx.moveTo(base.x - w0 / 2, y0); ctx.lineTo(base.x + w0 / 2, y0);
    ctx.lineTo(base.x + w1 / 2, y1); ctx.lineTo(base.x - w1 / 2, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#22303e';
  ctx.fillRect(base.x - wdt * 0.34, base.y - s - s * 0.13, wdt * 0.68, s * 0.13);
  // Rotating beam, strongest at night.
  const beamA = time * 0.7;
  const beamLen = s * 5.2;
  const grad = ctx.createLinearGradient(base.x, base.y - s, base.x + Math.cos(beamA) * beamLen, base.y - s + Math.sin(beamA) * beamLen * 0.22);
  grad.addColorStop(0, `rgba(255,240,180,${sky.night > 0.4 ? 0.55 : 0.2})`);
  grad.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y - s - 2);
  ctx.lineTo(base.x + Math.cos(beamA) * beamLen, base.y - s + Math.sin(beamA) * beamLen * 0.22 - s * 0.3);
  ctx.lineTo(base.x + Math.cos(beamA) * beamLen, base.y - s + Math.sin(beamA) * beamLen * 0.22 + s * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffeeb0';
  ctx.save(); ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(base.x, base.y - s - s * 0.06, clamp(s * 0.07, 2, 9), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawClouds(ctx, cam, sky, clouds, time) {
  const items = [];
  for (const c of clouds) {
    // Wrap clouds around the pilot so the sky never empties.
    let x = c.x, z = c.z;
    const span = 10400;
    x = cam.x + (((x - cam.x) % span) + span * 1.5) % span - span / 2;
    z = cam.z + (((z - cam.z) % span) + span * 1.5) % span - span / 2;
    const p = project(cam, x + time * 6, c.y, z);
    if (p && p.depth > 240 && p.depth < 9000) items.push({ c, p });
  }
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const { c, p } of items) {
    const s = clamp(p.scale * c.s, 6, 420);
    const base = sky.night > 0.6 ? 'rgba(38,52,84,' : sky.rain ? 'rgba(86,98,110,' : 'rgba(255,255,255,';
    const alpha = clamp(0.98 - p.depth / 8000, 0.2, 0.76); // soft puffs, never solid plates
    ctx.fillStyle = base + alpha + ')';
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.55, 0.1, 0.36], [0.55, 0.08, 0.4], [-0.25, -0.2, 0.34], [0.3, -0.16, 0.3]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.5, r * s, r * s * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (sky.night < 0.4 && !sky.rain) {
      ctx.fillStyle = `rgba(255,244,214,${alpha * 0.5})`;
      ctx.beginPath(); ctx.ellipse(p.x - s * 0.12, p.y - s * 0.16, s * 0.34, s * 0.15, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/** Falling cargo crates with parachutes, and rain streaks in storm skies. */
export function drawCratesAndRain(ctx, cam, sky, crates, time) {
  for (const crate of crates) {
    const p = project(cam, crate.x, crate.y, crate.z);
    if (!p) continue;
    const s = clamp(p.scale * 9, 2, 60);
    ctx.fillStyle = '#e86a2a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 1.5, s * 1.25, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,30,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(p.x - s * 1.2, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
    ctx.moveTo(p.x + s * 1.2, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(p.x - s * 0.55, p.y, s * 1.1, s * 0.9);
    ctx.strokeStyle = '#5d3c1a'; ctx.strokeRect(p.x - s * 0.55, p.y, s * 1.1, s * 0.9);
  }
  if (sky.rain) {
    ctx.strokeStyle = 'rgba(200,225,245,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 170; i++) {
      const x = (hash2(i, 31) * cam.w + time * 260) % cam.w;
      const y = (hash2(i, 47) * cam.h + time * 880) % cam.h;
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 22);
    }
    ctx.stroke();
  }
}

/** Chase-view placement: aircraft large, low-centre, ring/runway ahead of it. */
export function drawChaseAircraft(ctx, cam, plane, time) {
  const scale = clamp(cam.h / 720, 0.6, 1.5);
  drawAircraft(ctx, plane, cam.w / 2, cam.h * 0.7, scale, time);
}

export { stripLocal };
