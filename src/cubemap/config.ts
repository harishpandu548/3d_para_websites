// Central cubemap configuration.
export const cubemapConfig = {
  // CubeTextureLoader order is [px, nx, py, ny, pz, nz] = [right, left, top, bottom, back, front].
  // "front" maps to nz because a camera at yaw=0 (default forward, -Z) looks at the cube's inside
  // -Z face; "back" (directly opposite, yaw=180) is therefore +Z.
  faces: {
    px: '/cubemap2/right.png',
    nx: '/cubemap2/left.png',
    py: '/cubemap2/top.png',
    ny: '/cubemap2/bottom.png',
    pz: '/cubemap2/back.png',
    nz: '/cubemap2/front.png',
  },

  initialYaw: 0,
  initialPitch: -2,
  // Previous set felt over-zoomed at 55; each face here reads as a tighter, more natural 90 deg
  // composition (no longer bleeding in neighboring sections' labels), so a wider default plus a
  // higher floor on how far out you can zoom suit it better.
  initialFov: 68,
  minFov: 45,
  maxFov: 85,

  // Full 360 horizontally (six faces genuinely surround the camera, unlike the single-image
  // panorama test) -- only pitch needs a soft limit, to avoid the degenerate lookAt() case of
  // staring exactly at a pole.
  maxPitch: 85,

  dragSensitivity: .14,
  damping: 14,
} as const

export type Viewpoint = { id: string; name: string; yaw: number; pitch: number; fov: number }

export const viewpoints: Viewpoint[] = [
  { id: 'front', name: 'Void Form', yaw: 0, pitch: -2, fov: 68 },
  { id: 'right', name: 'Modest / Womenswear', yaw: 90, pitch: -4, fov: 65 },
  { id: 'back', name: 'Footwear / Eyewear', yaw: 180, pitch: -4, fov: 65 },
  { id: 'left', name: 'Streetwear / Menswear', yaw: -90, pitch: -4, fov: 65 },
  { id: 'up', name: 'Ceiling', yaw: 0, pitch: 55, fov: 68 },
  { id: 'down', name: 'Floor', yaw: 0, pitch: -55, fov: 68 },
]
