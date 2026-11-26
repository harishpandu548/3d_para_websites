import { BufferGeometry, MathUtils } from 'three'

const deformed = new WeakMap<BufferGeometry, BufferGeometry>()
type Cloth = 'tee' | 'hoodie' | 'jacket'
const gaussian = (value: number, width: number) => Math.exp(-((value / width) ** 2))

function drape(x: number, y: number, z: number, kind: Cloth) {
  const body = 1 - MathUtils.smoothstep(Math.abs(x), .175, .31)
  const belowChest = 1 - MathUtils.smoothstep(y, .41, .69)
  const wrinkle = kind === 'jacket' ? 1.15 : kind === 'hoodie' ? .84 : 1
  const gravity = Math.sin(35 * x + 2.3 * Math.sin(y * 5.1) + .6 * Math.sin(12 * x - 4 * y)) * .007
    + Math.sin(62 * x + y * 11.3) * .0022
  const crease = y + x * .36 + .023 * Math.sin(17 * x)
  const gather = Math.sin(57 * crease) * .0065 * gaussian(crease - .175, .071)
  const underarm = Math.sin(64 * (y - Math.abs(x) * .40)) * .004 * gaussian(Math.abs(x) - .23, .067) * gaussian(y - .39, .165)
  const elbow = kind === 'tee' ? 0 : Math.sin(71 * (y + Math.abs(x) * .52 + .015 * Math.sin(x * 18))) * .007 * gaussian(y - .28, .097)
  return Math.tanh(z * 36) * wrinkle * ((gravity * belowChest + gather) * body + (underarm + elbow) * (1 - body))
}

export function clothGeometry(original: BufferGeometry, kind: Cloth) {
  const prior = deformed.get(original)
  if (prior) return prior
  const geometry = original.clone()
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const step = .0004
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const displacement = drape(x, y, z, kind)
    position.setZ(i, z + displacement)
    if (!normal) continue
    // Update the source normal by the inverse transpose of the local deformation.
    const dz = (drape(x, y, z + step, kind) - displacement) / step
    const nz = normal.getZ(i) / (1 + dz)
    const nx = normal.getX(i) - nz * (drape(x + step, y, z, kind) - displacement) / step
    const ny = normal.getY(i) - nz * (drape(x, y + step, z, kind) - displacement) / step
    const length = Math.hypot(nx, ny, nz)
    normal.setXYZ(i, nx / length, ny / length, nz / length)
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  deformed.set(original, geometry)
  return geometry
}
