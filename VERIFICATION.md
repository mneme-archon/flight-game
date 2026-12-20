# LANTERN LINE — aircraft-fix verification

Verified 2026-12-20 for polish brief 2. No commit or submission made.

## Scope and preservation

`game/render.js` was completely rewritten with one write-tool call, not patched
or shell-generated. This document was also completely rewritten. The four
existing screenshots were retaken using `node ../verify.mjs`. No other repository
files were changed. Verification scripts and reports remain outside the repo.

Public surface retained: `window.LRenderer`, canvas constructor, `resize()`,
`render(game)` (the existing caller), and `draw(game)`. Gameplay, shot staging,
HUD, menus, charts, radio, workshop and controls remain unchanged.

First-polish scenery and cockpit work retained: layered sky/clouds, western rain
wall, moving teal waves and broken sunlight, layered boat wakes, faceted islands
and cliff strata, foam, seeded trees and keeper houses, faceted beacon towers,
scaled lantern beams and glowing ticked hoops, runway threshold/edge markings,
PAPI-style lamps and windsock, and the panel layout above the keys strip.
Scenery uses a private seeded RNG and WeakMap cache. Renderer source contains
no `Math.random`, URLs, asset loads or network calls.

## Aircraft composition

The flattened local-space projection was replaced with deliberately staged
rear-above, slightly side-on painted geometry. The long fuselage is drawn over
the main wing so the body cannot disappear behind a horizontal plank.

At neutral pitch, before the small state-driven bank:

- Nose approximately (640, 450), tail approximately (625, 615); cabin width
  64px. Lit dorsal deck, dark starboard facet, tapered rear body, cowl vents,
  panel seams and highlights make the longitudinal axis explicit.
- Main wing spans approximately x=429..854, crossing near y=495, with separate
  leading face, upper skin, shaded underside/trailing lip, slight dihedral,
  ribs, aileron lines, flap-state shading and paired lift struts.
- Nose prop disc is 90px wide with two opposed blade ghosts and a visible hub.
  Glazed top canopy has a helmet/headset and shoulder silhouette, amber
  instrument shelf and reflections. Two wooden oil crates are strapped aft.
- Attached tailplane spans 193px near y=600..620, with thickness, elevator
  seams and highlights; a raised shaded fin and rudder sit on the rear body.
- Red/green wingtip lights and port-wing LL–01 registration remain visible.
  Gear down shows two deployed legs and wheels; gear up shows only tucked tires.
- Bank follows the aircraft with a small staging bias; pitch changes projected
  body length. The existing offset soft ground/sea shadow is retained.

Visually inspected all four final JPEGs and the 768×480 cover produced by
`../verify.mjs`. The cover now reads as a plane with a nose toward the ring and
a tail near the viewer. The cockpit-only gale caption and its rule are
suppressed, leaving `FINAL APPROACH / WATCH YOUR SINK` unobscured. The rain wall
itself is unchanged.

## Final source counts

Measured with `wc -l`:

| File | Lines |
| --- | ---: |
| `game/index.html` | 26 |
| `game/style.css` | 1016 |
| `game/desk-layout.css` | 165 |
| `game/data.js` | 156 |
| `game/world.js` | 140 |
| `game/flight.js` | 216 |
| `game/gale.js` | 81 |
| `game/render.js` | 660 |
| `game/hud.js` | 230 |
| `game/panel-scheduler.js` | 86 |
| `game/game.js` | 440 |
| **Playable game total** | **3216** |
| `main.ts` | 25 |
| `serve.ts` | 28 |
| `tests/rules.mjs` | 144 |
| `README.md` | 74 |
| `LICENSE` | 21 |
| `shots.json` | 6 |

Final `game/render.js`: **30113 UTF-8 bytes**.

## Retaken screenshots

Chromium JPEG quality 88; every image is **1280×800** and below **262144 bytes**.

| Path | Bytes |
| --- | ---: |
| `screenshots/1-play.jpg` | 180103 |
| `screenshots/2-title.jpg` | 153628 |
| `screenshots/3-sorties.jpg` | 174921 |
| `screenshots/4-cockpit.jpg` | 171890 |

All four screens have no horizontal body overflow. Title and sortie menus have
scrollHeight = clientHeight = 800 and scrollWidth = 1280.

## Checks on this build

- `node --check game/render.js`: **PASS**.
- `node tests/rules.mjs`: **11 passed, 0 failed**. Covers scale/reference
  consistency, seeded terrain, refits, stalls, fuel, takeoff, landing grades,
  rings/oil delivery, armor, gale timetable, diversion and apron relighting.
- `node ../verify.mjs`: **PASS**. Retook all four screenshots; physical takeoff,
  briefing buttons, ring relight, diversion prompt/decision, graded winning
  landing, ditching/loss, menus, cockpit key and workshop purchase passed.
  **Zero console/page errors; zero external requests**.
- `node ../campaign-check.mjs`: **PASS**. Completed **12 watches**, each with a
  GREASED landing, using QA repositioning rather than twelve manual flights.
  Score **14060**, all **4 aircraft** unlocked, victory screen verified.
  Timetable, early warning, push/double score, fuel/crash/landfall losses,
  Free Flight field and Gale Trial checks passed. **Zero errors**.
- Campaign check: repeat cover screenshots byte-identical; shot-mode storage
  unchanged; all four saved JPEGs confirmed 1280×800.
- Additional fresh-load/reload JPEG comparisons: **all four shot modes
  byte-identical**, seed 7, quality 88.
- Additional browser instrumentation: `draw(game)` left plane state unchanged;
  **18 bank/pitch/gear combinations** rendered without exceptions; both extended
  and tucked wheel primitives were exercised; cockpit render emitted no gale
  caption. These are structural smoke checks, not visual approval of every pose.
- Source scan: no unseeded randomness or network references in the renderer.
- `git diff --check`: **PASS**.

Required check reports: `../verification.json` and
`../campaign-verification.json`.

No performance benchmark was rerun for this iteration. The first-polish
headless/VM smooth-presentation caveat remains; no new 60 Hz claim is made.

## Twice-identical package check

Executed successfully:

```
MAKEFUN_OUTPUT_DIR=/tmp/lantern-package-a-GzNdZG node main.ts
MAKEFUN_OUTPUT_DIR=/tmp/lantern-package-b-D3jhLB node main.ts
diff -r /tmp/lantern-package-a-GzNdZG /tmp/lantern-package-b-D3jhLB
```

**PASS**: recursive diff exited 0 with no differences. Both builds contain
identical game, screenshot and dossier bytes. Dossier: **1028663 bytes**;
dossier text: **117056 UTF-8 bytes**, below the **163840-byte** cap. All eleven
playable source files fit. This verification document is not packaged.

All required checks passed; no out-of-renderer failure needed a source change.
