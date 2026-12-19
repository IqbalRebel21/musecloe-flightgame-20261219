# Skyward Archipelago

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261219-1200/IqbalRebel21/musecloe-flightgame-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261219-1200/IqbalRebel21/musecloe-flightgame-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original island flight game that plays offline in a desktop browser from its
own static files — no build step, no network, no libraries. Open
`game/index.html` and fly.

## The game

You are the archipelago's mail-and-everything pilot. Three islands, three
landing strips, eight sorties: thread gold ring slaloms over the volcano,
parachute mail crates onto lit pads, photograph landmarks on low passes, ferry
between strips, and bring her home through monsoon rain or lantern-lit night.
Every sortie is a set of decisions — throttle against fuel, speed against
stall, a greased landing against a bent airframe.

- **6 aircraft** with real stat differences — Kestrel trainer, Albatross
  mailplane, Viper ring racer, Heron seaplane (lands on water), Falcon jet,
  Moth biplane — each with its own cruise/stall speeds, turn rate, fuel burn
  and hull.
- **8 sorties** (ring slalom, mail drop, photo survey, three-strip ferry,
  storm relief, night run, grand tour) × **6 skies** (tropic noon, coral
  dawn, ember dusk, frost morning, monsoon storm with rain and gusts, lantern
  night) = **288** aircraft/sortie/sky combinations, each course generated
  from its sortie seed.
- **A real heightfield archipelago**: Palm Bay city, Ember Peak, Frost Crown,
  Coral Lighthouse, Turbine Ridge, Sister Isles — patchwork fields, ~950
  trees, 230 town buildings with lit windows, wind turbines, sailboats.
- **Honest flight model**: banked turns, stall with nose-drop, gear/flap drag,
  fuel burn, hull damage and smoke, ground roll, take-off, graded landings
  (greased/firm/hard), refuel and repair on touchdown, engine-out glides.
- **Two cameras**: chase view with the aircraft large in frame, and a cockpit
  with a lit six-pack — attitude ball, airspeed, altimeter, heading, vertical
  speed, fuel/throttle/hull/RPM strips and annunciator lamps.
- **Full HUD**: compass tape with HDG readout, SPD/ALT tapes with big digital
  values, mission panel with goal pips, minimap of the real islands, target
  diamond with distance, stall/low-fuel/gear warnings, score vs par time.
- **Procedural WebAudio**: engine hum following throttle, wind rush, ring
  chimes that rise with your combo, delivery thuds, warning beeps. No audio
  files.
- **Rank debrief** after every sortie: S Sky Captain down to D Student Pilot.

## Controls

| Key | Action |
|---|---|
| Arrows / WASD | pitch & bank |
| Shift / Ctrl | throttle up / down |
| Mouse drag / wheel | steer / throttle |
| G | landing gear |
| F | flaps |
| Space | drop mail crate (brake on ground) |
| C | chase / cockpit camera |
| M / P / Esc | sound / pause / hangar |

In the hangar: ◀ ▶ choose aircraft, ↑ ↓ choose sortie, Enter to fly.

## Source layout

One job per file under `game/src/`:

- `data.js` — aircraft, skies, sorties, strips, landmarks, ranks (all content tables)
- `world.js` — deterministic island heightfield, airfield pads, scenery generation
- `aircraft.js` — flight model (stall, banked turns, landings) + aircraft painter
- `missions.js` — ring courses, drop pads, photo goals, scoring and ranks
- `render.js` — perspective camera, terrain mesh, runways, rings, towns, clouds
- `hud.js` — compass/tape HUD, minimap, cockpit gauges, hangar menu, debrief
- `input.js` — keyboard + mouse flight controls
- `audio.js` — procedural WebAudio engine/wind/effects
- `main.js` — boot, screen flow, fixed-step loop, screenshot scene staging

`main.ts` at the root hands the game in: it copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts` (the kit copy, unchanged). Locally:
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see [LICENSE](LICENSE).
