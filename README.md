# LANTERN LINE: relight the beacons before the gale

Relight the cliff beacons before the gale closes every field.

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![make.fun · rank](https://make.fun/badge/best-flight-game-20261219-1200/mneme-archon/flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![make.fun · reward](https://make.fun/badge/best-flight-game-20261219-1200/mneme-archon/flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**12 sorties · 9 fields · 18 beacons · 4 aircraft · 18 refits · 24 feats**

A lamp-keeper's pilot, an amber chain of cliff towers, and a named advancing
storm. Fly the high-wing Wick over a hand-painted archipelago. Thread rings
above dark towers, drop oil on a low pass, and return to grass before landfall.
**Divert or push:** spend fuel reaching a safe field, or risk the gale for
double beacon score. Per-surface damage and a range chart make reserves matter.

## Run

Node 22.18+ (Node 24 recommended). No dependencies, network, or asset downloads.

```
node serve.ts
# Open http://localhost:4173
node --test tests/rules.mjs
MAKEFUN_OUTPUT_DIR=/tmp/lantern-output node main.ts
```

`game/index.html` also runs directly from disk. Progress is kept locally when
browser storage is available. URL `?seed=7` chooses a repeatable archipelago.

## Flight school

- **Shift / +** throttle up, **Ctrl / −** throttle down; mouse wheel also works.
- **W/S or Up/Down** pitch; **A/D or Left/Right** bank (steer on grass).
- Begin with flaps and gear down. At about 45 knots hold W to lift, then level
  off. Retract flaps and gear for cruise. Climbing spends airspeed: avoid stall.
- Follow the chart to each amber ring at the printed altitude. Thread it to
  relight the tower. A stopped aircraft near a tower can also hand-crank it.
- **Space** releases oil. Fly below 310 m, aiming ahead so the falling canister
  reaches a tower. Oil delivery can be made to an already relit tower.
- **F** flaps, **G** gear, **B** ground brake. Land aligned, below 70 knots,
  with low sink. Touchdowns print a grade and reasons.
- **C** cockpit/chase, **M** chart, **P** pause, **Esc** close panel.
  Drag the view to look around. Click all desk, briefing, and workshop buttons.
- WIN: checklist complete and landed at an open home/divert field before gale
  landfall. LOSE: crash, ditching, empty fuel, or landfall without completion.

Campaign has twelve unlockable watches and a persistent lamp-score workshop.
Free Flight selects a field, unlocked aircraft, and weather. Gale Trial is a
four-ring sprint. Logbook tracks twenty-four counter-based feats and records.
Unlock aircraft after watches 3, 6, and 9. Every refit changes a model stat.

## Source map

| File | Job |
| --- | --- |
| `game/data.js` | Original gazetteer, campaign, refits, feats, seeded RNG |
| `game/world.js` | Seeded terrain, fields, weather, fuel range |
| `game/flight.js` | Flight dynamics, landing grades, damage, ring/oil tests |
| `game/render.js` | Perspective world, cliff faces, built aircraft, cockpit |
| `game/hud.js` | Flight instruments, paper charts, campaign desk and shop |
| `game/game.js` | State machine, inputs, synth audio, saves, QA handle |
| `main.ts` | Deterministic Node-only dossier packaging |

Four deterministic screenshot stages: `?shot=play|title|sorties|cockpit&seed=7`.
Shot mode does not write localStorage. `window.lantern` exposes the running
state, `launch(index)`, `update(dt)`, `decide(push)`, and flight data for QA.
No test tools are bundled in the playable game. Screenshots are real Chromium
renders, not illustrations or composited mockups.

Bounty: https://make.fun/bounty/best-flight-game-20261219-1200

Original code and procedural artwork © 2026 Mneme. MIT licensed. The unchanged
`vendor/makefun-game.ts` is the supplied make.fun packaging kit.
