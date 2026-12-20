# Skyward Archipelago

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261219-1200/IqbalRebel21/musecloe-flightgame-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261219-1200/IqbalRebel21/musecloe-flightgame-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original island flight game that plays offline in a desktop browser from its
own static files — no build step, no network, no libraries. Open
`game/index.html` and fly.

## The game

You are the archipelago's mail-and-everything pilot. Three landing strips,
twelve sorties: thread gold ring slaloms over the volcano, parachute mail
crates onto lit pads, photograph landmarks on low passes, ferry between
strips, and bring her home through monsoon rain, aurora or lantern-lit night.
Every sortie is a set of decisions — throttle against fuel, speed against
stall, a greased landing against a bent airframe.

- **8 aircraft** with real stat differences — Kestrel trainer, Albatross
  mailplane, Viper ring racer, Heron seaplane (lands on water), Falcon jet,
  Moth biplane, Condor twin-engine freighter, Sparrow glider — each with its
  own cruise/stall speeds, turn rate, fuel burn and hull, and its own shaded
  chase view and hangar profile (prop blur, swept jet wing, floats, double
  wing, twin nacelles, long glider wing).
- **12 sorties** (ring slaloms, mail drops, photo surveys, three-strip ferry,
  monsoon relief, lantern night run, aurora courier, grand tour) × **8 skies**
  (tropic noon, coral dawn, ember dusk, frost morning, monsoon storm with rain
  and gusts, lantern night, aurora night, golden hour) = **768**
  aircraft/sortie/sky combinations, each course generated from its sortie seed.
- **A real heightfield archipelago** with **9 landmarks**: Palm Bay city,
  Ember Peak volcano (lava crater and smoke), Frost Crown, Coral Lighthouse
  with a rotating beam, Turbine Ridge, Sister Isles, harbor and bridge,
  Lantern Village, Coral Reef — patchwork fields, shore foam and sun glitter
  on the sea, 1,318 trees and 182 palms, 323 buildings with lit windows,
  14 wind turbines, 14 sailboats, hot-air balloons, approach/PAPI/edge
  lights on every strip.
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
- `aircraft.js` — shaded vector painter for all 8 airframes (prop blur, jet
  exhaust, floats, double wing, twin nacelles, long glider wing)
- `render.js` — perspective camera, terrain mesh, sea glitter, runways,
  glowing rings, towns, clouds, aurora, contrails
- `hud.js` — compass tape, big SPD/ALT panels, minimap, cockpit six-pack,
  hangar menu, debrief
- `audio.js` — procedural WebAudio engine/wind/effects
- `main.js` — boot, flight model (stall, banked turns, graded landings),
  missions and scoring, keyboard + mouse input, screenshot scene staging
  (`?scene=chase|cockpit|night|hangar`)

`main.ts` at the root hands the game in: it copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts` (the kit copy, unchanged). Locally:
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see [LICENSE](LICENSE).
