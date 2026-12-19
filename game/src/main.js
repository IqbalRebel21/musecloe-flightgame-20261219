// main.js — boot, screen flow (hangar -> sortie -> debrief) and the fixed-step
// loop wiring input, flight model, objectives, renderer, HUD and audio together.
// ?scene=chase|cockpit|night|menu stages curated real states for screenshots.
import { AIRCRAFT, SORTIES, skyById } from './data.js';
import { buildClouds, buildScenery, terrainHeight } from './world.js';
import { createPlane, stepPlane } from './aircraft.js';
import {
  crateLanded, createSortieState, currentObjective, reportCrash, reportLanding,
  updateObjectives,
} from './missions.js';
import {
  drawChaseAircraft, drawCratesAndRain, drawObjectives, drawRunways, drawScenery,
  drawSky, drawTerrain, makeCamera,
} from './render.js';
import { drawDebrief, drawHud, drawMenu, drawPaused } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const scenery = buildScenery();
scenery.clouds = buildClouds();

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');

let width = 1280, height = 720;
function resize() {
  width = window.innerWidth; height = window.innerHeight;
  canvas.width = width; canvas.height = height;
}
window.addEventListener('resize', resize);
resize();

const sel = { aircraft: 1, sortie: 0 };
let screen = 'menu'; // menu | flying | paused | debrief
let cameraMode = 'chase';
let plane = null;
let state = null;
let sky = skyById('noon');
let crates = [];
let time = 0;
let warnCooldown = 0;
let seenEvents = 0;

// Menu backdrop: a gentle autopilot circuit over Palm Bay behind the hangar cards.
let menuPlane = createPlane(AIRCRAFT[1], { x: -500, y: 430, z: -900, heading: 0.5, speed: 66 });
let menuState = createSortieState(SORTIES[0], AIRCRAFT[1]);

function startSortie() {
  const aircraft = AIRCRAFT[sel.aircraft];
  const sortie = SORTIES[sel.sortie];
  sky = skyById(sortie.sky);
  state = createSortieState(sortie, aircraft);
  crates = [];
  seenEvents = 0;
  // Air start on final approach to the first goal, gear up, cruise speed.
  const obj = currentObjective(state);
  const heading = obj ? Math.atan2(obj.x - 0, obj.z - (-1500)) : 0;
  plane = createPlane(aircraft, {
    x: 0, y: 380, z: -1500, heading, speed: aircraft.cruise * 0.88, throttle: 0.74,
  });
  cameraMode = 'chase';
  screen = 'flying';
  audio.unlock();
  status.textContent = `${sortie.name} started in the ${aircraft.name}`;
}

function dropCrate() {
  if (!state || state.crates <= 0 || plane.onGround) return;
  state.crates -= 1;
  crates.push({
    x: plane.x, y: plane.y - 4, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.55,
    vz: Math.cos(plane.heading) * plane.speed * 0.55, vy: -2,
  });
  audio.drop();
}

function handleFlightEvent(event) {
  if (!event) return;
  if (event === 'takeoff') audio.takeoff();
  else if (event.startsWith('landing:')) {
    const quality = event.split(':')[1];
    const strip = nearestStrip();
    if (strip) reportLanding(state, strip, quality);
    audio.thud();
  } else if (event.startsWith('crash:')) {
    const why = { sea: 'Ditched in the sea', terrain: 'Flew into the island', hull: 'Airframe gave up' }[event.split(':')[1]];
    reportCrash(state, why || 'Crashed');
    audio.crash();
    screen = 'debrief';
  }
}

function nearestStrip() {
  let best = null, bestD = 1e9;
  for (const o of state.objectives) void o;
  const strips = [
    { id: 'palm', name: 'Palm Bay Intl', x: 0, z: 0 },
    { id: 'north', name: 'North Strip', x: -2700, z: 2100 },
    { id: 'ember', name: 'Ember Field', x: 2500, z: -1750 },
  ];
  for (const s of strips) {
    const d = Math.hypot(plane.x - s.x, plane.z - s.z);
    if (d < bestD) { bestD = d; best = s; }
  }
  // Prefer the real strip record (with elev/heading) from objectives when present.
  const obj = state.objectives.find((o) => o.kind === 'land' && o.strip.id === best.id);
  return obj ? obj.strip : best;
}

function stepCrates(dt) {
  for (const crate of crates) {
    crate.vy = Math.max(crate.vy - 9.8 * dt * 0.55, -13); // parachute descent
    crate.vx *= (1 - dt * 0.7); crate.vz *= (1 - dt * 0.7);
    crate.x += crate.vx * dt; crate.z += crate.vz * dt; crate.y += crate.vy * dt;
    const ground = Math.max(terrainHeight(crate.x, crate.z), 0);
    if (crate.y <= ground + 1) {
      crate.landed = true;
      crateLanded(state, crate.x, crate.z);
      audio.thud();
    }
  }
  crates = crates.filter((c) => !c.landed);
}

function playEventSounds() {
  while (seenEvents < state.events.length) {
    const e = state.events[seenEvents++];
    if (e.text.startsWith('Ring')) audio.ring(state.combo);
    else if (e.text.startsWith('Photo')) audio.photo();
    else if (e.tone === 'good') audio.ring(2);
  }
  if (state.finished && screen === 'flying') {
    screen = 'debrief';
    if (state.completed) audio.fanfare();
  }
}

function handleActions() {
  for (const action of input.takeActions()) {
    if (action === 'pointer' || action === 'confirm') audio.unlock();
    if (action === 'mute') audio.toggleMute();
    if (screen === 'menu') {
      if (action === 'left') sel.aircraft = (sel.aircraft + AIRCRAFT.length - 1) % AIRCRAFT.length;
      else if (action === 'right') sel.aircraft = (sel.aircraft + 1) % AIRCRAFT.length;
      else if (action === 'up') sel.sortie = (sel.sortie + SORTIES.length - 1) % SORTIES.length;
      else if (action === 'down') sel.sortie = (sel.sortie + 1) % SORTIES.length;
      else if (action === 'confirm') startSortie();
    } else if (screen === 'flying') {
      if (action === 'gear') plane.gear = !plane.gear;
      else if (action === 'flaps') plane.flaps = !plane.flaps;
      else if (action === 'camera') cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
      else if (action === 'drop') dropCrate();
      else if (action === 'pause') screen = 'paused';
      else if (action === 'menu') screen = 'menu';
    } else if (screen === 'paused') {
      if (action === 'pause' || action === 'confirm') screen = 'flying';
      else if (action === 'menu') screen = 'menu';
    } else if (screen === 'debrief') {
      if (action === 'confirm') startSortie();
      else if (action === 'menu') screen = 'menu';
    }
  }
}

function update(dt) {
  time += dt;
  handleActions();
  if (screen === 'menu') {
    // Autopilot circle for the backdrop.
    menuPlane.heading += dt * 0.11;
    menuPlane.roll = 0.34;
    menuPlane.x += Math.sin(menuPlane.heading) * menuPlane.speed * dt;
    menuPlane.z += Math.cos(menuPlane.heading) * menuPlane.speed * dt;
    menuPlane.y = 430 + Math.sin(time * 0.24) * 60;
    menuPlane.propAngle += dt * 40;
    sky = skyById('noon');
    audio.update(menuPlane, false);
    return;
  }
  if (screen !== 'flying') { audio.update(plane, false); return; }
  const controls = input.read();
  // Fixed substeps keep the flight model stable at any frame rate.
  const steps = Math.max(1, Math.round(dt / (1 / 120)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    handleFlightEvent(stepPlane(plane, controls, h, sky));
    if (screen !== 'flying') break;
  }
  updateObjectives(state, plane, dt);
  stepCrates(dt);
  playEventSounds();
  warnCooldown -= dt;
  if ((plane.stalled || plane.fuel <= 0) && warnCooldown <= 0) {
    audio.warn();
    warnCooldown = 1.1;
  }
  audio.update(plane, true);
}

function render() {
  const activePlane = screen === 'menu' ? menuPlane : plane;
  const activeState = screen === 'menu' ? menuState : state;
  const cam = makeCamera(activePlane, screen === 'menu' ? 'chase' : cameraMode, width, height);
  drawSky(ctx, cam, sky, time);
  drawTerrain(ctx, cam, sky, time);
  drawRunways(ctx, cam, sky, time);
  drawScenery(ctx, cam, sky, scenery, time);
  if (screen !== 'menu') drawObjectives(ctx, cam, sky, activeState, time);
  drawCratesAndRain(ctx, cam, sky, crates, time);
  if (screen === 'menu' || cameraMode === 'chase') drawChaseAircraft(ctx, cam, activePlane, time);
  if (screen === 'menu') drawMenu(ctx, width, height, sel);
  else {
    drawHud(ctx, cam, plane, state, time, cameraMode);
    if (screen === 'paused') drawPaused(ctx, width, height);
    if (screen === 'debrief') drawDebrief(ctx, width, height, state);
  }
}

/**
 * Screenshot staging: real game states, curated. chase = gold ring + terrain +
 * runway ahead at noon; cockpit = lit gauges on final to Palm Bay at dawn;
 * night = lantern city + lit rings; menu = hangar over the islands.
 */
function stageScene(name) {
  if (name === 'menu') {
    sel.aircraft = 4; sel.sortie = 6;
    menuPlane = createPlane(AIRCRAFT[4], { x: -650, y: 470, z: -1050, heading: 0.62, speed: 120, roll: 0.3 });
    screen = 'menu';
    return;
  }
  if (name === 'cockpit') {
    // Final approach to Palm Bay at dawn: runway ahead, gear down, gauges lit.
    sel.aircraft = 1; sel.sortie = 0;
    startSortie();
    sky = skyById('dawn');
    state.sortie = { ...state.sortie, sky: 'dawn' }; // HUD label matches the staged sky
    state.index = state.objectives.length - 1; // the landing goal
    state.objectives.forEach((o, i) => { o.done = i < state.index; });
    state.ringsHit = 6;
    plane = createPlane(AIRCRAFT[1], { x: 18, y: 132, z: -790, heading: 0.015, speed: 48, throttle: 0.52, gear: true, pitch: -0.035 });
    plane.flaps = true;
    state.score = 3950; state.time = 128;
    cameraMode = 'cockpit';
    return;
  }
  if (name === 'night') {
    sel.aircraft = 2; sel.sortie = 6;
    startSortie();
    const obj = currentObjective(state);
    plane = createPlane(AIRCRAFT[2], {
      x: obj.x - Math.sin(0.9) * 620, y: obj.y + 26, z: obj.z - Math.cos(0.9) * 620,
      heading: 0.9, speed: 96, throttle: 0.82, roll: -0.22,
    });
    state.score = 5125; state.time = 143; state.combo = 4; state.ringsHit = 4;
    state.events.push({ text: 'Ring threaded +725 — dead centre!', tone: 'good', at: 140 });
    return;
  }
  // chase (cover): noon, banking toward the gold ring 560 m ahead, Palm Bay below.
  sel.aircraft = 0; sel.sortie = 0;
  startSortie();
  state.index = 2;
  state.objectives[0].done = true; state.objectives[1].done = true;
  const obj = currentObjective(state);
  const heading = Math.atan2(obj.x - 120, obj.z - (-1250));
  const back = 405; // ring fills the frame ahead of the aircraft
  plane = createPlane(AIRCRAFT[0], {
    x: obj.x - Math.sin(heading) * back, y: obj.y + 14, z: obj.z - Math.cos(heading) * back,
    heading, speed: 64, throttle: 0.8, roll: 0.3,
  });
  state.score = 1875; state.time = 74; state.combo = 2; state.ringsHit = 2;
  state.events.push({ text: 'Ring threaded +640', tone: 'good', at: 71 });
}

if (scene) {
  stageScene(scene);
  time = 12.4;
  render();
  render();
  window.__shotReady = true;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
