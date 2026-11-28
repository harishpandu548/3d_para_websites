// Angular-wedge panorama built from 5 overlapping AI-generated showroom images (not true cubemap
// faces, not a single equirectangular photo -- see .analysis-venv analysis scripts for how these
// numbers were derived).
//
// SIFT + RANSAC feature matching across all 20 directional pairs of the 5 source images found
// exactly one consistent 5-cycle (inlier ratios 0.65-0.77 at every boundary, near-zero everywhere
// else): FRONT -> RIGHT -> REAR -> BRIDGE -> LEFT -> FRONT. That matches the brief's intended
// clockwise sequence and was verified against the actual match geometry (same mirror reflections,
// same mannequins, same jeans table, same stone pillar at the loop-closing seam), not just content
// guesswork.
//
// Critical finding: per-edge homographies are NOT pure rotation/translation. Fitted scale factors
// drift from 1.04x to 1.31x image-to-image, compounding to ~1.81x around the full loop. These five
// images do not come from a single consistent camera focal length rotating in place -- they were
// generated as successive horizontal extensions (matching the "Extend_showroom_image_horizontally"
// style filenames in the source batch), so naive rigid stitching would NOT close the loop cleanly.
//
// Instead of warping/resampling the source textures (which would cost real detail), each panel's
// angular width is derived from its measured *pixel* overlap with each neighbour, normalized so the
// five widths sum to exactly 360 degrees. Within each panel, only geometry vertex spacing is
// non-uniform (overlap bands get a touch of angular compression/expansion so they line up with the
// neighbour's version of the same physical region); texture sampling stays 1:1 with the source pixel
// grid the entire time -- nothing is resampled.
export type PanelId = 'front' | 'right' | 'rear' | 'bridge' | 'left'

export type PanelDef = {
  id: PanelId
  name: string
  image: string
  pixelWidth: number
  pixelHeight: number
  // yaw boundaries in degrees, going around the loop in increasing yaw
  yawStart: number
  yawLeftCoreBoundary: number
  yawCoreRightBoundary: number
  yawEnd: number
  // measured overlap-band widths, in this image's own native pixels (SIFT/RANSAC inlier range)
  leftOverlapPx: number
  rightOverlapPx: number
  // content-aware seam angles (see analysis/showroom360/05_choose_seams.py) -- the angle within each
  // shared overlap band where this panel and its neighbour are most visually similar (lowest combined
  // local-variance cost), so a near-hard cut there is barely noticeable. Replaces the earlier wide
  // alpha-blend crossfade, which caused visible ghosting (duplicate bags/shirts/shoes, confirmed in
  // actual rendered screenshots) by keeping two differently-generated versions of the same merchandise
  // both partially visible across a wide band.
  leftSeamAngle: number
  rightSeamAngle: number
}

// NOTE: each panel's left/right overlap band spans the FULL measured overlap width and genuinely
// coincides (in angle) with its neighbour's corresponding band -- e.g. front's [24.54, 59.43] right
// band is the *same* angular range as right's [24.54, 59.43] left band, not half of it. An earlier
// version of this config split each overlap 50/50 between neighbours, which left adjacent panels
// never actually sharing angular space -- any crossfade narrower than the full band then exposed bare
// background (black) because nothing was behind it. Keep these full-width, coincident bands.
export const panels: PanelDef[] = [
  {
    id: 'front', name: 'Void Form', image: '/showroom360/panels/front.png',
    pixelWidth: 2752, pixelHeight: 1536,
    yawStart: -50.468, yawLeftCoreBoundary: -24.540, yawCoreRightBoundary: 24.540, yawEnd: 59.430,
    leftOverlapPx: 651.6, rightOverlapPx: 857.9,
    leftSeamAngle: -45.634, rightSeamAngle: 57.065,
  },
  {
    id: 'right', name: 'Modest / Womenswear', image: '/showroom360/panels/right.png',
    pixelWidth: 2752, pixelHeight: 1536,
    yawStart: 24.540, yawLeftCoreBoundary: 59.430, yawCoreRightBoundary: 95.285, yawEnd: 132.980,
    leftOverlapPx: 908.7, rightOverlapPx: 935.5,
    leftSeamAngle: 57.065, rightSeamAngle: 108.702,
  },
  {
    id: 'rear', name: 'Footwear / Eyewear', image: '/showroom360/panels/rear.png',
    pixelWidth: 2752, pixelHeight: 1536,
    yawStart: 95.285, yawLeftCoreBoundary: 132.980, yawCoreRightBoundary: 166.670, yawEnd: 203.480,
    leftOverlapPx: 973.1, rightOverlapPx: 926.0,
    leftSeamAngle: 108.702, rightSeamAngle: 172.909,
  },
  {
    id: 'bridge', name: 'Accessories', image: '/showroom360/panels/bridge.png',
    pixelWidth: 2752, pixelHeight: 1536,
    yawStart: 166.670, yawLeftCoreBoundary: 203.480, yawCoreRightBoundary: 227.413, yawEnd: 275.606,
    leftOverlapPx: 937.8, rightOverlapPx: 1208.3,
    leftSeamAngle: 172.909, rightSeamAngle: 256.002,
  },
  {
    id: 'left', name: 'Streetwear / Menswear', image: '/showroom360/panels/left.png',
    pixelWidth: 2752, pixelHeight: 1536,
    yawStart: 227.413, yawLeftCoreBoundary: 275.606, yawCoreRightBoundary: 309.532, yawEnd: 335.460,
    leftOverlapPx: 1231.8, rightOverlapPx: 661.2,
    leftSeamAngle: 256.002, rightSeamAngle: 314.366,
  },
]

export const showroom360Config = {
  // Centers the VOID FORM sign + mannequin display (front.png ~px 1385 -> yaw ~4.4 through the panel
  // spline). Negligible on a wide desktop view, but a phone's narrow slice would otherwise cut the
  // sign off at "VOID FOR".
  initialYaw: 4,
  // Centered, not tilted -- see the fov comment below for why the resting pitch matters just as
  // much as the fov for how much vertical drag room is actually available.
  initialPitch: 0,
  // Vertical image coverage is ~60deg total (VERTICAL_HALF_DEG = 30, see panelGeometry.ts; margin=3
  // in Showroom360Viewer.tsx's clampToFrustum call -> usable ceiling is +-27deg). The frustum's own
  // vertical reach is roughly pitch +- fov/2 (confirmed by simulating frustumExtent directly -- aspect
  // ratio turns out not to affect pitch extent at all, only yaw does). At the previous fov=50 and
  // pitch=-2, that put the frustum's bottom edge at -27deg -- exactly on the clamp ceiling, with ZERO
  // slack to drag further down and only ~4deg of room to drag up. Below that ceiling, the clamp pulls
  // pitch straight back, so dragging vertically looked unresponsive while yaw (completely unclamped)
  // always visibly worked -- not a bug in the clamp itself, just a config that left no room to move in
  // one axis. Centering pitch at 0 and narrowing the fov range leaves real, roughly symmetric travel
  // room at every zoom level (worked out below), at the cost of a slightly less wide "standing in the
  // room" feel than fov=50 gave.
  //   fov=32 (max zoom in):  ceiling 27 - 16 = 11deg of room each way
  //   fov=42 (default):      ceiling 27 - 21 =  6deg of room each way
  //   fov=48 (max zoom out): ceiling 27 - 24 =  3deg of room each way
  initialFov: 42,
  minFov: 32,
  maxFov: 48,
  // Phones in portrait raise the default fov toward this (screenAdaptedFov in frustumBounds.ts) so they
  // show the store ceiling-to-floor like the reference site does on mobile, instead of the desktop's
  // middle ~70%. 50 = 2 * (27 - 2): it stays 2deg inside the +-27 clamp ceiling, so the clamp never
  // sits exactly on its own boundary (zero slack is what caused the old frame-to-frame flicker).
  portraitFov: 50,
  dragSensitivity: .14,
  damping: 14,
} as const

export type Viewpoint = { id: string; name: string; yaw: number; pitch: number; fov: number }

export const viewpoints: Viewpoint[] = [
  { id: 'front', name: 'Void Form', yaw: 4, pitch: 0, fov: 42 },
  { id: 'right', name: 'Modest / Womenswear', yaw: 77, pitch: -2, fov: 42 },
  { id: 'rear', name: 'Footwear / Eyewear', yaw: 150, pitch: -2, fov: 42 },
  { id: 'bridge', name: 'Accessories', yaw: 215, pitch: -2, fov: 42 },
  { id: 'left', name: 'Streetwear / Menswear', yaw: 293, pitch: -2, fov: 42 },
]
