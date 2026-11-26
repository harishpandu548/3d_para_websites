import { useLoader, useThree } from '@react-three/fiber'
import { memo, useLayoutEffect, useMemo } from 'react'
import { Box3, Color, Euler, Mesh, MeshStandardMaterial, Vector2, Vector3, type BufferGeometry, type Group, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { brand, products, type Garment, type Point, type Product } from '../catalog'
import { paintedTexture, signalMark, type RoomMaterials } from './materials'
import { clothGeometry } from './cloth'

export const modelURLs = {
  tee: '/models/t-shirt.glb', hoodie: '/models/hoodie.glb', jacket: '/models/bomber-jacket.glb',
  cap: '/models/baseball-cap.glb', bag: '/models/belt-bag.glb', mannequin: '/models/mannequin.glb',
  trousers: '/models/cargo-pants.glb', shoes: '/models/court-sneaker.glb',
}

const bodyMaterials: Record<Garment, RegExp> = {
  tee: /Tee_Blue|Rib_Blue/, hoodie: /Fleece_Grey|Rib_Grey/, jacket: /Nylon_Olive/,
  cap: /Cap_Twill/, bag: /Nylon_Grey/,
}
const bodyPanels: Record<Garment, string> = {
  tee: 'Tee_Blue', hoodie: 'Fleece_Grey', jacket: 'Nylon_Olive', cap: 'Cap_Twill', bag: 'Nylon_Grey',
}
const decalPlacement: Record<Garment, { at: Point; size: Point }> = {
  tee: { at: [0, .436, .125], size: [.42, .36, .12] },
  hoodie: { at: [0, .508, .11], size: [.39, .27, .14] },
  jacket: { at: [.13, .508, .13], size: [.116, .07, .075] },
  cap: { at: [0, .097, .087], size: [.06, .052, .066] },
  bag: { at: [.033, .041, .032], size: [.091, .041, .06] },
}

const printCache = new Map<string, ReturnType<typeof paintedTexture>>()
const mannequinHeads = new WeakMap<BufferGeometry, BufferGeometry>()

function pbrMesh(node: Object3D): node is Mesh<BufferGeometry, MeshStandardMaterial> {
  const mesh = node as Mesh<BufferGeometry, MeshStandardMaterial>
  return mesh.isMesh === true && mesh.material?.isMeshStandardMaterial === true
}

function mannequinHead(mesh: Mesh) {
  const { geometry, matrixWorld } = mesh
  const existing = mannequinHeads.get(geometry)
  if (existing) return existing
  const position = geometry.getAttribute('position')
  const vertex = new Vector3()
  const faces: number[] = []
  const index = geometry.index
  const y = (i: number) => vertex.fromBufferAttribute(position, i).applyMatrix4(matrixWorld).y
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const a = index?.getX(i) ?? i, b = index?.getX(i + 1) ?? i + 1, c = index?.getX(i + 2) ?? i + 2
    if (Math.min(y(a), y(b), y(c)) > 1.465) faces.push(a, b, c)
  }
  const head = geometry.clone().setIndex(faces)
  mannequinHeads.set(geometry, head)
  return head
}

function printTexture(graphic: Product['graphic'], dark: boolean) {
  const key = `${graphic}-${dark}`
  const cached = printCache.get(key)
  if (cached) return cached
  const ink = dark ? '#eee8d6' : '#282924'
  const accent = dark ? brand.accent : '#3d4925'
  const texture = paintedTexture(512, 384, ctx => {
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (graphic === 'mark') {
      signalMark(ctx, 256, 192, 3.7, ink)
      return
    }
    if (graphic === 'wordmark') {
      signalMark(ctx, 170, 192, .52, accent)
      ctx.font = '800 41px "Barlow Condensed", sans-serif'
      ctx.fillText(brand.name, 274, 191)
      return
    }
    if (graphic === 'label') {
      ctx.fillStyle = '#22241c'
      ctx.fillRect(15, 45, 482, 294)
      ctx.strokeStyle = '#b2b39c'
      ctx.lineWidth = 4
      ctx.strokeRect(33, 65, 446, 254)
      signalMark(ctx, 113, 190, 1.18, brand.accent)
      ctx.fillStyle = '#eeeddf'
      ctx.font = '800 86px "Barlow Condensed", sans-serif'
      ctx.fillText(brand.name, 314, 155, 254)
      ctx.font = '27px "Space Mono", monospace'
      ctx.fillText('INDUSTRIAL STUDIES', 308, 241, 250)
      return
    }
    ctx.strokeStyle = ink
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.roundRect(19, 18, 474, 348, 2)
    ctx.stroke()
    ctx.font = '21px "Space Mono", monospace'
    ctx.fillText('VOID FORM  /  INDUSTRIAL STUDIES', 256, 54)
    if (graphic === 'signal') {
      ctx.save()
      ctx.translate(256, 186)
      ctx.rotate(-.24)
      for (let radius = 50; radius <= 153; radius += 17) {
        ctx.beginPath()
        ctx.ellipse(0, 0, radius, radius * .61, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
      signalMark(ctx, 256, 184, 1.32, accent)
    } else {
      ctx.font = `800 ${graphic === 'archive' ? 138 : 159}px "Barlow Condensed", sans-serif`
      ctx.fillText(graphic === 'archive' ? 'ARCHIVE' : 'OFFSET', 256, 190, 406)
      ctx.strokeStyle = accent
      ctx.lineWidth = 8
      ctx.beginPath()
      ctx.moveTo(75, 261); ctx.lineTo(433, 115); ctx.stroke()
    }
    ctx.font = '19px "Space Mono", monospace'
    ctx.fillText(graphic === 'archive' ? 'FLEECE STUDIES • 001' : 'FORM FOLLOWS FUNCTION', 256, 320)
  })
  printCache.set(key, texture)
  return texture
}

export function createGarment(source: Group, type: Garment, height: number, color: string, graphic?: Product['graphic'], fabric?: RoomMaterials['cloth']['normalMap']) {
  const part = source.clone(true)
  const tint = new Color(color)
  const painted: MeshStandardMaterial[] = []
  let outer: Mesh | undefined
  part.updateMatrixWorld(true)
  part.traverse(node => {
    if (!pbrMesh(node)) return
    node.castShadow = node.receiveShadow = true
    if (type === 'tee' || type === 'hoodie' || type === 'jacket') node.geometry = clothGeometry(node.geometry, type)
    if (!bodyMaterials[type].test(node.material.name)) return
    const material = node.material.clone()
    material.map = null
    material.color.copy(tint).multiplyScalar(/In$|Rib/.test(material.name) ? .72 : 1)
    material.roughness = type === 'jacket' ? .58 : .89
    material.normalMap ??= fabric ?? null
    material.normalScale = new Vector2(.47, .47)
    material.envMapIntensity = .55
    node.material = material
    painted.push(material)
    if (material.name === bodyPanels[type]) outer = node
  })

  const bounds = new Box3().setFromObject(part)
  const scale = height / (bounds.max.y - bounds.min.y)
  if (outer && graphic) {
    const { at, size } = decalPlacement[type]
    const decal = new DecalGeometry(outer, new Vector3(...at), new Euler(), new Vector3(...size))
    const ink = printTexture(graphic, tint.getHSL({ h: 0, s: 0, l: 0 }).l < .4)
    const material = new MeshStandardMaterial({ map: ink, transparent: true, alphaTest: .23, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, roughness: .82 })
    const mesh = new Mesh(decal, material)
    mesh.renderOrder = 1
    part.add(mesh)
  }
  part.scale.setScalar(scale)
  part.position.y = -bounds.min.y * scale

  return {
    part,
    highlight(active: boolean) {
      for (const material of painted) {
        material.emissive.copy(tint)
        material.emissiveIntensity = active ? .19 : 0
      }
    },
    dispose() {
      for (const material of painted) material.dispose()
      for (const child of part.children) {
        if (child instanceof Mesh && child.geometry instanceof DecalGeometry) {
          child.geometry.dispose()
          child.material.dispose()
        }
      }
    },
  }
}

export const GarmentModel = memo(function GarmentModel({ type, color, height, graphic, highlighted = false, fabric }: {
  type: Garment; color: string; height: number; graphic?: Product['graphic']; highlighted?: boolean; fabric: RoomMaterials['cloth']['normalMap']
}) {
  const { scene } = useLoader(GLTFLoader, modelURLs[type])
  const invalidate = useThree(state => state.invalidate)
  const model = useMemo(() => createGarment(scene, type, height, color, graphic, fabric), [scene, type, height, color, graphic, fabric])
  useLayoutEffect(() => () => model.dispose(), [model])
  useLayoutEffect(() => { model.highlight(highlighted); invalidate() }, [model, highlighted, invalidate])
  return <primitive object={model.part} />
})

export function Merchandise({ fabric, selection, color, hovered }: {
  fabric: RoomMaterials['cloth']['normalMap']; selection?: string; color?: string; hovered?: string
}) {
  return products.map(product => (
    <group key={product.id} position={product.position} rotation-y={product.rotation} userData={{ productId: product.id }}>
      <GarmentModel type={product.type} height={product.height} graphic={product.graphic} fabric={fabric}
        color={product.id === selection && color ? color : product.colors[0].hex} highlighted={product.id === hovered} />
    </group>
  ))
}

export function Mannequin({ shade = '#31332d' }: { shade?: string }) {
  const { scene } = useLoader(GLTFLoader, modelURLs.mannequin)
  const { form, materials } = useMemo(() => {
    const form = scene.clone(true)
    form.updateMatrixWorld(true)
    const materials: MeshStandardMaterial[] = []
    form.traverse(mesh => {
      if (!pbrMesh(mesh)) return
      const material = mesh.material.clone()
      if (material.name === 'shell') mesh.geometry = mannequinHead(mesh)
      material.color.set(material.name === 'shell' ? shade : '#242520')
      material.metalness = .11
      material.roughness = .53
      mesh.material = material
      mesh.castShadow = mesh.receiveShadow = true
      materials.push(material)
    })
    return { form, materials }
  }, [scene, shade])
  useLayoutEffect(() => () => materials.forEach(material => material.dispose()), [materials])
  return <primitive object={form} />
}

export function MannequinOutfit({ color, fit }: { color: string; fit: Point }) {
  const trousers = useLoader(GLTFLoader, modelURLs.trousers).scene
  const shoes = useLoader(GLTFLoader, modelURLs.shoes).scene
  const outfit = useMemo(() => {
    const pants = trousers.clone(true)
    const sneakers = shoes.clone(true)
    const altered: MeshStandardMaterial[] = []
    pants.traverse(node => {
      if (!pbrMesh(node)) return
      node.castShadow = node.receiveShadow = true
      if (!node.material.map) return
      const material = node.material.clone()
      material.map = null
      material.color.set(color)
      material.roughness = .86
      node.material = material
      altered.push(material)
    })
    sneakers.traverse(node => {
      if (pbrMesh(node)) node.castShadow = node.receiveShadow = true
    })
    return { pants, sneakers, altered }
  }, [trousers, shoes, color])
  useLayoutEffect(() => () => outfit.altered.forEach(material => material.dispose()), [outfit])
  return <>
    <primitive object={outfit.pants} position={[0, .095, .005]} scale={fit} />
    <primitive object={outfit.sneakers} position={[0, .027, .058]} scale={[1.22, 1.02, .88]} />
  </>
}
