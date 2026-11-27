import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { CubeTextureLoader, MathUtils, PerspectiveCamera, SRGBColorSpace, Vector3 } from 'three'
import { cubemapConfig, viewpoints, type Viewpoint } from './config'

const DEG = Math.PI / 180

function Background() {
  const { faces } = cubemapConfig
  // useLoader treats one array argument as "multiple inputs for this loader" (returning an array of
  // results), but CubeTextureLoader.load() wants the 6 URLs as a single combined input that produces
  // one CubeTexture -- so that 6-URL array has to be wrapped in an outer array of length 1.
  const [texture] = useLoader(CubeTextureLoader, [[faces.px, faces.nx, faces.py, faces.ny, faces.pz, faces.nz]])
  const { scene } = useThree()
  useLayoutEffect(() => {
    texture.colorSpace = SRGBColorSpace
    scene.background = texture
    return () => { scene.background = null }
  }, [scene, texture])
  return null
}

type Rig = { yaw: number; desiredYaw: number; pitch: number; desiredPitch: number; fov: number; desiredFov: number }

function CameraControl({ rig }: { rig: Rig }) {
  const camera = useThree(state => state.camera) as PerspectiveCamera
  const facing = useMemo(() => new Vector3(), [])

  useLayoutEffect(() => {
    camera.position.set(0, 0, 0)
    camera.fov = rig.fov
    camera.updateProjectionMatrix()
  }, [camera, rig])

  useFrame((_, delta) => {
    const dt = Math.min(delta, .05)
    rig.yaw = MathUtils.damp(rig.yaw, rig.desiredYaw, cubemapConfig.damping, dt)
    rig.pitch = MathUtils.damp(rig.pitch, rig.desiredPitch, cubemapConfig.damping, dt)
    rig.fov = MathUtils.damp(rig.fov, rig.desiredFov, cubemapConfig.damping, dt)
    const yawRad = rig.yaw * DEG
    const pitchRad = rig.pitch * DEG
    const level = Math.cos(pitchRad)
    facing.set(Math.sin(yawRad) * level, Math.sin(pitchRad), -Math.cos(yawRad) * level)
    camera.lookAt(facing)
    if (Math.abs(camera.fov - rig.fov) > .01) {
      camera.fov = rig.fov
      camera.updateProjectionMatrix()
    }
  })
  return null
}

function wrapYaw(yaw: number) {
  return MathUtils.euclideanModulo(yaw + 180, 360) - 180
}

export function CubemapViewer() {
  const rig = useRef<Rig>({
    yaw: cubemapConfig.initialYaw, desiredYaw: cubemapConfig.initialYaw,
    pitch: cubemapConfig.initialPitch, desiredPitch: cubemapConfig.initialPitch,
    fov: cubemapConfig.initialFov, desiredFov: cubemapConfig.initialFov,
  })
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [debug, setDebug] = useState<{ yaw: number; pitch: number; fov: number }>({
    yaw: cubemapConfig.initialYaw, pitch: cubemapConfig.initialPitch, fov: cubemapConfig.initialFov,
  })
  const [hint, setHint] = useState(true)

  const refreshDebug = useCallback(() => {
    const r = rig.current
    setDebug({ yaw: Math.round(r.desiredYaw), pitch: Math.round(r.desiredPitch), fov: Math.round(r.desiredFov) })
  }, [])

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    setHint(false)
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const dx = event.clientX - d.x
    const dy = event.clientY - d.y
    d.x = event.clientX
    d.y = event.clientY
    const r = rig.current
    r.desiredYaw = wrapYaw(r.desiredYaw - dx * cubemapConfig.dragSensitivity)
    r.desiredPitch = MathUtils.clamp(r.desiredPitch + dy * cubemapConfig.dragSensitivity, -cubemapConfig.maxPitch, cubemapConfig.maxPitch)
    refreshDebug()
  }
  function up(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null
  }
  function wheel(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault()
    const r = rig.current
    r.desiredFov = MathUtils.clamp(r.desiredFov + event.deltaY * .04, cubemapConfig.minFov, cubemapConfig.maxFov)
    refreshDebug()
  }
  function resetView() {
    const r = rig.current
    r.desiredYaw = cubemapConfig.initialYaw
    r.desiredPitch = cubemapConfig.initialPitch
    r.desiredFov = cubemapConfig.initialFov
    refreshDebug()
  }
  function goTo(point: Viewpoint) {
    const r = rig.current
    r.desiredYaw = point.yaw
    r.desiredPitch = MathUtils.clamp(point.pitch, -cubemapConfig.maxPitch, cubemapConfig.maxPitch)
    r.desiredFov = point.fov
    refreshDebug()
  }

  return <div style={{ position: 'fixed', inset: 0, background: '#0c0b09', overflow: 'hidden' }}>
    <div
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
      onWheel={wheel}
      style={{ position: 'absolute', inset: 0, cursor: drag.current ? 'grabbing' : 'grab', touchAction: 'none' }}>
      <Canvas camera={{ position: [0, 0, 0], fov: cubemapConfig.initialFov, near: .1, far: 10 }} dpr={[1, 2]}>
        <Background />
        <CameraControl rig={rig.current} />
      </Canvas>
    </div>

    <div style={{
      position: 'absolute', top: 18, left: 20, color: '#eee4ce', font: '600 15px "Barlow Condensed", sans-serif',
      letterSpacing: '.08em', textTransform: 'uppercase', pointerEvents: 'none',
    }}>VOID FORM <span style={{ color: '#d9fa42' }}>/ cubemap test</span></div>

    <nav style={{
      position: 'absolute', bottom: 60, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 10,
      background: '#191b14d0', border: '1px solid #46483b', borderRadius: 2, padding: '8px 10px',
    }}>
      {viewpoints.map(point => (
        <button key={point.id} onClick={() => goTo(point)} style={{
          background: 'none', border: 'none', color: '#d5d6c9', font: '12px "Space Mono", monospace',
          textTransform: 'uppercase', letterSpacing: '.05em', padding: '4px 9px', cursor: 'pointer',
        }}>{point.name}</button>
      ))}
    </nav>

    {hint && <div style={{
      position: 'absolute', bottom: 108, left: '50%', transform: 'translateX(-50%)', color: '#e0dace',
      background: '#201c167a', border: '1px solid #ded5bc45', borderRadius: 2, padding: '8px 11px',
      font: '12px "Space Mono", monospace', pointerEvents: 'none',
    }}>DRAG TO EXPLORE · SCROLL TO ZOOM · FULL 360°</div>}

    <button onClick={resetView} style={{
      position: 'absolute', bottom: 18, right: 20, background: '#1c1e17', border: '1px solid #46483b',
      color: '#d5d6c9', font: '12px "Space Mono", monospace', textTransform: 'uppercase', padding: '7px 12px', cursor: 'pointer',
    }}>Reset view</button>

    <div style={{
      position: 'absolute', top: 18, right: 20, color: '#8d8a7c', font: '11px "Space Mono", monospace',
      textAlign: 'right', pointerEvents: 'none', lineHeight: 1.5,
    }}>
      yaw {debug.yaw}° · pitch {debug.pitch}° · fov {debug.fov}°<br />
      unrestricted 360° -- watch the 4 wall seams while dragging slowly
    </div>
  </div>
}
