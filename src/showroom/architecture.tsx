import { useLoader } from '@react-three/fiber'
import { memo, useEffect, useMemo } from 'react'
import {
  BoxGeometry, CanvasTexture, CylinderGeometry, SRGBColorSpace, TextureLoader, type MeshStandardMaterialParameters,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { brand, products, type Point, type Product } from '../catalog'
import { Fixture } from './fixtures'
import { GarmentModel } from './merchandise'
import { falloffTexture, makeSign, paintedTexture, signalMark, type RoomMaterials } from './materials'

type Surface = MeshStandardMaterialParameters
const cache = new Map<string, BoxGeometry | RoundedBoxGeometry>()
const pipeCache = new Map<string, CylinderGeometry>()
const seam = { color: '#35312c', roughness: .94 }
const steel = { color: '#302f2a', metalness: .56, roughness: .52 }
const lens = { color: '#fff0dc', emissive: '#ffddae', emissiveIntensity: 1.7, roughness: .39 }
const duct = { color: '#837d73', metalness: .65, roughness: .58 }
const alongX: Point = [0, 0, Math.PI / 2]
const alongZ: Point = [Math.PI / 2, 0, 0]

function Panel({ at, size, finish, bevel = 0, yaw = 0, shadow = false }: {
  at: Point; size: Point; finish: Surface; bevel?: number; yaw?: number; shadow?: boolean
}) {
  const key = `${size.join(',')}/${bevel}`
  if (!cache.has(key)) cache.set(key, bevel ? new RoundedBoxGeometry(...size, 2, bevel) : new BoxGeometry(...size))
  return <mesh position={at} rotation-y={yaw} geometry={cache.get(key)} castShadow={shadow} receiveShadow>
    <meshStandardMaterial {...finish} />
  </mesh>
}

function Pipe({ at, size, finish, rotation = alongZ }: {
  at: Point; size: [number, number]; finish: Surface; rotation?: Point
}) {
  const [radius, length] = size
  const key = size.join(',')
  if (!pipeCache.has(key)) pipeCache.set(key, new CylinderGeometry(radius, radius, length, 22))
  return <mesh position={at} rotation={rotation} geometry={pipeCache.get(key)} receiveShadow>
    <meshStandardMaterial {...finish} />
  </mesh>
}

let contactTexture: CanvasTexture | undefined
function Contact({ at, size, opacity = .52 }: { at: Point; size: [number, number]; opacity?: number }) {
  contactTexture ??= falloffTexture()
  return <mesh position={at} rotation-x={-Math.PI / 2} renderOrder={2}>
    <planeGeometry args={size} />
    <meshBasicMaterial map={contactTexture} transparent depthWrite={false} opacity={opacity} />
  </mesh>
}

function LightChannel({ at, length, along = 'x' }: { at: Point; length: number; along?: 'x' | 'z' }) {
  return <group position={at} rotation-y={along === 'x' ? 0 : Math.PI / 2}>
    <Panel at={[0, .025, 0]} size={[length + .07, .051, .088]} finish={steel} bevel={.005} />
    <Panel at={[0, -.003, 0]} size={[length, .014, .036]} finish={lens} />
  </group>
}

function Shell({ mats }: { mats: RoomMaterials }) {
  return <>
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[13.48, 12.65]} />
      <meshPhysicalMaterial {...mats.floor} clearcoat={.14} clearcoatRoughness={.53} />
    </mesh>
    {[-4.5, -2.25, 0, 2.25, 4.5].map(x =>
      <Panel key={x} at={[x, .001, -.05]} size={[.006, .002, 12.55]} finish={seam} />)}
    {[-4.15, -2.07, 0, 2.07, 4.15].map(z =>
      <Panel key={z} at={[0, .001, z]} size={[13.42, .002, .007]} finish={seam} />)}
    <Panel at={[0, 2.16, 6.32]} size={[13.5, 4.31, .15]} finish={mats.wall} />
    <Panel at={[0, 2.16, -6.30]} size={[13.54, 4.31, .20]} finish={mats.wall} />
    <Panel at={[0, 4.30, 0]} size={[13.57, .14, 12.65]} finish={mats.ceiling} />
    {[-1, 1].map(side => <group key={side}>
      {[-4.98, -2.50, -.02, 2.46, 4.94].map((z, i) => <Panel key={z}
        at={[side * 6.655, 2.15, z]} size={[2.467, 4.28, .17]} yaw={Math.PI / 2}
        finish={i % 2 ? { ...mats.wall, color: '#c0b4a5' } : mats.wall} />)}
      <Panel at={[side * 6.535, .077, 0]} size={[.054, .151, 12.43]} finish={mats.black} bevel={.005} />
      {[-4.20, .13, 4.51].map(z => <group key={z}>
        <Panel at={[side * 6.46, 2.145, z]} size={[.39, 4.27, .27]} finish={mats.wall} bevel={.018} shadow />
        <Panel at={[side * 6.267, .165, z]} size={[.052, .30, .295]} finish={mats.black} bevel={.007} />
      </group>)}
      <Panel at={[side * 5.24, 4.10, 0]} size={[.31, .25, 12.55]} finish={mats.ceiling} bevel={.009} />
      <Pipe at={[side * 4.38, 3.91, 0]} size={[side > 0 ? .155 : .112, 12.40]} finish={duct} />
      <Pipe at={[side * 4.82, 4.00, 0]} size={[.028, 12.42]} finish={steel} />
      {[-5.5, -3.81, -1.87, .11, 2.16, 4.16, 5.58].map(z => <group key={z}>
        <Pipe at={[side * 4.38, 3.91, z]} size={[side > 0 ? .165 : .121, .028]} finish={mats.steel} />
        <Panel at={[side * 4.51, 4.05, z]} size={[.039, .22, .085]} finish={mats.steel} bevel={.007} />
      </group>)}
      <LightChannel at={[side * 5.44, 3.58, -1.65]} length={3.7} along="z" />
      <LightChannel at={[side * 5.44, 3.58, 2.42]} length={3.1} along="z" />
    </group>)}
    {[-5.55, -3.15, -.70, 1.78, 4.45].map((z, i) => <group key={z}>
      <Panel at={[0, 4.105, z]} size={[13.48, .29, i % 2 ? .31 : .25]} finish={mats.ceiling} bevel={.018} />
      <Panel at={[0, 3.952, z]} size={[13.3, .018, .124]} finish={mats.black} />
    </group>)}
    <Pipe at={[0, 3.84, -4.76]} size={[.085, 8.76]} finish={duct} rotation={alongX} />
    <Fixture type="pendant" at={[-1.42, 3.13, -2.56]} size={[.48, 1.07, .48]} shadow={false} />
    <Fixture type="pendant" at={[3.86, 3.19, -.56]} size={[.41, 1.01, .41]} shadow={false} />
    <Fixture type="pendant" at={[.92, 3.33, 2.34]} size={[.37, .87, .37]} shadow={false} />
  </>
}

function Frame({ at, size, map, mats }: { at: Point; size: [number, number]; map: CanvasTexture | ReturnType<TextureLoader['load']>; mats: RoomMaterials }) {
  const [width, height] = size
  return <group position={at}>
    <Panel at={[0, 0, 0]} size={[width + .09, height + .09, .056]} finish={mats.black} bevel={.012} />
    <Panel at={[0, 0, .030]} size={[width + .032, height + .032, .011]} finish={{ color: '#575144', roughness: .88 }} />
    <mesh position={[0, 0, .041]} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial map={map} color="#eee4d8" roughness={.87} envMapIntensity={.12} />
    </mesh>
  </group>
}

function Gallery({ mats }: { mats: RoomMaterials }) {
  const editorial = useLoader(TextureLoader, '/images/industrial-editorial.webp')
  editorial.colorSpace = SRGBColorSpace
  const letterboard = useMemo(() => paintedTexture(1280, 384, ctx => {
    signalMark(ctx, 155, 161, 1.13, '#d6db9c')
    ctx.fillStyle = '#e5d9c6'
    ctx.font = '800 161px "Barlow Condensed", sans-serif'
    ctx.fillText(brand.name, 248, 213)
    ctx.fillStyle = '#b9ac95'
    ctx.font = '34px "Space Mono", monospace'
    ctx.letterSpacing = '7px'
    ctx.fillText(brand.collection.toUpperCase(), 254, 286)
  }), [])
  useEffect(() => () => letterboard.dispose(), [letterboard])
  return <>
    <Panel at={[1.29, 1.56, -6.105]} size={[7.92, 3.13, .15]} finish={mats.wood} bevel={.008} />
    {[-2.66, -.77, 1.07, 2.92, 5.24].map(x =>
      <Panel key={x} at={[x, 1.55, -6.021]} size={[.011, 3.13, .012]} finish={seam} />)}
    <Panel at={[1.28, 3.23, -5.98]} size={[7.94, .20, .34]} finish={mats.black} bevel={.012} />
    <LightChannel at={[1.28, 3.115, -5.84]} length={7.71} />
    <mesh position={[.05, 2.64, -5.994]} receiveShadow>
      <planeGeometry args={[4.7, 1.41]} />
      <meshStandardMaterial map={letterboard} emissiveMap={letterboard} emissive="#fff2da" emissiveIntensity={.21} transparent alphaTest={.15} roughness={.75} />
    </mesh>
    <Panel at={[-3.13, 2.125, -6.00]} size={[.255, 4.25, .43]} finish={mats.wall} bevel={.017} shadow />
    <Frame at={[-4.72, 2.02, -6.10]} size={[1.45, 2.25]} map={editorial} mats={mats} />
    <Fixture type="sconce" at={[-3.11, 2.52, -5.81]} size={[.21, .36, .14]} shadow={false} />
    <Fixture type="sconce" at={[5.71, 2.52, -6.04]} size={[.21, .36, .14]} shadow={false} />
    <Fixture type="plant" at={[5.35, 0, -5.17]} size={[.49, .82, .47]} yaw={.72} />
  </>
}

type RackItem = { z: number; color: string; garment?: 'tee' | 'hoodie' | 'jacket'; cut?: string; yaw: number }
const jerseys: RackItem[] = [
  { z: 3.52, color: '#777466', cut: 'draped', yaw: -.26 },
  { z: 2.80, color: '#a19a8c', cut: 'offset', yaw: -.24 },
  { z: 1.09, color: '#333330', cut: 'draped', yaw: -.28 },
  { z: .52, color: '#726759', cut: 'signal', yaw: -.19 },
  { z: -2.59, color: '#505047', cut: 'draped', yaw: -.38 },
  { z: -3.28, color: '#a59987', cut: 'signal', yaw: -.18 },
  { z: -3.92, color: '#443c37', cut: 'offset', yaw: -.26 },
]
const outerwear: RackItem[] = [
  { z: 3.36, color: '#625c51', cut: 'archive', yaw: .23 },
  { z: 2.66, color: '#65574a', cut: 'core', yaw: .29 },
  { z: 1.04, color: '#b3a38e', cut: 'archive', yaw: .36 },
  { z: .21, color: '#43473a', cut: 'core', yaw: .22 },
  { z: -2.64, color: '#746857', cut: 'core', yaw: .37 },
  { z: -3.65, color: '#343533', garment: 'jacket', cut: 'transit', yaw: .26 },
]

function Hanger({ at, yaw }: { at: Point; yaw: number }) {
  return <Fixture type="hanger" at={at} size={[.43, .222, .044]} yaw={yaw} shadow={false} />
}

function Folded({ at, size = [.45, .17, .31], yaw = 0, color }: { at: Point; size?: Point; yaw?: number; color: string }) {
  return <Fixture type="folded" at={at} size={size} yaw={yaw} color={color} />
}

function Wardrobe({ side, mats }: { side: -1 | 1; mats: RoomMaterials }) {
  const label = useMemo(() => makeSign(side < 0 ? 'COTTON JERSEY' : 'OUTERWEAR', '', '#ddd0bd'), [side])
  useEffect(() => () => label.dispose(), [label])
  const kind = side < 0 ? 'tee' : 'hoodie'
  const extras = side < 0 ? jerseys : outerwear
  const yaw = side < 0 ? 1.28 : -1.25
  const linked = products.filter(product => product.type === kind)
  return <>
    {[-2.76, 2.04].map((z, i) => <group key={z}>
      <Panel at={[side * 6.558, 1.66, z]} size={[4.16, 3.31, .095]} yaw={Math.PI / 2}
        finish={side > 0 ? mats.wood : { ...mats.wall, color: i ? '#a19686' : '#a99c8c' }} bevel={.009} />
      {[-1.79, 0, 1.79].map(offset => <Panel key={offset} at={[side * 6.495, 1.66, z + offset]}
        size={[.017, 3.30, .007]} finish={seam} />)}
      <Panel at={[side * 6.18, 2.56, z]} size={[.76, .052, 4.19]} finish={mats.wood} bevel={.012} shadow />
      <LightChannel at={[side * 6.02, 2.495, z]} length={4.05} along="z" />
      <Fixture type="rail" at={[side * 6.06, 0, z]} size={[4.18, 2.21, .56]} yaw={Math.PI / 2} color={side > 0 ? '#3f3933' : '#4d4840'} />
      <Panel at={[side * 6.21, .45, z]} size={[.69, .065, 4.04]} finish={mats.wood} bevel={.011} shadow />
      {[-1.36, 1.28].map(offset => <group key={offset}>
        <Panel at={[side * 6.42, .367, z + offset]} size={[.12, .15, .13]} finish={mats.black} bevel={.012} />
        <Folded at={[side * 6.18, .488, z + offset]} size={[.36, .13, .31]} color={offset > 0 ? '#716961' : '#bfb3a4'} yaw={yaw} />
      </group>)}
      {!i && <mesh position={[side * 6.498, 2.94, z]} rotation-y={-side * Math.PI / 2}>
        <planeGeometry args={[2.21, .46]} />
        <meshStandardMaterial map={label} transparent alphaTest={.15} roughness={.9} />
      </mesh>}
    </group>)}
    {linked.map(product =>
      <Hanger key={product.id} at={[product.position[0], 1.981, product.position[2]]} yaw={product.rotation} />)}
    {extras.map(({ z, garment, cut, color, yaw: turn }, i) => {
      const type = garment ?? kind
      const rotation = yaw + turn
      const x = side * (6.035 + (i % 3) * .027)
      const height = type === 'tee' ? .76 - (i % 3) * .025 : .90 - (i % 2) * .044
      const bottom = (type === 'tee' ? 2.035 : 2.095) - height
      return <group key={z}>
        <Hanger at={[x, 1.98, z]} yaw={rotation} />
        <group position={[x, bottom, z]} rotation-y={rotation}>
          <GarmentModel type={type} cut={cut} color={color} height={height} textile={mats.cloth}
            graphic={i === 1 || i === 4 ? 'wordmark' : undefined} />
        </group>
      </group>
    })}
  </>
}

function TableCard({ at, yaw = 0, text }: { at: Point; yaw?: number; text: string }) {
  const map = useMemo(() => paintedTexture(320, 224, ctx => {
    ctx.fillStyle = '#49423a'
    ctx.fillRect(0, 0, 320, 224)
    signalMark(ctx, 64, 60, .62, '#d6db9c')
    ctx.fillStyle = '#ddd4bd'
    ctx.font = '800 54px "Barlow Condensed", sans-serif'
    ctx.fillText(text, 23, 145, 277)
    ctx.fillStyle = '#bfb299'
    ctx.font = '20px "Space Mono", monospace'
    ctx.fillText('VOID FORM / DROP 01', 23, 185, 277)
  }), [text])
  useEffect(() => () => map.dispose(), [map])
  return <group position={at} rotation-y={yaw}>
    <Panel at={[0, .003, 0]} size={[.29, .009, .195]} finish={{ color: '#292723', roughness: .81 }} bevel={.002} />
    <mesh position={[0, .009, 0]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[.282, .188]} />
      <meshStandardMaterial map={map} roughness={.92} />
    </mesh>
  </group>
}

function Furnishings({ mats }: { mats: RoomMaterials }) {
  const jacket = products.find((product): product is Product => product.id === 'transit-jacket')!
  const shellJacket = products.find((product): product is Product => product.id === 'shell-jacket')!
  return <>
    <Contact at={[-.56, .008, -2.68]} size={[3.67, 1.89]} />
    <Hanger at={[shellJacket.position[0], 1.957, shellJacket.position[2]]} yaw={shellJacket.rotation} />
    <Fixture type="worktable" at={[-.56, 0, -2.70]} size={[2.67, .86, .97]} yaw={-.065} />
    <Folded at={[-1.14, .862, -2.78]} size={[.61, .20, .43]} color="#3f3a37" yaw={.06} />
    <Folded at={[-.40, .862, -2.71]} size={[.51, .15, .39]} color="#b4a38e" yaw={.08} />
    <TableCard at={[.35, .867, -2.66]} yaw={.17} text="INDUSTRIAL STUDIES" />
    <Fixture type="rail" at={[1.00, 0, -4.48]} size={[2.32, 2.19, .59]} color="#4b443b" />
    <Fixture type="mannequin" at={[jacket.position[0], 0, jacket.position[2]]} size={[.547, 1.773, .289]} yaw={jacket.rotation} />
    <Fixture type="mannequin" at={[1.67, 0, -4.42]} size={[.547, 1.773, .289]} yaw={-.24} />
    <group position={[1.67, .68, -4.42]} rotation-y={-.24}>
      <GarmentModel type="hoodie" cut="archive" color="#49413a" height={.86} graphic="wordmark" textile={mats.cloth} />
    </group>

    <Contact at={[-2.63, .006, -.61]} size={[2.49, 1.39]} />
    <Fixture type="loungeTable" at={[-2.65, 0, -.62]} size={[1.73, .75, .76]} yaw={-.06} />
    <Folded at={[-3.12, .753, -.62]} size={[.49, .18, .33]} color="#7e7469" yaw={.12} />
    <TableCard at={[-2.46, .759, -.70]} yaw={-.11} text="JERSEY" />

    <Contact at={[4.22, .008, -.43]} size={[2.67, 1.93]} />
    <Fixture type="accessoryTable" at={[4.22, 0, -.43]} size={[2.02, .916, 1.36]} yaw={.023} />
    <Panel at={[3.82, .969, -.15]} size={[.43, .103, .36]} finish={mats.black} bevel={.025} />
    <Folded at={[3.70, .920, -.81]} size={[.45, .14, .32]} color="#665b51" yaw={-.16} />
    <TableCard at={[4.60, .925, .085]} yaw={-.12} text="FIELD EQUIPMENT" />
    <group position={[4.72, .92, -.91]} rotation-y={-.28}>
      <GarmentModel type="cap" color="#9e8b74" height={.145} graphic="mark" textile={mats.cloth} />
    </group>

    <Contact at={[3.08, .006, 1.0]} size={[.85, .85]} opacity={.42} />
    <Contact at={[2.55, .006, 1.3]} size={[.45, .45]} opacity={.38} />

    <Contact at={[-4.20, .007, 3.49]} size={[1.91, 1.85]} />
    <Fixture type="chair" at={[-4.20, 0, 3.49]} size={[.94, 1.07, 1.05]} yaw={1.02} />
    <Contact at={[-4.73, .007, -4.54]} size={[1.88, 1.22]} />
    <Fixture type="sideTable" at={[-4.73, 0, -4.54]} size={[1.49, .65, .86]} yaw={.08} />
    <Folded at={[-4.97, .656, -4.52]} size={[.48, .16, .36]} color="#888076" yaw={.14} />
    <TableCard at={[-4.47, .659, -4.40]} yaw={.16} text="LOOKBOOK" />

    <Contact at={[4.25, .006, 3.25]} size={[2.6, 2.2]} opacity={.46} />
    <Fixture type="armchair" at={[4.35, 0, 3.35]} size={[.79, .91, .89]} yaw={2.4} />
    <Fixture type="coffeeTable" at={[3.45, 0, 2.55]} size={[1.15, .47, .62]} yaw={.3} />
    <Fixture type="floorLamp" at={[5.05, 0, 3.65]} size={[.47, 1.69, 1.13]} />

    <Contact at={[-2.3, .006, 4.65]} size={[1.7, 2.3]} opacity={.44} />
    <Fixture type="officeDesk" at={[-2.3, 0, 5.0]} size={[1.40, .75, .70]} yaw={1.6} />
    <Fixture type="officeChair" at={[-2.3, 0, 4.3]} size={[.67, 1.15, .80]} yaw={-1.6} />

    <Contact at={[4.0, .006, -4.85]} size={[2.4, 1.3]} opacity={.44} />
    <Fixture type="diningTable" at={[4.0, 0, -4.9]} size={[1.80, .75, .90]} />
    <Fixture type="diningChair" at={[3.3, 0, -4.9]} size={[.45, .86, .54]} yaw={1.6} />
    <Fixture type="diningChair" at={[4.7, 0, -4.9]} size={[.45, .86, .54]} yaw={-1.6} />

    <Contact at={[3.6, .006, -5.75]} size={[3.0, .9]} opacity={.42} />
    <Fixture type="sofa" at={[5.0, 0, -5.75]} size={[2.21, .95, .96]} yaw={-1.571} />
    <Fixture type="bookshelf" at={[2.1, 0, -5.9]} size={[.90, 1.90, .32]} />

    <Contact at={[-2.2, .006, 5.6]} size={[2.3, 1.1]} opacity={.42} />
    <Fixture type="vintageSofa" at={[-2.2, 0, 5.6]} size={[2.0, .92, .95]} yaw={3.14159} />
  </>
}

export const ShowroomArchitecture = memo(function ShowroomArchitecture({ mats }: { mats: RoomMaterials }) {
  return <>
    <Shell mats={mats} />
    <Gallery mats={mats} />
    <Wardrobe side={-1} mats={mats} />
    <Wardrobe side={1} mats={mats} />
    <Furnishings mats={mats} />
  </>
})
