# showroom360 image analysis

How the 5 source showroom images (`public/showroom360/source/raw-*.png`, served at
`public/showroom360/panels/*.png`) were turned into the angular-wedge config in
`src/showroom360/config.ts`. Run with the isolated venv so this never touches the machine's global
Python environment:

```
python -m venv .analysis-venv
.analysis-venv/Scripts/pip install opencv-python-headless numpy pillow
.analysis-venv/Scripts/python analysis/showroom360/01_find_adjacency.py
.analysis-venv/Scripts/python analysis/showroom360/02_measure_overlaps.py
.analysis-venv/Scripts/python analysis/showroom360/03_build_angular_config.py
.analysis-venv/Scripts/python analysis/showroom360/04_render_offline_preview.py
```

1. **01_find_adjacency.py** -- SIFT + RANSAC feature matching across all 20 directional pairs of the
   5 images. Found exactly one consistent 5-cycle (inlier ratio 0.65-0.77 at 5 edges, near-zero at
   the other 15), confirming FRONT -> RIGHT -> REAR -> BRIDGE -> LEFT -> FRONT.
2. **02_measure_overlaps.py** -- per-edge homography + overlap pixel ranges in both images' own
   coordinate frames. Found the homography scale factor drifts 1.04x-1.31x per edge, compounding to
   ~1.81x around the full loop -- these are AI-outpainted extensions, not a single consistent camera
   rotation, so a naive rigid stitch would not close the loop.
3. **03_build_angular_config.py** -- derives each panel's yaw boundaries from measured pixel overlap
   widths (not an arbitrary equal split), with full-width overlap bands shared (coincident in angle)
   between neighbours, normalized so the 5 panels sum to exactly 360 degrees.
4. **04_render_offline_preview.py** -- an offline reference renderer that replicates the exact
   angle/alpha logic in `src/showroom360/panelGeometry.ts`, for seam inspection without a browser.
   Outputs `preview_full.png` plus a crop at each of the 5 boundaries.

Known limitation: the FRONT/RIGHT seam shows a faint doubled "WOMENSWEAR" text -- the two source
images don't agree on that sign's exact position, so even a narrow crossfade briefly shows both. The
other 4 boundaries (RIGHT/REAR, REAR/BRIDGE, BRIDGE/LEFT, LEFT/FRONT wrap) read as continuous.

## Round 2 -- ghosting + color/darkness fixes

User-reported, confirmed from actual rendered screenshots: visible duplicate/transparent merchandise
at the seams, and the whole scene noticeably darker and more orange than the source photos.

5. **05_choose_seams.py** -- the wide crossfade band (even narrowed to 25%, see panelGeometry.ts
   history) still caused real, visible ghosting because the two images sharing a band were
   independently AI-generated and don't agree pixel-for-pixel. This script scores candidate angles
   within each shared band by combined local pixel variance (low variance = plain wall/shelf-gap =
   good cut site) and picks the best one per edge. In practice this landed on near-identical content
   at 4 of 5 edges (verified visually via `seam_choice_crops/`) -- only REAR/BRIDGE still shows a
   visible product mismatch (different glass display tables), a genuine source-image limitation, not
   a bug. `panelGeometry.ts` now uses these 5 angles directly: each panel is opaque between its two
   seam angles and transparent beyond them, with only a +-2deg anti-alias feather (not a crossfade).

6. **Color/darkness root causes (both confirmed via reading node_modules, not guessed):**
   - `@react-three/fiber`'s `<Canvas>` defaults to `gl.toneMapping = ACESFilmicToneMapping` unless
     `flat` is passed (see `node_modules/@react-three/fiber/dist/events-*.esm.js`, `changed('flat')`
     block). ACES Filmic is meant for lighting real-time 3D scenes, not displaying already-graded
     photography -- it was crushing shadows and warming highlights. Fixed by adding `flat` to the
     Canvas in `Showroom360Viewer.tsx`.
   - Our custom `ShaderMaterial`'s fragment shader never called `linearToOutputTexel(gl_FragColor)`
     -- the exact line (`colorspace_fragment` chunk, see
     `node_modules/three/src/renderers/shaders/ShaderChunk/colorspace_fragment.glsl.js`) that
     three.js's own built-in materials use to encode their linear-space result back to sRGB for
     display. A custom `ShaderMaterial` (unlike `RawShaderMaterial`) gets the chunk's *helper
     function* auto-prepended, but nothing calls it unless the shader's own `main()` does. Without
     it, our output was being displayed as if sRGB-encoded while actually still linear --
     independently of tone mapping, and probably the bigger contributor to the "excessively dark"
     complaint. Fixed by adding that call to `main()` in `Showroom360Viewer.tsx`'s fragment shader.

Both color fixes are confirmed by reading the installed three.js / r3f source, not by guessing --
but have not been visually re-verified in an actual browser (no browser access in this session).

## Round 3 -- yaw-wrap damping bug + internal zone-boundary kink

1. **Yaw-wrap camera bug**: dragging past the +-180deg point (which, with this layout, falls inside
   the REAR/BRIDGE region, not at the "rear" viewpoint itself) made the camera spin almost a full
   turn before snapping back. Cause: `MathUtils.damp(rig.yaw, rig.desiredYaw, ...)` compares raw
   numbers, so e.g. rig.yaw=179 and desiredYaw=-179 (the same physical angle, just past the wrap)
   reads as a 358deg gap instead of 2deg. Fixed in `Showroom360Viewer.tsx`'s frame loop by resolving
   desiredYaw to whichever full-turn copy of it is nearest rig.yaw *before* damping, every frame. The
   same bug exists uncorrected in `src/cubemap/CubemapViewer.tsx` and `src/equirect/EquirectViewer.tsx`
   (same copy-pasted damping line) -- out of scope here, not fixed.

2. **Internal zone-boundary kink**: user-reported faint vertical lines inside a single panel's own
   content (not at a panel-to-panel seam). Cause: `angleForPixelX` used 3 straight-line segments
   (left-overlap / core / right-overlap), each with an independently-measured degrees-per-pixel rate
   (up to ~3% apart -- quantified per panel, see git history of this file). Straight segments meeting
   at a slope mismatch bend any vertical architectural line near that column and abruptly change the
   texture-detail-per-screen-pixel rate (a mipmap LOD jump), both reading as a thin seam-like line.
   Fixed by replacing the 3 straight segments with a monotone cubic Hermite spline through the same 4
   anchor points (same panel-to-panel seam angles, only the interior curve shape changed), giving a
   continuous slope throughout. Re-verified via `04_render_offline_preview.py` (updated to binary-
   search the spline's inverse) -- no visible kink at either of REAR's or LEFT's internal knots.

Caveat: some of the thin vertical lines visible in the full offline preview are genuine content (this
store design repeats tall mirror panels between shelving sections throughout), not a rendering defect
-- the fix above only addresses the geometric/mipmap kink at the 2 internal knots per panel, not every
dark vertical line in the source photography.

## Round 4 -- black lines at the seams (regression from round 2's ghosting fix)

User-reported: 3-4 black lines with slight overlap. Real regression, introduced when round 2 replaced
the asymmetric opaque/fade scheme with a symmetric one (both sides of every seam fading 0->1 / 1->0
across the same band) to make the seam-angle feather simpler.

Root cause: WebGL composites transparent layers *sequentially* (`src*srcAlpha + dst*(1-srcAlpha)`),
not as a true N-way blend. With a symmetric fade, there's a point in the middle of every feather where
BOTH panels have alpha < 1 at once -- the first one drawn blends with whatever is already in the
framebuffer, which inside this hollow cylinder is just the dark canvas clear color (nothing else is
behind these panels). Verified with a synthetic test isolating the math from real image content (two
uniform gray "panels," target brightness 180): the symmetric scheme dipped to 135 (25% too dark)
exactly at the seam center, while an asymmetric scheme (one side always fully opaque, only the other
fades in on top of it) held flat at 180 throughout -- see the brightness table in this round's commit.

Fix: reinstated the `EDGE_MODE` table (removed in round 2) in `panelGeometry.ts` -- front is opaque on
both sides (nothing drawn before it), right/rear/bridge fade in on their left and stay opaque on their
right, left fades in on its left and fades out on its right (the wrap-around edge, revealing front
which is already opaque there). Only ONE side of every seam ever fades; the narrow +-2deg feather and
content-aware seam angles from round 2 are unchanged. Applied to both `panelGeometry.ts` and
`04_render_offline_preview.py`.
