// Category labels positioned over actual visible merchandise, matching the reference site's style
// (https://wiscansinapparel.com/ -- small pill labels like HATS / JACKETS / BAGS / JERSEYS directly
// on the product). Coordinates were derived from the real pixel position of each product group in the
// source panel images, converted to yaw/pitch through the exact same Hermite-spline mapping as
// panelGeometry.ts (see analysis/showroom360/06_hotspot_coords.* for the derivation), not guessed.
export type Hotspot = { id: string; label: string; yaw: number; pitch: number }

export const hotspots: Hotspot[] = [
  { id: 'signature', label: 'SIGNATURE', yaw: 3.3, pitch: -5.5 },
  { id: 'abayas', label: 'ABAYAS', yaw: 78.4, pitch: -7.6 },
  { id: 'scarves', label: 'SCARVES', yaw: 97.1, pitch: -1.4 },
  { id: 'footwear', label: 'FOOTWEAR', yaw: 147.3, pitch: -0.9 },
  { id: 'eyewear', label: 'EYEWEAR', yaw: 158.7, pitch: -1.8 },
  { id: 'handbags', label: 'HANDBAGS', yaw: 238.4, pitch: 4.9 },
  { id: 'belts', label: 'BELTS', yaw: 251.2, pitch: -3.4 },
  { id: 'denim', label: 'DENIM', yaw: 269.3, pitch: -11.0 },
  { id: 'jackets', label: 'JACKETS', yaw: 286.1, pitch: 0.7 },
  { id: 'tees', label: 'TEES', yaw: 311.5, pitch: -3.4 },
]
