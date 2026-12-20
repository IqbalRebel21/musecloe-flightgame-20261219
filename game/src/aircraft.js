// Aircraft painter: one detailed vector airframe per kind, drawn large.
// Local space: nose +x, up -y, origin at centre of fuselage. `len` = length px.
// Caller applies bank/pitch rotation. view 'chase' adds the near wing big and
// low; view 'side' (hangar) is a clean profile with gear down.

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 255) * f));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) * f));
  const b = Math.min(255, Math.max(0, (n & 255) * f));
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
export { shade };

export function drawAircraft(ctx, ac, len, o = {}) {
  const t = o.time || 0;
  const throttle = o.throttle ?? 0.7;
  const gear = o.gear ?? false;
  const rim = o.rim || 'rgba(255,240,200,0.85)';
  const dark = o.dark ?? 1; // ambient multiplier for night
  const L = len, H = len * 0.30;
  const c1 = shade(ac.color, dark), cTop = shade(ac.color, Math.min(1.35, dark * 1.28));
  const cBot = shade(ac.color, dark * 0.52), c2 = shade(ac.color2, dark);
  ctx.save();
  ctx.lineJoin = 'round';

  const wing = (x0, y0, span, chord, sweep, fill, tipC) => {
    // Near wing coming toward viewer: root at fuselage, tip down-left.
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 - sweep - span * 0.30, y0 + span);
    ctx.lineTo(x0 - sweep - span * 0.30 - chord * 0.55, y0 + span * 0.97);
    ctx.lineTo(x0 - chord, y0 + H * 0.10);
    ctx.closePath();
    const g = ctx.createLinearGradient(x0, y0, x0 - span * 0.3, y0 + span);
    g.addColorStop(0, fill); g.addColorStop(1, shade(ac.color, dark * 0.62));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(10,18,30,0.35)'; ctx.lineWidth = Math.max(1, L * 0.004); ctx.stroke();
    // tip stripe + aileron line + roundel
    ctx.beginPath();
    ctx.moveTo(x0 - sweep - span * 0.27, y0 + span * 0.86);
    ctx.lineTo(x0 - sweep - span * 0.27 - chord * 0.62, y0 + span * 0.83);
    ctx.lineTo(x0 - sweep - span * 0.30 - chord * 0.55, y0 + span * 0.97);
    ctx.lineTo(x0 - sweep - span * 0.30, y0 + span);
    ctx.closePath(); ctx.fillStyle = tipC; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x0 - chord * 0.78, y0 + H * 0.08);
    ctx.lineTo(x0 - sweep - span * 0.30 - chord * 0.42, y0 + span * 0.94);
    ctx.strokeStyle = 'rgba(10,18,30,0.28)'; ctx.stroke();
    const rx = x0 - sweep - span * 0.20 - chord * 0.28, ry = y0 + span * 0.62;
    ctx.beginPath(); ctx.arc(rx, ry, span * 0.085, 0, 6.29);
    ctx.fillStyle = c2; ctx.fill();
    ctx.beginPath(); ctx.arc(rx, ry, span * 0.045, 0, 6.29);
    ctx.fillStyle = shade(ac.color, dark); ctx.fill();
  };

  // ---- far wing (behind fuselage, up-right sliver)
  if (ac.kind !== 'glider') {
    ctx.beginPath();
    ctx.moveTo(L * 0.06, -H * 0.16);
    ctx.lineTo(-L * 0.10, -H * 0.72);
    ctx.lineTo(-L * 0.20, -H * 0.70);
    ctx.lineTo(-L * 0.08, -H * 0.10);
    ctx.closePath();
    ctx.fillStyle = shade(ac.color, dark * 0.7); ctx.fill();
  }

  // ---- tail fin + rudder
  ctx.beginPath();
  ctx.moveTo(-L * 0.30, -H * 0.16);
  ctx.quadraticCurveTo(-L * 0.44, -H * 0.72, -L * 0.485, -H * 0.86);
  ctx.lineTo(-L * 0.385, -H * 0.88);
  ctx.quadraticCurveTo(-L * 0.345, -H * 0.48, -L * 0.26, -H * 0.20);
  ctx.closePath();
  const tg = ctx.createLinearGradient(0, -H, 0, 0);
  tg.addColorStop(0, c2); tg.addColorStop(0.55, shade(ac.color, dark * 0.95)); tg.addColorStop(1, shade(ac.color, dark * 0.7));
  ctx.fillStyle = tg; ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,30,0.3)'; ctx.lineWidth = Math.max(1, L * 0.004); ctx.stroke();
  // fin flash
  ctx.beginPath();
  ctx.moveTo(-L * 0.448, -H * 0.74); ctx.lineTo(-L * 0.398, -H * 0.76);
  ctx.lineTo(-L * 0.39, -H * 0.54); ctx.lineTo(-L * 0.425, -H * 0.52);
  ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();

  // ---- horizontal stabiliser
  ctx.beginPath();
  ctx.moveTo(-L * 0.36, H * 0.02);
  ctx.lineTo(-L * 0.52, H * 0.34); ctx.lineTo(-L * 0.58, H * 0.30);
  ctx.lineTo(-L * 0.46, -H * 0.06);
  ctx.closePath();
  ctx.fillStyle = shade(ac.color, dark * 0.78); ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,30,0.3)'; ctx.stroke();

  // ---- fuselage
  const body = new Path2D();
  body.moveTo(-L * 0.50, -H * 0.10);
  body.quadraticCurveTo(-L * 0.30, -H * 0.34, -L * 0.05, -H * 0.40);   // spine
  body.quadraticCurveTo(L * 0.22, -H * 0.44, L * 0.38, -H * 0.30);    // cowl top
  body.quadraticCurveTo(L * 0.50, -H * 0.16, L * 0.50, H * 0.02);     // nose
  body.quadraticCurveTo(L * 0.50, H * 0.26, L * 0.36, H * 0.34);      // chin
  body.quadraticCurveTo(L * 0.05, H * 0.48, -L * 0.22, H * 0.34);     // belly
  body.quadraticCurveTo(-L * 0.42, H * 0.22, -L * 0.50, H * 0.06);    // tail cone
  body.closePath();
  const bg = ctx.createLinearGradient(0, -H * 0.45, 0, H * 0.5);
  bg.addColorStop(0, cTop); bg.addColorStop(0.42, c1); bg.addColorStop(1, cBot);
  ctx.fillStyle = bg; ctx.fill(body);
  ctx.save(); ctx.clip(body);
  // cheatline stripe
  ctx.beginPath();
  ctx.moveTo(-L * 0.52, H * 0.10);
  ctx.quadraticCurveTo(0, H * 0.30, L * 0.52, H * 0.10);
  ctx.lineTo(L * 0.52, H * 0.30);
  ctx.quadraticCurveTo(0, H * 0.52, -L * 0.52, H * 0.30);
  ctx.closePath(); ctx.fillStyle = c2; ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
  // panel lines + rivet rows
  ctx.strokeStyle = 'rgba(10,18,30,0.22)'; ctx.lineWidth = Math.max(1, L * 0.0035);
  for (const px of [-0.34, -0.18, 0.30, 0.40]) {
    ctx.beginPath(); ctx.moveTo(L * px, -H * 0.42);
    ctx.quadraticCurveTo(L * (px + 0.02), 0, L * px, H * 0.42); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(10,18,30,0.25)';
  for (let i = 0; i < 14; i++) {
    ctx.beginPath(); ctx.arc(-L * 0.44 + i * L * 0.062, H * 0.02, Math.max(0.8, L * 0.004), 0, 6.29); ctx.fill();
  }
  // exhaust staining / intake
  if (ac.kind === 'jet') {
    ctx.beginPath(); ctx.ellipse(L * 0.17, H * 0.20, L * 0.058, H * 0.125, 0, 0, 6.29);
    ctx.fillStyle = 'rgba(8,12,20,0.85)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(L * 0.17, H * 0.20, L * 0.058, H * 0.125, 0, 0, 6.29);
    ctx.strokeStyle = shade(ac.color2, dark); ctx.lineWidth = L * 0.012; ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,18,30,0.4)'; ctx.lineWidth = Math.max(1, L * 0.0045); ctx.stroke(body);
  // rim light along spine
  ctx.beginPath();
  ctx.moveTo(-L * 0.48, -H * 0.12);
  ctx.quadraticCurveTo(-L * 0.28, -H * 0.36, -L * 0.04, -H * 0.42);
  ctx.quadraticCurveTo(L * 0.22, -H * 0.46, L * 0.40, -H * 0.30);
  ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1.2, L * 0.008); ctx.stroke();

  // roundel + registration on rear fuselage
  ctx.beginPath(); ctx.arc(-L * 0.27, -H * 0.02, H * 0.17, 0, 6.29);
  ctx.fillStyle = c2; ctx.fill();
  ctx.beginPath(); ctx.arc(-L * 0.27, -H * 0.02, H * 0.10, 0, 6.29);
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(-L * 0.27, -H * 0.02, H * 0.05, 0, 6.29);
  ctx.fillStyle = shade(ac.color, dark); ctx.fill();
  if (L > 180) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `700 ${Math.round(L * 0.045)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(ac.name.toUpperCase(), -L * 0.08, H * 0.02);
  }

  // ---- canopy (glossy, sky reflection)
  const can = new Path2D();
  const cx0 = ac.kind === 'jet' ? L * 0.10 : L * 0.02;
  can.moveTo(cx0 - L * 0.10, -H * 0.36);
  can.quadraticCurveTo(cx0 - L * 0.02, -H * 0.86, cx0 + L * 0.10, -H * 0.80);
  can.quadraticCurveTo(cx0 + L * 0.20, -H * 0.72, cx0 + L * 0.22, -H * 0.34);
  can.closePath();
  const cg = ctx.createLinearGradient(cx0, -H * 0.9, cx0 + L * 0.2, -H * 0.3);
  cg.addColorStop(0, o.canopyHi || '#dff4ff');
  cg.addColorStop(0.45, o.canopyMid || '#5aa7d6');
  cg.addColorStop(1, '#16324d');
  ctx.fillStyle = cg; ctx.fill(can);
  ctx.save(); ctx.clip(can);
  ctx.beginPath();
  ctx.moveTo(cx0 - L * 0.06, -H * 0.40);
  ctx.quadraticCurveTo(cx0 + L * 0.04, -H * 0.86, cx0 + L * 0.12, -H * 0.80);
  ctx.quadraticCurveTo(cx0 + L * 0.03, -H * 0.55, cx0 - L * 0.01, -H * 0.38);
  ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  // pilot silhouette
  ctx.beginPath(); ctx.arc(cx0 + L * 0.055, -H * 0.50, H * 0.095, 0, 6.29);
  ctx.fillStyle = 'rgba(20,26,38,0.65)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx0 + L * 0.05, -H * 0.34, L * 0.035, H * 0.10, 0, 0, 6.29);
  ctx.fillStyle = 'rgba(20,26,38,0.55)'; ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,18,30,0.55)'; ctx.lineWidth = Math.max(1, L * 0.005); ctx.stroke(can);
  // canopy frame bars
  ctx.beginPath();
  ctx.moveTo(cx0 + L * 0.055, -H * 0.84); ctx.lineTo(cx0 + L * 0.075, -H * 0.35);
  ctx.strokeStyle = shade(ac.color, dark * 0.8); ctx.lineWidth = Math.max(1, L * 0.01); ctx.stroke();

  // ---- near wing(s) by kind
  if (ac.kind === 'biplane') {
    wing(L * 0.10, -H * 0.30, H * 0.95, L * 0.20, L * 0.02, c1, c2);       // upper
    wing(L * 0.10, H * 0.26, H * 1.05, L * 0.20, L * 0.02, c1, c2);        // lower
    ctx.strokeStyle = 'rgba(40,26,14,0.8)'; ctx.lineWidth = Math.max(1, L * 0.008);
    for (const sx of [0.02, -0.06]) {
      ctx.beginPath(); ctx.moveTo(L * sx, -H * 0.28); ctx.lineTo(L * (sx - 0.10), H * 0.78); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L * sx, H * 0.30); ctx.lineTo(L * (sx - 0.10), -H * 0.02); ctx.stroke();
    }
  } else if (ac.kind === 'glider') {
    wing(L * 0.08, -H * 0.18, H * 2.15, L * 0.13, L * 0.10, '#ffffff', c2);
  } else if (ac.kind === 'jet') {
    wing(L * 0.04, H * 0.10, H * 1.25, L * 0.26, L * 0.20, c1, c2);
  } else if (ac.kind === 'twin') {
    wing(L * 0.08, -H * 0.22, H * 1.45, L * 0.22, L * 0.04, c1, c2);
    // near nacelle + prop
    const nx = L * 0.02, ny = H * 0.55;
    ctx.beginPath(); ctx.ellipse(nx, ny, L * 0.13, H * 0.20, 0.12, 0, 6.29);
    ctx.fillStyle = shade(ac.color, dark * 0.85); ctx.fill();
    ctx.strokeStyle = 'rgba(10,18,30,0.4)'; ctx.stroke();
    propDisc(ctx, nx + L * 0.125, ny - H * 0.02, H * 0.52, t, throttle, L);
  } else if (ac.kind === 'racer') {
    wing(L * 0.08, H * 0.14, H * 1.05, L * 0.17, L * 0.10, c1, c2);
  } else {
    wing(L * 0.09, H * 0.06, H * 1.30, L * 0.21, L * 0.03, c1, c2);
  }

  // ---- floats / gear
  if (ac.kind === 'float') {
    for (const [fx, fy, s] of [[L * 0.02, H * 0.92, 1], [-L * 0.05, H * 0.72, 0.8]]) {
      ctx.strokeStyle = 'rgba(20,30,44,0.85)'; ctx.lineWidth = Math.max(1.2, L * 0.012);
      ctx.beginPath(); ctx.moveTo(fx - L * 0.08, H * 0.34); ctx.lineTo(fx - L * 0.10, fy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx + L * 0.14, H * 0.34); ctx.lineTo(fx + L * 0.16, fy); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fx - L * 0.30 * s, fy);
      ctx.quadraticCurveTo(fx + L * 0.30 * s, fy - H * 0.05, fx + L * 0.36 * s, fy + H * 0.10);
      ctx.quadraticCurveTo(fx, fy + H * 0.24, fx - L * 0.30 * s, fy + H * 0.14);
      ctx.closePath();
      const fg = ctx.createLinearGradient(0, fy, 0, fy + H * 0.25);
      fg.addColorStop(0, c2); fg.addColorStop(1, shade(ac.color2, dark * 0.55));
      ctx.fillStyle = fg; ctx.fill();
      ctx.strokeStyle = 'rgba(10,18,30,0.4)'; ctx.lineWidth = Math.max(1, L * 0.004); ctx.stroke();
    }
  } else if (gear) {
    ctx.strokeStyle = 'rgba(20,30,44,0.9)'; ctx.lineWidth = Math.max(1.4, L * 0.014);
    ctx.beginPath(); ctx.moveTo(L * 0.10, H * 0.36); ctx.lineTo(L * 0.04, H * 0.86); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-L * 0.38, H * 0.16); ctx.lineTo(-L * 0.42, H * 0.52); ctx.stroke();
    for (const [wx, wy, wr] of [[L * 0.04, H * 0.94, H * 0.15], [-L * 0.42, H * 0.58, H * 0.08]]) {
      ctx.beginPath(); ctx.arc(wx, wy, wr, 0, 6.29); ctx.fillStyle = '#141a24'; ctx.fill();
      ctx.beginPath(); ctx.arc(wx, wy, wr * 0.45, 0, 6.29); ctx.fillStyle = '#c9d4dd'; ctx.fill();
    }
  }

  // ---- nose: prop disc or jet exhaust
  if (ac.kind === 'jet') {
    const ex = -L * 0.50, ey = -H * 0.02;
    if (throttle > 0.55) {
      const fl = L * (0.10 + throttle * 0.22) * (0.9 + 0.18 * Math.sin(t * 47));
      const fg = ctx.createLinearGradient(ex, 0, ex - fl, 0);
      fg.addColorStop(0, 'rgba(255,240,200,0.95)');
      fg.addColorStop(0.35, 'rgba(255,150,60,0.85)');
      fg.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.beginPath();
      ctx.moveTo(ex, ey - H * 0.13); ctx.lineTo(ex - fl, ey); ctx.lineTo(ex, ey + H * 0.13);
      ctx.closePath(); ctx.fillStyle = fg; ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(L * 0.50, -H * 0.06); ctx.lineTo(L * 0.60, H * 0.02); ctx.lineTo(L * 0.50, H * 0.10);
    ctx.closePath(); ctx.fillStyle = shade(ac.color2, dark); ctx.fill();
  } else if (ac.kind !== 'glider') {
    propDisc(ctx, L * 0.515, -H * 0.02, H * (ac.kind === 'racer' ? 0.78 : 0.92), t, throttle, L);
    // spinner
    ctx.beginPath();
    ctx.moveTo(L * 0.47, -H * 0.16);
    ctx.quadraticCurveTo(L * 0.58, -H * 0.02, L * 0.47, H * 0.14);
    ctx.closePath(); ctx.fillStyle = c2; ctx.fill();
    ctx.strokeStyle = 'rgba(10,18,30,0.35)'; ctx.stroke();
  }

  // nav lights
  const blink = (Math.sin(t * 4.2) > 0.55);
  ctx.beginPath(); ctx.arc(-L * 0.20, H * 1.28, Math.max(1.6, L * 0.012), 0, 6.29);
  ctx.fillStyle = 'rgba(255,60,60,0.95)'; ctx.fill();
  if (blink) {
    ctx.beginPath(); ctx.arc(-L * 0.48, -H * 1.02, Math.max(2, L * 0.016), 0, 6.29);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
  }
  ctx.restore();
}

function propDisc(ctx, x, y, r, t, throttle, L) {
  // Wide, soft blur ellipse: a translucent disc, never a hard thin line.
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.34, 1);
  const g = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
  g.addColorStop(0, 'rgba(40,48,64,0.04)');
  g.addColorStop(0.55, `rgba(40,48,64,${0.07 + throttle * 0.10})`);
  g.addColorStop(0.88, `rgba(30,38,54,${0.16 + throttle * 0.16})`);
  g.addColorStop(1, 'rgba(30,38,54,0)');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.29); ctx.fillStyle = g; ctx.fill();
  // faint blade ghosts, kept inside the disc and low-contrast
  ctx.rotate(t * (6 + throttle * 40));
  for (let i = 0; i < 3; i++) {
    ctx.rotate(2.094);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(r * 0.20, -r * 0.88); ctx.lineTo(-r * 0.20, -r * 0.88);
    ctx.closePath(); ctx.fillStyle = `rgba(24,30,42,${0.08 + throttle * 0.10})`; ctx.fill();
  }
  ctx.restore();
  // soft tip arc highlight
  ctx.save(); ctx.translate(x, y); ctx.scale(0.34, 1);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.97, -1.2, 0.6);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = Math.max(2, L * 0.012); ctx.stroke();
  ctx.restore();
}
