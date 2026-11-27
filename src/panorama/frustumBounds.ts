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

const REFERENCE_ASPECT = 16 / 9

// Three.js's PerspectiveCamera.fov is always the VERTICAL field of view -- the HORIZONTAL fov a
// viewer actually perceives is derived from it via the viewport's aspect ratio (hFov grows with
// aspect at a fixed vFov). Desktop browsers are landscape, so a vFov tuned and tested there already
// implies a comfortably wide horizontal view. A phone in portrait has a much narrower aspect, so the
// SAME vFov collapses the horizontal view dramatically -- that's the "zoomed in / tunnel vision"
// look on mobile (confirmed by checking the math, not just by eyeballing: aspect only affects hFov,
// never vFov, in this formula).
//
// This computes the vFov that would be needed, at the CURRENT aspect, to show the same horizontal
// angle `configuredVFovDeg` shows at a 16:9 reference aspect -- then caps the result at
// `maxVFovDeg` so it never asks for more vertical image coverage than the source photo actually has
// (which would expose blank space past the photo's real top/bottom edge). On aspects at or above the
// reference (ordinary landscape windows), this returns `configuredVFovDeg` unchanged.
export function aspectCorrectedFov(configuredVFovDeg: number, aspect: number, maxVFovDeg: number) {
  if (aspect >= REFERENCE_ASPECT) return configuredVFovDeg
  const hHalf = Math.atan(Math.tan((configuredVFovDeg * D2R) / 2) * REFERENCE_ASPECT)
  const vHalfForAspect = Math.atan(Math.tan(hHalf) / aspect)
  return Math.min(vHalfForAspect * 2 * R2D, maxVFovDeg)
}
