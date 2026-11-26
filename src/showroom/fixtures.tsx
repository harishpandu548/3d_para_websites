import { useLoader } from '@react-three/fiber'
import { memo, useEffect, useMemo } from 'react'
import { Box3, Vector3, type Mesh, type MeshPhysicalMaterial, type MeshStandardMaterial } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Point } from '../catalog'

export const fixtureURLs = {
  worktable: '/models/display-industrial.glb',
  loungeTable: '/models/fixture-lounge-table.glb',
  accessoryTable: '/models/fixture-accessory-table.glb',
  sideTable: '/models/fixture-side-table.glb',
  pendant: '/models/studio-pendant.glb',
  sconce: '/models/wall-applique.glb',
  chair: '/models/leather-lounge.glb',
  plant: '/models/gallery-plant.glb',
  hanger: '/models/retail-hanger.glb',
  folded: '/models/folded-cotton.glb',
  rail: '/models/retail-rail.glb',
  armchair: '/models/furn-armchair.glb',
  diningChair: '/models/furn-dining-chair.glb',
  officeChair: '/models/furn-office-chair.glb',
  diningTable: '/models/furn-dining-table.glb',
  coffeeTable: '/models/furn-coffee-table.glb',
  officeDesk: '/models/furn-office-desk.glb',
  floorLamp: '/models/furn-floor-lamp.glb',
  sofa: '/models/furn-sofa.glb',
  bookshelf: '/models/furn-bookshelf.glb',
  mannequin: '/models/mannequin.glb',
  vintageSofa: '/models/sofa.glb',
} as const

export const Fixture = memo(function Fixture({ type, at, size, yaw = 0, color, shadow = true }: {
  type: keyof typeof fixtureURLs; at: Point; size: Point; yaw?: number; color?: string; shadow?: boolean
}) {
  const { scene } = useLoader(GLTFLoader, fixtureURLs[type])
  const { part, origin, scale, altered } = useMemo(() => {
    const part = scene.clone(true)
    const bounds = new Box3().setFromObject(part)
    const center = bounds.getCenter(new Vector3())
    const extent = bounds.getSize(new Vector3())
    const origin: Point = [-center.x, -bounds.min.y, -center.z]
    const scale: Point = [size[0] / extent.x, size[1] / extent.y, size[2] / extent.z]
    const altered: MeshStandardMaterial[] = []
    part.traverse(node => {
      const mesh = node as Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = shadow
      mesh.receiveShadow = true
      if (Array.isArray(mesh.material)) return
      const source = mesh.material as MeshPhysicalMaterial
      if (source.isMeshPhysicalMaterial && source.transmission > 0) {
        // The wired glass has a satin lens finish and its own emitter.
        const material = source.clone()
        material.transmission = 0
        material.roughness = .51
        material.opacity = .81
        material.transparent = true
        material.depthWrite = false
        mesh.material = material
        altered.push(material)
      } else if (color && source.isMeshStandardMaterial) {
        const material = source.clone()
        material.color.set(color)
        if (type === 'rail') {
          material.roughness = .67
          material.metalness = .40
        }
        mesh.material = material
        altered.push(material)
      }
    })
    return { part, origin, scale, altered }
  }, [scene, size, color, shadow, type])
  useEffect(() => () => altered.forEach(material => material.dispose()), [altered])
  return <group position={at} rotation-y={yaw}>
    <group scale={scale}>
      <group position={origin}><primitive object={part} /></group>
    </group>
  </group>
})
