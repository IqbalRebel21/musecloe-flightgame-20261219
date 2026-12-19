// data.js — every content table of Skyward Archipelago. Adding content is adding a row:
// 6 aircraft x 8 sorties x 6 sky/biome conditions multiply into 288 distinct flights,
// each sortie generating its own ring course, targets and weather from its seed.

// Six flyable aircraft. Stats are real: cruise/stall speeds, climb, turn rate, fuel
// burn and hull all feed the flight model; colours and shape drive the renderer.
export const AIRCRAFT = [
  { id: 'kestrel', name: 'Kestrel K-2 Trainer', role: 'Forgiving trainer', kind: 'prop',
    cruise: 62, stall: 24, climb: 9, turn: 0.85, accel: 14, fuel: 100, burn: 0.55, hull: 100,
    body: '#e8b13a', wing: '#c73e2e', accent: '#22303e', span: 1.0, desc: 'Slow, stable, sips fuel. Learn the islands.' },
  { id: 'albatross', name: 'Albatross Mailplane', role: 'Cargo & mail', kind: 'prop',
    cruise: 74, stall: 28, climb: 11, turn: 0.78, accel: 16, fuel: 140, burn: 0.7, hull: 120,
    body: '#e9e4d8', wing: '#2e6f8e', accent: '#c73e2e', span: 1.18, desc: 'Big wing, big tank, carries the post.' },
  { id: 'viper', name: 'Viper V-9 Racer', role: 'Ring racer', kind: 'prop',
    cruise: 108, stall: 38, climb: 18, turn: 1.25, accel: 26, fuel: 80, burn: 1.15, hull: 70,
    body: '#c73e2e', wing: '#f2f0e6', accent: '#14181e', span: 0.86, desc: 'Fast and twitchy. Built for slalom gold.' },
  { id: 'heron', name: 'Heron Seaplane', role: 'Water landings', kind: 'float',
    cruise: 58, stall: 22, climb: 8, turn: 0.8, accel: 13, fuel: 120, burn: 0.6, hull: 110,
    body: '#3f9e8f', wing: '#f0e6cf', accent: '#8a5a2b', span: 1.12, desc: 'Floats let it touch down on calm sea.' },
  { id: 'falcon', name: 'Falcon F-4 Jet', role: 'Swept-wing jet', kind: 'jet',
    cruise: 165, stall: 55, climb: 34, turn: 1.05, accel: 44, fuel: 160, burn: 2.1, hull: 90,
    body: '#9fb4c4', wing: '#5d7488', accent: '#e86a2a', span: 0.94, desc: 'Afterburner thirst, island in minutes.' },
  { id: 'moth', name: 'Moth Biplane', role: 'Stunt antique', kind: 'biplane',
    cruise: 48, stall: 18, climb: 7, turn: 1.35, accel: 11, fuel: 70, burn: 0.45, hull: 80,
    body: '#7a4a9e', wing: '#e8c85a', accent: '#2b1d3a', span: 0.92, desc: 'Two wings, turns on a coin, stalls like a leaf.' },
];

// Six sky/biome conditions. Each repaints sky, sea, terrain palette, fog and light,
// and some add weather rules: rain drag, storm gusts, night instrument flying.
export const SKIES = [
  { id: 'noon', name: 'Tropic Noon', skyTop: '#2f7fd0', skyMid: '#7ec3ee', horizon: '#dff2fb',
    sun: '#fff6d8', sunAz: 0.7, sunEl: 0.85, fog: '#cfe9f7', fogNear: 2600, fogFar: 7200,
    sea: '#1d7fa8', seaDeep: '#0f5d84', sand: '#ecd9a0', grass: '#58a34c', forest: '#2f6e35',
    rock: '#8d8578', snow: '#f4f8fb', city: '#c9b8a3', night: 0, rain: 0, gust: 0 },
  { id: 'dawn', name: 'Coral Dawn', skyTop: '#3a4a8e', skyMid: '#c96a7a', horizon: '#ffd9a0',
    sun: '#ffe9b0', sunAz: -0.9, sunEl: 0.16, fog: '#f2c9a8', fogNear: 2200, fogFar: 6400,
    sea: '#2a6f96', seaDeep: '#1a4f74', sand: '#e8c898', grass: '#6f9e4e', forest: '#3a6e3c',
    rock: '#96806e', snow: '#f7e8dc', city: '#d8bfa5', night: 0.15, rain: 0, gust: 0.2 },
  { id: 'desert', name: 'Ember Dusk', skyTop: '#4a3a7e', skyMid: '#d96a3a', horizon: '#ffc46a',
    sun: '#ffd27a', sunAz: 2.4, sunEl: 0.12, fog: '#e8a878', fogNear: 2000, fogFar: 6000,
    sea: '#3a6a8e', seaDeep: '#274e6e', sand: '#e0aa62', grass: '#a8873f', forest: '#6e6a35',
    rock: '#a06a4a', snow: '#f2dcc4', city: '#dcb08a', night: 0.2, rain: 0, gust: 0.4 },
  { id: 'snow', name: 'Frost Morning', skyTop: '#5a86b8', skyMid: '#a8c8e4', horizon: '#eef6fc',
    sun: '#ffffff', sunAz: 1.6, sunEl: 0.4, fog: '#e2eef8', fogNear: 1800, fogFar: 5600,
    sea: '#3a7a9e', seaDeep: '#26597c', sand: '#e8eef2', grass: '#9db8a4', forest: '#3d6355',
    rock: '#7e8a96', snow: '#ffffff', city: '#c4ccd4', night: 0, rain: 0, gust: 0.3 },
  { id: 'storm', name: 'Monsoon Storm', skyTop: '#2c3644', skyMid: '#55626e', horizon: '#9fb0ac',
    sun: '#cfd8d2', sunAz: 0.2, sunEl: 0.5, fog: '#8fa39e', fogNear: 1100, fogFar: 4200,
    sea: '#2c5f74', seaDeep: '#1c4356', sand: '#c9bd96', grass: '#4c7a44', forest: '#2c5630',
    rock: '#6e6a62', snow: '#dfe6ea', city: '#a89a88', night: 0.35, rain: 1, gust: 1 },
  { id: 'night', name: 'Lantern Night', skyTop: '#060d24', skyMid: '#12264e', horizon: '#2c4a72',
    sun: '#f2f4ff', sunAz: -1.8, sunEl: 0.55, fog: '#16283f', fogNear: 1600, fogFar: 5200,
    sea: '#0e3350', seaDeep: '#081f36', sand: '#5e6248', grass: '#274a2e', forest: '#17331f',
    rock: '#3d4450', snow: '#b9c9dc', city: '#6e6252', night: 1, rain: 0, gust: 0.1 },
];

// Eight sorties. kind decides the goal system: rings (slalom), drop (cargo crates),
// photo (low passes by landmarks), land (touch down at strips), mixed (rings + landing).
export const SORTIES = [
  { id: 'first', name: 'First Solo Circuit', kind: 'rings', sky: 'noon', rings: 6, par: 150,
    brief: 'Six gold rings over Palm Bay. Then land back home.', seed: 11 },
  { id: 'mail', name: 'Island Mail Run', kind: 'drop', sky: 'dawn', rings: 0, drops: 4, par: 240,
    brief: 'Drop four mail crates on the lit target pads. Low and slow wins.', seed: 23 },
  { id: 'slalom', name: 'Volcano Slalom', kind: 'rings', sky: 'desert', rings: 12, par: 210,
    brief: 'Twelve rings threading the Ember Peaks at dusk.', seed: 37 },
  { id: 'photo', name: 'Survey Photographer', kind: 'photo', sky: 'snow', rings: 0, photos: 5, par: 260,
    brief: 'Fly low past five landmarks to photograph them.', seed: 41 },
  { id: 'ferry', name: 'Three-Strip Ferry', kind: 'land', sky: 'noon', rings: 0, strips: 3, par: 300,
    brief: 'Touch down at all three island strips. Refuel at each.', seed: 53 },
  { id: 'storm', name: 'Monsoon Relief', kind: 'mixed', sky: 'storm', rings: 8, par: 280,
    brief: 'Eight rings in the storm, then land at North Strip.', seed: 67 },
  { id: 'night', name: 'Lantern Night Run', kind: 'mixed', sky: 'night', rings: 10, par: 260,
    brief: 'Ten lit rings over the night city. Trust your instruments.', seed: 71 },
  { id: 'grand', name: 'Grand Archipelago Tour', kind: 'rings', sky: 'dawn', rings: 18, par: 420,
    brief: 'Eighteen rings, every island, one tank if you are careful.', seed: 83 },
];

// Three landing strips on three islands (world metres; heading in radians, 0 = north).
export const STRIPS = [
  { id: 'palm', name: 'Palm Bay Intl', x: 0, z: 0, heading: 0, length: 980, width: 64, elev: 14 },
  { id: 'north', name: 'North Strip', x: -2700, z: 2100, heading: 0.7, length: 760, width: 52, elev: 26 },
  { id: 'ember', name: 'Ember Field', x: 2500, z: -1750, heading: -0.55, length: 720, width: 50, elev: 34 },
];

// Named landmarks: photo targets, minimap labels, and scenery anchors.
export const LANDMARKS = [
  { name: 'Palm Bay City', x: 520, z: 260, kind: 'city' },
  { name: 'Ember Peak', x: 1900, z: -900, kind: 'peak' },
  { name: 'Frost Crown', x: -2100, z: 1500, kind: 'peak' },
  { name: 'Coral Lighthouse', x: -950, z: -1250, kind: 'lighthouse' },
  { name: 'Turbine Ridge', x: 1250, z: 1650, kind: 'turbines' },
  { name: 'Sister Isles', x: -1500, z: -2600, kind: 'isles' },
  { name: 'Harbour Town', x: -2350, z: 1750, kind: 'city' },
  { name: 'Sunken Reef', x: 1500, z: -2900, kind: 'reef' },
];

// Score ranks and the medal table shown on the debrief panel.
export const RANKS = [
  { grade: 'S', min: 9000, label: 'Sky Captain' },
  { grade: 'A', min: 6500, label: 'Island Ace' },
  { grade: 'B', min: 4200, label: 'Mail Pilot' },
  { grade: 'C', min: 2200, label: 'Bush Flyer' },
  { grade: 'D', min: 0, label: 'Student Pilot' },
];

export const CONTROLS = [
  ['Arrows / WASD', 'pitch & bank'], ['Shift / Ctrl', 'throttle up / down'],
  ['Mouse drag', 'steer'], ['Wheel', 'throttle'], ['G', 'landing gear'],
  ['F', 'flaps'], ['Space', 'drop crate / brake'], ['C', 'chase / cockpit'],
  ['M', 'sound on/off'], ['P', 'pause'], ['Esc', 'hangar menu'],
];

export function skyById(id) { return SKIES.find((s) => s.id === id) || SKIES[0]; }
export function rankFor(score) { return RANKS.find((r) => score >= r.min) || RANKS[RANKS.length - 1]; }
