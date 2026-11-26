import { useLoader } from '@react-three/fiber'
import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import {
  BoxGeometry, CylinderGeometry, InstancedMesh, MeshStandardMaterial, Object3D,
  SRGBColorSpace, TextureLoader, type MeshStandardMaterialParameters,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Garment, Point, Product } from '../catalog'
import { brand, products } from '../catalog'
import { GarmentModel, Mannequin, MannequinOutfit } from './merchandise'
import { FloorReflection } from './FloorReflection'
import { falloffTexture, makeSign, paintedTexture, signalMark, type RoomMaterials } from './materials'

type Surface = MeshStandardMaterialParameters
const boxCache = new Map<string, BoxGeometry | RoundedBoxGeometry>()
const rodCache = new Map<string, CylinderGeometry>()
const dark: Surface = { color: '#292a24', roughness: .8, metalness: .27 }
const white: Surface = { color: '#fff5d7', emissive: '#fff2cb', emissiveIntensity: 2.7, roughness: .38 }
const brass: Surface = { color: '#817f62', roughness: .44, metalness: .75 }
const black: Surface = { color: '#161711', roughness: .72 }
const concrete: Surface = { color: '#55564d', roughness: .8, metalness: .1 }

function boxGeometry(size: Point, round: number) {
  const key = `${size.join(',')}/${round}`
  let geometry = boxCache.get(key)
  if (!geometry) {
    geometry = round ? new RoundedBoxGeometry(...size, 2, round) : new BoxGeometry(...size)
    boxCache.set(key, geometry)
  }
  return geometry
}

function Block({ at, size, material, round = 0, rotation = [0, 0, 0], shadow = false }: {
  at: Point; size: Point; material: Surface; round?: number; rotation?: Point; shadow?: boolean
}) {
  return <mesh position={at} rotation={rotation} geometry={boxGeometry(size, round)} castShadow={shadow} receiveShadow>
    <meshStandardMaterial {...material} />
  </mesh>
}

function RepeatedBlocks({ positions, size, material }: { positions: Point[]; size: Point; material: Surface }) {
  const ref = useRef<InstancedMesh>(null)
  const instanceMaterial = useMemo(() => new MeshStandardMaterial(material), [material])
  useLayoutEffect(() => {
    if (!ref.current) return
    const part = new Object3D()
    positions.forEach((position, index) => {
      part.position.set(...position)
      part.updateMatrix()
      ref.current!.setMatrixAt(index, part.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [positions])
  useLayoutEffect(() => () => instanceMaterial.dispose(), [instanceMaterial])
  return <instancedMesh ref={ref} args={[boxGeometry(size, 0), instanceMaterial, positions.length]} receiveShadow />
}

function Pipe({ at, radius, length, material, rotation = [0, 0, 0] }: {
  at: Point; radius: number; length: number; material: Surface; rotation?: Point
}) {
  const key = `${radius}/${length}`
  if (!rodCache.has(key)) rodCache.set(key, new CylinderGeometry(radius, radius, length, 18))
  return <mesh position={at} rotation={rotation} geometry={rodCache.get(key)} receiveShadow>
    <meshStandardMaterial {...material} />
  </mesh>
}

function Contact({ at, size, opacity = .62 }: { at: Point; size: [number, number]; opacity?: number }) {
  const shade = useMemo(falloffTexture, [])
  useLayoutEffect(() => () => shade.dispose(), [shade])
  return <mesh position={at} rotation-x={-Math.PI / 2} renderOrder={2}>
    <planeGeometry args={size} />
    <meshBasicMaterial map={shade} transparent depthWrite={false} opacity={opacity} />
  </mesh>
}

function Strip({ at, length, along = 'x', faint = false }: { at: Point; length: number; along?: 'x' | 'z'; faint?: boolean }) {
  return <group position={at} rotation-y={along === 'x' ? 0 : Math.PI / 2}>
    <Block at={[0, .035, 0]} size={[length + .09, .08, .12]} material={dark} />
    <Block at={[0, 0, 0]} size={[length, .023, .046]} material={faint ? { ...white, emissiveIntensity: 1.2 } : white} />
  </group>
}

const gridX: Point[] = [-5.25, -3.5, -1.75, 0, 1.75, 3.5, 5.25].map(x => [x, .001, -.05])
const gridZ: Point[] = [-5.25, -3.5, -1.75, 0, 1.75, 3.5, 5.25].map(z => [0, .002, z])
const slats: Point[] = Array.from({ length: 57 }, (_, i) => [(i - 28) * .112, 2.1, -5.97])
const ceilingPans: Point[] = Array.from({ length: 11 }, (_, i) => [0, 4.28, -5.7 + i * 1.15])
const lengthwise: Point = [Math.PI / 2, 0, 0]
const horizontal: Point = [0, 0, Math.PI / 2]

function Shell({ mats }: { mats: RoomMaterials }) {
  return <>
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[13.48, 12.65]} />
      <meshStandardMaterial {...mats.floor} />
    </mesh>
    <FloorReflection />
    <RepeatedBlocks positions={gridX} size={[.011, .001, 12.55]} material={dark} />
    <RepeatedBlocks positions={gridZ} size={[13.42, .001, .011]} material={dark} />
    <Block at={[0, 2.16, 6.32]} size={[13.5, 4.32, .15]} material={mats.wall} />
    <Block at={[0, 2.16, -6.25]} size={[13.54, 4.32, .22]} material={mats.wall} />
    <Block at={[0, 4.34, 0]} size={[13.57, .16, 12.65]} material={mats.ceiling} />
    <RepeatedBlocks positions={ceilingPans} size={[13.53, .035, .054]} material={dark} />
    {[-1, 1].map(side => (
      <group key={side}>
        {[-4.93, -2.47, -.01, 2.45, 4.91].map((z, i) => (
          <Block key={z} at={[side * 6.67, 2.15, z]} size={[2.445, 4.28, .18]}
            rotation={[0, Math.PI / 2, 0]} material={i % 2 === 0 ? mats.wall : { ...mats.wall, color: '#928d80' }} />
        ))}
        <Block at={[side * 6.54, .125, 0]} size={[.085, .25, 12.44]} material={mats.black} />
        <Block at={[side * 6.47, 3.67, 0]} size={[.17, .44, 12.43]} material={mats.wall} />
        <Strip at={[side * 6.42, 3.466, 0]} length={11.7} along="z" faint />
        <Block at={[side * 5.44, 4.13, 0]} size={[.25, .28, 12.54]} material={mats.black} />
        <Block at={[side * 2.77, 4.08, 0]} size={[.16, .22, 12.53]} material={mats.black} />
        <Pipe at={[side * 4.46, 3.99, 0]} radius={.102} length={12.43} material={mats.steel} rotation={lengthwise} />
        <Pipe at={[side * 4.80, 4.08, 0]} radius={.043} length={12.43} material={mats.steel} rotation={lengthwise} />
        {[-5.5, -3.0, -.1, 2.7, 5.25].map(z => <Pipe key={z} at={[side * 4.46, 3.99, z]} radius={.123} length={.077} material={mats.polished} rotation={lengthwise} />)}
      </group>
    ))}
    {[-5.39, -2.72, .35, 3.22, 5.7].map(z => (
      <group key={z}>
        <Block at={[0, 4.12, z]} size={[13.45, .23, .27]} material={mats.black} />
        <Block at={[0, 3.993, z]} size={[13.4, .035, .37]} material={mats.steel} />
      </group>
    ))}
    {[-2.34, 2.34].map(x => (
      <group key={x}>
        <Block at={[x, 3.94, 0]} size={[.13, .09, 10.95]} material={mats.black} />
        {[-4.2, -.58, 3.02].map(z => (
          <group key={z}>
            <Pipe at={[x, 3.88, z]} radius={.06} length={.14} material={mats.steel} />
            <Pipe at={[x, 3.76, z]} radius={.105} length={.2} material={mats.black} />
            <Pipe at={[x, 3.654, z]} radius={.081} length={.022} material={white} />
          </group>
        ))}
        <Strip at={[x, 3.88, 4.7]} length={1.54} along="z" />
        <Strip at={[x, 3.88, -.95]} length={1.41} along="z" />
      </group>
    ))}
    <Strip at={[0, 3.84, -4.91]} length={5.25} />
    <Strip at={[0, 3.89, 2.64]} length={2.35} />
  </>
}

function Poster({ at, w, h, print, mats }: { at: Point; w: number; h: number; print: 'portrait' | 'type'; mats: RoomMaterials }) {
  const editorial = useLoader(TextureLoader, '/images/industrial-editorial.webp')
  editorial.colorSpace = SRGBColorSpace
  const type = useMemo(() => paintedTexture(512, 768, ctx => {
    ctx.fillStyle = '#c9e545'
    ctx.fillRect(0, 0, 512, 768)
    ctx.fillStyle = '#22251a'
    ctx.font = '800 104px "Barlow Condensed", Impact, sans-serif'
    ctx.fillText('FORM', 33, 147)
    ctx.fillText('FOLLOWS', 33, 231)
    ctx.fillText('FUNCTION.', 33, 316)
    signalMark(ctx, 259, 492, 3.2, '#25291b')
    ctx.fillRect(33, 678, 446, 2)
    ctx.font = '21px "Space Mono", monospace'
    ctx.fillText('VOID FORM / INDUSTRIAL STUDIES', 33, 721, 446)
  }), [])
  useLayoutEffect(() => () => type.dispose(), [type])
  return <group position={at}>
    <Block at={[0, 0, 0]} size={[w + .11, h + .11, .13]} material={mats.steel} round={.016} />
    <Block at={[0, 0, .069]} size={[w + .046, h + .046, .012]} material={black} />
    <mesh position={[0, 0, .083]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={print === 'portrait' ? editorial : type} color={print === 'portrait' ? '#e6dbc5' : '#cec8b6'} toneMapped={false} />
    </mesh>
  </group>
}

function FeatureWall({ mats }: { mats: RoomMaterials }) {
  const sign = useMemo(() => paintedTexture(1536, 470, ctx => {
    signalMark(ctx, 300, 194, 1.91, brand.accent)
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#f7f0df'
    ctx.font = '800 254px "Barlow Condensed", Impact, sans-serif'
    ctx.fillText(brand.name, 415, 174, 970)
    ctx.fillStyle = '#d2cbb7'
    ctx.font = '33px "Space Mono", monospace'
    ctx.textAlign = 'center'
    ctx.letterSpacing = '10px'
    ctx.fillText('INDUSTRIAL STUDIES', 768, 366)
  }), [])
  useLayoutEffect(() => () => sign.dispose(), [sign])
  return <>
    <Block at={[0, 2.11, -6.055]} size={[6.61, 3.65, .23]} material={black} />
    <RepeatedBlocks positions={slats} size={[.066, 3.54, .105]} material={mats.steel} />
    <Strip at={[0, 3.895, -5.92]} length={6.64} faint />
    <Block at={[0, .28, -5.79]} size={[6.66, .185, .44]} material={mats.black} round={.016} />
    <mesh position={[0, 2.91, -5.884]}>
      <planeGeometry args={[5.77, 1.77]} />
      <meshBasicMaterial map={sign} transparent alphaTest={.12} depthWrite={false} toneMapped={false} />
    </mesh>
    <Poster at={[-4.71, 2.15, -5.99]} w={1.48} h={2.31} print="portrait" mats={mats} />
    <Poster at={[4.71, 2.18, -5.99]} w={1.36} h={2.13} print="type" mats={mats} />
    {[-5.92, -3.51, 3.51, 5.92].map(x => (
      <group key={x}>
        <Block at={[x, 2.13, -6.06]} size={[.12, 4.26, .37]} material={mats.steel} />
        <Block at={[x, .34, -5.82]} size={[.27, .53, .05]} material={mats.black} />
        <Block at={[x, 3.22, -5.82]} size={[.077, .48, .054]} material={white} />
      </group>
    ))}
  </>
}

function Hanger({ at, yaw, drop, material }: { at: Point; yaw: number; drop: number; material: Surface }) {
  return <group position={at} rotation-y={yaw}>
    <Pipe at={[0, .083 - drop / 2, 0]} radius={.012} length={.148 + drop} material={brass} />
    <mesh position={[.032, .208, 0]} rotation-z={Math.PI * .40}>
      <torusGeometry args={[.044, .011, 7, 12, Math.PI * 1.62]} />
      <meshStandardMaterial {...brass} />
    </mesh>
    <Block at={[-.135, -.044 - drop, 0]} size={[.30, .034, .055]} material={material} rotation={[0, 0, .27]} round={.014} />
    <Block at={[.135, -.044 - drop, 0]} size={[.30, .034, .055]} material={material} rotation={[0, 0, -.27]} round={.014} />
  </group>
}

const extras: { z: number; color: string; graphic?: Product['graphic'] }[] = [
  { z: 3.38, color: '#494d42' }, { z: 2.93, color: '#706b5d' }, { z: 2.49, color: '#34342d' },
  { z: 1.07, color: '#47433a', graphic: 'wordmark' }, { z: .61, color: '#a6997f' }, { z: .16, color: '#685951' },
  { z: -2.55, color: '#998c73' }, { z: -3.00, color: '#64675f' }, { z: -3.46, color: '#423b33' },
  { z: -3.92, color: '#a2a09a', graphic: 'wordmark' },
]

function SideRacks({ side, mats }: { side: -1 | 1; mats: RoomMaterials }) {
  const labels = useMemo(() => [
    makeSign(side < 0 ? 'JERSEY' : 'OUTERWEAR', side < 0 ? 'Cut & print' : 'Fleece & nylon'),
    makeSign(side < 0 ? 'VOID FORM' : 'INDUSTRIAL STUDIES', ''),
  ], [side])
  useLayoutEffect(() => () => labels.forEach(texture => texture.dispose()), [labels])
  const yaw = -side * Math.PI * .39
  const type: Garment = side < 0 ? 'tee' : 'hoodie'
  const linked = products.filter(product => product.type === type)
  const mounts = [...extras.map(({ z }) => z), ...linked.map(product => product.position[2])]
  return <>
    {[-2.78, 2.05].map((z, index) => (
      <group key={z}>
        <Block at={[side * 6.539, 1.64, z]} size={[.115, 3.13, 4.4]} material={{ ...mats.wall, color: index ? '#8c8372' : '#766e5d' }} />
        <Block at={[side * 6.215, 2.604, z]} size={[.75, .17, 4.42]} material={mats.black} round={.021} />
        <Strip at={[side * 6.18, 2.50, z]} length={4.27} along="z" />
        <Pipe at={[side * 6.04, 2.236, z]} radius={.035} length={4.28} material={mats.polished} rotation={lengthwise} />
        <Block at={[side * 6.15, .49, z]} size={[.80, .118, 4.39]} material={mats.steel} round={.025} shadow />
        <Block at={[side * 6.34, .27, z]} size={[.40, .45, 4.30]} material={mats.black} />
        <Block at={[side * 5.755, .508, z]} size={[.028, .035, 4.32]} material={brass} />
        {[-2.05, 2.05].map(offset => (
          <group key={offset}>
            <Block at={[side * 6.48, 1.48, z + offset]} size={[.15, 2.90, .076]} material={mats.steel} />
            <Pipe at={[side * 6.26, 2.237, z + offset]} radius={.022} length={.45} material={mats.steel} rotation={horizontal} />
          </group>
        ))}
        <mesh position={[side * 6.454, 3.00, z]} rotation-y={-side * Math.PI / 2}>
          <planeGeometry args={[index === 0 ? 2.94 : 2.53, .65]} />
          <meshBasicMaterial map={labels[index]} transparent alphaTest={.1} depthWrite={false} toneMapped={false} />
        </mesh>
        {[z - 1.31, z + .36, z + 1.3].map((fold, foldIndex) => (
          <Folded key={fold} at={[side * 6.10, .554, fold]} count={3 + foldIndex % 2} mats={mats}
            color={['#605f52', '#a29a85', '#393933'][foldIndex]} yaw={-side * Math.PI / 2} />
        ))}
      </group>
    ))}
    {mounts.map(z => <Hanger key={z} at={[side * 6.045, 2.065, z]} yaw={yaw} drop={side < 0 ? .10 : .15} material={mats.black} />)}
    {extras.map((item, i) => (
      <group key={item.z} position={[side * 6.035, side < 0 ? 1.22 : 1.13, item.z]} rotation-y={yaw + (side < 0 ? -.33 : .33)}>
        <GarmentModel type={side > 0 && i % 4 === 0 ? 'jacket' : type} height={side < 0 ? .75 : .94}
          color={item.color} graphic={item.graphic} fabric={mats.cloth.normalMap} />
      </group>
    ))}
  </>
}

function Folded({ at, count, color, mats, yaw = 0 }: { at: Point; count: number; color: string; mats: RoomMaterials; yaw?: number }) {
  const cloth: Surface = { ...mats.cloth, color }
  return <group position={at} rotation-y={yaw}>
    {Array.from({ length: count }, (_, i) => (
      <group key={i} position={[(i % 2) * .014, .025 + i * .047, i * -.007]} rotation-y={(i % 3 - 1) * .034}>
        <Block at={[0, 0, 0]} size={[.41 - i * .008, .055, .31 - i * .009]} material={cloth} round={.026} shadow />
        <Block at={[0, .007, .148 - i * .005]} size={[.33 - i * .01, .006, .013]} material={{ ...cloth, roughness: .67 }} round={.003} />
        {i === count - 1 && <Block at={[.112, .028, .077]} size={[.071, .002, .029]} material={{ color: '#beb9a7', roughness: .94 }} />}
      </group>
    ))}
  </group>
}

export const ShowroomArchitecture = memo(function ShowroomArchitecture({ mats }: { mats: RoomMaterials }) {
  return <>
    <Shell mats={mats} />
    <FeatureWall mats={mats} />
    <SideRacks side={-1} mats={mats} />
    <SideRacks side={1} mats={mats} />
    <Furnishings mats={mats} />
  </>
})

function Furnishings({ mats }: { mats: RoomMaterials }) {
  const tableSurface = { ...mats.polished, color: '#77776c' }
  const pedestal = { ...mats.wall, color: '#77736a', envMapIntensity: .18 }
  return <>
    <group position={[0, 0, .65]}>
      <Contact at={[0, .007, -3.34]} size={[5.4, 2.5]} />
      <Block at={[0, .082, -3.42]} size={[4.94, .164, 1.83]} material={mats.black} round={.043} shadow />
      <Block at={[0, .187, -3.43]} size={[4.69, .175, 1.68]} material={pedestal} round={.032} shadow />
      <Block at={[0, .285, -3.42]} size={[4.76, .049, 1.71]} material={mats.polished} round={.02} />
      <Block at={[0, .16, -2.50]} size={[4.44, .018, .009]} material={{ ...white, emissiveIntensity: .82 }} />
      <group position={[-1.26, .31, -3.50]} rotation-y={.12}>
        <group scale={[.94, 1.13, .86]}><Mannequin shade="#605949" /></group>
        <MannequinOutfit color="#464740" fit={[1.09, 1.045, .90]} />
        <group position={[0, 1.88, -.007]}>
          <GarmentModel type="cap" height={.15} color="#292b29" graphic="mark" fabric={mats.cloth.normalMap} />
        </group>
      </group>
      <group position={[1.13, .31, -3.19]} rotation-y={-.22}>
        <group scale={[.91, .983, .81]}><Mannequin shade="#5d6258" /></group>
        <MannequinOutfit color="#62655a" fit={[1.01, .958, .86]} />
        <group position={[0, .91, .021]} scale={[1, 1, 1.05]}>
          <GarmentModel type="hoodie" height={.88} color="#b4a792" graphic="wordmark" fabric={mats.cloth.normalMap} />
        </group>
      </group>
      <Folded at={[-.09, .318, -2.96]} count={3} color="#65665a" mats={mats} yaw={.12} />
      <Folded at={[.48, .318, -3.85]} count={4} color="#a09781" mats={mats} yaw={-.08} />
    </group>

    <Contact at={[-2.62, .009, -.61]} size={[2.49, 1.39]} />
    <group position={[-2.65, 0, -.62]}>
      <Block at={[0, .713, 0]} size={[1.78, .12, .75]} material={mats.polished} round={.026} shadow />
      <Block at={[0, .15, 0]} size={[1.58, .088, .62]} material={mats.steel} round={.018} shadow />
      {[-.73, .73].flatMap(x => [-.29, .29].map(z => (
        <Block key={`${x},${z}`} at={[x, .355, z]} size={[.095, .70, .092]} material={mats.black} round={.015} shadow />
      )))}
      <Folded at={[-.49, .778, .02]} count={4} color="#696758" mats={mats} yaw={-.08} />
      <Folded at={[.1, .778, -.025]} count={3} color="#b8aa8c" mats={mats} yaw={.13} />
      <Folded at={[.57, .778, -.025]} count={4} color="#454742" mats={mats} yaw={-.04} />
    </group>

    <Contact at={[4.20, .008, -.47]} size={[2.77, 2.1]} />
    <Block at={[4.22, .852, -.43]} size={[2.02, .135, 1.42]} material={tableSurface} round={.04} shadow />
    <Block at={[4.22, .09, -.43]} size={[1.71, .15, 1.1]} material={mats.black} round={.04} />
    <Block at={[4.22, .39, -.43]} size={[1.47, .68, .91]} material={mats.steel} round={.06} shadow />
    <RepeatedBlocks positions={Array.from({ length: 18 }, (_, i) => [3.539 + .08 * i, .39, .04] as Point)} size={[.035, .60, .034]} material={mats.black} />
    <Block at={[3.82, .968, -.15]} size={[.51, .104, .43]} material={mats.black} round={.037} />
    <Folded at={[3.69, .925, -.83]} count={3} color="#595a4d" mats={mats} yaw={-.16} />
    <group position={[4.62, .921, -.90]} rotation-y={-.22}>
      <GarmentModel type="cap" height={.15} color="#8a8068" graphic="mark" fabric={mats.cloth.normalMap} />
    </group>
    <Block at={[4.44, .933, .068]} size={[.52, .028, .19]} material={mats.black} round={.01} />

    <Contact at={[-4.02, .006, 3.3]} size={[2.90, 1.6]} />
    <group position={[-4.11, 0, 3.43]} rotation-y={Math.PI / 2}>
      <Block at={[0, .23, 0]} size={[2.19, .25, .81]} material={mats.black} round={.041} shadow />
      <Block at={[0, .127, 0]} size={[2.03, .23, .66]} material={mats.steel} round={.028} />
      {[-.72, 0, .72].map(x => (
        <Block key={x} at={[x, .4, 0]} size={[.704, .23, .84]} material={mats.leather} round={.088} shadow />
      ))}
    </group>

    <Contact at={[-4.75, .005, -4.47]} size={[1.75, 1.17]} />
    <Block at={[-4.75, .34, -4.58]} size={[1.52, .68, .78]} material={mats.black} round={.039} shadow />
    <Block at={[-4.75, .70, -4.58]} size={[1.62, .09, .86]} material={mats.polished} round={.027} />
    <Folded at={[-5.11, .75, -4.59]} count={4} color="#9d9786" mats={mats} />
    <Folded at={[-4.57, .75, -4.58]} count={3} color="#4c4c43" mats={mats} />
  </>
}
