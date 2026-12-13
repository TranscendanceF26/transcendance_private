# World lab: Pre-prep as a live scene (dev fixture)

A proof for the "build a world, not an animated wallpaper" brief (v2, 13 Dec 2026). It is isolated: nothing in My data,
the plan pillar, the API or the MCP server changed. The route only exists in dev (`import.meta.env.DEV`), and Three.js is
loaded on demand by that page only, so the production bundle and the PWA precache are unchanged.

## See it

`pnpm dev:web`, then open http://localhost:5173/world-lab (add `?debug` for the debug view). No API or sign-in needed.

- Do nothing for a few seconds: clouds, valley mist, the banner, grass and reeds move on one wind; the camera drifts.
- Scroll: the athlete walks the trail at its own pace, past the banner tower, through the arch, and settles at the cairn.
- "Log (save fails)": nothing changes in the world. "Log (save succeeds)": the cairn's lantern lights and warms the
  cairn, the ground and the athlete, who cheers once. Reload: still lit, no replay.
- Full / Lite / Still, Pause motion, Debug view (route, walkable edges, foot contact, camera aim, hide each drawable).

## What is real

| Piece | How |
|---|---|
| Ground | One mesh built from `heightAt()` (preprep.ts). The athlete's feet sample the same function. |
| Ruins, arch, cairn, rocks, trees | Geometry in the depth buffer: they occlude and are occluded. |
| Sky, 3 ridges, 2 cloud bands, 2 valley mist banks, 1 near mist bank | Separate planes at their own depth and speed. The near bank sits between the mid pillar and the arch and fades as the camera reaches it. |
| Athlete | The existing pixel sheet as a yaw-only billboard, foot pivot on the ground, contact shadow, one walk frame per 36 cm. |
| Camera | Rides the trail behind the athlete (so it also goes through the arch), eased, ducks to look through the arch. |
| Light | Low warm sun + cool sky fill; the lantern is a point light (Full) that also tints the athlete. |
| Pixel look | The scene is drawn at about 300 px high (Lite: 216, 30 fps) and scaled up with nearest sampling. |

The world is data (`preprep.ts`: route, ruins, anchors, wind, fog); `stage.ts` is the engine. Another world should be
another config.

## Not done, and honest limits

- Every texture except the athlete and the two weather bands is a generated CANDIDATE (textures.ts), not approved art.
- Not wired into My data (that is the plan pillar's `WorldHero`): the quest board in the lab is a mock.
- The athlete sheet only has a back view: walking back plays the same frames, and there is no "look towards the next stop".
- Only checked in headless Chromium with software WebGL (desktop 1440 px and phone 390 px). No real phone, no real GPU
  timing, no offline / context-loss run yet. The debug panel's frame time is CPU time for update + draw calls only.
- The Grind is not built on it yet.

## Art requests (to make it Stepzero, not programmer art)

For the proof now:
1. Pre-prep master at full resolution (the repo only has a 580×326 WebP), plus a clean sky plate without clouds.
2. Stone, moss and ground tiles in the approved style (32 px tiles), and the banner emblem.
3. Athlete atlas additions with per-frame foot pivot: front and 3/4 walk, a "look up" idle, a settle frame.

Then: ridge / castle silhouettes as transparent strips, grass and reed tufts, the cairn lantern, and the same short
list for The Grind (lava surface, ash strip, dark rock tiles).
