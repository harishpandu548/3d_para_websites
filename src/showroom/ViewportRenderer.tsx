import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'

const stillPixels = 2_750_000

export function ViewportRenderer({ onWarmed, onReady, onFail }: {
  onWarmed: () => void; onReady: () => void; onFail: () => void
}) {
  const store = useThree(state => state.get)
  const ready = useRef(false)
  const first = useRef(true)

  useEffect(() => {
    let active = true
    const { gl, scene, camera } = store()
    const start = requestAnimationFrame(async () => {
      try {
        await gl.compileAsync(scene, camera)
        if (!active) return
        ready.current = true
        onWarmed()
      } catch (error) {
        if (!active) return
        console.error('The showroom renderer could not warm up.', error)
        onFail()
      }
    })
    return () => { active = false; cancelAnimationFrame(start) }
  }, [onFail, onWarmed, store])

  useFrame(({ gl, scene, camera, size, viewport }) => {
    if (!ready.current) return
    const area = Math.max(1, size.width * size.height)
    const dpr = Math.min(viewport.initialDpr, Math.sqrt(stillPixels / area))
    if (gl.getPixelRatio() !== dpr) gl.setPixelRatio(dpr)
    gl.render(scene, camera)
    // Shadow-casting geometry never moves at runtime (only material colors change on
    // hover/selection), so the shadow map only needs to be computed once, not every frame.
    if (first.current) {
      first.current = false
      gl.shadowMap.autoUpdate = false
      requestAnimationFrame(onReady)
    }
  }, 1)
  return null
}
