import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { DoubleSide, MathUtils, PerspectiveCamera, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import { clampToFrustum, screenAdaptedFov, type FrustumLimits } from '../panorama/frustumBounds'
import { useMediaQuery } from '../panorama/useMediaQuery'
import { panels, showroom360Config, viewpoints, type Viewpoint } from './config'
import { hotspots } from './hotspots'
import { buildPanelGeometry, VERTICAL_HALF_DEG } from './panelGeometry'

const DEG = Math.PI / 180

const VERTEX_SHADER = /* glsl */ `
  attribute float aAlpha;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    vUv = uv;
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
// colorspace_fragment (the "gl_FragColor = linearToOutputTexel(gl_FragColor)" line) is only
// auto-injected into three.js's own built-in material shaders -- a custom ShaderMaterial's main()
// has to call it explicitly, or the renderer's sRGB *output* encoding never happens and everything
// renders too dark/crushed (the texture's sRGB *input* decode is separate and already handled
// automatically by the GPU via the texture's internal format, so this was the missing half).
// linearToOutputTexel() itself comes from the colorspace_pars_fragment chunk, which three.js
// prepends to every non-raw ShaderMaterial's shader automatically -- confirmed in
// node_modules/three/src/renderers/webgl/WebGLProgram.js.
const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    vec4 texel = texture2D(map, vUv);
    gl_FragColor = vec4(texel.rgb, texel.a * vAlpha);
    gl_FragColor = linearToOutputTexel(gl_FragColor);
  }
`

function Panel({ index, panel }: { index: number; panel: typeof panels[number] }) {
  const texture = useLoader(TextureLoader, panel.image)
  texture.colorSpace = SRGBColorSpace

  const geometry = useMemo(() => buildPanelGeometry(panel), [panel])
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { map: { value: texture } },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: DoubleSide,
  }), [texture])

  return <mesh geometry={geometry} material={material} renderOrder={index} />
}

type Rig = {
  yaw: number; desiredYaw: number
  pitch: number; desiredPitch: number
  fov: number; desiredFov: number
  dragging: boolean
  // idle mouse-look: a gentle look-around that follows cursor position when the pointer is hovering
  // but not pressed, on top of (not instead of) the deliberate drag-to-rotate target above.
  hoverNX: number; hoverNY: number
  // momentum after a released swipe: degrees/second, decays via friction each frame until negligible.
  flingYawVel: number; flingPitchVel: number
}

const PARALLAX_MAX_YAW_DEG = 6
const PARALLAX_MAX_PITCH_DEG = 3
const FLING_FRICTION = 3.2 // higher = stops sooner; tuned for a short, natural glide, not a long spin
const FLING_MIN_VEL = .05

function CameraControl({ rig }: { rig: Rig }) {
  const camera = useThree(state => state.camera) as PerspectiveCamera
  const size = useThree(state => state.size)

  useLayoutEffect(() => {
    camera.position.set(0, 0, 0)
    camera.fov = rig.fov
    camera.updateProjectionMatrix()
  }, [camera, rig])

  useFrame((_, delta) => {
    const dt = Math.min(delta, .05)

    // Momentum: still gliding from a released swipe, decaying over a fraction of a second. Suppressed
    // entirely while a new drag is active (down() clears flingYawVel) so the two never fight.
    if (!rig.dragging && Math.abs(rig.flingYawVel) > FLING_MIN_VEL) {
      rig.desiredYaw = wrapYaw(rig.desiredYaw + rig.flingYawVel * dt)
      rig.flingYawVel *= Math.exp(-FLING_FRICTION * dt)
    } else {
      rig.flingYawVel = 0
    }
    if (!rig.dragging && Math.abs(rig.flingPitchVel) > FLING_MIN_VEL) {
      rig.desiredPitch = MathUtils.clamp(rig.desiredPitch + rig.flingPitchVel * dt, -VERTICAL_HALF_DEG, VERTICAL_HALF_DEG)
      rig.flingPitchVel *= Math.exp(-FLING_FRICTION * dt)
    } else {
      rig.flingPitchVel = 0
    }

    // Idle parallax only applies while the pointer is hovering, not actively dragging (down() zeroes
    // hoverNX/NY, and move() only updates them in its non-dragging branch) -- a small, bounded offset
    // on top of the deliberate target, not a replacement for it.
    const targetYaw = rig.desiredYaw + rig.hoverNX * PARALLAX_MAX_YAW_DEG
    const targetPitch = MathUtils.clamp(rig.desiredPitch - rig.hoverNY * PARALLAX_MAX_PITCH_DEG, -VERTICAL_HALF_DEG, VERTICAL_HALF_DEG)

    // Plain damp(rig.yaw, targetYaw, ...) breaks the instant a drag crosses the +-180deg wrap: e.g.
    // rig.yaw sitting at 179 and targetYaw jumping to -179 (the same physical angle, just past the
    // wrap) is a difference of 358 taken literally, so damp would spin almost all the way around the
    // "long way" for a frame or few before settling, instead of continuing the 2deg it actually needs
    // to. Resolve targetYaw to whichever full-turn copy of it is nearest rig.yaw first, so the damp
    // always takes the short way regardless of which side of the wrap either value is on.
    const shortestDelta = MathUtils.euclideanModulo(targetYaw - rig.yaw + 180, 360) - 180
    rig.yaw = MathUtils.damp(rig.yaw, rig.yaw + shortestDelta, showroom360Config.damping, dt)
    rig.pitch = MathUtils.damp(rig.pitch, targetPitch, showroom360Config.damping, dt)
    rig.fov = MathUtils.damp(rig.fov, rig.desiredFov, showroom360Config.damping, dt)

    const aspect = size.width / size.height
    // Portrait screens show the store ceiling-to-floor (see screenAdaptedFov / config.portraitFov);
    // landscape is untouched. The clamp below must see the same fov the camera actually uses.
    const effectiveFov = screenAdaptedFov(rig.fov, aspect, showroom360Config.initialFov, showroom360Config.portraitFov)
    const limits: FrustumLimits = {
      availableHalfYaw: 1e6, // unrestricted -- full 360 loop, no horizontal frustum clamp needed
      availableHalfPitch: VERTICAL_HALF_DEG,
      vFovDeg: effectiveFov, aspect, margin: 3,
    }
    const clamped = clampToFrustum(rig.yaw, rig.pitch, limits)

    const yawRad = clamped.yaw * DEG
    const pitchRad = clamped.pitch * DEG
    const level = Math.cos(pitchRad)
    camera.lookAt(
      Math.sin(yawRad) * level,
      Math.sin(pitchRad),
      -Math.cos(yawRad) * level,
    )
    if (Math.abs(camera.fov - effectiveFov) > .01) {
      camera.fov = effectiveFov
      camera.updateProjectionMatrix()
    }
  })
  return null
}

// Projects each category hotspot's fixed 3D direction into screen space every frame and writes the
// result straight onto the already-mounted DOM node via the ref map -- avoids a React re-render per
// hotspot per frame (labelRefs' elements live outside the Canvas, in the plain HTML overlay below).
function HotspotProjector({ labelRefs }: { labelRefs: React.RefObject<Record<string, HTMLDivElement | null>> }) {
  const camera = useThree(state => state.camera) as PerspectiveCamera
  const size = useThree(state => state.size)
  const positions = useMemo(() => hotspots.map(h => {
    const yaw = h.yaw * DEG, pitch = h.pitch * DEG
    const level = Math.cos(pitch)
    return new Vector3(Math.sin(yaw) * level, Math.sin(pitch), -Math.cos(yaw) * level).multiplyScalar(50)
  }), [])
  const ndc = useMemo(() => new Vector3(), [])

  useFrame(() => {
    for (let i = 0; i < hotspots.length; i++) {
      const el = labelRefs.current[hotspots[i].id]
      if (!el) continue
      ndc.copy(positions[i]).project(camera)
      const visible = ndc.z < 1 && ndc.x > -1.05 && ndc.x < 1.05 && ndc.y > -1.05 && ndc.y < 1.05
      if (!visible) {
        el.style.opacity = '0'
        el.style.pointerEvents = 'none'
        continue
      }
      const x = (ndc.x * .5 + .5) * size.width
      const y = (-ndc.y * .5 + .5) * size.height
      el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`
      el.style.opacity = '1'
      el.style.pointerEvents = 'auto'
    }
  })
  return null
}

function wrapYaw(yaw: number) {
  return MathUtils.euclideanModulo(yaw + 180, 360) - 180
}

export function Showroom360Viewer() {
  const rig = useRef<Rig>({
    yaw: showroom360Config.initialYaw, desiredYaw: showroom360Config.initialYaw,
    pitch: showroom360Config.initialPitch, desiredPitch: showroom360Config.initialPitch,
    fov: showroom360Config.initialFov, desiredFov: showroom360Config.initialFov,
    dragging: false, hoverNX: 0, hoverNY: 0, flingYawVel: 0, flingPitchVel: 0,
  })
  // x/y/t track the last pointer sample; vx/vy are a smoothed px/ms velocity estimate, used to kick
  // off momentum (flingYawVel/flingPitchVel) the instant the pointer lifts -- without this, a fast
  // swipe stops dead at release instead of gliding on, which read as stiff rather than "buttery."
  const drag = useRef<{ id: number; x: number; y: number; t: number; vx: number; vy: number } | null>(null)
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [debug, setDebug] = useState<{ yaw: number; pitch: number; fov: number }>({
    yaw: showroom360Config.initialYaw, pitch: showroom360Config.initialPitch, fov: showroom360Config.initialFov,
  })
  const [hint, setHint] = useState(true)
  const compact = useMediaQuery('(max-width: 640px)')
  const touch = useMediaQuery('(hover: none) and (pointer: coarse)')

  const refreshDebug = useCallback(() => {
    const r = rig.current
    setDebug({ yaw: Math.round(r.desiredYaw), pitch: Math.round(r.desiredPitch), fov: Math.round(r.desiredFov) })
  }, [])

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), vx: 0, vy: 0 }
    const r = rig.current
    r.dragging = true
    r.flingYawVel = 0
    r.flingPitchVel = 0
    r.hoverNX = 0
    r.hoverNY = 0
    setHint(false)
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== event.pointerId) {
      // Not dragging -- idle mouse-look: nudge the view a little toward wherever the cursor is,
      // relative to the viewport center, instead of leaving the frame static while just hovering.
      const rect = event.currentTarget.getBoundingClientRect()
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1
      rig.current.hoverNX = MathUtils.clamp(nx, -1, 1)
      rig.current.hoverNY = MathUtils.clamp(ny, -1, 1)
      return
    }
    const dx = event.clientX - d.x
    const dy = event.clientY - d.y
    const now = performance.now()
    const dtMs = Math.max(1, now - d.t)
    // Exponential moving average so one jittery sample right before release doesn't dominate the
    // fling speed -- blends in the newest sample while keeping some of the recent trend.
    d.vx = d.vx * .7 + (dx / dtMs) * .3
    d.vy = d.vy * .7 + (dy / dtMs) * .3
    d.x = event.clientX
    d.y = event.clientY
    d.t = now
    const r = rig.current
    r.desiredYaw = wrapYaw(r.desiredYaw - dx * showroom360Config.dragSensitivity)
    r.desiredPitch = MathUtils.clamp(r.desiredPitch + dy * showroom360Config.dragSensitivity, -VERTICAL_HALF_DEG, VERTICAL_HALF_DEG)
    refreshDebug()
  }
  function up(event: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (d?.id === event.pointerId) {
      const r = rig.current
      r.flingYawVel = -d.vx * showroom360Config.dragSensitivity * 1000
      r.flingPitchVel = d.vy * showroom360Config.dragSensitivity * 1000
      r.dragging = false
    }
    drag.current = null
  }
  function leave() {
    if (!drag.current) {
      rig.current.hoverNX = 0
      rig.current.hoverNY = 0
    }
  }
  function wheel(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault()
    const r = rig.current
    r.desiredFov = MathUtils.clamp(r.desiredFov + event.deltaY * .04, showroom360Config.minFov, showroom360Config.maxFov)
    refreshDebug()
  }
  function resetView() {
    const r = rig.current
    r.desiredYaw = showroom360Config.initialYaw
    r.desiredPitch = showroom360Config.initialPitch
    r.desiredFov = showroom360Config.initialFov
    refreshDebug()
  }
  function goTo(point: Viewpoint) {
    const r = rig.current
    r.desiredYaw = point.yaw
    r.desiredPitch = MathUtils.clamp(point.pitch, -VERTICAL_HALF_DEG, VERTICAL_HALF_DEG)
    r.desiredFov = point.fov
    refreshDebug()
  }

  return <div style={{ position: 'fixed', inset: 0, background: '#0c0b09', overflow: 'hidden' }}>
    <div
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
      onPointerLeave={leave} onWheel={wheel}
      style={{ position: 'absolute', inset: 0, cursor: drag.current ? 'grabbing' : 'grab', touchAction: 'none' }}>
      {/* flat: r3f's Canvas defaults to ACESFilmicToneMapping (flat=false) whenever gl.toneMapping
          isn't set explicitly -- that's meant for lighting real-time-lit 3D scenes, and it was
          crushing shadows / warming highlights on these already-graded photographic textures
          (confirmed in node_modules/@react-three/fiber's Canvas default-prop handling, not a guess).
          These panels are unlit baked photography; render them as authored. */}
      <Canvas flat camera={{ position: [0, 0, 0], fov: showroom360Config.initialFov, near: .1, far: 120 }} dpr={[1, 2]}>
        {panels.map((panel, index) => <Panel key={panel.id} index={index} panel={panel} />)}
        <CameraControl rig={rig.current} />
        <HotspotProjector labelRefs={labelRefs} />
      </Canvas>
    </div>

    {hotspots.map(h => (
      <div key={h.id} ref={el => { labelRefs.current[h.id] = el }} style={{
        position: 'absolute', left: 0, top: 0, opacity: 0, pointerEvents: 'none', willChange: 'transform, opacity',
        transition: 'opacity .3s ease', display: 'flex', alignItems: 'center', gap: 6,
        background: '#15140fcc', border: '1px solid #d9fa4255', borderRadius: 999,
        padding: '6px 14px 6px 10px', whiteSpace: 'nowrap', cursor: 'default',
      }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#d9fa42', flex: 'none' }} />
        <span style={{
          color: '#eee4ce', font: '700 11px "Space Mono", monospace',
          textTransform: 'uppercase', letterSpacing: '.1em',
        }}>{h.label}</span>
      </div>
    ))}

    <div style={{
      position: 'absolute', top: 18, left: 20, color: '#eee4ce', font: '600 15px "Barlow Condensed", sans-serif',
      letterSpacing: '.08em', textTransform: 'uppercase', pointerEvents: 'none',
    }}>VOID FORM <span style={{ color: '#d9fa42' }}>/ showroom360 test</span></div>

    <nav className="no-scrollbar" style={{
      position: 'absolute', bottom: compact ? 64 : 60, display: 'flex', gap: compact ? 4 : 10,
      ...(compact ? { left: 12, right: 12, overflowX: 'auto' } : { left: '50%', transform: 'translateX(-50%)' }),
      background: '#191b14d0', border: '1px solid #46483b', borderRadius: 2, padding: compact ? '6px' : '8px 10px',
    }}>
      {viewpoints.map(point => (
        <button key={point.id} onClick={() => goTo(point)} style={{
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
    }}>{touch ? 'DRAG TO EXPLORE · FULL 360°' : 'DRAG TO EXPLORE · SCROLL TO ZOOM · FULL 360°'}</div>}

    <button onClick={resetView} style={{
      position: 'absolute', bottom: 18, right: compact ? 12 : 20, background: '#1c1e17', border: '1px solid #46483b',
      color: '#d5d6c9', font: '12px "Space Mono", monospace', textTransform: 'uppercase', padding: '7px 12px', cursor: 'pointer',
    }}>Reset view</button>

    <div style={{
      position: 'absolute', top: compact ? 40 : 18, ...(compact ? { left: 20 } : { right: 20, textAlign: 'right' }),
      color: '#8d8a7c', font: '11px "Space Mono", monospace', pointerEvents: 'none', lineHeight: 1.5,
    }}>
      yaw {debug.yaw}° · pitch {debug.pitch}° · fov {debug.fov}°
      {!compact && <><br />5 overlapping panels, angular-wedge geometry (no resampling) -- see analysis/showroom360/</>}
    </div>
  </div>
}
