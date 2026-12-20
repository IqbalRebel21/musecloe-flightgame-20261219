// Renderer: perspective-projected heightfield mesh + painter-sorted scenery,
// gradient sky with sun/moon/aurora, glowing rings, big shaded aircraft.
import { STRIPS } from './data.js';
import { groundHeight, fbm, noise2, SCENERY, rng } from './world.js';
import { drawAircraft, shade } from './aircraft.js';

// ---------------------------------------------------------------- colour
const rgbCache = new Map();
export function rgb(hex) {
  let c = rgbCache.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, c);
  }
  return c;
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const scale = (c, f) => [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)];

// ---------------------------------------------------------------- camera
export function makeCam(W, H, cam) {
  const f = [Math.sin(cam.hdg), Math.cos(cam.hdg)];
  const r = [Math.cos(cam.hdg), -Math.sin(cam.hdg)];
  const focal = H * 1.18;
  const cosP = Math.cos(cam.pitch || 0), sinP = Math.sin(cam.pitch || 0);
  const roll = cam.roll || 0, cosR = Math.cos(roll), sinR = Math.sin(roll);
  const cx = W / 2, cy = H * 0.52;
  function project(x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const camX = dx * r[0] + dy * r[1];
    const camY = dx * f[0] + dy * f[1];
    const depth = camY * cosP + dz * sinP;
    if (depth < 8) return null;
    const up = dz * cosP - camY * sinP;
    let sx = focal * camX / depth, sy = -focal * up / depth;
    const rx = sx * cosR - sy * sinR, ry = sx * sinR + sy * cosR;
    return { x: cx + rx, y: cy + ry, depth, scale: focal / depth };
  }
  return { project, f, r, focal, cx, cy };
}

// ---------------------------------------------------------------- sky
const starR = rng(777);
const STARS = Array.from({ length: 260 }, () => [starR(), starR() * 0.62, 0.5 + starR() * 1.6, starR() * 6.28]);
const cloudR = rng(4242);
const CLOUDS = Array.from({ length: 20 }, () => ({
  x: cloudR(), y: 0.03 + cloudR() * 0.26, s: 0.55 + cloudR() * 1.1, layer: cloudR(),
  puffs: Array.from({ length: 8 }, () => [(cloudR() - 0.5) * 2.0, (cloudR() - 0.5) * 0.30, 0.30 + cloudR() * 0.42]),
}));

export function drawSky(ctx, W, H, sky, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  g.addColorStop(0, sky.top); g.addColorStop(0.55, sky.mid); g.addColorStop(1, sky.hor);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  if (sky.stars > 0) {
    for (const [sx, sy, sr, ph] of STARS) {
      const tw = 0.55 + 0.45 * Math.sin(time * 2 + ph);
      ctx.globalAlpha = Math.min(1, sky.stars * tw * (1.15 - sy));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(sx * W, sy * H, sr, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (sky.aurora || sky.lamps) {
    // Full aurora on aurora nights; a faint veil on lantern nights so the
    // upper sky is never a flat black void.
    const veil = sky.aurora ? 1 : 0.30;
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const x = i / 40 * W;
        const y = H * (0.10 + band * 0.07) + Math.sin(i * 0.35 + time * 0.25 + band * 1.7) * H * 0.045
                + Math.sin(i * 0.09 - time * 0.1) * H * 0.03;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      for (let i = 40; i >= 0; i--) {
        const x = i / 40 * W;
        const y = H * (0.10 + band * 0.07) + Math.sin(i * 0.35 + time * 0.25 + band * 1.7) * H * 0.045
                + Math.sin(i * 0.09 - time * 0.1) * H * 0.03 + H * (0.13 - band * 0.02);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const ag = ctx.createLinearGradient(0, H * 0.05, 0, H * 0.38);
      const cols = [[`rgba(80,255,170,${0.34 * veil})`, 'rgba(80,255,170,0)'],
                    [`rgba(120,220,255,${0.22 * veil})`, 'rgba(120,220,255,0)'],
                    [`rgba(190,120,255,${0.18 * veil})`, 'rgba(190,120,255,0)']][band];
      ag.addColorStop(0, cols[0]); ag.addColorStop(1, cols[1]);
      ctx.fillStyle = ag; ctx.fill();
    }
  }

  // Sun / moon with glow (parallaxed slightly by heading)
  const sunX = sky.sun[0] * W, sunY = sky.sun[1] * H;
  const glowR = H * (0.34 + sky.glow * 0.55);
  const sg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, glowR);
  const sc = rgb(sky.sunC);
  sg.addColorStop(0, css(sc, 0.85 * sky.glow + 0.15));
  sg.addColorStop(0.25, css(sc, 0.38 * sky.glow));
  sg.addColorStop(1, css(sc, 0));
  ctx.fillStyle = sg; ctx.fillRect(sunX - glowR, sunY - glowR, glowR * 2, glowR * 2);
  const discR = H * (sky.moon ? 0.038 : 0.045);
  ctx.beginPath(); ctx.arc(sunX, sunY, discR, 0, 6.29);
  ctx.fillStyle = sky.sunC; ctx.fill();
  if (sky.moon) {
    ctx.fillStyle = 'rgba(160,175,200,0.5)';
    for (const [ox, oy, orr] of [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.16], [0.1, -0.45, 0.12]]) {
      ctx.beginPath(); ctx.arc(sunX + ox * discR, sunY + oy * discR, orr * discR, 0, 6.29); ctx.fill();
    }
  }

  // Distant ridge silhouettes (atmospheric layers at the horizon)
  const horizonY = H * 0.52 + Math.tan(cam.pitch || 0) * H * 1.18;
  for (let layer = 0; layer < 2; layer++) {
    const base = horizonY + layer * H * 0.012;
    const amp = H * (0.085 - layer * 0.032);
    const off = cam.hdg * (2.2 - layer) + layer * 9;
    ctx.beginPath(); ctx.moveTo(-4, base + 4);
    for (let i = 0; i <= 48; i++) {
      const x = i / 48 * (W + 8) - 4;
      const n = fbm(i * 0.16 + off, layer * 7.3);
      ctx.lineTo(x, base - Math.max(0, n - 0.34) * amp * 2.1);
    }
    ctx.lineTo(W + 4, base + 4); ctx.closePath();
    const fogC = rgb(sky.fog);
    ctx.fillStyle = css(mix(fogC, rgb(sky.top), 0.28 + layer * 0.22), 0.55 + layer * 0.3);
    ctx.fill();
  }

  // Clouds: layered puffs with shaded bellies, parallax by heading.
  const sorted = [...CLOUDS].sort((a, b) => a.layer - b.layer);
  for (const c of sorted) {
    const drift = time * (2 + c.layer * 5);
    let x = ((c.x * (W + 700) - cam.hdg * W * (0.25 + c.layer * 0.5) + drift) % (W + 700) + W + 700) % (W + 700) - 350;
    const y = c.y * H + Math.sin(time * 0.05 + c.x * 9) * 4;
    const s = c.s * H * 0.075 * (0.5 + c.layer * 0.75);
    if (y > horizonY - s * 0.2) continue;
    // Moonlit tops on lamp nights so clouds read against the dark sky.
    const cloudC = sky.lamps ? mix(rgb(sky.cloud), rgb('#9fc2e8'), 0.55) : rgb(sky.cloud);
    const shC = sky.lamps ? mix(rgb(sky.cloudSh), rgb('#33507a'), 0.5) : rgb(sky.cloudSh);
    for (const [px, py, pr] of c.puffs) {
      const ex = x + px * s, ey = y + py * s, er = pr * s;
      ctx.save(); ctx.translate(ex, ey); ctx.scale(1.7, 0.62);
      const ca = sky.lamps ? 0.62 : 1;
      const cg = ctx.createRadialGradient(0, -er * 0.35, er * 0.08, 0, 0, er);
      cg.addColorStop(0, css(cloudC, 0.82 * ca));
      cg.addColorStop(0.62, css(mix(cloudC, shC, 0.45), 0.55 * ca));
      cg.addColorStop(1, css(shC, 0));
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(0, 0, er, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- terrain
const FIELD_COLS = ['#7fae3f', '#a8c256', '#d9b84a', '#5d9440', '#c98f3d', '#8fbf5a', '#e3cf7a'].map(rgb);
const GRASS_LO = rgb('#3e8f4f'), GRASS_HI = rgb('#7a9a4a'), FOREST = rgb('#256b3a');
const SAND = rgb('#ecd9a8'), ROCK = rgb('#7a6a5e'), SNOW = rgb('#f4f8fc');
const BASALT = rgb('#3d3238'), LAVA = rgb('#ff6a26');

function terrainColor(x, y, h, slope, sky, depth, time) {
  let c;
  if (h < 0.6) {
    // Sea: depth tint, reef turquoise, sun glitter sparkle, shore foam.
    const sea = rgb(sky.sea), hi = rgb(sky.seaHi);
    const reefD = Math.hypot(x - 2600, y + 3600);
    let t = Math.min(1, Math.max(0, (h + 26) / 26)) * 0.55;
    c = mix(scale(sea, 0.72), sea, t);
    if (reefD < 1100 && h > -16) c = mix(c, rgb('#2fd4c4'), 0.55 * (1 - reefD / 1100));
    const sparkle = noise2(x / 26 + time * 1.6, y / 26 - time * 1.1);
    if (sparkle > 0.84) c = mix(c, hi, Math.min(0.5, (sparkle - 0.84) * 3.0));
    const wave = noise2(x / 90 - time * 0.7, y / 90 + time * 0.5);
    c = mix(c, hi, wave * 0.10);
    if (h > -1.6) c = mix(c, rgb('#ffffff'), 0.16 + 0.13 * Math.sin(time * 1.8 + x * 0.02 + y * 0.017)); // foam
    c = scale(c, 0.55 + sky.amb * 0.55);
  } else {
    const n = fbm(x / 480, y / 480);
    if (h < 3.2) c = mix(SAND, GRASS_LO, Math.min(1, Math.max(0, (h - 0.8) / 2.4)) * 0.75);
    else if (h > 430 || (sky.frost && h > 280)) c = mix(ROCK, SNOW, Math.min(1, (h - (sky.frost ? 280 : 430)) / 130));
    else if (slope > 0.85) c = mix(ROCK, GRASS_HI, 0.25);
    else {
      // Patchwork fields on gentle lowland, forest patches, meadow gradient.
      const fieldMask = fbm(x / 1500 + 51, y / 1500 + 23);
      if (h < 95 && slope < 0.32 && fieldMask > 0.52) {
        const cell = Math.floor(x / 190) * 73 + Math.floor(y / 190) * 149;
        c = mix(FIELD_COLS[Math.abs(cell) % FIELD_COLS.length], GRASS_LO, 0.72);
        const inCell = noise2(x / 60, y / 60);
        c = scale(c, 0.965 + inCell * 0.07);
      } else if (n > 0.56 && h < 400) {
        c = mix(FOREST, GRASS_LO, (n - 0.56) * 1.4);
      } else {
        c = mix(GRASS_LO, GRASS_HI, Math.min(1, h / 300) * 0.8 + n * 0.25);
      }
    }
    // Volcano: basalt cone, glowing lava near crater rim.
    const vd = Math.hypot(x + 4600, y - 6100);
    if (vd < 1500 && h > 240) {
      c = mix(c, BASALT, Math.min(1, (h - 240) / 260));
      if (vd < 330) c = mix(c, LAVA, Math.min(1, (330 - vd) / 240) * (0.75 + 0.25 * Math.sin(time * 2.4 + vd * 0.05)));
    }
    if (sky.frost && h > 60) c = mix(c, SNOW, Math.min(0.6, (h - 60) / 320));
    c = scale(c, 0.965 + noise2(x / 48, y / 48) * 0.07); // gentle variation, no blocky steps
    // Slope shading (fake sun from the west) + ambient.
    c = scale(c, (0.78 + Math.min(0.4, slope * 0.35)) * (0.45 + sky.land * 0.62));
    if (sky.lamps) c = mix(c, rgb('#1a2c44'), 0.25);
  }
  // Atmospheric fog.
  const fogT = 1 - Math.exp(-depth / 4600);
  return css(mix(c, rgb(sky.fog), fogT * 0.88));
}

export function drawTerrain(ctx, W, H, camObj, cam, sky, time) {
  const ROWS = 140, COLS = 160;
  const depths = [];
  for (let i = 0; i <= ROWS; i++) depths.push(26 * Math.pow(1.0467, i)); // 26 .. ~15500, fine foreground rows
  // Grid of projected points + heights.
  const grid = [];
  for (let i = 0; i <= ROWS; i++) {
    const d = depths[i], row = [];
    const latMax = d * 1.32;
    for (let j = 0; j <= COLS; j++) {
      const lat = -latMax + (2 * latMax * j) / COLS;
      const wx = cam.x + camObj.f[0] * d + camObj.r[0] * lat;
      const wy = cam.y + camObj.f[1] * d + camObj.r[1] * lat;
      const h = groundHeight(wx, wy);
      row.push({ wx, wy, h, p: camObj.project(wx, wy, Math.max(h, 0)) });
    }
    grid.push(row);
  }
  for (let i = ROWS - 1; i >= 0; i--) {
    for (let j = 0; j < COLS; j++) {
      const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j + 1], e = grid[i + 1][j];
      if (!a.p || !b.p || !c.p || !e.p) continue;
      if (c.p.y < -80 && e.p.y < -80) continue;
      const hAvg = (a.h + b.h + c.h + e.h) / 4;
      const slope = Math.abs(c.h - a.h) / Math.max(30, depths[i + 1] - depths[i]);
      ctx.fillStyle = terrainColor((a.wx + c.wx) / 2, (a.wy + c.wy) / 2, hAvg, slope, sky, depths[i], time);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
      // Hairline overlap kill: stroke same colour thin.
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- runways
export function drawRunways(ctx, camObj, sky, time, planeAlt) {
  for (const s of STRIPS) {
    const hd = s.hdg * Math.PI / 180;
    const f = [Math.sin(hd), Math.cos(hd)], r = [Math.cos(hd), -Math.sin(hd)];
    const half = s.len / 2, wHalf = 23;
    const corner = (along, side) => camObj.project(
      s.x + f[0] * along + r[0] * side, s.y + f[1] * along + r[1] * side, s.elev + 0.6);
    const c1 = corner(-half, -wHalf), c2 = corner(-half, wHalf), c3 = corner(half, wHalf), c4 = corner(half, -wHalf);
    if (!c1 || !c2 || !c3 || !c4) continue;
    if (c1.depth > 9000) continue;
    const quad = (pts, fill) => {
      ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };
    // Apron shoulder then asphalt.
    const a1 = corner(-half - 26, -wHalf - 16), a2 = corner(-half - 26, wHalf + 16);
    const a3 = corner(half + 26, wHalf + 16), a4 = corner(half + 26, -wHalf - 16);
    if (a1 && a2 && a3 && a4) quad([a1, a2, a3, a4], sky.lamps ? '#3a4a3a' : '#8a9a6a');
    quad([c1, c2, c3, c4], sky.lamps ? '#232b36' : '#3c434c');
    // Threshold piano keys both ends + centreline dashes.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const endSign of [-1, 1]) {
      for (let k = -3; k <= 3; k++) {
        const p1 = corner(endSign * (half - 8), k * 6 - 1.6), p2 = corner(endSign * (half - 8), k * 6 + 1.6);
        const p3 = corner(endSign * (half - 52), k * 6 + 1.6), p4 = corner(endSign * (half - 52), k * 6 - 1.6);
        if (p1 && p2 && p3 && p4) quad([p1, p2, p3, p4], 'rgba(255,255,255,0.92)');
      }
    }
    for (let d = -half + 90; d < half - 70; d += 64) {
      const p1 = corner(d, -1.4), p2 = corner(d, 1.4), p3 = corner(d + 34, 1.4), p4 = corner(d + 34, -1.4);
      if (p1 && p2 && p3 && p4) quad([p1, p2, p3, p4], 'rgba(255,244,200,0.95)');
    }
    // Edge lights + PAPI (2 white / 2 red on a good glide). Radius is
    // per-light and capped, so a close threshold never balloons into blobs.
    for (let d = -half; d <= half; d += 90) {
      for (const side of [-wHalf - 4, wHalf + 4]) {
        const p = corner(d, side);
        if (!p) continue;
        const lightR = Math.min(5.5, Math.max(1.1, p.scale * 1.6));
        ctx.beginPath(); ctx.arc(p.x, p.y, lightR, 0, 6.29);
        ctx.fillStyle = sky.lamps || sky.amb < 0.9 ? '#ffe9a8' : '#fff6d8'; ctx.fill();
        if (sky.lamps) {
          ctx.beginPath(); ctx.arc(p.x, p.y, lightR * 3.2, 0, 6.29);
          ctx.fillStyle = 'rgba(255,220,140,0.16)'; ctx.fill();
        }
      }
    }
    for (let k = 0; k < 4; k++) {
      const p = corner(-half + 120, -wHalf - 18 - k * 9);
      if (!p) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.min(5, Math.max(1.6, p.scale * 2.2)), 0, 6.29);
      ctx.fillStyle = k < 2 ? '#ffffff' : '#ff3b30'; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.min(11, Math.max(3, p.scale * 5)), 0, 6.29);
      ctx.fillStyle = k < 2 ? 'rgba(255,255,255,0.20)' : 'rgba(255,60,50,0.20)'; ctx.fill();
    }
  }
}

// Winding coast roads with centre dashes.
export function drawRoads(ctx, camObj, sky) {
  const roads = [
    [[980, 620], [650, 350], [420, 180], [140, 30], [-60, -260], [-340, -720], [-620, -1250], [-780, -1900]],
    [[5750, 4150], [5480, 3880], [5250, 3620], [4980, 3300], [4700, 2900]],
    [[-3950, 4750], [-4200, 5200], [-4450, 5650]],
  ];
  for (const road of roads) {
    const pts = road.map(([x, y]) => camObj.project(x, y, Math.max(0, groundHeight(x, y)) + 1.2));
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (!a || !b || a.depth > 6500) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = sky.lamps ? 'rgba(38,44,56,0.95)' : 'rgba(74,78,86,0.92)';
      ctx.lineWidth = Math.max(1.2, 11 * a.scale); ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = sky.lamps ? 'rgba(255,220,150,0.85)' : 'rgba(255,244,200,0.9)';
      ctx.lineWidth = Math.max(0.7, 1.6 * a.scale);
      ctx.setLineDash([Math.max(3, 14 * a.scale), Math.max(3, 12 * a.scale)]);
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
}

// ---------------------------------------------------------------- scenery
function drawBuilding(ctx, o, p, sky, time) {
  const s = p.scale;
  const w = o.w * s, h = o.h * s, dep = o.d * s * 0.55;
  if (h < 2) return;
  const x = p.x, y = p.y;
  const base = rgb(o.c);
  const fogT = 1 - Math.exp(-p.depth / 4600);
  const fogged = (c) => css(mix(c, rgb(sky.fog), fogT * 0.85));
  const amb = 0.42 + sky.amb * 0.62;
  // side face
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2 + dep, y - dep * 0.42);
  ctx.lineTo(x + w / 2 + dep, y - h - dep * 0.42); ctx.lineTo(x + w / 2, y - h);
  ctx.closePath(); ctx.fillStyle = fogged(scale(base, amb * 0.62)); ctx.fill();
  // front face
  const fg = ctx.createLinearGradient(x, y - h, x, y);
  fg.addColorStop(0, fogged(scale(base, amb * 1.06)));
  fg.addColorStop(1, fogged(scale(base, amb * 0.78)));
  ctx.fillStyle = fg; ctx.fillRect(x - w / 2, y - h, w, h);
  // roof
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h); ctx.lineTo(x - w / 2 + dep, y - h - dep * 0.42);
  ctx.lineTo(x + w / 2 + dep, y - h - dep * 0.42); ctx.lineTo(x + w / 2, y - h);
  ctx.closePath(); ctx.fillStyle = fogged(scale(mix(base, rgb('#6d4c3a'), 0.45), amb * 0.92)); ctx.fill();
  ctx.strokeStyle = 'rgba(15,22,36,0.25)'; ctx.lineWidth = 1;
  ctx.strokeRect(x - w / 2, y - h, w, h);
  // windows
  if (w > 9 && h > 12) {
    const cols = Math.min(6, Math.max(2, (w / 15) | 0));
    const rows = Math.min(13, Math.max(2, (h / 17) | 0));
    const ww = w / cols, wh = h / rows;
    let seed = o.seed;
    const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) | 0; return ((seed >>> 9) & 1023) / 1023; };
    for (let ry = 0; ry < rows; ry++) {
      for (let cx2 = 0; cx2 < cols; cx2++) {
        const v = rnd();
        const wx = x - w / 2 + cx2 * ww + ww * 0.24, wy = y - h + ry * wh + wh * 0.22;
        if (sky.lamps) {
          ctx.fillStyle = v < 0.8 ? (v < 0.28 ? '#ffe9a8' : '#ffc46b') : 'rgba(30,44,66,0.9)';
        } else {
          ctx.fillStyle = v < 0.3 ? 'rgba(190,226,248,0.75)' : 'rgba(52,74,98,0.62)';
        }
        ctx.fillRect(wx, wy, ww * 0.52, wh * 0.56);
      }
    }
  } else if (sky.lamps && h > 3) {
    // distant lit specks
    ctx.fillStyle = 'rgba(255,205,110,0.9)';
    ctx.fillRect(x - w * 0.3, y - h * 0.7, Math.max(1.4, w * 0.2), Math.max(1.4, h * 0.16));
    ctx.fillRect(x + w * 0.12, y - h * 0.42, Math.max(1.4, w * 0.2), Math.max(1.4, h * 0.16));
  }
  if (sky.lamps && o.h > 95) { // rooftop beacon
    if (Math.sin(time * 2.6 + o.seed) > 0.2) {
      ctx.beginPath(); ctx.arc(x + dep * 0.5, y - h - dep * 0.42, 2.2, 0, 6.29);
      ctx.fillStyle = '#ff5040'; ctx.fill();
    }
  }
}

function drawTree(ctx, o, p, sky) {
  const s = p.scale, h = Math.min(o.h * s, 92);
  if (h < 2.5) return;
  const fogT = 1 - Math.exp(-p.depth / 4600);
  const amb = 0.45 + sky.land * 0.6;
  if (o.t === 'palm') {
    ctx.strokeStyle = css(mix(scale(rgb('#8a6a4a'), amb), rgb(sky.fog), fogT * 0.8));
    ctx.lineWidth = Math.max(1, h * 0.05);
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + h * 0.06, p.y - h * 0.6, p.x + h * 0.16, p.y - h);
    ctx.stroke();
    const tx = p.x + h * 0.16, ty = p.y - h;
    ctx.strokeStyle = css(mix(scale(rgb('#2e9e57'), amb), rgb(sky.fog), fogT * 0.8));
    ctx.lineWidth = Math.max(1, h * 0.045);
    for (let i = 0; i < 7; i++) {
      const a = -0.25 - i * 0.42;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * h * 0.34, ty + Math.sin(a) * h * 0.30 - h * 0.08,
                           tx + Math.cos(a) * h * 0.52, ty + Math.sin(a) * h * 0.42 + h * 0.14);
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = css(mix(scale(rgb('#6d4c33'), amb), rgb(sky.fog), fogT * 0.8));
  ctx.fillRect(p.x - h * 0.03, p.y - h * 0.34, h * 0.06, h * 0.34);
  const greens = ['#1f6b38', '#2c8a46', '#3da653'];
  for (let i = 0; i < 3; i++) {
    const cy = p.y - h * (0.42 + i * 0.24), r = h * (0.29 - i * 0.065);
    const c = mix(scale(rgb(greens[i]), amb * (0.85 + o.tone * 0.35)), rgb(sky.fog), fogT * 0.8);
    const g = ctx.createRadialGradient(p.x - r * 0.35, cy - r * 0.4, r * 0.15, p.x, cy, r);
    g.addColorStop(0, css(scale(c, 1.3))); g.addColorStop(1, css(c));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x + (i % 2 ? r * 0.18 : -r * 0.12), cy, r, 0, 6.29); ctx.fill();
  }
}

export function drawScenery(ctx, W, H, camObj, cam, sky, time) {
  const items = [];
  for (const o of SCENERY) {
    const dx = o.x - cam.x, dy = o.y - cam.y;
    const depth = dx * camObj.f[0] + dy * camObj.f[1];
    if (depth < 25 || depth > 6800) continue;
    const lat = dx * camObj.r[0] + dy * camObj.r[1];
    if (Math.abs(lat) > depth * 1.35 + 200) continue;
    items.push([depth, o]);
  }
  items.sort((a, b) => b[0] - a[0]);
  for (const [, o] of items) {
    let z = o.z;
    if (o.t === 'balloon') z += Math.sin(time * 0.3 + o.phase) * 14;
    const p = camObj.project(o.x, o.y, z);
    if (!p || p.x < -160 || p.x > W + 160 || p.y < -200 || p.y > H + 80) continue;
    const s = p.scale, amb = 0.45 + sky.amb * 0.6;
    if (o.t === 'bld' || o.t === 'house') {
      if (o.t === 'house') {
        drawBuilding(ctx, { ...o, d: o.w * 0.8 }, p, sky, time);
        const w = o.w * s, h = o.h * s;
        if (h > 4) {
          ctx.beginPath();
          ctx.moveTo(p.x - w * 0.58, p.y - h); ctx.lineTo(p.x, p.y - h * 1.55);
          ctx.lineTo(p.x + w * 0.58, p.y - h); ctx.closePath();
          ctx.fillStyle = shade(o.roof, amb); ctx.fill();
        }
      } else drawBuilding(ctx, o, p, sky, time);
    } else if (o.t === 'tree' || o.t === 'palm') { if (p.depth > 165) drawTree(ctx, o, p, sky); }
    else if (o.t === 'turbine') {
      const h = o.h * s; if (h < 3) continue;
      ctx.strokeStyle = shade('#e8eef2', amb); ctx.lineWidth = Math.max(1, h * 0.035);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h); ctx.stroke();
      const hubY = p.y - h, bl = h * 0.42, rot = time * 1.7 + o.phase;
      ctx.lineWidth = Math.max(1, h * 0.028);
      for (let i = 0; i < 3; i++) {
        const a = rot + i * 2.094;
        ctx.beginPath(); ctx.moveTo(p.x, hubY);
        ctx.lineTo(p.x + Math.cos(a) * bl, hubY + Math.sin(a) * bl); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(p.x, hubY, Math.max(1.2, h * 0.04), 0, 6.29);
      ctx.fillStyle = shade('#ffffff', amb); ctx.fill();
    } else if (o.t === 'boat') {
      const w = 34 * s; if (w < 2) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.06, w * 0.85, w * 0.10, 0, 0, 6.29); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.5, p.y); ctx.lineTo(p.x + w * 0.5, p.y);
      ctx.lineTo(p.x + w * 0.34, p.y + w * 0.16); ctx.lineTo(p.x - w * 0.34, p.y + w * 0.16);
      ctx.closePath(); ctx.fillStyle = shade('#7a4a32', amb); ctx.fill();
      ctx.strokeStyle = shade('#5a4632', amb); ctx.lineWidth = Math.max(1, w * 0.03);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - w * 0.95); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - w * 0.95); ctx.lineTo(p.x, p.y - w * 0.08); ctx.lineTo(p.x + w * 0.44, p.y - w * 0.08);
      ctx.closePath(); ctx.fillStyle = shade(o.c, amb); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - w * 0.88); ctx.lineTo(p.x, p.y - w * 0.10); ctx.lineTo(p.x - w * 0.34, p.y - w * 0.10);
      ctx.closePath(); ctx.fillStyle = shade('#ffffff', amb * 0.92); ctx.fill();
    } else if (o.t === 'lamp') {
      const h = o.h * s; if (h < 2) continue;
      ctx.strokeStyle = 'rgba(30,38,50,0.8)'; ctx.lineWidth = Math.max(1, h * 0.05);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h); ctx.stroke();
      const lit = sky.lamps || sky.amb < 0.85;
      ctx.beginPath(); ctx.arc(p.x, p.y - h, Math.max(1.4, h * 0.09), 0, 6.29);
      ctx.fillStyle = lit ? '#ffd98a' : '#e8eef2'; ctx.fill();
      if (lit) {
        const gr = Math.max(6, h * 0.55);
        const g = ctx.createRadialGradient(p.x, p.y - h, 0, p.x, p.y - h, gr);
        g.addColorStop(0, 'rgba(255,205,110,0.5)'); g.addColorStop(1, 'rgba(255,205,110,0)');
        ctx.fillStyle = g; ctx.fillRect(p.x - gr, p.y - h - gr, gr * 2, gr * 2);
      }
    } else if (o.t === 'balloon') {
      const r = 30 * s; if (r < 3) continue;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(p.x + i * r * 0.34, p.y, r * 0.36, r, 0, 0, 6.29);
        ctx.fillStyle = shade(i % 2 ? '#ffffff' : o.c, amb); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(40,30,20,0.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x - r * 0.4, p.y + r * 0.85); ctx.lineTo(p.x - r * 0.22, p.y + r * 1.35);
      ctx.moveTo(p.x + r * 0.4, p.y + r * 0.85); ctx.lineTo(p.x + r * 0.22, p.y + r * 1.35); ctx.stroke();
      ctx.fillStyle = shade('#8a5a34', amb);
      ctx.fillRect(p.x - r * 0.24, p.y + r * 1.35, r * 0.48, r * 0.4);
    } else if (o.t === 'rock') {
      const w = o.h * 2.2 * s; if (w < 2) continue;
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x - w * 0.18, p.y - o.h * s);
      ctx.lineTo(p.x + w * 0.22, p.y - o.h * s * 0.8); ctx.lineTo(p.x + w / 2, p.y);
      ctx.closePath(); ctx.fillStyle = shade('#6d625a', amb); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, w * 0.62, Math.max(1, w * 0.07), 0, 0, 6.29); ctx.fill();
    }
  }
}

// Lighthouse + rotating beam, volcano smoke, harbor bridge.
export function drawLandmarks(ctx, W, H, camObj, sky, time) {
  const amb = 0.45 + sky.amb * 0.6;
  // Lighthouse at (1900,-1500)
  const lp = camObj.project(1900, -1500, groundHeight(1900, -1500));
  if (lp && lp.depth < 7000) {
    const h = 78 * lp.scale, w = 17 * lp.scale;
    if (h > 4) {
      for (let i = 0; i < 5; i++) {
        const y0 = lp.y - h * i / 5, y1 = lp.y - h * (i + 1) / 5;
        const w0 = w * (1 - i * 0.09), w1 = w * (1 - (i + 1) * 0.09);
        ctx.beginPath();
        ctx.moveTo(lp.x - w0 / 2, y0); ctx.lineTo(lp.x + w0 / 2, y0);
        ctx.lineTo(lp.x + w1 / 2, y1); ctx.lineTo(lp.x - w1 / 2, y1);
        ctx.closePath();
        ctx.fillStyle = shade(i % 2 ? '#ffffff' : '#d8402e', amb); ctx.fill();
      }
      const topY = lp.y - h;
      ctx.fillStyle = shade('#26303e', amb);
      ctx.fillRect(lp.x - w * 0.34, topY - h * 0.13, w * 0.68, h * 0.13);
      ctx.beginPath();
      ctx.moveTo(lp.x - w * 0.44, topY - h * 0.13); ctx.lineTo(lp.x, topY - h * 0.30);
      ctx.lineTo(lp.x + w * 0.44, topY - h * 0.13); ctx.closePath(); ctx.fill();
      const lampOn = sky.lamps || sky.amb < 0.92;
      ctx.beginPath(); ctx.arc(lp.x, topY - h * 0.065, Math.max(1.6, w * 0.17), 0, 6.29);
      ctx.fillStyle = lampOn ? '#ffeeb0' : '#cfe4f2'; ctx.fill();
      if (lampOn) {
        const a = time * 0.55;
        for (const dir of [0, Math.PI]) {
          const bx = lp.x + Math.cos(a + dir) * H * 0.85;
          const by = topY + Math.sin(a + dir) * H * 0.10;
          const g = ctx.createLinearGradient(lp.x, topY, bx, by);
          g.addColorStop(0, 'rgba(255,240,180,0.42)'); g.addColorStop(1, 'rgba(255,240,180,0)');
          ctx.beginPath();
          ctx.moveTo(lp.x, topY - h * 0.065);
          ctx.lineTo(bx, by - H * 0.055); ctx.lineTo(bx, by + H * 0.055);
          ctx.closePath(); ctx.fillStyle = g; ctx.fill();
        }
      }
    }
  }
  // Volcano smoke plume
  const craterZ = groundHeight(-4600, 6100) + 60;
  const vp = camObj.project(-4600, 6100, craterZ);
  if (vp && vp.depth < 11000) {
    for (let i = 0; i < 16; i++) {
      const ph = (time * 0.045 + i / 16) % 1;
      const px = vp.x + ph * 190 * vp.scale * 2.2 + Math.sin(i * 2.4 + time * 0.4) * 8;
      const py = vp.y - ph * 330 * vp.scale * 2.2;
      const r = (16 + ph * 95) * vp.scale * 2.2;
      if (r < 2) continue;
      ctx.beginPath(); ctx.arc(px, py, r, 0, 6.29);
      ctx.fillStyle = sky.lamps ? `rgba(90,100,125,${0.30 * (1 - ph)})` : `rgba(240,242,245,${0.42 * (1 - ph)})`;
      ctx.fill();
    }
    if (sky.lamps || sky.amb < 0.85) {
      const g = ctx.createRadialGradient(vp.x, vp.y, 0, vp.x, vp.y, 130 * vp.scale * 2.2);
      g.addColorStop(0, 'rgba(255,110,40,0.55)'); g.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(vp.x - 300 * vp.scale, vp.y - 300 * vp.scale, 600 * vp.scale, 600 * vp.scale);
    }
  }
  // Harbor bridge: deck + towers + cables between (1150,650)-(1850,1150)
  const b1 = camObj.project(1150, 650, 26), b2 = camObj.project(1850, 1150, 26);
  if (b1 && b2 && b1.depth < 7000 && b2.depth < 7000) {
    // Deck: dark underlay + pale top so it reads as a solid span, not a scratch.
    ctx.lineCap = 'round';
    ctx.strokeStyle = shade('#46566a', amb);
    ctx.lineWidth = Math.max(4.5, 15 * b1.scale);
    ctx.beginPath(); ctx.moveTo(b1.x, b1.y + 2); ctx.lineTo(b2.x, b2.y + 2); ctx.stroke();
    ctx.strokeStyle = shade('#e6edf4', amb);
    ctx.lineWidth = Math.max(3, 10 * b1.scale);
    ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
    for (const t of [0.28, 0.72]) {
      const tx = 1150 + 700 * t, ty = 650 + 500 * t;
      const tp = camObj.project(tx, ty, 10), tt = camObj.project(tx, ty, 152);
      if (!tp || !tt) continue;
      // Twin-leg tower with crossbeam.
      const leg = Math.max(2.4, 7 * tp.scale);
      ctx.strokeStyle = shade('#c9d4e0', amb);
      ctx.lineWidth = Math.max(3, 9 * tp.scale);
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(tp.x + sgn * leg, tp.y); ctx.lineTo(tt.x + sgn * leg * 0.7, tt.y); ctx.stroke();
      }
      ctx.lineWidth = Math.max(2.2, 6 * tp.scale);
      ctx.beginPath();
      ctx.moveTo(tt.x - leg, tt.y + (tp.y - tt.y) * 0.28);
      ctx.lineTo(tt.x + leg, tt.y + (tp.y - tt.y) * 0.28); ctx.stroke();
      // Main cables (thick, slate for contrast) + vertical suspenders.
      ctx.lineWidth = Math.max(1.9, 4 * tp.scale);
      ctx.strokeStyle = sky.lamps ? 'rgba(255,220,150,0.8)' : 'rgba(70,88,110,0.85)';
      for (const t2 of [0.02, 0.16, 0.42, 0.58, 0.86, 0.98]) {
        const dp = camObj.project(1150 + 700 * t2, 650 + 500 * t2, 26);
        if (dp) { ctx.beginPath(); ctx.moveTo(tt.x, tt.y); ctx.lineTo(dp.x, dp.y); ctx.stroke(); }
      }
      ctx.lineWidth = Math.max(1.2, 2.4 * tp.scale);
      ctx.strokeStyle = sky.lamps ? 'rgba(255,220,150,0.55)' : 'rgba(70,88,110,0.6)';
      for (let i = 1; i < 12; i++) {
        const t2 = i / 12;
        const dp = camObj.project(1150 + 700 * t2, 650 + 500 * t2, 26);
        if (dp && Math.abs(t2 - t) > 0.05) {
          ctx.beginPath(); ctx.moveTo(dp.x, dp.y); ctx.lineTo(dp.x, dp.y - Math.max(4, 26 * tp.scale)); ctx.stroke();
        }
      }
      ctx.strokeStyle = shade('#d8dee6', amb);
    }
    if (sky.lamps) {
      ctx.fillStyle = '#ffd98a';
      for (let i = 0; i <= 12; i++) {
        const dp = camObj.project(1150 + 700 * i / 12, 650 + 500 * i / 12, 32);
        if (dp) { ctx.beginPath(); ctx.arc(dp.x, dp.y, Math.max(1.2, 2.4 * dp.scale), 0, 6.29); ctx.fill(); }
      }
    }
  }
}

// ---------------------------------------------------------------- rings & goals
export function drawRings(ctx, camObj, rings, nextIdx, sky, time) {
  rings.forEach((ring, idx) => {
    if (ring.done || idx > nextIdx + 1) return;
    const isNext = idx === nextIdx;
    const R = ring.r || 58;
    const hd = ring.hdg || 0;
    const rgt = [Math.cos(hd), -Math.sin(hd)];
    const pts = [];
    let ok = true;
    for (let i = 0; i <= 30; i++) {
      const a = i / 30 * Math.PI * 2;
      const p = camObj.project(
        ring.x + rgt[0] * Math.cos(a) * R,
        ring.y + rgt[1] * Math.cos(a) * R,
        ring.z + Math.sin(a) * R);
      if (!p) { ok = false; break; }
      pts.push(p);
    }
    if (!ok) return;
    const centre = camObj.project(ring.x, ring.y, ring.z);
    if (!centre || centre.depth > 6500) return;
    const pulse = 1 + Math.sin(time * 3.2) * 0.05;
    // Light beam to the ground for the next ring.
    if (isNext) {
      const gnd = camObj.project(ring.x, ring.y, Math.max(0, groundHeight(ring.x, ring.y)));
      if (gnd) {
        const bw = Math.max(3, R * 0.55 * centre.scale * pulse);
        const g = ctx.createLinearGradient(0, centre.y, 0, gnd.y);
        g.addColorStop(0, 'rgba(255,210,80,0.34)'); g.addColorStop(1, 'rgba(255,210,80,0)');
        ctx.beginPath();
        ctx.moveTo(centre.x - bw, centre.y); ctx.lineTo(centre.x + bw, centre.y);
        ctx.lineTo(gnd.x + bw * 0.6, gnd.y); ctx.lineTo(gnd.x - bw * 0.6, gnd.y);
        ctx.closePath(); ctx.fillStyle = g; ctx.fill();
      }
    }
    const col = isNext ? '255,205,60' : '90,220,255';
    const width = Math.max(2.2, R * 0.16 * centre.scale);
    for (const [wMul, alpha] of [[3.4, 0.16], [1.9, 0.35], [1, 0.98]]) {
      ctx.beginPath();
      pts.forEach((p, i) => {
        const px = centre.x + (p.x - centre.x) * (isNext ? pulse : 1);
        const py = centre.y + (p.y - centre.y) * (isNext ? pulse : 1);
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      });
      ctx.closePath();
      ctx.strokeStyle = `rgba(${col},${alpha * (isNext ? 1 : 0.75)})`;
      ctx.lineWidth = width * wMul; ctx.stroke();
    }
    // Sparkle markers around next ring.
    if (isNext) {
      ctx.fillStyle = 'rgba(255,240,190,0.95)';
      for (let i = 0; i < 8; i++) {
        const a = time * 1.4 + i * 0.785;
        const p = pts[Math.floor(((a % 6.283) / 6.283) * 30)];
        if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, width * 0.5), 0, 6.29); ctx.fill(); }
      }
    }
  });
}

// Drop pads / photo targets: glowing ground markers.
export function drawPads(ctx, camObj, pads, nextIdx, time) {
  pads.forEach((pad, idx) => {
    if (pad.done || idx > nextIdx + 2) return;
    const isNext = idx === nextIdx;
    const gz = Math.max(0, groundHeight(pad.x, pad.y));
    const c = camObj.project(pad.x, pad.y, gz + 1);
    if (!c || c.depth > 6500) return;
    const R = (pad.r || 90);
    ctx.beginPath();
    for (let i = 0; i <= 26; i++) {
      const a = i / 26 * Math.PI * 2;
      const p = camObj.project(pad.x + Math.cos(a) * R, pad.y + Math.sin(a) * R, gz + 1.5);
      if (!p) return;
      i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = isNext ? 'rgba(255,205,60,0.20)' : 'rgba(90,220,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = isNext ? 'rgba(255,215,90,0.95)' : 'rgba(90,220,255,0.7)';
    ctx.lineWidth = Math.max(1.6, 3.4 * c.scale); ctx.stroke();
    // Beacon column.
    const top = camObj.project(pad.x, pad.y, gz + 190);
    if (top && isNext) {
      const g = ctx.createLinearGradient(0, top.y, 0, c.y);
      g.addColorStop(0, 'rgba(255,215,90,0)'); g.addColorStop(1, 'rgba(255,215,90,0.4)');
      ctx.fillStyle = g;
      const bw = Math.max(2.5, R * 0.3 * c.scale);
      ctx.fillRect(c.x - bw, top.y, bw * 2, c.y - top.y);
    }
  });
}

// ---------------------------------------------------------------- plane in world
export function drawPlaneChase(ctx, W, H, camObj, state, sky, time) {
  const p = state.plane;
  // Ground shadow.
  const gz = Math.max(0, groundHeight(p.x, p.y));
  const sp = camObj.project(p.x, p.y, gz + 1);
  const agl = Math.max(0, p.z - gz);
  if (sp && agl < 700) {
    const sw = 15 * sp.scale * (1 + agl / 260);
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, sw, sw * 0.30, 0, 0, 6.29);
    ctx.fillStyle = `rgba(8,16,28,${Math.max(0.06, 0.42 - agl / 1600)})`;
    ctx.fill();
  }
  // Contrail: projected world trail.
  if (state.trail && state.trail.length > 2) {
    for (let i = 1; i < state.trail.length; i++) {
      const a = camObj.project(state.trail[i - 1].x, state.trail[i - 1].y, state.trail[i - 1].z);
      const b = camObj.project(state.trail[i].x, state.trail[i].y, state.trail[i].z);
      if (!a || !b) continue;
      const t = i / state.trail.length;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = `rgba(255,255,255,${0.30 * t})`;
      ctx.lineWidth = 1 + (1 - t) * 9;
      ctx.lineCap = 'round'; ctx.stroke();
    }
  }
  // The aircraft, large, offset so the target ring owns the other side.
  const len = Math.min(W * 0.34, H * 0.52);
  const px = W * (state.planeScreenX ?? 0.40);
  const py = H * 0.56 + Math.sin(time * 1.7) * 3;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate((p.bank || 0) * 0.85 - 0.04);
  // Wingtip vortices streaming back.
  if (p.speed > p.ac.stall * 1.15) {
    for (const [ox, oy] of [[-len * 0.20, len * 0.40], [-len * 0.47, -len * 0.30]]) {
      const g = ctx.createLinearGradient(ox, oy, ox - len * 0.85, oy + len * 0.10);
      g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath(); ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(ox - len * 0.45, oy + len * 0.05, ox - len * 0.88, oy + len * 0.12);
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.6, len * 0.008); ctx.stroke();
    }
  }
  drawAircraft(ctx, p.ac, len, {
    time, throttle: p.throttle, gear: p.gear,
    dark: 0.52 + sky.amb * 0.55,
    rim: sky.lamps ? 'rgba(160,200,255,0.8)' : 'rgba(255,242,205,0.9)',
    canopyHi: sky.lamps ? '#bfe0ff' : '#ffe9c4',
    canopyMid: sky.lamps ? '#2a4a7a' : (sky.id === 'golden' || sky.id === 'dawn' ? '#6fa8c9' : '#5aa7d6'),
  });
  ctx.restore();
  return { x: px, y: py, len };
}

// Birds + rain overlays.
export function drawAtmosphere(ctx, W, H, sky, time, cam) {
  if (!sky.lamps && !sky.rain) {
    ctx.strokeStyle = 'rgba(20,34,52,0.75)';
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let flock = 0; flock < 2; flock++) {
      const bx = ((time * (14 + flock * 7) + flock * 520) % (W + 300)) - 150;
      const by = H * (0.20 + flock * 0.13) + Math.sin(time * 0.7 + flock * 2) * 12;
      for (let i = 0; i < 7; i++) {
        const ox = (i % 4) * 26 - Math.floor(i / 4) * 14, oy = Math.abs(i - 3) * 7;
        const flap = Math.sin(time * 9 + i * 1.3) * 5;
        ctx.beginPath();
        ctx.moveTo(bx + ox - 8, by + oy - flap);
        ctx.quadraticCurveTo(bx + ox, by + oy + 3, bx + ox + 8, by + oy - flap);
        ctx.stroke();
      }
    }
  }
  if (sky.rain) {
    ctx.strokeStyle = 'rgba(210,232,245,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const R = rng(99);
    for (let i = 0; i < 170; i++) {
      const x = (R() * W + time * 260) % W;
      const y = (R() * H + time * 780) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 22);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(70,90,105,0.14)';
    ctx.fillRect(0, 0, W, H);
  }
}
