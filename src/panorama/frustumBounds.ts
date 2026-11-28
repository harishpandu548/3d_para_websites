import { MathUtils, Vector3 } from 'three'

const D2R = Math.PI / 180
const R2D = 180 / Math.PI

// Samples the 4 corners + 4 edge-midpoints of the camera's view frustum (cheap, no iteration
// needed) and returns the angular extent of the whole visible rectangle in this viewer's yaw/pitch
// convention. Corners alone aren't always the true extrema of a perspective frustum projected onto
// a sphere -- the edge midpoints can exceed them, particularly for pitch when looking near-level --
// so this checks all 8 points rather than just the 4 corners.
function frustumExtent(yawDeg: number, pitchDeg: number, vFovDeg: number, aspect: number) {
  const yaw = yawDeg * D2R
  const pitch = pitchDeg * D2R
  const forward = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
  const worldUp = new Vector3(0, 1, 0)
  const right = new Vector3().crossVectors(forward, worldUp).normalize()
  const up = new Vector3().crossVectors(right, forward).normalize()

  const vHalf = Math.tan((vFovDeg * D2R) / 2)
  const hHalf = vHalf * aspect
  const samples: [number, number][] = [
    [-hHalf, -vHalf], [hHalf, -vHalf], [-hHalf, vHalf], [hHalf, vHalf], // corners
    [-hHalf, 0], [hHalf, 0], [0, -vHalf], [0, vHalf], // edge midpoints
  ]

  let minYaw = Infinity, maxYaw = -Infinity, minPitch = Infinity, maxPitch = -Infinity
  const dir = new Vector3()
  for (const [a, b] of samples) {
    dir.copy(forward).addScaledVector(right, a).addScaledVector(up, b).normalize()
    const sampleYawRaw = Math.atan2(dir.x, -dir.z) * R2D
    // Unwrap relative to the center yaw so e.g. a center near +170 deg and a corner that wraps to
    // -170 deg don't register as a huge jump -- this viewer never spans that far, but stay correct.
    const sampleYaw = yawDeg + MathUtils.euclideanModulo(sampleYawRaw - yawDeg + 180, 360) - 180
    const samplePitch = Math.asin(MathUtils.clamp(dir.y, -1, 1)) * R2D
    if (sampleYaw < minYaw) minYaw = sampleYaw
    if (sampleYaw > maxYaw) maxYaw = sampleYaw
    if (samplePitch < minPitch) minPitch = samplePitch
    if (samplePitch > maxPitch) maxPitch = samplePitch
  }
  return { minYaw, maxYaw, minPitch, maxPitch }
}

export type FrustumLimits = {
  availableHalfYaw: number // degrees
  availableHalfPitch: number
  vFovDeg: number
  aspect: number
  margin: number
}

// Pitch bounds don't depend on yaw (rotating about the world Y axis doesn't change elevation), so
// solve pitch first; yaw bounds depend on the resulting pitch (tilting up/down changes how much
// horizontal spread the frustum's corners sweep), so solve yaw second, using that clamped pitch.
export function clampToFrustum(yawDeg: number, pitchDeg: number, limits: FrustumLimits) {
  const { availableHalfYaw, availableHalfPitch, vFovDeg, aspect, margin } = limits
  const pitchCeiling = availableHalfPitch - margin
  const yawCeiling = availableHalfYaw - margin

  let pitch = pitchDeg
  for (let i = 0; i < 4; i++) {
    const { minPitch, maxPitch } = frustumExtent(0, pitch, vFovDeg, aspect)
    if (maxPitch > pitchCeiling) pitch -= maxPitch - pitchCeiling
    else if (minPitch < -pitchCeiling) pitch += -pitchCeiling - minPitch
    else break
  }
  pitch = MathUtils.clamp(pitch, -89, 89)

  let yaw = yawDeg
  for (let i = 0; i < 4; i++) {
    const { minYaw, maxYaw } = frustumExtent(yaw, pitch, vFovDeg, aspect)
    if (maxYaw > yawCeiling) yaw -= maxYaw - yawCeiling
    else if (minYaw < -yawCeiling) yaw += -yawCeiling - minYaw
    else break
  }

  return { yaw, pitch }
}

// True if the current center orientation's frustum fits entirely within the available coverage
// (used to decide whether a damped "current" value, not just the clamped target, needs a nudge).
export function isWithinFrustumBounds(yawDeg: number, pitchDeg: number, limits: FrustumLimits) {
  const { minYaw, maxYaw, minPitch, maxPitch } = frustumExtent(yawDeg, pitchDeg, limits.vFovDeg, limits.aspect)
  const yawCeiling = limits.availableHalfYaw - limits.margin
  const pitchCeiling = limits.availableHalfPitch - limits.margin
  return minYaw >= -yawCeiling && maxYaw <= yawCeiling && minPitch >= -pitchCeiling && maxPitch <= pitchCeiling
}

const LANDSCAPE_ASPECT = 16 / 9
const PORTRAIT_ASPECT = .5

// three.js's PerspectiveCamera.fov is the VERTICAL fov; how much the viewer sees side to side follows
// from it via the screen's aspect ratio, so a phone in portrait sees a narrow slice. The reference
// (wiscansinapparel.com, read from its shipped JS) does nothing special for that: one vertical fov
// (75deg) on every device -- which works for them because their source is a full 4000x2000
// equirectangular sphere, so a tall view always has ceiling and floor to show. Our photos are a band
// only ~60deg tall, and the desktop fov shows ~70% of it, so on portrait screens this raises the fov
// toward `portraitFovDeg` (the photos' near-full ceiling-to-floor height) -- the same "whole store
// top to bottom, narrower slice" look the reference has on a phone. It scales the current fov rather
// than replacing it, so zoom still works, and never exceeds `portraitFovDeg`, which callers must keep
// strictly inside the frustum clamp's ceiling: a cap exactly on it (an earlier version) leaves zero
// slack and the clamp flickers on/off frame to frame. Landscape screens get `fovDeg` unchanged.
export function screenAdaptedFov(fovDeg: number, aspect: number, baseFovDeg: number, portraitFovDeg: number) {
  const portraitness = MathUtils.clamp((LANDSCAPE_ASPECT - aspect) / (LANDSCAPE_ASPECT - PORTRAIT_ASPECT), 0, 1)
  if (portraitness === 0) return fovDeg
  const scaled = fovDeg * (1 + (portraitFovDeg / baseFovDeg - 1) * portraitness)
  return Math.min(scaled, Math.max(portraitFovDeg, fovDeg))
}
