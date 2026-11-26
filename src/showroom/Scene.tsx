import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Component, Suspense, memo, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { ACESFilmicToneMapping, EquirectangularReflectionMapping, Object3D, PCFShadowMap, TextureLoader } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'
import type { Point } from '../catalog'
import { ShowroomArchitecture } from './architecture'
import { CameraRig, introStart, type Controls } from './camera'
import { roomMaps, useRoomMaterials } from './materials'
import { Merchandise, modelURLs } from './merchandise'

const hdr = '/textures/studio.hdr'

export function preloadScene() {
  useLoader.preload(TextureLoader, roomMaps)
  useLoader.preload(TextureLoader, '/images/industrial-editorial.webp')
  useLoader.preload(RGBELoader, hdr)
  for (const url of Object.values(modelURLs)) useLoader.preload(GLTFLoader, url)
}

function Spot({ position, at, intensity, angle = .56, color = '#fff1d7', shadow = false, distance = 10 }: {
  position: Point; at: Point; intensity: number; angle?: number; color?: string; shadow?: boolean; distance?: number
}) {
  const target = useMemo(() => new Object3D(), [])
  return <>
    <primitive object={target} position={at} />
    <spotLight position={position} target={target} intensity={intensity} angle={angle} penumbra={.75}
      color={color} distance={distance} decay={2} castShadow={shadow} shadow-mapSize={[1024, 1024]}
      shadow-camera-near={.5} shadow-camera-far={12} shadow-bias={-.00024} shadow-normalBias={.021} />
  </>
}

const Lighting = memo(function Lighting() {
  const studio = useLoader(RGBELoader, hdr)
  const { scene } = useThree()
  useLayoutEffect(() => {
    studio.mapping = EquirectangularReflectionMapping
    scene.environment = studio
    scene.environmentIntensity = .59
    scene.environmentRotation.set(0, .42, 0)
    return () => { scene.environment = null }
  }, [scene, studio])

  return <>
    <hemisphereLight args={['#f2edde', '#605c4f', 1.04]} />
    <ambientLight color="#d7d5c4" intensity={.20} />
    <Spot position={[-2.34, 3.66, -.58]} at={[-1.2, .25, -2.84]} intensity={90} shadow angle={.57} />
    <Spot position={[2.34, 3.66, -.58]} at={[1.4, .26, -2.76]} intensity={81} color="#ffebce" angle={.58} />
    <Spot position={[-.91, 3.67, -4.71]} at={[.42, 2.07, -6.07]} intensity={22} angle={.91} color="#ffe4b8" />
    <Spot position={[2.34, 3.65, 3.02]} at={[4.2, .89, -.48]} intensity={98} angle={.83} color="#f9efdb" />
    <Spot position={[-2.34, 3.65, 3.02]} at={[-5.63, 1.04, 1.5]} intensity={79} angle={.85} />
    {[-1, 1].flatMap(side => [-3.1, -.63, 1.92].map(z =>
      <Spot key={`${side}/${z}`} position={[side * 5.4, 2.68, z]} at={[side * 6.33, .8, z - .2]}
        intensity={14} color={side < 0 ? '#ffe6c0' : '#fff1d2'} angle={1.02} distance={4.8} />,
    ))}
    <Spot position={[.07, 3.88, 2.65]} at={[.28, 0, 2.30]} intensity={64} color="#fff3d9" angle={.93} />
    <Spot position={[-3.53, 3.64, -5.1]} at={[-4.70, .8, -5.9]} intensity={28} color="#f0e4d3" angle={.69} />
    <Spot position={[3.51, 3.64, -5.08]} at={[4.63, .8, -5.85]} intensity={24} color="#e8eecb" angle={.69} />
    <pointLight color="#f0e4cb" position={[-.41, 3.04, 2.1]} intensity={8} distance={5.2} decay={2} />
  </>
})

type Props = {
  assign: (controls: Controls) => void
  onReady: () => void
  onFail: () => void
  markerNodes: Map<string, HTMLButtonElement>
  hovered?: string
  selection?: string
  color?: string
}

function Interior({ assign, onReady, markerNodes, hovered, selection, color }: Omit<Props, 'onFail'>) {
  const mats = useRoomMaterials()
  const frames = useRef(0)
  const { invalidate, gl } = useThree()
  useFrame(() => {
    if (frames.current >= 2) return
    if (++frames.current === 1) invalidate()
    else {
      gl.shadowMap.autoUpdate = false
      requestAnimationFrame(onReady)
    }
  })
  return <>
    <color attach="background" args={['#1b1c17']} />
    <Lighting />
    <ShowroomArchitecture mats={mats} />
    <Merchandise fabric={mats.cloth.normalMap} selection={selection} color={color} hovered={hovered} />
    <CameraRig assign={assign} markerNodes={markerNodes} />
  </>
}

class SceneBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) {
    console.error('The showroom renderer could not start.', error)
    this.props.onFail()
  }
  render() { return this.state.failed ? null : this.props.children }
}

export function Scene({ onFail, ...props }: Props) {
  return <SceneBoundary onFail={onFail}>
    <Canvas camera={{ position: introStart.position, fov: introStart.fov, near: .095, far: 36 }}
      dpr={[1, 1.35]} frameloop="demand" shadows={{ type: PCFShadowMap }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = ACESFilmicToneMapping
        gl.toneMappingExposure = 1
      }}>
      <Suspense fallback={null}><Interior {...props} /></Suspense>
    </Canvas>
  </SceneBoundary>
}
