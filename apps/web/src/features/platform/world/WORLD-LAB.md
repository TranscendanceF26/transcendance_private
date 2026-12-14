# The live world (Pre-prep, The Grind) and the world lab

A real 3D scene (Three.js) behind ordinary DOM: terrain you walk on, ruins that hide and are hidden, weather on separate
depth planes moved by one wind, an athlete standing on the ground's own height function, a camera that rides the trail.
It is drawn at about 300 px high and scaled up with nearest sampling, which keeps the 16-bit look.

## Where it runs

- **My data** (`features/plan/quest/WorldHero.tsx`): the live world replaces the 2D scene for worlds that have a config
  (`worlds.ts`: `preprep`, `grind`, `reverse`, `stepzero`, `leanbulk`, `reset`, `disney`). No new control: scrolling walks the athlete, and the world answers what the page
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

A room is its approved picture, untouched. `room/room.ts` is a second, small engine (2D canvas, no WebGL, about 6 kB)
that only adds what moves, on the picture's own pixel grid: fire in both stove doors (a small cellular fire) and the
light it throws, steam off the pot, snow behind the window glass (cut by a mask taken from the picture, so it never
crosses a mullion, the lantern or the plant), four lamps that breathe, dust in the lamp light, glints on the copper.
The athlete does one thing: sets of push-ups on the open floor, in a loop. No stations, no walking, no camera move.
`room/kitchen.ts` holds the positions; it runs on any device, including CI's headless Chrome.

The page tells it two things (`plan/meals/KitchenScene.tsx`), both from the day's saved meals: how bright the main
lamps burn (cooked / planned), and whether every meal is cooked (then the fire burns low and the pot stops steaming).

Reduced motion, or `sz-world = 2d`, shows the same picture without motion. `/world-lab?room=kitchen` shows the room alone.

Limits: the effects sit on a flat picture, so nothing in it has depth and nothing painted moves (the herbs, the towel).
The athlete's cels are 32×48 drawn 7× larger, against a picture whose pixels are about 3 px: he is chunkier than the
room. On a phone the cards cover the room on the list page, so the athlete is hidden there.

## How it is built

A world is data (`config.ts`): route, anchors, one `height()` function, art, ridges, weather bands, pillars, painted
flat ruins, lava, columns, stairs, light, fog, what the athlete does at rest. `stage.ts` is the only engine.

| World | What its config adds |
|---|---|
| Pre-prep (`preprep.ts`) | Sky plate, three ridge strips, clouds and mist, grass and reeds, banner tower, painted arch / walls / ivy corners, the lookout cairn. The athlete works on the spot: it is already at the edge of the ledge, doing burpees: one painted 10-cel loop (`athlete-burpee-profile-right.png`), the jump included, with its own per-cel durations. The camera starts far behind, comes in with the scroll, and ends over its head on the whole valley. |
| The Grind (`grind.ts`) | A rock causeway over a scrolling lava surface, basalt columns (one instanced mesh), ash and ember bands, light from below, stairs at the end. The athlete works on the spot: on a rock platform with a mini gym (a rack, a bench, dumbbells), it curls a bar, facing us: a painted 8-cel loop (`athlete-curl-front.png`) with the bar and the arms in the cels, fast up and slow down. Same camera move: far, closer with the scroll, then over its head. |
| Reverse Diet (`reverse.ts`) | "The climb back toward the light": two flights of real steps and a landing (one block per step, its top exactly where `height()` puts the feet), stone posts, a sea of clouds below (a floor plane and five cloud bands), the snow peaks beyond, and a gate on the summit with the sun inside it. The camera rides low and looks up the stairs. The athlete runs up (7 m/s) and never glances aside. The further it climbs, the closer the camera comes; at the top it is just over the athlete's head, looking out over the cloud sea and the peaks through the gate (a lens shift keeps that horizon above the quest board; the athlete itself is then below the frame). It reuses the golden pack (stone, ground, sky, ridges, clouds); the gate is plain blocks. |
| Step Zero (`stepzero.ts`) | "Hold your balance. Choose what comes next": a flat path along a lake at sunset, a wooden fence, blossom trees shedding petals across the path, the castle and its waterfall across the water, the sun's glitter trail on the lake, and a deck on a headland where the path ends. The athlete is happy here: it hops with both arms up when idle, runs fast with the scroll, and at the end of the deck jumps into the lake (the splash lands as the quest board comes into view). It then stays in the water, only its head out, bobbing and facing the shore: scrolling back does not bring it out, and with no board to clear the camera looks out over the lake. It reuses the golden pack; the water, the glitter, the trees and the wood are generated. |
| Lean Bulk (`leanbulk.ts`) | "Build the engine. Fuel it well": a forge-gym on a cliff at night. A stone terrace lit by nine braziers (flames that flicker on their own, three of them real lights in Full), racks of barbells and benches in dark iron, columns, sparks in the air, a sea of clouds below, and a wall with a carved, fire-lit relief of an athlete flexing (a generated pixel texture). The route is short and dead straight. The athlete does push-ups at the start; the first scroll sends it the whole way in ONE forward roll (a generated tucked-ball cel that turns as it moves), it goes straight into push-ups at the foot of the statue, and it stays there: scrolling back does not bring it back. It reuses The Grind's rock tile; everything else is generated shapes. |
| Reset (`reset.ts`) | "A short block, on purpose. The desert is temporary": dunes at sunset under a huge low sun, sandstone ruins (an arch, columns, fallen drums), sand streaming across the trail, and a colossal stone head half buried where the trail ends. The head is a generated pixel relief in the world's own style: a pharaoh's head (striped nemes with its lappets, the cobra on the brow, kohl-lined eyes, the false beard), toppled to one side and half buried. The athlete jogs (4.4 m/s) holding two tall Egyptian staffs: each stands in a hand, with a fist on the shaft, and lifts with that arm's swing. On arrival the camera stays level and pulls back, so the athlete and the head both sit above the quest board. The sand, the sandstone, the sky, the sun, the head and the staffs are generated. |
| Disneyland (`disney.ts`) | "Look how far you have come": the final destination, and it is a party. The rooftop terrace of the golden castle, above the clouds at night: the castle's blue spires all round, a gold-edged red carpet, five garlands of coloured lights, confetti, fireworks, stars and a moon, and at the end a banquet table (caviar in gold bowls, goblets, champagne, a three-tier cake, candles) open on the view. The athlete is the sheet's muscular one, drawn 1.25× bigger, and it celebrates whenever it stands still. On arrival the camera stays level, so the athlete, the banquet and the view sit above the quest board. Everything but the cloud bands, the ridge strip and the athlete is generated shapes. |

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
- The Grind's and Reverse Diet's 2D fallback and Still use the repo's / pack's existing pictures; the 2D paths there were not re-authored.
- The Grind, Reverse Diet, Step Zero, Lean Bulk, Reset and Disneyland were only checked in the lab: no test account is in those phases.
- In the push-up worlds (The Grind, Lean Bulk) the camera aims lower on arrival, so the push-ups stay above the quest board.
- `public/world-lab/` (about 1.2 MB) ships in every build: it is now production art. Rename the folder when the lab's
  name stops making sense.
- There is no in-product pause for the world's motion; reduced-motion users get the static scene.

## Art still wanted

1. The Grind: a sky plate, far silhouettes (volcano, lava falls), a painted stair and gate, a brazier for the cairn.
2. Pre-prep: a painted banner tower and broken columns (the last stacked-box ruins), a higher-resolution arch.
3. Athlete: rear "look up", a cheer that fits each world, a transition into and out of the push-up.
