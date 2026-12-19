// aircraft.js — the flight model and the aeroplane you see. Arcade-honest physics:
// throttle vs drag, lift vs stall, banked turns, gear/flap drag, fuel burn, hull
// damage, ground roll, take-off and graded landings. Plus the chase-view aircraft
// painter (prop, float, jet and biplane silhouettes from the data table).
import { onStrip, terrainHeight } from './world.js';

export function createPlane(aircraft, start) {
  const s = start || {};
  return {
    aircraft,
    x: s.x ?? 0, y: s.y ?? 320, z: s.z ?? -1400,
    heading: s.heading ?? 0, pitch: s.pitch ?? 0.02, roll: s.roll ?? 0,
    speed: s.speed ?? aircraft.cruise * 0.85,
    throttle: s.throttle ?? 0.72,
    fuel: aircraft.fuel, hull: aircraft.hull,
    gear: s.gear ?? false, flaps: false,
    onGround: s.onGround ?? false, verticalSpeed: 0,
    stalled: false, propAngle: 0, smoke: 0,
  };
}

/**
 * One physics step. input = {pitch, roll, throttleDelta} in [-1,1].
 * Returns an event string for take-off, touchdown quality, splash or crash.
 */
export function stepPlane(plane, input, dt, weather) {
  const a = plane.aircraft;
  const gust = weather ? weather.gust : 0;
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (plane.fuel <= 0) plane.throttle = 0;

  // Attitude: pitch and bank answer at every speed, slower when slow (heavy controls).
  const authority = clamp(plane.speed / a.cruise, 0.35, 1.25);
  const targetRoll = input.roll * 1.05;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.2 * authority);
  plane.pitch = clamp(plane.pitch + input.pitch * dt * 0.85 * authority, -0.62, 0.58);
  if (!input.pitch) plane.pitch += (0.015 - plane.pitch) * Math.min(1, dt * 0.7);

  // Banked turn: heading rate follows roll and speed, the way a real wing turns you.
  if (!plane.onGround) {
    plane.heading += Math.sin(plane.roll) * a.turn * authority * dt * (a.cruise / Math.max(30, plane.speed)) * 1.55;
  } else {
    plane.heading += input.roll * dt * 0.55 * clamp(plane.speed / 18, 0, 1); // nosewheel steering
  }

  // Speed: thrust against drag (gear, flaps, rain, climbing all cost speed).
  // Drag is sized per aircraft so full throttle settles just past cruise speed.
  const dragC = a.accel / Math.pow(a.cruise * 1.12, 2)
    * (1 + (plane.gear ? 0.45 : 0) + (plane.flaps ? 0.6 : 0) + (weather && weather.rain ? 0.18 : 0));
  const thrust = plane.throttle * a.accel * (plane.fuel > 0 ? 1 : 0);
  const gravityAlong = -Math.sin(plane.pitch) * 9.8;
  plane.speed += (thrust - dragC * plane.speed * plane.speed + gravityAlong) * dt;
  plane.speed = clamp(plane.speed, 0, a.cruise * 1.65);
  plane.fuel = Math.max(0, plane.fuel - plane.throttle * a.burn * dt * 0.32); // ~10 min endurance, jet ~4
  plane.propAngle += dt * (6 + plane.throttle * 55);

  // Stall: below stall speed (flaps lower it) the nose drops and lift fades.
  const stallSpeed = a.stall * (plane.flaps ? 0.78 : 1);
  plane.stalled = !plane.onGround && plane.speed < stallSpeed;
  if (plane.stalled) plane.pitch = Math.max(-0.5, plane.pitch - dt * 0.55);

  const ground = Math.max(terrainHeight(plane.x, plane.z), 0);
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);

  if (plane.onGround) {
    plane.x += fx * plane.speed * dt;
    plane.z += fz * plane.speed * dt;
    const strip = onStrip(plane.x, plane.z);
    plane.y = (strip ? strip.elev : Math.max(ground, 0)) + 2.2;
    plane.pitch *= 0.9; plane.roll *= 0.85;
    if (input.brake) plane.speed = Math.max(0, plane.speed - 16 * dt);
    if (plane.speed > stallSpeed * 1.12 && input.pitch > 0.15) {
      plane.onGround = false;
      plane.pitch = 0.16;
      return 'takeoff';
    }
    if (plane.speed > 26 && !strip && ground > 3) { damage(plane, 6 * dt); } // rough-field battering
    plane.verticalSpeed = 0;
    return null;
  }

  // Airborne: climb from pitch and excess speed, sink when stalled or slow.
  const lift = clamp((plane.speed - stallSpeed * 0.72) / (a.cruise * 0.5), 0, 1.35);
  let vy = Math.sin(plane.pitch) * plane.speed * lift - (plane.stalled ? 11 : 0);
  vy += Math.sin(plane.x * 0.01 + plane.z * 0.013) * gust * 2.4; // storm turbulence
  plane.verticalSpeed = vy;
  plane.x += fx * Math.cos(plane.pitch) * plane.speed * dt;
  plane.z += fz * Math.cos(plane.pitch) * plane.speed * dt;
  plane.y += vy * dt;
  plane.y = Math.min(plane.y, 2400);

  // Touchdown / crash resolution against strip, sea and terrain.
  const strip = onStrip(plane.x, plane.z);
  const surface = strip ? strip.elev : ground;
  if (plane.y <= surface + 2.2) {
    const aligned = strip ? Math.abs(angleDiff(plane.heading, strip.heading)) < 0.42
      || Math.abs(angleDiff(plane.heading, strip.heading + Math.PI)) < 0.42 : false;
    const gentle = vy > -4.2 && Math.abs(plane.roll) < 0.34;
    if (strip && plane.gear && aligned && gentle && plane.speed < a.cruise * 1.05) {
      plane.onGround = true;
      plane.y = strip.elev + 2.2;
      plane.fuel = a.fuel; plane.hull = Math.min(a.hull, plane.hull + 45);
      return vy > -1.6 ? 'landing:greased' : vy > -3 ? 'landing:firm' : 'landing:hard';
    }
    if (!strip && ground <= 0.5 && a.kind === 'float' && gentle && plane.speed < a.cruise) {
      plane.onGround = true; plane.y = 2.2;
      return 'landing:firm'; // seaplane settles on the water
    }
    if (!strip && ground > 3 && plane.gear && gentle && plane.speed < stallSpeed * 1.25) {
      plane.onGround = true; plane.y = ground + 2.2;
      damage(plane, 14);
      return 'landing:hard'; // rough-field arrival, bent but alive
    }
    damage(plane, 999);
    return ground <= 0.5 ? 'crash:sea' : 'crash:terrain';
  }
  if (plane.hull <= 0) return 'crash:hull';
  return null;
}

export function damage(plane, amount) {
  plane.hull = Math.max(0, plane.hull - amount);
  plane.smoke = plane.hull < plane.aircraft.hull * 0.45 ? 1 : 0;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Paint the player's aircraft large in chase view: fuselage, tapered wings with
 * livery stripes, tail, canopy glint, spinning prop disc or jet exhaust, floats
 * or second wing per type, gear legs, nav lights and damage smoke.
 */
export function drawAircraft(ctx, plane, cx, cy, scale, time) {
  const a = plane.aircraft;
  const w = 330 * scale * a.span;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.92);
  // Soft shadow ellipse under the airframe sells height above the terrain.
  ctx.fillStyle = 'rgba(8,18,28,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 74 * scale, w * 0.42, 15 * scale, 0, 0, Math.PI * 2); ctx.fill();

  const wingY = 6 * scale, wingH = 34 * scale;
  const drawWing = (y, ww, hh, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-ww / 2, y + hh * 0.42);
    ctx.quadraticCurveTo(-ww * 0.28, y - hh * 0.55, -34 * scale, y - hh * 0.3);
    ctx.lineTo(34 * scale, y - hh * 0.3);
    ctx.quadraticCurveTo(ww * 0.28, y - hh * 0.55, ww / 2, y + hh * 0.42);
    ctx.quadraticCurveTo(ww * 0.3, y + hh * 0.72, 30 * scale, y + hh * 0.55);
    ctx.lineTo(-30 * scale, y + hh * 0.55);
    ctx.quadraticCurveTo(-ww * 0.3, y + hh * 0.72, -ww / 2, y + hh * 0.42);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,16,24,0.55)'; ctx.lineWidth = 2.4 * scale; ctx.stroke();
  };
  if (a.kind === 'biplane') { drawWing(wingY - 30 * scale, w * 0.94, wingH * 0.8, a.wing); }
  drawWing(wingY, w, wingH, a.wing);
  // Livery stripes + roundels on the main wing.
  ctx.fillStyle = a.accent;
  ctx.fillRect(-w * 0.44, wingY + 2 * scale, w * 0.13, 9 * scale);
  ctx.fillRect(w * 0.31, wingY + 2 * scale, w * 0.13, 9 * scale);
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.arc(sx * w * 0.385, wingY + 7 * scale, 11 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#f4f1e6'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx * w * 0.385, wingY + 7 * scale, 6.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = a.accent; ctx.fill();
  }
  // Nav lights: red port, green starboard, blinking strobe.
  ctx.fillStyle = '#ff3b30'; glowDot(ctx, -w / 2 + 3, wingY + 12 * scale, 4.5 * scale);
  ctx.fillStyle = '#2ee66b'; glowDot(ctx, w / 2 - 3, wingY + 12 * scale, 4.5 * scale);
  if (Math.sin(time * 5) > 0.72) { ctx.fillStyle = '#ffffff'; glowDot(ctx, 0, -58 * scale, 5 * scale); }

  // Fuselage: tapered body from tail (near camera) to nose (far, up-screen).
  const grad = ctx.createLinearGradient(-30 * scale, 0, 30 * scale, 0);
  grad.addColorStop(0, shade(a.body, -34)); grad.addColorStop(0.5, a.body); grad.addColorStop(1, shade(a.body, -22));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-17 * scale, 58 * scale);
  ctx.quadraticCurveTo(-30 * scale, 8 * scale, -21 * scale, -44 * scale);
  ctx.quadraticCurveTo(-13 * scale, -78 * scale, 0, -86 * scale);
  ctx.quadraticCurveTo(13 * scale, -78 * scale, 21 * scale, -44 * scale);
  ctx.quadraticCurveTo(30 * scale, 8 * scale, 17 * scale, 58 * scale);
  ctx.quadraticCurveTo(0, 68 * scale, -17 * scale, 58 * scale);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,16,24,0.5)'; ctx.lineWidth = 2.2 * scale; ctx.stroke();
  // Cheatline stripe along the spine.
  ctx.fillStyle = a.accent;
  ctx.beginPath();
  ctx.moveTo(-6 * scale, 60 * scale); ctx.lineTo(-4 * scale, -70 * scale);
  ctx.lineTo(4 * scale, -70 * scale); ctx.lineTo(6 * scale, 60 * scale); ctx.closePath(); ctx.fill();

  // Canopy with sky glint.
  const canopy = ctx.createLinearGradient(0, -66 * scale, 0, -18 * scale);
  canopy.addColorStop(0, '#bfe6ff'); canopy.addColorStop(0.55, '#3d7ea8'); canopy.addColorStop(1, '#17384f');
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(0, -40 * scale, 14.5 * scale, 27 * scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(8,14,20,0.65)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-5 * scale, -52 * scale, 4 * scale, 11 * scale, -0.25, 0, Math.PI * 2); ctx.fill();

  // Tailplane + fin at the near end.
  drawWing(52 * scale, w * 0.42, 17 * scale, a.wing);
  ctx.fillStyle = a.accent;
  ctx.beginPath();
  ctx.moveTo(-4 * scale, 62 * scale); ctx.lineTo(0, 16 * scale); ctx.lineTo(5 * scale, 62 * scale);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f1e6';
  ctx.font = `700 ${13 * scale}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(a.id.slice(0, 2).toUpperCase(), 0, 56 * scale);

  // Prop disc / jet exhaust / floats / gear.
  if (a.kind === 'jet') {
    const flame = (26 + plane.throttle * 66) * scale * (0.9 + Math.sin(time * 31) * 0.12);
    const fg = ctx.createLinearGradient(0, 58 * scale, 0, 58 * scale + flame);
    fg.addColorStop(0, 'rgba(255,240,200,0.95)'); fg.addColorStop(0.4, 'rgba(255,150,50,0.75)');
    fg.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-9 * scale, 58 * scale); ctx.lineTo(0, 58 * scale + flame); ctx.lineTo(9 * scale, 58 * scale);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.save();
    ctx.translate(0, -84 * scale);
    ctx.fillStyle = 'rgba(20,26,34,0.20)';
    ctx.beginPath(); ctx.ellipse(0, 0, 52 * scale, 10 * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(plane.propAngle) * 0.5);
    ctx.fillStyle = 'rgba(24,30,38,0.85)';
    ctx.beginPath(); ctx.ellipse(0, 0, 54 * scale, 5.5 * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = a.accent;
    ctx.beginPath(); ctx.arc(0, 0, 7 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (a.kind === 'float') {
    ctx.fillStyle = shade(a.accent, 8);
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(sx * 34 * scale, 34 * scale, 9 * scale, 44 * scale, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(10,16,24,0.5)'; ctx.stroke();
    }
  }
  if (plane.gear) {
    ctx.strokeStyle = '#1c242e'; ctx.lineWidth = 4.5 * scale;
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sx * 26 * scale, 22 * scale); ctx.lineTo(sx * 38 * scale, 48 * scale); ctx.stroke();
      ctx.fillStyle = '#141a21';
      ctx.beginPath(); ctx.ellipse(sx * 39 * scale, 53 * scale, 7 * scale, 10 * scale, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (plane.smoke) {
    for (let i = 0; i < 7; i++) {
      const t = (time * 1.4 + i / 7) % 1;
      ctx.fillStyle = `rgba(40,42,46,${0.4 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(Math.sin(i * 7 + time) * 9 * scale, (30 + t * 120) * scale, (7 + t * 20) * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function glowDot(ctx, x, y, r) {
  ctx.save();
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Lighten/darken a #rrggbb or rgb() colour by an amount in [-80,80]. */
export function shade(color, amt) {
  let r, g, b;
  if (color.startsWith('#')) {
    const n = parseInt(color.slice(1), 16);
    r = n >> 16; g = (n >> 8) & 255; b = n & 255;
  } else {
    const m = color.match(/\d+/g) || [136, 136, 136];
    r = Number(m[0]); g = Number(m[1]); b = Number(m[2]);
  }
  return `rgb(${clamp(r + amt, 0, 255)},${clamp(g + amt, 0, 255)},${clamp(b + amt, 0, 255)})`;
}
