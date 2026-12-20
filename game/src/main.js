// SKYWARD ARCHIPELAGO — boot, flight model, missions, input, scene staging.
import { AIRCRAFT, SORTIES, SKIES, STRIPS, LANDMARKS, RANKS } from './data.js';
import { groundHeight, rng } from './world.js';
import { makeCam, drawSky, drawTerrain, drawRunways, drawRoads, drawScenery, drawLandmarks,
         drawRings, drawPads, drawPlaneChase, drawAtmosphere } from './render.js';
import { drawHUD, drawCockpit, drawHangar, drawDebrief, drawPause, drawTargetMarker } from './hud.js';
import { initAudio, updateAudio, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(1.6, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

const params = new URLSearchParams(location.search);
const scene = params.get('scene'); // chase | cockpit | night | hangar (staging)

const state = {
  mode: 'hangar', // hangar | fly | pause | debrief
  sel: { aircraft: 4, sortie: 10 },
  sky: SKIES[7],
  plane: null, mission: null, trail: [], popups: [], crates: [],
  camera: 'chase', time: 0, planeScreenX: 0.40, hangarAngle: 0.6,
};
let keys = {};
let mouseSteer = null;

function newPlane(ac, x, y, z, hdg, speed) {
  return {
    ac, x, y, z, hdg, speed, pitch: 0, bank: 0, vs: 0,
    throttle: speed > 0 ? 0.72 : 0, gear: speed === 0, flaps: false,
    fuel: 100, hull: ac.hull, stalled: false, onGround: speed === 0,
    smoke: 0,
  };
}

// ---------------------------------------------------------------- missions
function buildMission(sortie) {
  const R = rng(sortie.seed * 7919);
  const goals = [];
  const start = STRIPS[0];
  const ringAt = (cx, cy, cz, hdg) => ({ kind: 'ring', x: cx, y: cy, z: cz, r: 58, hdg, done: false });
  const padAt = (cx, cy) => ({ kind: 'drop', x: cx, y: cy, z: Math.max(0, groundHeight(cx, cy)), r: 110, done: false });
  const photoAt = (lm) => ({ kind: 'photo', x: lm.x, y: lm.y, z: Math.max(0, groundHeight(lm.x, lm.y)) + 120, r: 460, name: lm.name, done: false });

  if (sortie.type === 'rings') {
    let x = start.x, y = start.y, hdg = start.hdg * Math.PI / 180;
    for (let i = 0; i < sortie.goals; i++) {
      hdg += (R() - 0.5) * 1.15;
      const d = 1150 + R() * 750;
      x += Math.sin(hdg) * d; y += Math.cos(hdg) * d;
      x = Math.max(-5600, Math.min(6200, x)); y = Math.max(-3200, Math.min(7600, y));
      const gz = Math.max(0, groundHeight(x, y));
      goals.push(ringAt(x, y, gz + 190 + R() * 240, hdg));
    }
  } else if (sortie.type === 'drop') {
    const spots = [[650, 350], [5200, 3600], [-4200, 4700], [1800, 5200], [-1800, -2200], [3600, -2600]];
    for (let i = 0; i < sortie.goals; i++) {
      const [sx, sy] = spots[i % spots.length];
      goals.push(padAt(sx + (R() - 0.5) * 700, sy + (R() - 0.5) * 700));
    }
  } else if (sortie.type === 'photo') {
    const order = [...LANDMARKS].sort(() => R() - 0.5);
    for (let i = 0; i < sortie.goals; i++) goals.push(photoAt(order[i % order.length]));
  } else if (sortie.type === 'ferry' || sortie.type === 'landing') {
    const order = sortie.type === 'ferry' ? [1, 2, 0] : [0, 1, 2];
    for (let i = 0; i < sortie.goals; i++) {
      const s = STRIPS[order[i % 3]];
      goals.push({ kind: 'land', x: s.x, y: s.y, z: s.elev, r: 200, strip: s, name: s.name, done: false });
    }
  } else { // mixed
    let x = start.x, y = start.y, hdg = 0.6;
    for (let i = 0; i < sortie.goals; i++) {
      if (i % 3 === 0) {
        hdg += (R() - 0.5) * 1.0;
        x += Math.sin(hdg) * 1300; y += Math.cos(hdg) * 1300;
        x = Math.max(-5000, Math.min(6000, x)); y = Math.max(-2800, Math.min(7200, y));
        goals.push(ringAt(x, y, Math.max(0, groundHeight(x, y)) + 230 + R() * 200, hdg));
      } else if (i % 3 === 1) {
        goals.push(padAt(x + (R() - 0.5) * 900, y + (R() - 0.5) * 900));
      } else {
        goals.push(photoAt(LANDMARKS[(R() * LANDMARKS.length) | 0]));
      }
    }
  }
  return {
    sortie, goals, next: 0, score: 0, combo: 0, elapsed: 0, par: sortie.par,
    won: false, finished: false, rank: '', objectiveText: '',
  };
}

function objectiveText(m) {
  const g = m.goals[m.next];
  if (!g) return 'All goals complete — land anywhere safe!';
  return {
    ring: `Thread the gold ring (${m.next + 1}/${m.goals.length})`,
    drop: `Drop a crate on the lit pad — Space (${m.next + 1}/${m.goals.length})`,
    photo: `Photograph ${g.name} — low pass (${m.next + 1}/${m.goals.length})`,
    land: `Land at ${g.name} (${m.next + 1}/${m.goals.length})`,
  }[g.kind];
}

function popup(text, color = '#ffcf3f') {
  state.popups.push({ text, color, t0: state.time });
  if (state.popups.length > 3) state.popups.shift();
}

function startSortie() {
  const ac = AIRCRAFT[state.sel.aircraft];
  const sortie = SORTIES[state.sel.sortie];
  state.sky = SKIES[sortie.sky];
  state.mission = buildMission(sortie);
  state.mission.objectiveText = objectiveText(state.mission);
  const s = STRIPS[0];
  const hd = s.hdg * Math.PI / 180;
  if (ac.glider) {
    state.plane = newPlane(ac, s.x - Math.sin(hd) * 900, s.y - Math.cos(hd) * 900, s.elev + 430, hd, 86);
    state.plane.gear = false;
    popup('Tow released — ride the lift!', '#9fd8ff');
  } else {
    state.plane = newPlane(ac, s.x - Math.sin(hd) * (s.len / 2 - 90), s.y - Math.cos(hd) * (s.len / 2 - 90), s.elev + 3, hd, 0);
    popup('Shift = throttle · ↑ rotate', '#9fd8ff');
  }
  state.trail = []; state.crates = []; state.camera = 'chase';
  state.mode = 'fly';
  initAudio();
}

// ---------------------------------------------------------------- physics
function stripAt(x, y) {
  for (const s of STRIPS) {
    const hd = s.hdg * Math.PI / 180;
    const f = [Math.sin(hd), Math.cos(hd)], r = [Math.cos(hd), -Math.sin(hd)];
    const dx = x - s.x, dy = y - s.y;
    const along = dx * f[0] + dy * f[1], side = dx * r[0] + dy * r[1];
    if (Math.abs(along) < s.len / 2 + 30 && Math.abs(side) < 30) return s;
  }
  return null;
}

function completeGoal(points, label) {
  const m = state.mission, g = m.goals[m.next];
  if (!g) return;
  g.done = true; m.next++;
  m.combo++;
  const pts = points + (m.combo - 1) * 150;
  m.score += pts;
  popup(`${label}  +${pts}`);
  m.objectiveText = objectiveText(m);
  if (m.next >= m.goals.length) finishSortie(true);
}

function finishSortie(won) {
  const m = state.mission;
  if (m.finished) return;
  m.finished = true; m.won = won;
  if (won) {
    const timeBonus = Math.max(0, Math.round((m.par - m.elapsed) * 8));
    const hullBonus = Math.round(Math.max(0, state.plane.hull) * 6);
    m.score += 1000 + timeBonus + hullBonus;
    popup(`Bonus +${1000 + timeBonus + hullBonus}`, '#4ade80');
    sfx.win();
  } else sfx.fail();
  m.rank = RANKS.find(r => m.score >= r.min).label;
  setTimeout(() => { if (state.mode === 'fly') state.mode = 'debrief'; }, won ? 1400 : 900);
}

function step(dt) {
  const p = state.plane, m = state.mission;
  if (!p || state.mode !== 'fly') return;
  m.elapsed += dt;

  // Controls
  const pitchIn = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0)
    + (mouseSteer ? -mouseSteer.dy * 0.004 : 0);
  const bankIn = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0)
    + (mouseSteer ? mouseSteer.dx * 0.004 : 0);
  if (keys.ShiftLeft || keys.ShiftRight) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (keys.ControlLeft || keys.ControlRight) p.throttle = Math.max(0, p.throttle - dt * 0.55);

  const stallSpeed = p.ac.stall * (p.flaps ? 0.85 : 1);
  p.stalled = !p.onGround && p.speed < stallSpeed;

  p.bank += (Math.max(-1, Math.min(1, bankIn)) * 0.95 - p.bank) * Math.min(1, dt * 3.2);
  const pitchTarget = Math.max(-0.5, Math.min(0.48, pitchIn * 0.42)) - (p.stalled ? 0.38 : 0);
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 2.6);

  // Speed: thrust vs drag vs gravity component.
  const thrust = p.ac.glider ? 0 : p.throttle * (p.fuel > 0 ? 1 : 0);
  const eqSpeed = p.ac.cruise * (0.32 + 0.95 * thrust) * (p.gear ? 0.88 : 1) * (p.flaps ? 0.9 : 1);
  p.speed += (eqSpeed - p.speed) * dt * (p.onGround ? 0.55 : 0.34);
  p.speed -= Math.sin(p.pitch) * 26 * dt;               // climb bleeds speed
  if (p.onGround && keys.Space) p.speed = Math.max(0, p.speed - 55 * dt); // brake
  p.speed = Math.max(0, Math.min(320, p.speed));

  // Turn + move
  const turnRate = p.ac.turn * Math.PI / 180 * Math.sin(p.bank) * Math.min(1, p.speed / 90);
  if (!p.onGround) p.hdg += turnRate * dt;
  else if (p.speed > 8) p.hdg += bankIn * 0.22 * dt;
  const spdMs = p.speed * 0.514;
  p.x += Math.sin(p.hdg) * spdMs * Math.cos(p.pitch) * dt;
  p.y += Math.cos(p.hdg) * spdMs * Math.cos(p.pitch) * dt;
  // Monsoon gusts
  if (state.sky.rain && !p.onGround) {
    p.x += Math.sin(state.time * 1.3) * 7 * dt;
    p.bank += Math.sin(state.time * 2.1) * 0.12 * dt;
  }
  // Ridge lift for the glider near high ground
  let lift = 0;
  if (p.ac.glider && !p.onGround) {
    const gz = groundHeight(p.x, p.y);
    if (gz > 120 && p.z - gz < 320) lift = 3.2;
  }
  p.vs = p.onGround ? 0 : Math.sin(p.pitch) * spdMs - (p.stalled ? 9 : 0) + lift
       - (p.ac.glider ? 1.1 : 0);
  p.z += p.vs * dt;

  // Fuel
  if (!p.ac.glider && p.fuel > 0) p.fuel = Math.max(0, p.fuel - p.ac.burn * (0.25 + p.throttle) * dt * 0.55);

  // Ground contact
  const gz = Math.max(0, groundHeight(p.x, p.y));
  const overWater = groundHeight(p.x, p.y) < -1;
  if (p.z <= gz + 3) {
    const strip = stripAt(p.x, p.y);
    const sink = -p.vs;
    if (!p.onGround) {
      const waterOk = overWater && p.ac.water;
      if ((strip && p.gear) || waterOk || (p.gear && sink < 4 && p.speed < stallSpeed * 1.25 && !overWater)) {
        // Graded landing
        const grade = sink < 1.6 ? 'GREASED' : sink < 3.4 ? 'FIRM' : 'HARD';
        const pts = grade === 'GREASED' ? 800 : grade === 'FIRM' ? 450 : 180;
        if (grade === 'HARD') { p.hull -= 16; sfx.thud(); }
        popup(`${grade} LANDING`, grade === 'GREASED' ? '#4ade80' : '#ffcf3f');
        const g = m.goals[m.next];
        if (g && g.kind === 'land' && strip === g.strip) { completeGoal(pts, g.name); sfx.ring(m.combo); }
        else if (strip) { p.fuel = 100; p.hull = Math.min(p.ac.hull, p.hull + 40); popup('Refuelled + repaired', '#9fd8ff'); }
      } else {
        const dmg = overWater && !p.ac.water ? 45 : 30 + sink * 6;
        p.hull -= dmg; sfx.thud();
        popup(overWater ? 'DITCHED!' : 'CRASH LANDING!', '#ff7a66');
        p.speed *= 0.4;
      }
      p.onGround = true;
    }
    p.z = gz + 3; p.pitch *= 0.8; p.bank *= 0.8;
    if (p.speed > stallSpeed * 1.12 && pitchIn > 0.25) {
      p.onGround = false; p.z = gz + 9; p.vs = 4;
      popup('Airborne!', '#9fd8ff');
    }
    if (strip && p.speed < 4) { p.fuel = 100; p.hull = Math.min(p.ac.hull, p.hull + dt * 8); }
  } else if (p.z > gz + 14) {
    p.onGround = false;
  }
  if (p.hull <= 0) { p.hull = 0; finishSortie(false); }

  // Trail
  state.trailTimer = (state.trailTimer || 0) + dt;
  if (state.trailTimer > 0.11 && !p.onGround && p.speed > 70) {
    state.trailTimer = 0;
    state.trail.push({ x: p.x, y: p.y, z: p.z });
    if (state.trail.length > 30) state.trail.shift();
  } else if (p.onGround) state.trail.length = 0;

  // Crates falling
  for (const c of state.crates) {
    if (c.landed) continue;
    c.vz -= 22 * dt; c.vz = Math.max(c.vz, -13); // parachute
    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
    const cg = Math.max(0, groundHeight(c.x, c.y));
    if (c.z <= cg + 1) {
      c.z = cg + 1; c.landed = true; sfx.thud();
      const g = m.goals[m.next];
      if (g && g.kind === 'drop' && Math.hypot(c.x - g.x, c.y - g.y) < g.r) {
        completeGoal(900, 'MAIL DELIVERED'); sfx.ring(m.combo);
      } else if (g && g.kind === 'drop') popup('Crate missed the pad', '#ff9a8a');
    }
  }
  state.crates = state.crates.filter(c => !c.landed || state.time - c.t0 < 6);

  // Goal proximity (rings / photo)
  const g = m.goals[m.next];
  if (g && !p.onGround) {
    if (g.kind === 'ring') {
      const d = Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z);
      if (d < g.r * 1.18) { completeGoal(700, 'RING!'); sfx.ring(m.combo); }
    } else if (g.kind === 'photo') {
      const dh = Math.hypot(p.x - g.x, p.y - g.y);
      if (dh < g.r && p.z - Math.max(0, groundHeight(g.x, g.y)) < 330) {
        completeGoal(850, `PHOTO: ${g.name}`); sfx.photo();
      }
    }
  }
  updateAudio(p.throttle, p.speed, state.mode === 'fly' && !p.onGround || p.throttle > 0.05);
}

function dropCrate() {
  const p = state.plane;
  if (!p || p.onGround) return;
  const spdMs = p.speed * 0.514;
  state.crates.push({
    x: p.x, y: p.y, z: p.z - 4,
    vx: Math.sin(p.hdg) * spdMs * 0.55, vy: Math.cos(p.hdg) * spdMs * 0.55,
    vz: -2, landed: false, t0: state.time,
  });
  sfx.drop();
  popup('Crate away!', '#9fd8ff');
}

// ---------------------------------------------------------------- staging
function stageScene(name) {
  const mk = (acIdx, sortieIdx, skyIdx) => {
    state.sel = { aircraft: acIdx, sortie: sortieIdx };
    state.sky = SKIES[skyIdx];
    state.mission = buildMission(SORTIES[sortieIdx]);
    state.mission.objectiveText = objectiveText(state.mission);
    state.mode = 'fly';
    return AIRCRAFT[acIdx];
  };
  if (name === 'chase') {
    const ac = mk(4, 10, 7); // Falcon jet, Grand Tour, golden hour
    const hdg = -0.58; // NW over sparkling sea toward Palm Bay coast + city
    state.plane = newPlane(ac, 2380, -2420, 345, hdg, 218);
    state.plane.bank = 0.40; state.plane.pitch = 0.05; state.plane.throttle = 0.82; state.plane.gear = false;
    state.plane.vs = 6;
    const f = [Math.sin(hdg), Math.cos(hdg)], r = [Math.cos(hdg), -Math.sin(hdg)];
    const ring = (d, side, z) => ({ kind: 'ring', x: state.plane.x + f[0] * d + r[0] * side,
      y: state.plane.y + f[1] * d + r[1] * side, z, r: 58, hdg, done: false });
    state.mission.goals = [ring(560, 165, 385),
      { kind: 'drop', x: 650, y: 350, z: 60, r: 110, done: false }, ring(3000, 200, 560),
      ...state.mission.goals.slice(3)];
    state.mission.score = 2450; state.mission.elapsed = 96;
    state.mission.objectiveText = 'Thread the gold ring (1/10)';
    state.trail = Array.from({ length: 26 }, (_, i) => ({
      x: state.plane.x - f[0] * i * 26 - r[0] * i * i * 0.55,
      y: state.plane.y - f[1] * i * 26 - r[1] * i * i * 0.55,
      z: state.plane.z - i * 1.1,
    })).reverse();
    state.planeScreenX = 0.375;
  } else if (name === 'cockpit') {
    const ac = mk(1, 9, 1); // Albatross, Dawn Precision, coral dawn
    const s = STRIPS[0], hd = s.hdg * Math.PI / 180;
    state.plane = newPlane(ac, s.x - Math.sin(hd) * 500, s.y - Math.cos(hd) * 500, s.elev + 84, hd, 92);
    state.plane.gear = true; state.plane.flaps = true; state.plane.throttle = 0.42;
    state.plane.pitch = -0.045; state.plane.vs = -3.4; state.plane.bank = 0.03;
    state.camera = 'cockpit';
    state.mission.score = 1250; state.mission.elapsed = 74;
    state.mission.objectiveText = 'Land at Palm Bay Strip (1/3)';
  } else if (name === 'night') {
    const ac = mk(2, 3, 3); // Viper racer, Lantern Night Run
    const hdg = 2.32;
    state.plane = newPlane(ac, 4250, 4550, 330, hdg, 176);
    state.plane.bank = -0.34; state.plane.pitch = 0.03; state.plane.throttle = 0.78; state.plane.gear = false;
    state.plane.vs = 4;
    const f = [Math.sin(hdg), Math.cos(hdg)], r = [Math.cos(hdg), -Math.sin(hdg)];
    const ring = (d, side, z) => ({ kind: 'ring', x: state.plane.x + f[0] * d + r[0] * side,
      y: state.plane.y + f[1] * d + r[1] * side, z, r: 58, hdg, done: false });
    state.mission.goals = [ring(600, 300, 345),
      { kind: 'drop', x: 5480, y: 3880, z: 60, r: 110, done: false }, ...state.mission.goals.slice(2)];
    state.mission.score = 3100; state.mission.elapsed = 132;
    state.mission.objectiveText = 'Thread the neon ring (1/8)';
    state.trail = Array.from({ length: 24 }, (_, i) => ({
      x: state.plane.x - f[0] * i * 24 + r[0] * i * i * 0.5,
      y: state.plane.y - f[1] * i * 24 + r[1] * i * i * 0.5,
      z: state.plane.z - i * 0.9,
    })).reverse();
    state.planeScreenX = 0.375;
  } else if (name === 'hangar') {
    state.sel = { aircraft: 4, sortie: 10 };
    state.sky = SKIES[7];
    state.mode = 'hangar';
    state.plane = newPlane(AIRCRAFT[4], -1650, -2050, 420, 0.66, 200);
    state.mission = buildMission(SORTIES[10]);
  }
  state.time = 12.0; // fixed staging clock: sparkle/prop/clouds curated
}
if (scene) stageScene(scene);
else {
  state.plane = newPlane(AIRCRAFT[4], -1650, -2050, 420, 0.66, 200);
  state.mission = buildMission(SORTIES[10]);
}

// ---------------------------------------------------------------- render
function cameraFor() {
  const p = state.plane;
  if (state.mode === 'hangar') {
    const a = scene ? -0.58 : state.hangarAngle;
    return { x: 2650, y: -2750, z: 440, hdg: a, pitch: -0.07, roll: 0 };
  }
  if (state.camera === 'cockpit') {
    return { x: p.x, y: p.y, z: p.z + 4, hdg: p.hdg, pitch: p.pitch * 0.7 - 0.105, roll: -p.bank * 0.55 };
  }
  const back = 105, up = 30;
  return {
    x: p.x - Math.sin(p.hdg) * back, y: p.y - Math.cos(p.hdg) * back, z: p.z + up,
    hdg: p.hdg, pitch: -0.085 + p.pitch * 0.4, roll: -p.bank * 0.42,
  };
}

function render() {
  const cam = cameraFor();
  const camObj = makeCam(W, H, cam);
  drawSky(ctx, W, H, state.sky, cam, state.time);
  drawTerrain(ctx, W, H, camObj, cam, state.sky, state.time);
  drawRunways(ctx, camObj, state.sky, state.time, state.plane?.z);
  drawRoads(ctx, camObj, state.sky);
  drawLandmarks(ctx, W, H, camObj, state.sky, state.time);
  drawScenery(ctx, W, H, camObj, cam, state.sky, state.time);

  if (state.mode !== 'hangar' && state.mission) {
    const rings = state.mission.goals.filter(g => g.kind === 'ring');
    const pads = state.mission.goals.filter(g => g.kind === 'drop' || g.kind === 'photo');
    const nextGoal = state.mission.goals[state.mission.next];
    const padNext = pads.indexOf(nextGoal), ringNext = rings.indexOf(nextGoal);
    drawPads(ctx, camObj, pads, padNext < 0 ? -10 : padNext, state.time);
    drawRings(ctx, camObj, rings, ringNext < 0 ? -10 : ringNext, state.sky, state.time);
    // Crates with parachutes
    for (const c of state.crates) {
      const cp = camObj.project(c.x, c.y, c.z);
      if (!cp) continue;
      const s = Math.max(3, 7 * cp.scale);
      if (!c.landed) {
        ctx.beginPath(); ctx.arc(cp.x, cp.y - s * 2.1, s * 1.5, Math.PI, 0);
        ctx.fillStyle = '#ff8c42'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cp.x - s * 1.5, cp.y - s * 2.1); ctx.lineTo(cp.x, cp.y);
        ctx.moveTo(cp.x + s * 1.5, cp.y - s * 2.1); ctx.lineTo(cp.x, cp.y);
        ctx.stroke();
      }
      ctx.fillStyle = '#b07a45'; ctx.fillRect(cp.x - s / 2, cp.y - s / 2, s, s);
      ctx.strokeStyle = '#6d4c26'; ctx.strokeRect(cp.x - s / 2, cp.y - s / 2, s, s);
    }
  }

  if (state.mode === 'hangar') {
    drawHangar(ctx, W, H, state.sel, state.time);
    return;
  }

  if (state.camera === 'chase') {
    drawPlaneChase(ctx, W, H, camObj, state, state.sky, state.time);
  }
  drawAtmosphere(ctx, W, H, state.sky, state.time, cam);

  // Target marker
  const g = state.mission?.goals[state.mission.next];
  if (g && state.mode === 'fly') {
    const gp = camObj.project(g.x, g.y, g.z);
    const dist = Math.hypot(state.plane.x - g.x, state.plane.y - g.y);
    if (gp && gp.x > 30 && gp.x < W - 30 && gp.y > 70 && gp.y < H - 90) {
      drawTargetMarker(ctx, gp, dist, g.kind === 'ring' ? 'RING' : g.kind === 'drop' ? 'PAD' : g.kind === 'photo' ? 'PHOTO' : 'LAND');
    }
  }

  if (state.camera === 'cockpit') {
    drawCockpit(ctx, W, H, state, state.time);
    drawHUD(ctx, W, H, state, state.time, { cockpit: true });
  } else {
    drawHUD(ctx, W, H, state, state.time);
  }
  if (state.mode === 'pause') drawPause(ctx, W, H);
  if (state.mode === 'debrief') drawDebrief(ctx, W, H, state);
}

// ---------------------------------------------------------------- input
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  initAudio();
  if (state.mode === 'hangar') {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { state.sel.aircraft = (state.sel.aircraft + 7) % 8; sfx.click(); }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { state.sel.aircraft = (state.sel.aircraft + 1) % 8; sfx.click(); }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { state.sel.sortie = (state.sel.sortie + 11) % 12; sfx.click(); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { state.sel.sortie = (state.sel.sortie + 1) % 12; sfx.click(); }
    if (e.code === 'Enter') startSortie();
    return;
  }
  if (e.code === 'KeyC') state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
  if (e.code === 'KeyG' && state.plane) { state.plane.gear = !state.plane.gear; popup(state.plane.gear ? 'Gear down' : 'Gear up', '#9fd8ff'); }
  if (e.code === 'KeyF' && state.plane) { state.plane.flaps = !state.plane.flaps; popup(state.plane.flaps ? 'Flaps down' : 'Flaps up', '#9fd8ff'); }
  if (e.code === 'Space') dropCrate();
  if (e.code === 'KeyM') popup(toggleMute() ? 'Sound off' : 'Sound on', '#9fd8ff');
  if (e.code === 'KeyP' && (state.mode === 'fly' || state.mode === 'pause')) {
    state.mode = state.mode === 'fly' ? 'pause' : 'fly';
  }
  if (e.code === 'Escape') { state.mode = 'hangar'; }
  if (e.code === 'Enter' && state.mode === 'debrief') startSortie();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  if (state.mode === 'hangar') {
    // Card / row hit-testing mirrors hud layout.
    const gx = 24, gy = 112, cw = 204, ch = 196, gap = 12;
    for (let i = 0; i < 8; i++) {
      const x = gx + (i % 4) * (cw + gap), y = gy + Math.floor(i / 4) * (ch + gap);
      if (e.clientX >= x && e.clientX <= x + cw && e.clientY >= y && e.clientY <= y + ch) {
        if (state.sel.aircraft === i) startSortie();
        else { state.sel.aircraft = i; sfx.click(); }
        return;
      }
    }
    const lx = gx + 4 * (cw + gap) + 4, lw = W - lx - 24;
    for (let i = 0; i < 12; i++) {
      const y = gy + 48 + i * 29.5;
      if (e.clientX >= lx && e.clientX <= lx + lw && Math.abs(e.clientY - y) < 14) {
        if (state.sel.sortie === i) startSortie();
        else { state.sel.sortie = i; sfx.click(); }
        return;
      }
    }
    return;
  }
  mouseSteer = { x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
});
canvas.addEventListener('pointermove', (e) => {
  if (mouseSteer) { mouseSteer.dx = e.clientX - mouseSteer.x0; mouseSteer.dy = e.clientY - mouseSteer.y0; }
});
window.addEventListener('pointerup', () => { mouseSteer = null; });
canvas.addEventListener('wheel', (e) => {
  if (state.plane && state.mode === 'fly') {
    state.plane.throttle = Math.max(0, Math.min(1, state.plane.throttle - Math.sign(e.deltaY) * 0.06));
  }
}, { passive: true });

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (scene) {
    // Staging: hold composition, advance only the living details slowly.
    state.time += dt * 0.35;
  } else {
    state.time += dt;
    if (state.mode === 'hangar') state.hangarAngle += dt * 0.018;
    if (state.mode === 'fly') {
      const steps = 2;
      for (let i = 0; i < steps; i++) step(dt / steps);
    }
  }
  render();
}
requestAnimationFrame(frame);
