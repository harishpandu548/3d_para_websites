import { MeshoptSimplifier } from 'meshoptimizer/simplifier'
import { BufferAttribute, BufferGeometry, type Mesh, type Scene } from 'three'

function simplify(geometry: BufferGeometry) {
  const index = geometry.getIndex()
  const position = geometry.getAttribute('position')
  if (!index || index.count < 7_500 || geometry.groups.length || geometry.drawRange.start !== 0
    || geometry.drawRange.count < index.count || !position || position.itemSize !== 3
    || !(position instanceof BufferAttribute) || !(position.array instanceof Float32Array)) return

  const desiredCount = Math.floor(index.count * .15 / 3) * 3
  const [indices] = MeshoptSimplifier.simplify(Uint32Array.from(index.array), position.array, 3, desiredCount, .011)
  if (!indices.length || indices.length > index.count * .80) return

  const result = new BufferGeometry()
  for (const [name, attribute] of Object.entries(geometry.attributes)) result.setAttribute(name, attribute)
  result.setIndex(new BufferAttribute(position.count <= 65_536 ? Uint16Array.from(indices) : indices, 1))
  result.boundingBox = geometry.boundingBox?.clone() ?? null
  result.boundingSphere = geometry.boundingSphere?.clone() ?? null
  return result
}

export async function prepareMotionGeometry(scene: Scene, active: () => boolean) {
  await MeshoptSimplifier.ready
  const meshes: { mesh: Mesh; original: BufferGeometry; reduced: BufferGeometry }[] = []
  const variants = new Map<BufferGeometry, BufferGeometry | undefined>()

  if (MeshoptSimplifier.supported && active()) {
    const sources: Mesh[] = []
    scene.traverse(object => {
      const mesh = object as Mesh
      if (mesh.isMesh && !('isSkinnedMesh' in mesh) && !mesh.morphTargetInfluences) sources.push(mesh)
    })
    let began = performance.now()
    for (const mesh of sources) {
      if (!active()) break
      const original = mesh.geometry
      if (!variants.has(original)) variants.set(original, simplify(original))
      const reduced = variants.get(original)
      if (reduced) meshes.push({ mesh, original, reduced })
      if (performance.now() - began > 8) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
        began = performance.now()
      }
    }
  }

  return {
    draw(draw: () => void) {
      for (const { mesh, reduced } of meshes) mesh.geometry = reduced
      try { draw() } finally {
        for (const { mesh, original } of meshes) mesh.geometry = original
      }
    },
    dispose() { for (const geometry of variants.values()) geometry?.dispose() },
  }
}
