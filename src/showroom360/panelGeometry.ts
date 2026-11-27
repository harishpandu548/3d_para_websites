import { BufferAttribute, BufferGeometry } from 'three'
import type { PanelDef } from './config'

const D2R = Math.PI / 180
const RADIUS = 50
// Measured vertical scale is consistent across all 5 panels (~0.0395 deg/px in every core zone,
// since the horizontal angular budget was itself derived from pixel widths -- see config.ts), so a
// single shared vertical half-angle applies to every panel's full pixel height.
const VERTICAL_HALF_DEG = 30

// Draw order is front -> right -> rear -> bridge -> left (see renderOrder in Showroom360Viewer.tsx).
// At every seam, exactly one side must be fully opaque with NO fade at all -- not a symmetric
// 1->0 / 0->1 crossfade on both sides. WebGL composites sequentially (src*srcAlpha + dst*(1-srcAlpha)),
// not as a true N-way blend: if BOTH panels sharing a seam have alpha<1 at the same point, the first
// one drawn blends with the dark canvas background (nothing else is behind it inside this hollow
// cylinder), so the background bleeds through both of them -- this is exactly the "black lines with
// overlap" a symmetric scheme produces. The fix is draw-order-dependent: the panel drawn earlier at a
// given seam stays opaque right up to (and past) the seam with no fade, so it's always there as a
// solid base; only the panel drawn later fades in on top of it. Only FRONT (drawn first) has nothing
// to fade in from, so it's opaque on both sides; only LEFT (drawn last) has to fade out on its own
// right edge, to reveal FRONT -- already opaque there since frame 0 -- at the wrap-around seam.
const EDGE_MODE: Record<string, { left: 'opaque' | 'fadeIn'; right: 'opaque' | 'fadeOut' }> = {
  front: { left: 'opaque', right: 'opaque' },
  right: { left: 'fadeIn', right: 'opaque' },
  rear: { left: 'fadeIn', right: 'opaque' },
  bridge: { left: 'fadeIn', right: 'opaque' },
  left: { left: 'fadeIn', right: 'fadeOut' },
}

export function buildPanelGeometry(panel: PanelDef, segments = 64) {
  const { pixelWidth, yawStart, yawLeftCoreBoundary, yawCoreRightBoundary, yawEnd, leftSeamAngle, rightSeamAngle } = panel
  const mode = EDGE_MODE[panel.id]
  const overlapPx = { left: panel.leftOverlapPx, right: panel.rightOverlapPx }
  const cols = segments
  const rows = 24

  const positions = new Float32Array((cols + 1) * (rows + 1) * 3)
  const uvs = new Float32Array((cols + 1) * (rows + 1) * 2)
  const alphas = new Float32Array((cols + 1) * (rows + 1))

  // angleForPixelX used to be 3 straight-line segments (left-overlap zone, core zone, right-overlap
  // zone) joined at yawLeftCoreBoundary/yawCoreRightBoundary. Each zone's degrees-per-pixel rate was
  // measured independently (overlap widths from SIFT matches, core width from the normalized angular
  // budget), so the three slopes don't quite agree -- up to ~3% apart. A straight-segment join means
  // the mapping's slope jumps abruptly at those two internal points, which (a) visibly bends any
  // straight vertical architectural line sitting near that column and (b) abruptly changes how much
  // texture detail maps to each screen pixel there, causing a sharpness jump WebGL's mipmap selection
  // picks up on -- together these read as a faint vertical line in the middle of a single image, not
  // at any panel-to-panel seam (user-reported, visible around any viewpoint whose frame spans one of
  // these internal zone boundaries -- most viewpoints do, since core + overlap zones span nearly the
  // whole image). Fixed by replacing the straight segments with a monotone cubic Hermite spline
  // through the same 4 anchor points (so panel-to-panel seam angles are untouched) but with matched
  // tangents at the 2 interior knots, giving a continuous slope throughout.
  const coreEndPx = pixelWidth - overlapPx.right
  const knotsX = [0, overlapPx.left, coreEndPx, pixelWidth]
  const knotsY = [yawStart, yawLeftCoreBoundary, yawCoreRightBoundary, yawEnd]
  const secants = [0, 1, 2].map(i => (knotsY[i + 1] - knotsY[i]) / (knotsX[i + 1] - knotsX[i]))
  function tangentAt(i: number) {
    if (i === 0) return secants[0]
    if (i === 3) return secants[2]
    const d0 = secants[i - 1], d1 = secants[i]
    return d0 * d1 <= 0 ? 0 : (d0 + d1) / 2 // Fritsch-Carlson: never let a tangent reverse the slope
  }
  const tangents = [0, 1, 2, 3].map(tangentAt)

  function angleForPixelX(px: number) {
    let seg = 0
    while (seg < 2 && px > knotsX[seg + 1]) seg++
    const h = knotsX[seg + 1] - knotsX[seg]
    const t = h > 0 ? (px - knotsX[seg]) / h : 0
    const t2 = t * t, t3 = t2 * t
    const h00 = 2 * t3 - 3 * t2 + 1
    const h10 = t3 - 2 * t2 + t
    const h01 = -2 * t3 + 3 * t2
    const h11 = t3 - t2
    return h00 * knotsY[seg] + h10 * h * tangents[seg] + h01 * knotsY[seg + 1] + h11 * h * tangents[seg + 1]
  }

  // Blending across a wide band caused visible ghosting (duplicate bags/shirts/shoes, confirmed in
  // actual rendered screenshots) because the two images sharing an overlap band were independently
  // AI-generated, not geometrically identical -- their content doesn't line up pixel-for-pixel across
  // most of the band. 05_choose_seams.py found one angle per edge within each band where the two
  // images are most visually similar (lowest combined local-variance cost -- in practice this landed
  // on near-identical content at 4 of 5 edges). Only a narrow +-2deg feather softens the cut itself
  // (anti-aliasing, not a wide crossfade) -- see analysis/showroom360/05_choose_seams.py and the
  // seam_choice_crops/ it produces for the evidence behind each angle.
  const FEATHER_DEG = 2

  function alphaForYaw(yaw: number) {
    let a = 1
    if (mode.left === 'fadeIn') {
      const distFromLeftSeam = yaw - leftSeamAngle
      if (distFromLeftSeam < FEATHER_DEG) {
        a = Math.min(a, Math.min(1, Math.max(0, (distFromLeftSeam + FEATHER_DEG) / (2 * FEATHER_DEG))))
      }
    }
    if (mode.right === 'fadeOut') {
      const distFromRightSeam = rightSeamAngle - yaw
      if (distFromRightSeam < FEATHER_DEG) {
        a = Math.min(a, Math.min(1, Math.max(0, (distFromRightSeam + FEATHER_DEG) / (2 * FEATHER_DEG))))
      }
    }
    return a
  }

  let vi = 0, ui = 0, ai = 0
  for (let row = 0; row <= rows; row++) {
    const v = row / rows
    const pitchDeg = VERTICAL_HALF_DEG - v * 2 * VERTICAL_HALF_DEG // top (v=0) = +half, bottom = -half
    const pitch = pitchDeg * D2R
    for (let col = 0; col <= cols; col++) {
      const u = col / cols
      const pixelX = u * pixelWidth
      const yawDeg = angleForPixelX(pixelX)
      const yaw = yawDeg * D2R
      const level = Math.cos(pitch)
      const x = Math.sin(yaw) * level * RADIUS
      const y = Math.sin(pitch) * RADIUS
      const z = -Math.cos(yaw) * level * RADIUS
      positions[vi++] = x
      positions[vi++] = y
      positions[vi++] = z
      uvs[ui++] = u
      uvs[ui++] = 1 - v
      alphas[ai++] = alphaForYaw(yawDeg)
    }
  }

  const indices: number[] = []
  const rowStride = cols + 1
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const a = row * rowStride + col
      const b = a + 1
      const c = a + rowStride
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.setAttribute('aAlpha', new BufferAttribute(alphas, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export { VERTICAL_HALF_DEG }
