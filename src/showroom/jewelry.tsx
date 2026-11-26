import { useLoader, useThree } from '@react-three/fiber'
import { memo, useLayoutEffect, useMemo } from 'react'
import { Box3, Group, Matrix4, MeshPhysicalMaterial, Vector3, type Mesh, type MeshStandardMaterial } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export const jewelryURLs = { ring: '/models/diamond-ring.glb' } as const
type JewelryCut = keyof typeof jewelryURLs

function createJewelry(scene: Group, height: number) {
  const source = scene.getObjectByName('Empty') ?? scene
  const part = source.clone(true)
  part.updateMatrixWorld(true)
  const extent = new Box3().setFromObject(part)
  const center = extent.getCenter(new Vector3())
  const scale = height / Math.max(extent.max.y - extent.min.y, 1e-6)
  const placement = new Matrix4().makeScale(scale, scale, scale)
    .multiply(new Matrix4().makeTranslation(-center.x, -extent.min.y, -center.z))
  const holder = new Group()
  const normalized = new Group()
  normalized.applyMatrix4(placement)
  normalized.add(part)
  holder.add(normalized)

  let metal: MeshPhysicalMaterial | undefined
  const created: MeshPhysicalMaterial[] = []
  part.traverse(node => {
    const mesh = node as Mesh
    if (!mesh.isMesh || Array.isArray(mesh.material)) return
    mesh.castShadow = mesh.receiveShadow = true
    const original = mesh.material as MeshStandardMaterial
    if (original.name === 'Diamond') {
      // No transmission: real glass refraction forces an extra full-scene render pass every
      // frame it's visible. Every other glass-like surface in this project (the wired-glass
      // lens in fixtures.tsx) avoids it the same way, with reflections carrying the sparkle instead.
      const gem = new MeshPhysicalMaterial({
        color: '#fbfdff', metalness: .06, roughness: .02,
        clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.4, specularIntensity: 1, reflectivity: 1,
      })
      mesh.material = gem
      created.push(gem)
    } else if (original.name === 'Platinum') {
      metal = new MeshPhysicalMaterial({ metalness: 1, roughness: .17, envMapIntensity: 1.15, clearcoat: .25, clearcoatRoughness: .2 })
      mesh.material = metal
      created.push(metal)
    }
  })
  return {
    part: holder,
    tint(color: string, highlighted: boolean) {
      if (!metal) return
      metal.color.set(color)
      metal.emissive.set(color)
      metal.emissiveIntensity = highlighted ? .05 : 0
    },
    dispose() { created.forEach(material => material.dispose()) },
  }
}

export const JewelryModel = memo(function JewelryModel({ cut, color, height, highlighted = false }: {
  cut: JewelryCut; color: string; height: number; highlighted?: boolean
}) {
  const { scene } = useLoader(GLTFLoader, jewelryURLs[cut])
  const invalidate = useThree(state => state.invalidate)
  const jewelry = useMemo(() => createJewelry(scene, height), [scene, height])
  useLayoutEffect(() => () => jewelry.dispose(), [jewelry])
  useLayoutEffect(() => { jewelry.tint(color, highlighted); invalidate() }, [jewelry, color, highlighted, invalidate])
  return <primitive object={jewelry.part} />
})
