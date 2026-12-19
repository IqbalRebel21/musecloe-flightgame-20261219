// missions.js — sortie goals: ring courses threaded between the islands, mail-drop
// pads, photo landmarks and strip landings, all generated from the sortie seed so
// 8 sorties x 6 aircraft x 6 skies fly differently. Owns score, timer and debrief.
import { LANDMARKS, STRIPS, rankFor } from './data.js';
import { makeRng, terrainHeight } from './world.js';

export const RING_RADIUS = 46; // metres; generous enough to thread at speed, tight enough to miss

/** Build the objective list for a sortie: ordered targets the HUD points at. */
export function buildObjectives(sortie) {
  const rng = makeRng(sortie.seed * 7919);
  const objectives = [];
  if (sortie.rings > 0) {
    // A slalom arc sweeping around the archipelago, altitude following the terrain.
    const startA = rng() * Math.PI * 2;
    const sweep = (sortie.rings > 10 ? 5.4 : 3.4) * (rng() > 0.5 ? 1 : -1);
    for (let i = 0; i < sortie.rings; i++) {
      const t = sortie.rings === 1 ? 0 : i / (sortie.rings - 1);
      const a = startA + sweep * t;
      const r = 950 + Math.sin(t * Math.PI * 2.2 + sortie.seed) * 750 + t * 900;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const ground = Math.max(0, terrainHeight(x, z));
      const y = ground + 150 + Math.sin(i * 1.7 + sortie.seed) * 85;
      objectives.push({ kind: 'ring', x, y, z, label: `Ring ${i + 1}/${sortie.rings}`, done: false });
    }
  }
  if (sortie.drops) {
    const pads = [[620, 900], [-1500, -2450], [2150, -1250], [-2300, 1600], [1150, 1750]];
    for (let i = 0; i < sortie.drops; i++) {
      const [x, z] = pads[i % pads.length];
      objectives.push({ kind: 'drop', x, y: Math.max(2, terrainHeight(x, z)), z,
        label: `Mail pad ${i + 1}/${sortie.drops}`, done: false });
    }
  }
  if (sortie.photos) {
    const picks = LANDMARKS.filter((l) => l.kind !== 'reef').slice(0, sortie.photos + 2);
    for (let i = 0; i < sortie.photos; i++) {
      const l = picks[(i * 2 + sortie.seed) % picks.length];
      objectives.push({ kind: 'photo', x: l.x, y: Math.max(30, terrainHeight(l.x, l.z)) + 60, z: l.z,
        label: `Photograph ${l.name}`, name: l.name, done: false });
    }
  }
  if (sortie.strips) {
    for (const s of STRIPS) {
      objectives.push({ kind: 'land', x: s.x, y: s.elev, z: s.z, strip: s,
        label: `Land at ${s.name}`, done: false });
    }
  }
  if (sortie.kind === 'mixed') {
    const home = sortie.id === 'storm' ? STRIPS[1] : STRIPS[0];
    objectives.push({ kind: 'land', x: home.x, y: home.elev, z: home.z, strip: home,
      label: `Land at ${home.name}`, done: false });
  }
  if (sortie.kind === 'rings') {
    objectives.push({ kind: 'land', x: STRIPS[0].x, y: STRIPS[0].elev, z: STRIPS[0].z, strip: STRIPS[0],
      label: 'Land at Palm Bay Intl', done: false });
  }
  return objectives;
}

/** Fresh sortie state: score, clock, crates, and the event feed the HUD shows. */
export function createSortieState(sortie, aircraft) {
  return {
    sortie, aircraft,
    objectives: buildObjectives(sortie),
    index: 0, score: 0, time: 0, crates: sortie.drops || 0,
    events: [], finished: false, crashed: false, landings: 0,
    bestCombo: 0, combo: 0, ringsHit: 0, ringsTotal: sortie.rings || 0,
  };
}

export function currentObjective(state) {
  return state.objectives[state.index] || null;
}

function pushEvent(state, text, tone) {
  state.events.push({ text, tone: tone || 'info', at: state.time });
  if (state.events.length > 5) state.events.shift();
}

function completeObjective(state, points, text) {
  const obj = currentObjective(state);
  if (obj) obj.done = true;
  state.index += 1;
  state.score += points;
  pushEvent(state, text, 'good');
  if (state.index >= state.objectives.length) finishSortie(state, true);
}

/**
 * Advance goals against the plane each step. Ring capture is a sphere test with a
 * centre bonus; photo needs a low pass; landings are reported by the flight model.
 * Returns nothing; events and score land on the state for HUD/audio to read.
 */
export function updateObjectives(state, plane, dt) {
  if (state.finished) return;
  state.time += dt;
  const obj = currentObjective(state);
  if (!obj) return;
  const dx = plane.x - obj.x, dy = plane.y - obj.y, dz = plane.z - obj.z;
  const dist = Math.hypot(dx, dy, dz);
  if (obj.kind === 'ring' && dist < RING_RADIUS) {
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.ringsHit += 1;
    const centre = Math.max(0, 1 - dist / RING_RADIUS);
    const points = Math.round(400 + centre * 400 + state.combo * 25);
    completeObjective(state, points, `Ring threaded +${points}${centre > 0.72 ? ' — dead centre!' : ''}`);
  } else if (obj.kind === 'photo' && dist < 260 && plane.y - obj.y < 190) {
    completeObjective(state, 650, `Photo captured: ${obj.name} +650`);
  }
  // A missed ring far behind breaks the combo but never blocks the sortie.
  if (obj.kind === 'ring' && dist > 2600 && state.combo > 0) state.combo = 0;
}

/** A dropped crate lands: score by distance to the current mail pad. */
export function crateLanded(state, x, z) {
  const obj = currentObjective(state);
  if (!obj || obj.kind !== 'drop') { pushEvent(state, 'Crate away', 'info'); return; }
  const dist = Math.hypot(x - obj.x, z - obj.z);
  if (dist < 90) completeObjective(state, 800, `Bullseye delivery +800 (${Math.round(dist)} m)`);
  else if (dist < 220) completeObjective(state, 450, `Delivered +450 (${Math.round(dist)} m off)`);
  else pushEvent(state, `Crate missed the pad by ${Math.round(dist)} m — drop lower, slower`, 'warn');
}

/** The flight model reports a touchdown; grade it and advance landing goals. */
export function reportLanding(state, strip, quality) {
  state.landings += 1;
  const bonus = quality === 'greased' ? 700 : quality === 'firm' ? 400 : 150;
  state.score += bonus;
  const obj = currentObjective(state);
  if (obj && obj.kind === 'land' && obj.strip.id === strip.id) {
    completeObjective(state, 0, `${quality === 'greased' ? 'Greased' : 'Touchdown'} at ${strip.name} +${bonus}`);
  } else {
    pushEvent(state, `Landed at ${strip.name} +${bonus} — refuelled & repaired`, 'good');
  }
}

export function reportCrash(state, reason) {
  if (state.finished) return;
  state.crashed = true;
  finishSortie(state, false, reason);
}

/** Close the sortie: time bonus against par, fuel bonus, and the rank grade. */
export function finishSortie(state, completed, reason) {
  if (state.finished) return;
  state.finished = true;
  state.completed = completed;
  state.reason = reason || (completed ? 'Sortie complete' : 'Sortie ended');
  if (completed) {
    const timeBonus = Math.max(0, Math.round((state.sortie.par - state.time) * 12));
    state.timeBonus = timeBonus;
    state.score += timeBonus + 1000;
  }
  state.rank = rankFor(state.score);
}

export function objectiveDistance(state, plane) {
  const obj = currentObjective(state);
  if (!obj) return 0;
  return Math.hypot(plane.x - obj.x, plane.y - obj.y, plane.z - obj.z);
}

/** Bearing to the current objective in degrees, for the HUD target diamond. */
export function objectiveBearing(state, plane) {
  const obj = currentObjective(state);
  if (!obj) return plane.heading;
  return Math.atan2(obj.x - plane.x, obj.z - plane.z);
}
