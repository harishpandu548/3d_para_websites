import { useLoader, useThree } from '@react-three/fiber'
import { memo, useLayoutEffect, useMemo } from 'react'
import {
  Box3, Color, Group, Matrix4, MeshPhysicalMaterial, Vector2, Vector3,
  type Mesh, type MeshStandardMaterial, type Texture,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { brand, products, type Garment, type Product } from '../catalog'
import { JewelryModel } from './jewelry'
import { paintedTexture, signalMark, type RoomMaterials } from './materials'

const assetDefs = {
  signal: { file: 'shirt-signal', fabric: /03___Default/, width: .94 },
  offset: { file: 'shirt-offset', fabric: /Cotton/, width: 1.00 },
  draped: { file: 'shirt-draped', fabric: /Shirt/, width: 1.03 },
  core: { file: 'fleece-core', fabric: /Fleece|Rib/, width: 1.10 },
  archive: { file: 'fleece-archive', fabric: /Knite_promt1/, width: 1.08 },
  transit: { file: 'nylon-transit', fabric: /Jacket/, width: .75 },
  cap: { file: 'baseball-cap', fabric: /Cap_Twill/, width: 1 },
  bag: { file: 'belt-bag', fabric: /Nylon_Grey/, width: 1 },
  studio: { file: 'hoodie-studio', fabric: /hoodie_body_pbr/, width: 1 },
  cargo: { file: 'cargo-pants', fabric: /^Cargo_Olive$/, width: 1 },
  tshirt: { file: 'garment-t-shirt', fabric: /^Tee_Blue$/, width: 1 },
  polo: { file: 'garment-polo-shirt', fabric: /^Pique_Green$/, width: 1 },
  breton: { file: 'garment-striped-long-sleeve-tee', fabric: /^Breton$/, width: 1 },
  jersey: { file: 'garment-sports-jersey', fabric: /^Mesh_Red$/, width: 1 },
  dress: { file: 'garment-dress-shirt', fabric: /^Oxford_Blue$/, width: 1 },
  turtle: { file: 'garment-turtleneck', fabric: /^Rib_Black$/, width: 1 },
  rugby: { file: 'garment-rugby-shirt', fabric: /^Rugby$/, width: 1 },
  fleece: { file: 'garment-hoodie', fabric: /^Fleece_Grey$/, width: 1 },
  cable: { file: 'garment-sweater', fabric: /^Cable_Cream$/, width: 1 },
  knit: { file: 'garment-cardigan', fabric: /^Knit_Mustard$/, width: 1 },
  flannel: { file: 'garment-flannel-shirt', fabric: /^Flannel_Red$/, width: 1 },
  shell: { file: 'jacket', fabric: /^tex_jacket$/, width: 1 },
  plain: { file: 'tshirt', fabric: /^lambert1$/, width: 1 },
  bucket: { file: 'bucket-hat', fabric: /^Canvas_Khaki$/, width: 1 },
  messenger: { file: 'messenger-bag', fabric: /^Canvas_(Charcoal|Olive)$/, width: 1 },
} as const
type Cut = keyof typeof assetDefs
// 'ring' and 'relic' never reach GarmentModel (Merchandise renders them via JewelryModel/StaticModel instead); their entries below only satisfy Record's exhaustiveness.
const cutDefaults: Record<Garment, Cut> = { tee: 'signal', hoodie: 'core', jacket: 'transit', cap: 'cap', bag: 'bag', pants: 'cargo', ring: 'cargo', relic: 'cargo' }

export const relicURLs = {
  shirt: '/models/relic-shirt.glb',
  sunglasses: '/models/sunglasses.glb',
  shoe: '/models/shoe.glb',
} as const
type RelicCut = keyof typeof relicURLs

// Keeps the source model's own materials untouched (no fabric re-tint, no print overlay) for pieces
// whose exact scanned/found appearance is the point, unlike every other GarmentModel cut.
// anchor 'top' hangs the piece below the group origin (a hook point); 'bottom' rests it on a surface.
function createRelic(scene: Group, height: number, anchor: 'top' | 'bottom') {
  const part = scene.clone(true)
  part.updateMatrixWorld(true)
  const extent = new Box3().setFromObject(part)
  const center = extent.getCenter(new Vector3())
  const scale = height / Math.max(extent.max.y - extent.min.y, 1e-6)
  const anchorY = anchor === 'top' ? extent.max.y : extent.min.y
  const placement = new Matrix4().makeScale(scale, scale, scale)
    .multiply(new Matrix4().makeTranslation(-center.x, -anchorY, -center.z))
  const holder = new Group()
  const normalized = new Group()
  normalized.applyMatrix4(placement)
  normalized.add(part)
  holder.add(normalized)
  part.traverse(node => { const mesh = node as Mesh; if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true })
  return holder
}

export const RelicModel = memo(function RelicModel({ cut, height, anchor = 'bottom' }: {
  cut: RelicCut; height: number; anchor?: 'top' | 'bottom'
}) {
  const { scene } = useLoader(GLTFLoader, relicURLs[cut])
  const part = useMemo(() => createRelic(scene, height, anchor), [scene, height, anchor])
  return <primitive object={part} />
})

export const modelURLs = Object.fromEntries(Object.entries(assetDefs).map(([name, asset]) => [
  name, `/models/${asset.file}.glb`,
])) as Record<Cut, string>

const printCache = new Map<string, ReturnType<typeof paintedTexture>>()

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

type Textile = RoomMaterials['cloth']

function transferPrint(material: MeshPhysicalMaterial, map: { value: Texture }, transform: Matrix4, center: Vector2, size: Vector2) {
  material.customProgramCacheKey = () => 'void-form-fabric-print-v2'
  material.onBeforeCompile = shader => {
    shader.uniforms.printMap = map
    shader.uniforms.printTransform = { value: transform }
    shader.uniforms.printCenter = { value: center }
    shader.uniforms.printSize = { value: size }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform mat4 printTransform;
        varying vec3 printPosition;
        varying vec3 printNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        printPosition = (printTransform * vec4(position, 1.)).xyz;
        printNormal = normalize(mat3(printTransform) * normal);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 printPosition;
        varying vec3 printNormal;
        uniform sampler2D printMap;
        uniform vec2 printCenter;
        uniform vec2 printSize;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 printUV = (printPosition.xy - printCenter) / printSize + .5;
        if (printPosition.z > .004 && printNormal.z > .29
          && all(greaterThan(printUV, vec2(0.))) && all(lessThan(printUV, vec2(1.)))) {
          vec4 ink = texture2D(printMap, printUV);
          float transfer = ink.a * smoothstep(.29, .64, printNormal.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, transfer * .91);
        }`)
  }
}

function createGarment(source: Group, type: Garment, height: number, graphic: Product['graphic'] | undefined, textile: Textile, cut: Cut) {
  const garment = source.clone(true)
  garment.updateMatrixWorld(true)
  const extent = new Box3().setFromObject(garment)
  const center = extent.getCenter(new Vector3())
  const tint = new Color()
  const sheen = new Color('#e3d8c7')
  const asset = assetDefs[cut]
  const scale = height / (extent.max.y - extent.min.y)
  const placement = new Matrix4().makeScale(scale * asset.width, scale, scale)
    .multiply(new Matrix4().makeTranslation(-center.x, -extent.min.y, -center.z))
  const part = new Group()
  const normalized = new Group()
  normalized.applyMatrix4(placement)
  normalized.add(garment)
  part.add(normalized)

  const dyed: { material: MeshPhysicalMaterial; ribbed: boolean }[] = []
  const ink = graphic ? { value: printTexture(graphic, false) } : undefined
  const nylon = type === 'jacket' || type === 'bag'
  const printCenter = new Vector2(type === 'jacket' ? height * .18 : 0, height * (type === 'bag' ? .36 : type === 'cap' ? .59 : .66))
  const printWidth = height * (graphic === 'label' ? .22 : type === 'cap' ? .49 : .52)
  const printHeight = height * (graphic === 'label' ? .14 : type === 'hoodie' ? .28 : .39)
  garment.traverse(node => {
    const mesh = node as Mesh
    if (!mesh.isMesh || Array.isArray(mesh.material)) return
    mesh.castShadow = mesh.receiveShadow = true
    const original = mesh.material as MeshStandardMaterial
    if (!asset.fabric.test(original.name) || /^s?_?(zipper|pull)/.test(mesh.name)) return

    const material = new MeshPhysicalMaterial({
      map: textile.map,
      normalMap: original.normalMap ?? textile.normalMap,
      normalScale: new Vector2(original.normalMap ? .56 : .29, original.normalMap ? .56 : .29),
      roughness: nylon ? .91 : 1,
      roughnessMap: textile.roughnessMap,
      aoMap: original.aoMap,
      aoMapIntensity: .92,
      metalness: 0,
      sheen: nylon ? .08 : .21,
      sheenRoughness: .96,
      specularIntensity: nylon ? .24 : .11,
      envMapIntensity: .39,
      side: original.side,
    })
    if (ink) transferPrint(material, ink, placement.clone().multiply(mesh.matrixWorld), printCenter, new Vector2(printWidth, printHeight))
    mesh.material = material
    dyed.push({ material, ribbed: /rib|cuff/i.test(original.name) })
  })
  return {
    part,
    tint(color: string, highlighted: boolean) {
      tint.set(color)
      if (ink && graphic) ink.value = printTexture(graphic, tint.getHSL({ h: 0, s: 0, l: 0 }).l < .46)
      for (const { material, ribbed } of dyed) {
        material.color.copy(tint).multiplyScalar(ribbed ? .86 : 1)
        material.sheenColor.copy(tint).lerp(sheen, nylon ? .12 : .19)
        material.emissive.copy(tint)
        material.emissiveIntensity = highlighted ? .045 : 0
      }
    },
    dispose() { dyed.forEach(({ material }) => material.dispose()) },
  }
}

export const GarmentModel = memo(function GarmentModel({ type, cut, color, height, graphic, highlighted = false, textile }: {
  type: Garment; cut?: string; color: string; height: number; graphic?: Product['graphic']; highlighted?: boolean; textile: Textile
}) {
  const modelCut = cut && cut in assetDefs ? cut as Cut : cutDefaults[type]
  const { scene } = useLoader(GLTFLoader, modelURLs[modelCut])
  const invalidate = useThree(state => state.invalidate)
  const garment = useMemo(() => createGarment(scene, type, height, graphic, textile, modelCut), [scene, type, height, graphic, textile, modelCut])
  useLayoutEffect(() => () => garment.dispose(), [garment])
  useLayoutEffect(() => { garment.tint(color, highlighted); invalidate() }, [garment, color, highlighted, invalidate])
  return <primitive object={garment.part} />
})

export const Merchandise = memo(function Merchandise({ textile, selection, color, hovered }: {
  textile: Textile; selection?: string; color?: string; hovered?: string
}) {
  return products.map(product => {
    const activeColor = product.id === selection && color ? color : product.colors[0].hex
    const highlighted = product.id === hovered
    return (
      <group key={product.id} position={product.position} rotation-y={product.rotation} userData={{ productId: product.id }}>
        {product.type === 'ring'
          ? <JewelryModel cut="ring" color={activeColor} height={product.height} highlighted={highlighted} />
          : product.type === 'relic'
          ? (() => {
              const cut = product.id.split('-')[0] as keyof typeof relicURLs
              return <RelicModel cut={cut} height={product.height} anchor={cut === 'shirt' ? 'top' : 'bottom'} />
            })()
          : <GarmentModel type={product.type} cut={product.id.split('-')[0]} height={product.height} graphic={product.graphic} textile={textile}
              color={activeColor} highlighted={highlighted} />}
      </group>
    )
  })
})
