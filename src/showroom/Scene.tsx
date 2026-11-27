import { Canvas, useLoader, useThree } from '@react-three/fiber'
import { Component, Suspense, memo, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { AgXToneMapping, EquirectangularReflectionMapping, Object3D, PCFShadowMap, RectAreaLight, TextureLoader } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import type { Point } from '../catalog'
import { ShowroomArchitecture } from './architecture'
import { CameraRig, introStart, type Controls } from './camera'
import { roomMaps, useRoomMaterials } from './materials'
import { Merchandise, modelURLs, relicURLs } from './merchandise'
import { fixtureURLs } from './fixtures'
import { jewelryURLs } from './jewelry'
import { ViewportRenderer } from './ViewportRenderer'

const hdr = '/textures/studio.hdr'
RectAreaLightUniformsLib.init()

export function preloadScene() {
  useLoader.preload(TextureLoader, roomMaps)
  useLoader.preload(TextureLoader, '/images/industrial-editorial.webp')
  useLoader.preload(RGBELoader, hdr)
  for (const url of [...Object.values(modelURLs), ...Object.values(fixtureURLs), ...Object.values(jewelryURLs), ...Object.values(relicURLs)]) useLoader.preload(GLTFLoader, url)
}

function Spot({ position, at, intensity, angle = .56, color = '#fff1d7', shadow = false, distance = 10 }: {
  position: Point; at: Point; intensity: number; angle?: number; color?: string; shadow?: boolean; distance?: number
}) {
  const target = useMemo(() => new Object3D(), [])
  return <>
    <primitive object={target} position={at} />
    <spotLight position={position} target={target} intensity={intensity} angle={angle} penumbra={.75}
      color={color} distance={distance} decay={2} castShadow={shadow} shadow-mapSize={[1536, 1536]}
      shadow-camera-near={.32} shadow-camera-far={distance} shadow-bias={-.00033} shadow-normalBias={.013} />
  </>
}

function Bounce({ position, at, size, intensity, color }: {
  position: Point; at: Point; size: [number, number]; intensity: number; color: string
}) {
  const light = useMemo(() => {
    const panel = new RectAreaLight(color, intensity, ...size)
    panel.position.set(...position)
    panel.lookAt(...at)
    return panel
  }, [intensity, color, size, position, at])
  return <primitive object={light} />
}

const Lighting = memo(function Lighting() {
  const studio = useLoader(RGBELoader, hdr)
  const scene = useThree(state => state.scene)
  useLayoutEffect(() => {
    studio.mapping = EquirectangularReflectionMapping
    scene.environment = studio
    scene.environmentIntensity = .39
    scene.environmentRotation.set(0, .72, 0)
    return () => { scene.environment = null }
  }, [scene, studio])

  return <>
    <hemisphereLight args={['#e6dacc', '#635849', .66]} />
    <Bounce position={[0, 3.62, 5.8]} at={[0, 1.3, -2]} size={[7.8, 2.7]} intensity={3.7} color="#ece6e1" />
    <Spot position={[-.67, 3.20, -5.45]} at={[-.20, 2.10, -6.02]} intensity={9.6} angle={1.16} color="#ffdfb6" distance={4.0} />
    <Spot position={[.25, 3.88, -3.64]} at={[1.13, 1.49, -4.46]} intensity={37} angle={1.03} color="#ffe5c7" />
    <Spot position={[-4.76, 3.61, -4.89]} at={[-4.72, 1.96, -6.05]} intensity={19} angle={.75} color="#f6e4ca" />
    <Spot position={[-1.42, 3.10, -2.56]} at={[-.80, .80, -2.79]} intensity={59} angle={.76} shadow distance={6.9} color="#ffdab1" />
    <Spot position={[3.86, 3.16, -.56]} at={[4.1, .72, -.44]} intensity={53} angle={.87} shadow distance={6.1} color="#ffdea9" />
    <Spot position={[.92, 3.30, 2.34]} at={[1.02, .16, 2.1]} intensity={39} angle={.96} color="#fff1d8" distance={7.8} />
    <Spot position={[-5.17, 3.55, 1.22]} at={[-6.16, 1.35, .84]} intensity={32} angle={1.05} color="#fff0dd" />
    <Spot position={[5.34, 3.52, -.97]} at={[6.14, 1.37, -.29]} intensity={34} angle={1.15} color="#ffe1bc" />
  </>
})

type Props = {
  assign: (controls: Controls) => void
  onReady: () => void
  onFail: () => void
  markerNodes: Map<string, HTMLButtonElement>
  markerLayer: RefObject<HTMLDivElement | null>
  markersEnabled: boolean
  hovered?: string
  selection?: string
  color?: string
}

function Interior({ assign, onReady, onFail, onWarmed, markerNodes, markerLayer, markersEnabled, hovered, selection, color }: Props & {
  onWarmed: () => void
}) {
  const mats = useRoomMaterials()
  const cameraMoving = useRef(false)
  return <>
    <color attach="background" args={['#322c27']} />
    <Lighting />
    <ShowroomArchitecture mats={mats} />
    <Merchandise textile={mats.cloth} selection={selection} color={color} hovered={hovered} />
    <CameraRig assign={assign} markerNodes={markerNodes} markerLayer={markerLayer} markersEnabled={markersEnabled} cameraMoving={cameraMoving} />
    <ViewportRenderer moving={cameraMoving} onWarmed={onWarmed} onReady={onReady} onFail={onFail} />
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

export const Scene = memo(function Scene({ onFail, ...props }: Props) {
  const [warmed, setWarmed] = useState(false)
  const onWarmed = useMemo(() => () => setWarmed(true), [])
  return <SceneBoundary onFail={onFail}>
    <Canvas camera={{ position: introStart.position, fov: introStart.fov, near: .095, far: 36 }}
      dpr={[1, 1.6]} frameloop={warmed ? 'demand' : 'never'} shadows={{ type: PCFShadowMap }}
      gl={{ alpha: false, antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = AgXToneMapping
        gl.toneMappingExposure = 1.02
      }}>
      <Suspense fallback={null}><Interior {...props} onFail={onFail} onWarmed={onWarmed} /></Suspense>
    </Canvas>
  </SceneBoundary>
})
