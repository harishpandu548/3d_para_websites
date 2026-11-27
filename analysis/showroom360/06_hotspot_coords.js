// Derives yaw/pitch for each category hotspot label from its real pixel position in the source panel
// image (picked by visually inspecting public/showroom360/panels/*.png), using the exact same
// Hermite-spline mapping as src/showroom360/panelGeometry.ts's angleForPixelX. Run with `node
// analysis/showroom360/06_hotspot_coords.js`. Output values are hand-copied into
// src/showroom360/hotspots.ts.
const PANELS = {
  front: { yawStart: -50.468, yLCB: -24.540, yCRB: 24.540, yawEnd: 59.430, leftOv: 651.6, rightOv: 857.9, W: 2752 },
  right: { yawStart: 24.540, yLCB: 59.430, yCRB: 95.285, yawEnd: 132.980, leftOv: 908.7, rightOv: 935.5, W: 2752 },
  rear: { yawStart: 95.285, yLCB: 132.980, yCRB: 166.670, yawEnd: 203.480, leftOv: 973.1, rightOv: 926.0, W: 2752 },
  bridge: { yawStart: 166.670, yLCB: 203.480, yCRB: 227.413, yawEnd: 275.606, leftOv: 937.8, rightOv: 1208.3, W: 2752 },
  left: { yawStart: 227.413, yLCB: 275.606, yCRB: 309.532, yawEnd: 335.460, leftOv: 1231.8, rightOv: 661.2, W: 2752 },
}

function hermite(p) {
  const coreEndPx = p.W - p.rightOv
  const knotsX = [0, p.leftOv, coreEndPx, p.W]
  const knotsY = [p.yawStart, p.yLCB, p.yCRB, p.yawEnd]
  const secants = [0, 1, 2].map(i => (knotsY[i + 1] - knotsY[i]) / (knotsX[i + 1] - knotsX[i]))
  const tangent = i => {
    if (i === 0) return secants[0]
    if (i === 3) return secants[2]
    const d0 = secants[i - 1], d1 = secants[i]
    return d0 * d1 <= 0 ? 0 : (d0 + d1) / 2
  }
  return { knotsX, knotsY, tangents: [0, 1, 2, 3].map(tangent) }
}

function yawForPx(px, { knotsX, knotsY, tangents }) {
  let seg = 0
  while (seg < 2 && px > knotsX[seg + 1]) seg++
  const h = knotsX[seg + 1] - knotsX[seg]
  const t = h > 0 ? (px - knotsX[seg]) / h : 0
  const t2 = t * t, t3 = t2 * t
  const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2
  return h00 * knotsY[seg] + h10 * h * tangents[seg] + h01 * knotsY[seg + 1] + h11 * h * tangents[seg + 1]
}

function pitchForPy(py, H = 1536, half = 30) {
  return half - (py / H) * 2 * half
}

const anchors = [
  ['front', 'SIGNATURE', 1359, 909],
  ['right', 'ABAYAS', 1391, 963],
  ['right', 'SCARVES', 1862, 803],
  ['rear', 'FOOTWEAR', 1338, 792],
  ['rear', 'EYEWEAR', 1626, 813],
  ['bridge', 'HANDBAGS', 1819, 642],
  ['bridge', 'BELTS', 2140, 856],
  ['left', 'DENIM', 1070, 1049],
  ['left', 'JACKETS', 1498, 749],
  ['left', 'TEES', 2140, 856],
]
for (const [pid, label, px, py] of anchors) {
  const h = hermite(PANELS[pid])
  const yaw = yawForPx(px, h)
  const pitch = pitchForPy(py)
  console.log(label.padEnd(10), pid.padEnd(7), `px=${px}`, `py=${py}`, `yaw=${yaw.toFixed(3)}`, `pitch=${pitch.toFixed(3)}`)
}
