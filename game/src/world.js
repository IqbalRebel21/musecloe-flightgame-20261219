// world.js — the archipelago itself: a deterministic heightfield of three islands,
// flattened airfields, and the scenery anchors (trees, city blocks, turbines, boats)
// the renderer projects. Same seed, same islands, every flight.
import { LANDMARKS, STRIPS } from './data.js';

export const WORLD_RADIUS = 6800; // metres from origin to open sea in every direction

/** Deterministic RNG (mulberry32) so courses and scenery are identical per seed. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 2D hash in [0,1) for scattering props on the terrain grid. */
export function hash2(x, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function gauss(x, z, cx, cz, radius, height) {
  const dx = x - cx, dz = z - cz;
  return height * Math.exp(-(dx * dx + dz * dz) / (radius * radius));
}

/**
 * Terrain height in metres at world (x,z). Three island masses with named peaks,
 * a reef shallows, rolling sine detail, and flat pads carved for each strip and town.
 * Below ~2 m is sea floor; the renderer paints water over it.
 */
export function terrainHeight(x, z) {
  let h = -26;
  h += gauss(x, z, 150, 150, 2300, 150);      // main island, Palm Bay
  h += gauss(x, z, -2600, 2050, 1500, 210);   // north island, Frost Crown
  h += gauss(x, z, 2350, -1650, 1400, 240);   // ember island, Ember Peak
  h += gauss(x, z, -1500, -2600, 800, 95);    // Sister Isles
  h += gauss(x, z, -950, -1250, 420, 55);     // lighthouse rock
  h += gauss(x, z, 1500, -2900, 900, 34);     // sunken reef shallows
  h += gauss(x, z, 1900, -900, 620, 300);     // Ember Peak cone
  h += gauss(x, z, -2100, 1500, 700, 330);    // Frost Crown cone
  h += gauss(x, z, 1250, 1650, 800, 120);     // Turbine Ridge
  // Rolling detail, stronger inland so beaches stay smooth.
  const inland = Math.max(0, Math.min(1, h / 90));
  h += inland * (Math.sin(x * 0.0042 + z * 0.0017) * 16
    + Math.sin(x * 0.0011 - z * 0.0038) * 22
    + Math.sin((x + z) * 0.009) * 5);
  // Carve flat pads: airfields and towns sit level whatever the hills do.
  // Wide pads keep the final-approach path clear of hills at both thresholds.
  for (const s of STRIPS) h = flattenPad(x, z, s.x, s.z, s.length * 1.08, s.elev, h);
  h = flattenPad(x, z, 520, 260, 620, 16, h);    // Palm Bay City
  h = flattenPad(x, z, -2350, 1750, 480, 24, h); // Harbour Town
  return h;
}

function flattenPad(x, z, cx, cz, radius, elev, h) {
  const d = Math.hypot(x - cx, z - cz);
  if (d >= radius) return h;
  // Fully flat inside 70% of the radius (runway + approach), smoothstep out to hills.
  const t = Math.max(0, (d / radius - 0.7) / 0.3);
  const k = t * t * (3 - 2 * t);
  return elev + (h - elev) * k;
}

/** Distance from a point to a strip's centreline segment; used for landing checks. */
export function stripLocal(strip, x, z) {
  const fx = Math.sin(strip.heading), fz = Math.cos(strip.heading);
  const rx = Math.cos(strip.heading), rz = -Math.sin(strip.heading);
  const dx = x - strip.x, dz = z - strip.z;
  return { along: dx * fx + dz * fz, across: dx * rx + dz * rz };
}

export function onStrip(x, z) {
  for (const s of STRIPS) {
    const l = stripLocal(s, x, z);
    if (Math.abs(l.along) <= s.length / 2 && Math.abs(l.across) <= s.width / 2) return s;
  }
  return null;
}

/**
 * Scenery props generated once from the heightfield: ~900 trees, two towns of
 * lit blocks, ridge turbines, harbour boats and the lighthouse. Each prop is a
 * plain record the renderer billboards or extrudes; nothing here draws.
 */
export function buildScenery() {
  const rng = makeRng(20261219);
  const trees = [];
  for (let i = 0; i < 5200 && trees.length < 950; i++) {
    const x = (rng() * 2 - 1) * 4600, z = (rng() * 2 - 1) * 4600;
    const h = terrainHeight(x, z);
    if (h < 8 || h > 210) continue;
    if (onStrip(x, z)) continue;
    if (Math.hypot(x - 520, z - 260) < 430 || Math.hypot(x + 2350, z - 1750) < 330) continue;
    trees.push({ x, z, y: h, s: 0.7 + rng() * 0.9, palm: h < 46, lean: rng() * 0.24 - 0.12 });
  }
  const buildings = [];
  const town = (cx, cz, count, spread, maxH) => {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * spread;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h < 4) continue;
      buildings.push({ x, z, y: h, w: 26 + rng() * 34, d: 26 + rng() * 34,
        hgt: 22 + Math.pow(rng(), 1.8) * maxH, tone: rng(), lit: rng() });
    }
  };
  town(520, 260, 150, 430, 150);   // Palm Bay City towers
  town(-2350, 1750, 80, 320, 70);  // Harbour Town
  const turbines = [];
  for (let i = 0; i < 9; i++) {
    const x = 900 + i * 95, z = 1500 + Math.sin(i * 1.3) * 260;
    turbines.push({ x, z, y: terrainHeight(x, z), phase: rng() * 6.28 });
  }
  const boats = [];
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2, r = 1500 + rng() * 3200;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (terrainHeight(x, z) > 0) continue;
    boats.push({ x, z, heading: rng() * 6.28, s: 0.8 + rng() * 1.4, tone: rng() });
  }
  return { trees, buildings, turbines, boats, landmarks: LANDMARKS };
}

/** Cloud puffs drifting over the islands; positions wrap around the pilot. */
export function buildClouds() {
  const rng = makeRng(777);
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({ x: (rng() * 2 - 1) * 5200, z: (rng() * 2 - 1) * 5200,
      y: 520 + rng() * 620, s: 130 + rng() * 260, tone: rng() });
  }
  return clouds;
}
