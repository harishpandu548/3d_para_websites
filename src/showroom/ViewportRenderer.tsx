import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import {
  HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial,
  UnsignedByteType, WebGLRenderTarget,
} from 'three'
import { prepareMotionGeometry } from './motionGeometry'

const stillPixels = 2_750_000
const motionPixels = 485_000

export function ViewportRenderer({ moving, onWarmed, onReady, onFail }: {
  moving: RefObject<boolean>; onWarmed: () => void; onReady: () => void; onFail: () => void
}) {
  const store = useThree(state => state.get)
  const draw = useRef<((active: boolean) => void) | null>(null)
  const first = useRef(true)

  useEffect(() => {
    let active = true
    let levelOfDetail: Awaited<ReturnType<typeof prepareMotionGeometry>> | undefined
    const { gl, scene, camera } = store()
    const target = new WebGLRenderTarget(1, 1, {
      type: gl.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
    })
    const material = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { frame: { value: target.texture } },
      vertexShader: `
        varying vec2 sampleUV;
        void main() {
          sampleUV = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: `
        varying vec2 sampleUV;
        uniform sampler2D frame;
        void main() {
          gl_FragColor = texture2D(frame, sampleUV);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    const surface = new PlaneGeometry(2, 2)
    const composite = new Scene()
    composite.add(new Mesh(surface, material))
    const screenCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)

    function resize() {
      const { size, viewport } = store()
      const area = Math.max(1, size.width * size.height)
      const stillDpr = Math.min(viewport.initialDpr, Math.sqrt(stillPixels / area))
      if (gl.getPixelRatio() !== stillDpr) gl.setPixelRatio(stillDpr)
      const motionDpr = Math.min(stillDpr, Math.sqrt(motionPixels / area))
      target.setSize(Math.max(1, Math.round(size.width * motionDpr)), Math.max(1, Math.round(size.height * motionDpr)))
    }

    function drawMotion() {
      gl.setRenderTarget(target)
      try { gl.render(scene, camera) } finally { gl.setRenderTarget(null) }
    }

    const start = requestAnimationFrame(async () => {
      try {
        resize()
        const ready = [gl.compileAsync(scene, camera), gl.compileAsync(composite, screenCamera)]
        gl.setRenderTarget(target)
        try { ready.push(gl.compileAsync(scene, camera)) } finally { gl.setRenderTarget(null) }
        levelOfDetail = await prepareMotionGeometry(scene, () => active)
        if (!active) { levelOfDetail.dispose(); return }
        await Promise.all(ready)
        if (!active) return
        const autoShadows = gl.shadowMap.autoUpdate
        gl.shadowMap.autoUpdate = false
        try { levelOfDetail.draw(drawMotion) } finally { gl.shadowMap.autoUpdate = autoShadows }
        draw.current = moving => {
          resize()
          if (moving) {
            levelOfDetail!.draw(drawMotion)
            gl.render(composite, screenCamera)
          } else gl.render(scene, camera)
        }
        onWarmed()
      } catch (error) {
        if (!active) return
        console.error('The showroom renderer could not warm up.', error)
        onFail()
      }
    })

    return () => {
      active = false
      cancelAnimationFrame(start)
      draw.current = null
      levelOfDetail?.dispose()
      target.dispose()
      surface.dispose()
      material.dispose()
    }
  }, [onFail, onWarmed, store])

  useFrame(({ gl }) => {
    if (!draw.current) return
    draw.current(moving.current)
    if (first.current) {
      first.current = false
      gl.shadowMap.autoUpdate = false
      requestAnimationFrame(onReady)
    }
  }, 1)
  return null
}
