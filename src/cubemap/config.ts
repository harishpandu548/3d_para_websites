// Central cubemap configuration.
export const cubemapConfig = {
  // CubeTextureLoader order is [px, nx, py, ny, pz, nz] = [right, left, top, bottom, back, front].
  // "front" maps to nz because a camera at yaw=0 (default forward, -Z) looks at the cube's inside
  // -Z face; "back" (directly opposite, yaw=180) is therefore +Z.
  faces: {
    px: '/cubemap/right.png',
    nx: '/cubemap/left.png',
    py: '/cubemap/top.png',
    ny: '/cubemap/bottom.png',
    pz: '/cubemap/back.png',
    nz: '/cubemap/front.png',
  },

  initialYaw: 0,
  initialPitch: -2,
  initialFov: 55,
  minFov: 28,
  maxFov: 75,

  // Full 360 horizontally (six faces genuinely surround the camera, unlike the single-image
  // panorama test) -- only pitch needs a soft limit, to avoid the degenerate lookAt() case of
  // staring exactly at a pole.
  maxPitch: 85,

  dragSensitivity: .14,
  damping: 14,
} as const

export type Viewpoint = { id: string; name: string; yaw: number; pitch: number; fov: number }

export const viewpoints: Viewpoint[] = [
  { id: 'front', name: 'Void Form', yaw: 0, pitch: -2, fov: 55 },
  { id: 'right', name: 'Modest / Womenswear', yaw: 90, pitch: -4, fov: 50 },
  { id: 'back', name: 'Footwear / Eyewear', yaw: 180, pitch: -4, fov: 50 },
  { id: 'left', name: 'Streetwear / Menswear', yaw: -90, pitch: -4, fov: 50 },
  { id: 'up', name: 'Ceiling', yaw: 0, pitch: 60, fov: 55 },
  { id: 'down', name: 'Floor', yaw: 0, pitch: -60, fov: 55 },
]
