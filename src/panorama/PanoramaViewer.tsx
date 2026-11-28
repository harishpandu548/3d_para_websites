import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { MathUtils, MeshBasicMaterial, PerspectiveCamera, SRGBColorSpace, SphereGeometry, TextureLoader, Vector3 } from 'three'
import { clampToFrustum, screenAdaptedFov, type FrustumLimits } from './frustumBounds'
import { useMediaQuery } from './useMediaQuery'
import { panoramaConfig, viewpoints, type Viewpoint } from './config'

const DEG = Math.PI / 180

function Sphere() {
  const texture = useLoader(TextureLoader, panoramaConfig.image)
  texture.colorSpace = SRGBColorSpace

  const geometry = useMemo(() => {
    // SphereGeometry's equator point at phi lands at (x,z) = (-cos(phi), sin(phi))*r. The camera's
    // forward direction (yaw=0) looks toward -Z, which is phi=-90°. Centering image u=0.5 there:
    const phiLength = panoramaConfig.horizontalArc * DEG
    const phiStart = -Math.PI / 2 - phiLength / 2
    const thetaLength = panoramaConfig.verticalArc * DEG
    const thetaStart = Math.PI / 2 - thetaLength / 2
    const geo = new SphereGeometry(50, 96, 64, phiStart, phiLength, thetaStart, thetaLength)
    // Viewing a sphere from inside mirrors whatever is painted on it (its "outside-facing" reading
    // direction becomes backwards to an inside viewer). Negating X flips the geometry's handedness,
    // which both makes the inward faces the default-visible ones (no BackSide needed) and corrects
    // that mirroring in the same step -- this is the same technique the official Three.js
    // equirectangular panorama example uses (geometry.scale(-1, 1, 1)), not a BackSide material.
    geo.scale(-1, 1, 1)
    return geo
  }, [])

  const material = useMemo(() => {
    const mat = new MeshBasicMaterial({ map: texture })
    mat.toneMapped = false // the photo already has its own exposure/grade baked in
    return mat
  }, [texture])

  return <mesh geometry={geometry} material={material} />
}

type Rig = {
  yaw: number; desiredYaw: number; pitch: number; desiredPitch: number
  fov: number; desiredFov: number; dragging: boolean
}

function limitsFor(fov: number, aspect: number): FrustumLimits {
  const availableHalfPitch = panoramaConfig.coverage === 'full' ? 85 : panoramaConfig.verticalArc / 2
  // Portrait screens get a taller view (see screenAdaptedFov); never closer than 2deg to the clamp
  // ceiling, so the clamp can't sit exactly on its own boundary.
  const portraitFov = Math.min(panoramaConfig.portraitFov, 2 * (availableHalfPitch - panoramaConfig.safetyMargin - 2))
  return {
    availableHalfYaw: panoramaConfig.coverage === 'full' ? 180 : panoramaConfig.horizontalArc / 2,
    availableHalfPitch,
    vFovDeg: screenAdaptedFov(fov, aspect, panoramaConfig.initialFov, portraitFov),
    aspect,
    margin: panoramaConfig.safetyMargin,
  }
}

function CameraControl({ rig }: { rig: Rig }) {
  const camera = useThree(state => state.camera) as PerspectiveCamera
  const facing = useMemo(() => new Vector3(), [])

  useLayoutEffect(() => {
    camera.position.set(0, 0, 0)
    camera.fov = rig.fov
    camera.updateProjectionMatrix()
  }, [camera, rig])

  useFrame(({ size }, delta) => {
    const dt = Math.min(delta, .05)
    rig.yaw = MathUtils.damp(rig.yaw, rig.desiredYaw, panoramaConfig.damping, dt)
    rig.pitch = MathUtils.damp(rig.pitch, rig.desiredPitch, panoramaConfig.damping, dt)
    rig.fov = MathUtils.damp(rig.fov, rig.desiredFov, panoramaConfig.damping, dt)

    // limitsFor applies the mobile/portrait fov correction internally (see its own comment) -- compute
    // it unconditionally so camera.fov below always uses the corrected value, even in 'full' coverage
    // where there's no yaw/pitch clamp to apply.
    const aspect = size.width / Math.max(1, size.height)
    const limits = limitsFor(rig.fov, aspect)

    // Re-clamp the damped (actual) orientation every frame, independent of the pre-clamped target --
    // this is what keeps the frustum inside the image through zoom changes, window resizes, and
    // mid-animation, not just at rest, since the safe range itself shifts with FOV/aspect/pitch.
    if (panoramaConfig.coverage === 'partial') {
      const clamped = clampToFrustum(rig.yaw, rig.pitch, limits)
      rig.yaw = clamped.yaw
      rig.pitch = clamped.pitch
    }

    const yawRad = rig.yaw * DEG
    const pitchRad = rig.pitch * DEG
    const level = Math.cos(pitchRad)
    facing.set(Math.sin(yawRad) * level, Math.sin(pitchRad), -Math.cos(yawRad) * level)
    camera.lookAt(facing)
    if (Math.abs(camera.fov - limits.vFovDeg) > .01) {
      camera.fov = limits.vFovDeg
      camera.updateProjectionMatrix()
    }
  })
  return null
}

export function PanoramaViewer() {
  const rig = useRef<Rig>({
    yaw: panoramaConfig.initialYaw, desiredYaw: panoramaConfig.initialYaw,
    pitch: panoramaConfig.initialPitch, desiredPitch: panoramaConfig.initialPitch,
    fov: panoramaConfig.initialFov, desiredFov: panoramaConfig.initialFov,
    dragging: false,
  })
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [debug, setDebug] = useState<{ yaw: number; pitch: number; fov: number }>({
    yaw: panoramaConfig.initialYaw, pitch: panoramaConfig.initialPitch, fov: panoramaConfig.initialFov,
  })
  const [hint, setHint] = useState(true)
  const compact = useMediaQuery('(max-width: 640px)')
  const touch = useMediaQuery('(hover: none) and (pointer: coarse)')

  const refreshDebug = useCallback(() => {
    const r = rig.current
    setDebug({ yaw: Math.round(r.desiredYaw), pitch: Math.round(r.desiredPitch), fov: Math.round(r.desiredFov) })
  }, [])

  // Best-effort clamp for the *target* using the aspect ratio at the moment of input (a cheap DOM
  // read, not a subscription) -- this is what stops desiredYaw/Pitch from running away unbounded
  // while dragging past an edge, which would otherwise make the camera feel "stuck" for a beat when
  // the user reverses direction, since it'd have to unwind the runaway value first. The per-frame
  // clamp in CameraControl is the authoritative one; this just keeps the target in the same ballpark.
  function clampTarget(yaw: number, pitch: number, container: HTMLDivElement | null) {
    if (panoramaConfig.coverage !== 'partial') return { yaw, pitch }
    const aspect = container ? container.clientWidth / Math.max(1, container.clientHeight) : 16 / 9
    return clampToFrustum(yaw, pitch, limitsFor(rig.current.fov, aspect))
  }

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    rig.current.dragging = true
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
    const clamped = clampTarget(
      r.desiredYaw - dx * panoramaConfig.dragSensitivity,
      r.desiredPitch + dy * panoramaConfig.dragSensitivity,
      event.currentTarget,
    )
    r.desiredYaw = clamped.yaw
    r.desiredPitch = clamped.pitch
    refreshDebug()
  }
  function up(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null
    rig.current.dragging = false
  }
  function wheel(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault()
    const r = rig.current
    r.desiredFov = MathUtils.clamp(r.desiredFov + event.deltaY * .04, panoramaConfig.minFov, panoramaConfig.maxFov)
    const clamped = clampTarget(r.desiredYaw, r.desiredPitch, event.currentTarget)
    r.desiredYaw = clamped.yaw
    r.desiredPitch = clamped.pitch
    refreshDebug()
  }
  function resetView() {
    const r = rig.current
    r.desiredYaw = panoramaConfig.initialYaw
    r.desiredPitch = panoramaConfig.initialPitch
    r.desiredFov = panoramaConfig.initialFov
    refreshDebug()
  }
  function goTo(point: Viewpoint, container: HTMLDivElement | null) {
    const r = rig.current
    r.desiredFov = point.fov
    const clamped = clampTarget(point.yaw, point.pitch, container)
    r.desiredYaw = clamped.yaw
    r.desiredPitch = clamped.pitch
    refreshDebug()
  }

  const stageRef = useRef<HTMLDivElement>(null)

  return <div style={{ position: 'fixed', inset: 0, background: '#0c0b09', overflow: 'hidden' }}>
    <div
      ref={stageRef}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
      onWheel={wheel}
      style={{ position: 'absolute', inset: 0, cursor: drag.current ? 'grabbing' : 'grab', touchAction: 'none' }}>
      <Canvas camera={{ position: [0, 0, 0], fov: panoramaConfig.initialFov, near: .1, far: 120 }} dpr={[1, 2]}>
        <Sphere />
        <CameraControl rig={rig.current} />
      </Canvas>
    </div>

    <div style={{
      position: 'absolute', top: 18, left: 20, color: '#eee4ce', font: '600 15px "Barlow Condensed", sans-serif',
      letterSpacing: '.08em', textTransform: 'uppercase', pointerEvents: 'none',
    }}>VOID FORM <span style={{ color: '#d9fa42' }}>/ panorama test</span></div>

    <nav className="no-scrollbar" style={{
      position: 'absolute', bottom: compact ? 64 : 60, display: 'flex', gap: compact ? 4 : 10,
      ...(compact ? { left: 12, right: 12, overflowX: 'auto' } : { left: '50%', transform: 'translateX(-50%)' }),
      background: '#191b14d0', border: '1px solid #46483b', borderRadius: 2, padding: compact ? '6px' : '8px 10px',
    }}>
      {viewpoints.map(point => (
        <button key={point.id} onClick={() => goTo(point, stageRef.current)} style={{
          background: 'none', border: 'none', color: '#d5d6c9', font: `${compact ? 11 : 12}px "Space Mono", monospace`,
          textTransform: 'uppercase', letterSpacing: '.05em', padding: '4px 9px', cursor: 'pointer',
          flex: 'none', whiteSpace: compact ? 'nowrap' : undefined,
        }}>{point.name}</button>
      ))}
    </nav>

    {hint && <div style={{
      position: 'absolute', bottom: compact ? 116 : 108, left: '50%', transform: 'translateX(-50%)', color: '#e0dace',
      background: '#201c167a', border: '1px solid #ded5bc45', borderRadius: 2, padding: '8px 11px',
      font: '12px "Space Mono", monospace', pointerEvents: 'none', whiteSpace: 'nowrap',
    }}>{touch ? 'DRAG TO EXPLORE' : 'DRAG TO EXPLORE · SCROLL TO ZOOM'}</div>}

    <button onClick={resetView} style={{
      position: 'absolute', bottom: 18, right: compact ? 12 : 20, background: '#1c1e17', border: '1px solid #46483b',
      color: '#d5d6c9', font: '12px "Space Mono", monospace', textTransform: 'uppercase', padding: '7px 12px', cursor: 'pointer',
    }}>Reset view</button>

    <div style={{
      position: 'absolute', top: compact ? 40 : 18, ...(compact ? { left: 20 } : { right: 20, textAlign: 'right' }),
      color: '#8d8a7c', font: '11px "Space Mono", monospace', pointerEvents: 'none', lineHeight: 1.5,
    }}>
      yaw {debug.yaw}° · pitch {debug.pitch}° · fov {debug.fov}°
      {!compact && <>
        <br />coverage: {panoramaConfig.coverage} · image arc ±{panoramaConfig.horizontalArc / 2}° yaw · ±{panoramaConfig.verticalArc / 2}° pitch
        <br />camera is frustum-clamped inside that arc -- not a full 360° wrap
      </>}
    </div>
  </div>
}
