// Central panorama configuration. Replacing the source image later should only require editing this file.
export const panoramaConfig = {
  image: '/panoramas/showroom-original.png',

  // 'partial': the image covers only part of the sphere, so yaw/pitch are clamped to keep the
  // camera's full frustum inside it. 'full': a genuine seamless 360 asset, no yaw clamping (pitch
  // still clamps near the poles). Swapping in a real spherical photo later only needs this flipped.
  coverage: 'partial' as 'partial' | 'full',

  // The source image is 2752x1536 (1.79:1), not the 2:1 a true full equirectangular needs, and its
  // left/right edges do not join (confirmed by cropping and joining them: the ceiling light track,
  // wall treatment and a garment rack all disagree across the seam). So this maps onto a PARTIAL
  // sphere arc, not a full 360 wrap -- horizontalArc is the yaw range the image actually covers.
  horizontalArc: 165, // degrees of yaw the image spans edge-to-edge
  verticalArc: 100, // degrees of pitch the image spans top-to-bottom

  initialYaw: 0, // faces the VOID FORM feature wall at image center
  initialPitch: -2,
  initialFov: 55,
  minFov: 28,
  maxFov: 75,
  // Portrait screens raise the default fov toward this (screenAdaptedFov in frustumBounds.ts) -- the
  // same 75deg vertical fov the reference site uses on every device. limitsFor() additionally keeps it
  // 2deg inside the frustum clamp ceiling, so it can never land exactly on the clamp boundary.
  portraitFov: 75,

  // Degrees of buffer the frustum-aware clamp keeps between the camera's actual viewport edge
  // (corners + edge midpoints, at the current FOV/aspect/pitch) and the image's true coverage limit.
  safetyMargin: 4,

  dragSensitivity: .14,
  damping: 14,
} as const

export type Viewpoint = { id: string; name: string; yaw: number; pitch: number; fov: number }

// Only the sections actually visible in the supplied image. Pitch/fov are best-effort until
// visually confirmed; yaw is read from the image content (negative = toward streetwear/left,
// positive = toward womenswear/right, 0 = center VOID FORM wall).
// Edge sections (streetwear/womenswear) use a narrower FOV so their frustum fits this close to the
// image boundary. Verified numerically (not just asserted): at fov 34 / pitch -4, the true safe
// limit against this image's 165° arc is ~49°, not the 68° first guessed, so these use 49.
// clampToFrustum will still pull any of these back to a safe value at runtime regardless; exactly
// which section each yaw actually lands on is still unverified without seeing the render.
export const viewpoints: Viewpoint[] = [
  { id: 'overview', name: 'Overview', yaw: 0, pitch: -2, fov: 55 },
  { id: 'streetwear', name: 'Streetwear', yaw: -49, pitch: -4, fov: 34 },
  { id: 'menswear', name: 'Menswear', yaw: -32, pitch: -4, fov: 44 },
  { id: 'featured', name: 'Void Form', yaw: 0, pitch: 2, fov: 45 },
  { id: 'modest', name: 'Modest Fashion', yaw: 30, pitch: -4, fov: 44 },
  { id: 'womenswear', name: 'Womenswear', yaw: 49, pitch: -4, fov: 34 },
]
