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
| Athlete | Pixel billboards on the ground with a contact shadow, one walk frame per 36 cm. Back view walking away, front view walking back, profile across, a planted settle and a look-up idle. |
| Camera | Rides the trail behind the athlete (so it also goes through the arch), eased, ducks to look through the arch. |
| Light | Low warm sun + cool sky fill; the lantern is a point light (Full) that also tints the athlete. |
| Pixel look | The scene is drawn at about 300 px high (Lite: 216, 30 fps) and scaled up with nearest sampling. |

The world is data (`preprep.ts`: route, ruins, anchors, wind, fog); `stage.ts` is the engine. Another world should be
another config.

## Art (pack v2, integrated)

`public/world-lab/` now holds the art pack "world lab art v2": sky, three ridge strips, cloud and mist bands, stone and
ground tiles, banner, 4 grass + 4 reed tufts, lantern (lit / unlit / halo), and the athlete's new views (front walk,
profile walk, look-up idle, planted settle). The repo's rear sheet is still used for walking away, idle and cheer.

What the pack changed, and what to know about it:

- **A different look.** The pack's master is a new picture (golden sunset, lake, castle on a cliff), not the cool dusk
  Pre-prep of `public/quest/worlds/preprep.webp`. The lab's Still now uses the pack's master so Still and live match.
  Whether this replaces the approved Pre-prep art is a decision for the team, not something the lab settles.
- **Foot line.** The rear sheet's feet reach the frame's last row (pivot y = 48), the new views use y = 44. The lab
  anchors each clip at its own pivot. My data's current scene (`plan/quest`, `foot: 44`) draws the rear sheet 4 px low.
- **Ridge strips.** Only the top of the far (50 %) and middle (60 %) strips is shown: below the crest the pack's repaint
  mirrors itself. The middle strip still shows ghost towers near its centre, and the far strip has a visible seam.
- Still generated in code: rocks, cairn stones, moss caps, the contact shadow.
- Not used yet: `foreground-registered-512x288.png` (the lab has real geometry there) and the three Grind assets.

## Not done, and honest limits

- Not wired into My data (that is the plan pillar's `WorldHero`): the quest board in the lab is a mock.
- Ruins are stacked boxes with the pack's stone tile: blocky silhouettes until there are models or more shapes.
- Only checked in headless Chromium with software WebGL (desktop 1440 px and phone 390 px). No real phone, no real GPU
  timing, no offline / context-loss run yet. The debug panel's frame time is CPU time for update + draw calls only.
- `public/` is copied to every build, so the lab's art (about 1 MB) ships in `dist/` even though the page does not. It
  is not in the PWA precache. Move it out of `public/` before this goes anywhere near production.
- The Grind is not built on it yet (its tiles and ash strip are in the pack, not in the repo).

## Art requests (remaining)

1. Corrected far and middle ridge strips: no mirrored repaint below the crest, no ghost towers, clean tile seam.
2. A decision on the look: the pack's golden sunset, or layers cut from the approved cool-dusk Pre-prep.
3. Ruin shapes: a broken pillar, the arch and a wall section, as low-poly models or as several stone tiles (plain,
   cracked, mossy, cap) so the boxes stop repeating one tile.
4. Rear-view extras to match the new views: a rear "look up" idle, and a cheer that fits the lit cairn.
