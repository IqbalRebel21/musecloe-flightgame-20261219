// World: deterministic heightfield archipelago + scenery placement.
// Coordinates in metres: x east, y north, z up. Sea level z=0.
import { STRIPS, LANDMARKS } from './data.js';

// Seeded RNG (mulberry32) so the world is identical every load.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cheap value noise from integer lattice hashing.
function hash2(ix, iy) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export function fbm(x, y) {
  return noise2(x, y) * 0.55 + noise2(x * 2.1 + 7, y * 2.1 + 3) * 0.30 + noise2(x * 4.3 + 13, y * 4.3 + 9) * 0.15;
}

// Island cones: [x, y, radius, peakHeight]
const ISLANDS = [
  [0, 0, 2600, 150],          // Palm Bay main island
  [650, 350, 1500, 60],       // city shelf
  [-4600, 6100, 2100, 720],   // Ember Peak volcano
  [-1500, 8200, 1900, 640],   // Frost Crown
  [-4200, 5200, 1500, 90],    // Ember Field shelf
  [5200, 3600, 1800, 170],    // Lantern island
  [-2600, 2600, 1700, 300],   // Turbine Ridge
  [3600, -2600, 1100, 90],    // Sister Isle A
  [4700, -3300, 800, 60],     // Sister Isle B
  [1900, -1500, 420, 34],     // lighthouse rock
  [2600, -3600, 900, 6],      // coral reef shallows
  [-1800, -2200, 1200, 110],  // south-west isle
  [1800, 5200, 1300, 140],    // north isle
  [-6200, 800, 1300, 200],    // west isle
  [6800, 800, 1000, 120],     // east isle
];

function baseHeight(x, y) {
  let h = -26;
  for (const [ix, iy, r, peak] of ISLANDS) {
    const dx = x - ix, dy = y - iy;
    const d2 = (dx * dx + dy * dy) / (r * r);
    if (d2 < 4) h += peak * Math.exp(-d2 * 2.6);
  }
  // Rolling detail, stronger inland.
  const detail = (fbm(x / 620, y / 620) - 0.5) * 90 + (fbm(x / 150, y / 150) - 0.5) * 16;
  h += detail * Math.min(1, Math.max(0, (h + 10) / 90));
  // Volcano crater dip.
  const vx = x + 4600, vy = y - 6100, vd = Math.hypot(vx, vy);
  if (vd < 420) h -= (1 - vd / 420) * 190;
  return h;
}

// Flatten pads around strips so runways sit on level ground.
export function groundHeight(x, y) {
  let h = baseHeight(x, y);
  for (const s of STRIPS) {
    const dx = x - s.x, dy = y - s.y;
    const d = Math.hypot(dx, dy);
    const R = s.len * 0.85;
    if (d < R) {
      const t = Math.min(1, Math.max(0, (d - s.len * 0.42) / (R - s.len * 0.42)));
      const k = t * t * (3 - 2 * t);
      h = s.elev * (1 - k) + h * k;
    }
  }
  return h;
}

// ---------------------------------------------------------------- scenery
// Generated once. Types: building, house, tree, palm, turbine, boat, lamp,
// balloon, rock, lighthouse handled separately in render via landmark.
export const SCENERY = [];
export const COUNTS_SCENERY = { buildings: 0, trees: 0, palms: 0, turbines: 0, boats: 0 };

function buildScenery() {
  const R = rng(20261219);
  const push = (o) => SCENERY.push(o);

  // City clusters: Palm Bay (dense, tall) + Lantern Village (warm, lower).
  const city = (cx, cy, rad, n, hMin, hMax, palette) => {
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()) * rad;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.8;
      const g = groundHeight(x, y);
      if (g < 3) continue;
      let nearStrip = false;
      for (const s of STRIPS) if (Math.hypot(x - s.x, y - s.y) < 430) nearStrip = true;
      if (nearStrip) continue;
      const tall = 1 - d / rad;
      push({ t: 'bld', x, y, z: g, w: 26 + R() * 30, d: 26 + R() * 30,
             h: hMin + R() * (hMax - hMin) * (0.35 + tall),
             rot: (R() * 0.5 - 0.25), c: palette[(R() * palette.length) | 0],
             seed: (R() * 1e9) | 0 });
      COUNTS_SCENERY.buildings++;
    }
  };
  city(650, 350, 700, 160, 24, 118, ['#e8e0d0', '#d9c8ae', '#c9d4dd', '#e5b8a0', '#b8c9c2', '#f0e6d2']);
  city(5480, 3880, 620, 96, 16, 62, ['#8a4a3a', '#a85f3f', '#7a3f36', '#c07a4a', '#6d4a52']);
  city(-4200, 4700, 420, 34, 14, 44, ['#cfc4ae', '#b8a888', '#a89a80']);

  // Houses scattered on low land near strips.
  for (let i = 0; i < 130; i++) {
    const s = STRIPS[(R() * 3) | 0];
    const a = R() * Math.PI * 2, d = 500 + R() * 1500;
    const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
    const g = groundHeight(x, y);
    if (g < 3 || g > 130) continue;
    push({ t: 'house', x, y, z: g, w: 20 + R() * 14, h: 11 + R() * 7,
           rot: R() * Math.PI, c: ['#f2e4c8', '#e8b4a0', '#cfe0d8', '#f7d9a8', '#ffffff'][(R() * 5) | 0],
           roof: ['#b84a32', '#8a5a3a', '#5a6d7a', '#c96a3a'][(R() * 4) | 0], seed: (R() * 1e9) | 0 });
    COUNTS_SCENERY.buildings++;
  }

  // Forest: rejection-sample land, denser on slopes, none in cities/strips.
  let placed = 0, guard = 0;
  while (placed < 1500 && guard++ < 30000) {
    const x = (R() * 2 - 1) * 7800, y = (R() * 2 - 1) * 7800 + 1600;
    const g = groundHeight(x, y);
    if (g < 4 || g > 430) continue;
    if (Math.hypot(x - 650, y - 350) < 820 || Math.hypot(x - 5200, y - 3600) < 660) continue;
    let nearStrip = false;
    for (const s of STRIPS) if (Math.hypot(x - s.x, y - s.y) < s.len * 0.62) nearStrip = true;
    if (nearStrip) continue;
    if (fbm(x / 900 + 31, y / 900 + 17) < 0.42 && R() < 0.75) continue; // clearings/fields
    const palm = g < 26 && R() < 0.45;
    push({ t: palm ? 'palm' : 'tree', x, y, z: g, h: palm ? 20 + R() * 12 : 22 + R() * 26,
           seed: (R() * 1e9) | 0, tone: R() });
    if (palm) COUNTS_SCENERY.palms++; else COUNTS_SCENERY.trees++;
    placed++;
  }

  // Turbines on the ridge.
  for (let i = 0; i < 14; i++) {
    const x = -2600 + (i - 6.5) * 190 + (R() - 0.5) * 90;
    const y = 2600 + Math.sin(i * 0.9) * 260 + (R() - 0.5) * 90;
    push({ t: 'turbine', x, y, z: groundHeight(x, y), h: 95, phase: R() * 6.28 });
    COUNTS_SCENERY.turbines++;
  }

  // Sailboats + a ferry on the water.
  for (let i = 0; i < 30; i++) {
    const a = R() * Math.PI * 2, d = 1400 + R() * 5200;
    const x = Math.cos(a) * d, y = 1200 + Math.sin(a) * d;
    if (groundHeight(x, y) > -4) continue;
    push({ t: 'boat', x, y, z: 0, rot: R() * Math.PI * 2, seed: (R() * 1e9) | 0,
           c: ['#ffffff', '#ffd166', '#ff8c69', '#7fd4f7'][(R() * 4) | 0] });
    COUNTS_SCENERY.boats++;
  }

  // Street lamps along the Palm Bay shore road + Lantern village.
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * Math.PI * 2;
    const x = 650 + Math.cos(a) * 860, y = 350 + Math.sin(a) * 690;
    const g = groundHeight(x, y);
    if (g > 2) push({ t: 'lamp', x, y, z: g, h: 16 });
  }
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2;
    const x = 5200 + Math.cos(a) * 680, y = 3600 + Math.sin(a) * 540;
    const g = groundHeight(x, y);
    if (g > 2) push({ t: 'lamp', x, y, z: g, h: 15 });
  }

  // Hot-air balloons drifting (animated in render).
  for (let i = 0; i < 6; i++) {
    push({ t: 'balloon', x: (R() * 2 - 1) * 4500, y: R() * 6000, z: 320 + R() * 260,
           c: ['#e8492f', '#f2994a', '#7b2ff7', '#0e9f8a', '#ffd166', '#1d6fb8'][i], phase: R() * 6.28 });
  }

  // Rocks in the shallows.
  for (let i = 0; i < 60; i++) {
    const a = R() * Math.PI * 2, d = 900 + R() * 6000;
    const x = Math.cos(a) * d, y = 1400 + Math.sin(a) * d;
    const g = groundHeight(x, y);
    if (g > -14 && g < 6) push({ t: 'rock', x, y, z: Math.max(g, -2), h: 8 + R() * 16, seed: (R() * 1e9) | 0 });
  }
}
buildScenery();

export { LANDMARKS };
