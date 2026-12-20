// SKYWARD ARCHIPELAGO — content tables. Every count in the README and the
// hangar is derived from these tables (8 aircraft, 12 sorties, 8 skies,
// 3 strips), so the numbers on screen are the numbers in the code.

// ---------------------------------------------------------------- aircraft
// kind drives the painter silhouette; stats drive the flight model.
// spd/stall in knots, turn deg/s at full bank, burn fuel/min at full throttle.
export const AIRCRAFT = [
  { id:'kestrel',  name:'Kestrel',  role:'Trainer',        kind:'prop',    color:'#e8492f', color2:'#ffd166', cruise:118, stall:52,  turn:34, burn:1.0, hull:100, climb:9,  desc:'Forgiving trainer, honest stall.' },
  { id:'albatross',name:'Albatross',role:'Mailplane',      kind:'prop',    color:'#f4f1e6', color2:'#1d6fb8', cruise:132, stall:58,  turn:28, burn:1.2, hull:120, climb:8,  desc:'The archipelago postman.' },
  { id:'viper',    name:'Viper',    role:'Ring Racer',     kind:'racer',   color:'#7b2ff7', color2:'#00e5ff', cruise:196, stall:74,  turn:46, burn:2.2, hull:80,  climb:14, desc:'Built to thread gold rings.' },
  { id:'heron',    name:'Heron',    role:'Seaplane',       kind:'float',   color:'#0e9f8a', color2:'#fff3d6', cruise:124, stall:55,  turn:27, burn:1.3, hull:110, climb:8,  desc:'Lands on water anywhere calm.', water:true },
  { id:'falcon',   name:'Falcon',   role:'Jet Courier',    kind:'jet',     color:'#c7d2e0', color2:'#e8492f', cruise:262, stall:96,  turn:38, burn:3.4, hull:100, climb:20, desc:'Swept wing, afterburner heart.' },
  { id:'moth',     name:'Moth',     role:'Biplane',        kind:'biplane', color:'#b5651d', color2:'#f7e3b0', cruise:96,  stall:44,  turn:40, burn:0.8, hull:90,  climb:7,  desc:'Slow, sweet, turns on a coin.' },
  { id:'condor',   name:'Condor',   role:'Twin Freighter', kind:'twin',    color:'#3f5a36', color2:'#e8dcc0', cruise:148, stall:66,  turn:22, burn:2.0, hull:160, climb:9,  desc:'Two engines, carries anything.' },
  { id:'sparrow',  name:'Sparrow',  role:'Glider',         kind:'glider',  color:'#ffffff', color2:'#ff8c42', cruise:104, stall:40,  turn:36, burn:0.0, hull:70,  climb:5,  desc:'No engine. Ride the ridge lift.', glider:true },
];

// ---------------------------------------------------------------- skies
// Palette per time of day. sun: [x 0..1 across frame, y 0..1 down], glow size.
export const SKIES = [
  { id:'noon',   name:'Tropic Noon',   top:'#1b6fd1', mid:'#4db2f0', hor:'#cdeffd', sun:[0.78,0.16], sunC:'#fffbe8', glow:0.55, fog:'#bfe9f7', sea:'#0b7ea8', seaHi:'#7fe3f2', land:1.00, amb:1.00, stars:0,   cloud:'#ffffff', cloudSh:'#bcd9ea' },
  { id:'dawn',   name:'Coral Dawn',    top:'#3a4a8f', mid:'#e2703a', hor:'#ffd9a0', sun:[0.70,0.52], sunC:'#ffe9b8', glow:1.00, fog:'#f2b98a', sea:'#2a5f8a', seaHi:'#ffb37a', land:0.82, amb:0.85, stars:0.15,cloud:'#ffe4d2', cloudSh:'#e0a184' },
  { id:'dusk',   name:'Ember Dusk',    top:'#2b2350', mid:'#a63d63', hor:'#ff9e57', sun:[0.24,0.55], sunC:'#ffc46b', glow:1.00, fog:'#c97a6a', sea:'#274b73', seaHi:'#ff9e57', land:0.70, amb:0.72, stars:0.35,cloud:'#e8a0a8', cloudSh:'#7a4a6a' },
  { id:'night',  name:'Lantern Night', top:'#050914', mid:'#0d1b3a', hor:'#274b73', sun:[0.82,0.18], sunC:'#f4f7ff', glow:0.35, fog:'#16283f', sea:'#0a2a44', seaHi:'#ffd166', land:0.42, amb:0.45, stars:1,   cloud:'#1c2f4d', cloudSh:'#0d1b3a', moon:true, lamps:true },
  { id:'aurora', name:'Aurora Night',  top:'#030b18', mid:'#0a2a3a', hor:'#14524a', sun:[0.18,0.20], sunC:'#eafff4', glow:0.30, fog:'#123a3a', sea:'#08283a', seaHi:'#5fffc4', land:0.45, amb:0.50, stars:1,   cloud:'#14303f', cloudSh:'#0a2233', moon:true, lamps:true, aurora:true },
  { id:'storm',  name:'Monsoon Storm', top:'#33424f', mid:'#5a6d7a', hor:'#9fb4ba', sun:[0.60,0.22], sunC:'#e8f0f0', glow:0.25, fog:'#8fa5ab', sea:'#2e5566', seaHi:'#cfe8e8', land:0.72, amb:0.70, stars:0,   cloud:'#6d828c', cloudSh:'#42525c', rain:true },
  { id:'frost',  name:'Frost Morning', top:'#7fb2dd', mid:'#c4dff2', hor:'#fff2df', sun:[0.30,0.34], sunC:'#fff6e0', glow:0.70, fog:'#dcebf5', sea:'#4a86ad', seaHi:'#eaf7ff', land:0.95, amb:0.95, stars:0,   cloud:'#ffffff', cloudSh:'#c9dcec', frost:true },
  { id:'golden', name:'Golden Hour',   top:'#2f5da8', mid:'#e88a52', hor:'#ffe3ae', sun:[0.80,0.46], sunC:'#fff0c0', glow:1.10, fog:'#f2c184', sea:'#14608c', seaHi:'#ffd166', land:0.90, amb:0.92, stars:0,   cloud:'#fff0dc', cloudSh:'#e5ac84' },
];

// ---------------------------------------------------------------- strips
// World units: metres. x east, y north. heading = runway direction (deg, 0=N).
export const STRIPS = [
  { id:'palm',   name:'Palm Bay Strip',    x:0,     y:0,     hdg:20,  len:900,  elev:14 },
  { id:'ember',  name:'Ember Field',       x:-4200, y:5200,  hdg:115, len:800,  elev:46 },
  { id:'lantern',name:'Lantern Village',   x:5200,  y:3600,  hdg:295, len:760,  elev:22 },
];

// ---------------------------------------------------------------- sorties
// type: rings | drop | photo | ferry | landing | mixed. sky = index into SKIES.
export const SORTIES = [
  { id:'s01', name:'First Post',        type:'rings',   sky:0, goals:6,  par:150, seed:11, brief:'Thread 6 gold rings over Palm Bay.' },
  { id:'s02', name:'Coral Mail Run',    type:'drop',    sky:1, goals:4,  par:210, seed:23, brief:'Parachute 4 mail crates onto lit pads.' },
  { id:'s03', name:'Volcano Slalom',    type:'rings',   sky:2, goals:9,  par:200, seed:37, brief:'9 rings around Ember Peak at dusk.' },
  { id:'s04', name:'Lantern Night Run', type:'rings',   sky:3, goals:8,  par:220, seed:41, brief:'Neon rings over the lantern city.' },
  { id:'s05', name:'Aurora Courier',    type:'mixed',   sky:4, goals:7,  par:260, seed:53, brief:'Rings and drops under the aurora.' },
  { id:'s06', name:'Monsoon Relief',    type:'drop',    sky:5, goals:5,  par:240, seed:67, brief:'Rain, gusts, 5 relief crates.' },
  { id:'s07', name:'Frost Survey',      type:'photo',   sky:6, goals:5,  par:230, seed:71, brief:'Low photo passes over 5 landmarks.' },
  { id:'s08', name:'Golden Ferry',      type:'ferry',   sky:7, goals:3,  par:300, seed:83, brief:'Touch down at all 3 strips.' },
  { id:'s09', name:'Reef Photographer', type:'photo',   sky:0, goals:6,  par:240, seed:97, brief:'Photograph reef, lighthouse, harbor.' },
  { id:'s10', name:'Dawn Precision',    type:'landing', sky:1, goals:3,  par:180, seed:103,brief:'3 graded landings, greased is gold.' },
  { id:'s11', name:'Grand Tour',        type:'mixed',   sky:7, goals:10, par:360, seed:109,brief:'Everything, everywhere, golden hour.' },
  { id:'s12', name:'Storm Chaser',      type:'rings',   sky:5, goals:10, par:230, seed:127,brief:'10 rings through the monsoon.' },
];

// ---------------------------------------------------------------- landmarks
export const LANDMARKS = [
  { name:'Palm Bay City',   x:650,   y:350,   kind:'city' },
  { name:'Ember Peak',      x:-4600, y:6100,  kind:'volcano' },
  { name:'Frost Crown',     x:-1500, y:8200,  kind:'peak' },
  { name:'Coral Lighthouse',x:1900,  y:-1500, kind:'lighthouse' },
  { name:'Turbine Ridge',   x:-2600, y:2600,  kind:'turbines' },
  { name:'Sister Isles',    x:3600,  y:-2600, kind:'isles' },
  { name:'Harbor Bridge',   x:1500,  y:900,   kind:'bridge' },
  { name:'Lantern Village', x:5200,  y:3600,  kind:'village' },
  { name:'Coral Reef',      x:2600,  y:-3600, kind:'reef' },
];

export const RANKS = [
  { min:9000, label:'S — Sky Captain' },
  { min:6500, label:'A — Archipelago Ace' },
  { min:4200, label:'B — Mail Pilot' },
  { min:2200, label:'C — Island Hopper' },
  { min:0,    label:'D — Student Pilot' },
];

export const COUNTS = {
  aircraft: AIRCRAFT.length,
  sorties: SORTIES.length,
  skies: SKIES.length,
  strips: STRIPS.length,
  landmarks: LANDMARKS.length,
  combos: AIRCRAFT.length * SORTIES.length * SKIES.length,
};
