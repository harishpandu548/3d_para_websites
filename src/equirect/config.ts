// Full-sphere equirectangular viewer config, for the shared 1774x887 (2:1) master image that the six
// cubemap faces were extracted from. Unlike the first panorama experiment's source image, this one's
// left/right edges were checked by cropping and joining them (same technique used throughout this
// branch) and they connect: the same stone pillar/archway reads as one continuous space across the
// seam. So this maps onto a genuine full sphere, no restricted arc needed.
export const equirectConfig = {
  image: '/cubemap2/panorama-master.png',
  initialYaw: 0,
  initialPitch: -2,
  initialFov: 68,
  minFov: 45,
  maxFov: 85,
  // Soft-clamped short of true poles (90) to avoid the degenerate lookAt() case of staring exactly
  // at the zenith/nadir, where the image is a single stretched row of pixels (expected equirect
  // pole distortion, not a defect -- confirmed by inspecting the image's own top/bottom strips).
  maxPitch: 85,
  dragSensitivity: .14,
  damping: 14,
} as const

export type Viewpoint = { id: string; name: string; yaw: number; pitch: number; fov: number }

// Best-effort yaw estimates from the master image's own content; unverified without a live render.
export const viewpoints: Viewpoint[] = [
  { id: 'front', name: 'Void Form', yaw: 0, pitch: -2, fov: 68 },
  { id: 'right', name: 'Modest / Womenswear', yaw: 90, pitch: -4, fov: 65 },
  { id: 'back', name: 'Footwear / Eyewear', yaw: 180, pitch: -4, fov: 65 },
  { id: 'left', name: 'Streetwear / Menswear', yaw: -90, pitch: -4, fov: 65 },
  { id: 'up', name: 'Ceiling', yaw: 0, pitch: 55, fov: 68 },
  { id: 'down', name: 'Floor', yaw: 0, pitch: -55, fov: 68 },
]
