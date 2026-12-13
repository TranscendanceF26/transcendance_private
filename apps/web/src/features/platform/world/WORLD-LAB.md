# The live world (Pre-prep, The Grind) and the world lab

A real 3D scene (Three.js) behind ordinary DOM: terrain you walk on, ruins that hide and are hidden, weather on separate
depth planes moved by one wind, an athlete standing on the ground's own height function, a camera that rides the trail.
It is drawn at about 300 px high and scaled up with nearest sampling, which keeps the 16-bit look.

## Where it runs

- **My data** (`features/plan/quest/WorldHero.tsx`): the live world replaces the 2D scene for worlds that have a config
  (`worlds.ts`: `preprep`, `grind`). No new control: scrolling walks the athlete, and the world answers what the page
  already does. The lantern burns as bright as the share of today's quests that are done (saved state, so a reload shows
  the same light and plays nothing); "day complete" and a phase change make the athlete cheer and the lantern flare.
- **The 2D scene stays** as the fallback: reduced motion, no WebGL 2, a software renderer (no graphics acceleration), a
  lost GPU context, a failed chunk load (offline), a world without a config (`support.ts`). On one device,
  `localStorage.setItem('sz-world', '2d')` forces the 2D scene and `'live'` forces the live world (to compare, roll back,
  or record on a machine without a GPU). CI's headless Chrome has no GPU, so its console check sees the 2D scene: the
  live path is not exercised in CI.
- **Small screens and modest devices** (≤ 740 px wide, or ≤ 4 GB reported) get Lite: fewer layers, no point light, 30 fps.
- **The world lab** (`/world-lab`, dev only): both worlds with Full / Lite / Still, pause, and the debug view (route,
  walkable edges, foot contact, camera aim, hide each drawable). `?world=grind`, `?debug`. Its quest board is a mock.

The stage chunk (Three.js + the engine, about 520 kB, 133 kB gzipped) loads on demand on My data only and is excluded
from the PWA precache (`vite.config.ts`), so offline starts are unchanged.

## Rooms (My meals: the kitchen)

Indoor pages are work screens, so a room does not walk or follow the scroll. `room/room.ts` is a second, small engine:
depth layers on a 2D canvas (no WebGL, about 6 kB), built from the kitchen art pack and its registration file
(`room/kitchen.ts`, `public/world-lab/kitchen/`). The camera drifts a few pixels and, on a narrow screen, pans to the
athlete's station. It runs on any device, including CI's headless Chrome.

The page tells it three things (`plan/meals/KitchenScene.tsx`), all from the day's saved meals: where the athlete works
(chopping on My meals, stirring on a recipe), which plates are on the table (one per cooked meal), how bright the lamp
burns (cooked / planned). A meal that turns cooked while the page is open plays the taste-and-serve reaction once; when
every meal is cooked the fire is banked and the steam stops. Skipped meals and failed saves change nothing.

Reduced motion, or `sz-world = 2d`, keeps the page's original picture. `/world-lab?room=kitchen` shows the room alone.

Limits: the live room is the pack's modular kitchen, which is a different picture from the original still (sparser,
other framing). The athlete's cooking cels are 32×48 and are drawn about 2.5 to 2.8× larger than the room's pixels, so
the athlete looks blocky next to the furniture. On the pages the boards cover the middle of the room; the stove is
mostly hidden on a recipe. There is no seated pose yet for the end of the day (the athlete rests at the island).

## How it is built

A world is data (`config.ts`): route, anchors, one `height()` function, art, ridges, weather bands, pillars, painted
flat ruins, lava, columns, stairs, light, fog, what the athlete does at rest. `stage.ts` is the only engine.

| World | What its config adds |
|---|---|
| Pre-prep (`preprep.ts`) | Sky plate, three ridge strips, clouds and mist, grass and reeds, banner tower, painted arch / walls / ivy corners, the lookout cairn. The athlete stands and sometimes looks up the trail. |
| The Grind (`grind.ts`) | A rock causeway over a scrolling lava surface, basalt columns (one instanced mesh), ash and ember bands, light from below, stairs at the end. The athlete does sets of 8 push-ups whenever it stops. |

Athlete: back view walking away, front view walking back, profile across, planted settle, look-up idle, push-ups. Each
clip is anchored at its own pivot (the rear sheet's feet are on the frame's last row: pivot y = 48, the new views y = 44,
the push-up's near palm x = 23). The same 4 px fix is applied to the 2D scene (`plan/quest/worlds.ts`, `foot: 48`).

## Decisions taken

- The golden Pre-prep stays: `public/quest/worlds/preprep.webp` and its preview are now the pack's master, and the 2D
  scene's path was re-drawn on its paved road.
- No new button in the product. Pause / mode / debug exist only in the lab.
- "Push-ups instead of running" is read as: in The Grind the athlete still walks the causeway when you scroll (it has to
  reach the quests), and does push-ups on the spot at every stop instead of the standing idle. Say if it should be otherwise.

## Honest limits

- Checked only in headless Chromium with software WebGL, at 1440 px and 390 px. No real phone, no real GPU timing, no
  thermal or battery measure, no offline or context-loss run on a device. That is the next step.
- The Grind's sky, its columns and stairs, the rocks and cairn stones are generated shapes, not pack art.
- Painted ruins are flat cut-outs: seen edge-on they are thin. The arch is drawn at 1.75× the athlete's pixel size so
  its opening fits the trail.
- The Grind's 2D fallback and Still use the repo's / pack's existing pictures; the 2D path there was not re-authored.
- `public/world-lab/` (about 1.2 MB) ships in every build: it is now production art. Rename the folder when the lab's
  name stops making sense.
- There is no in-product pause for the world's motion; reduced-motion users get the static scene.

## Art still wanted

1. The Grind: a sky plate, far silhouettes (volcano, lava falls), a painted stair and gate, a brazier for the cairn.
2. Pre-prep: a painted banner tower and broken columns (the last stacked-box ruins), a higher-resolution arch.
3. Athlete: rear "look up", a cheer that fits each world, a transition into and out of the push-up.
