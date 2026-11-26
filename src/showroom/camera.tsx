import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Box3, CatmullRomCurve3, MathUtils, Matrix4, PerspectiveCamera, Quaternion, Raycaster, Vector2, Vector3, type Mesh, type Object3D } from 'three'
import { overview, productById, products, type Point, type Pose, type Product } from '../catalog'

export type Controls = {
  fly: (pose: Pose, seconds?: number, done?: () => void) => void
  cut: (pose: Pose) => void
  drag: (dx: number, dy: number) => void
  snapshot: () => Pose
  pick: (clientX: number, clientY: number) => Product | undefined
}

const obstacles = [
  [-2.18, 1.10, -3.40, -1.94],
  [-.48, 2.48, -4.98, -3.95],
  [2.98, 5.48, -1.37, .48],
  [-4.80, -3.43, 2.07, 4.79],
  [-5.78, -3.75, -5.23, -3.92],
  [-3.71, -1.55, -1.19, -.06],
]
const waypoints: Point[] = [[0, 1.81, 1.2], [0, 1.81, 3.8], [-2.87, 1.81, 1.5], [-3.87, 1.81, 1.67], [2.74, 1.81, 1.02]]
const up = new Vector3(0, 1, 0)

function clear(position: Vector3) {
  const { x, z } = position
  return x > -5.49 && x < 5.49 && z > -5.44 && z < 6.13 &&
    obstacles.every(([x1, x2, z1, z2]) => x <= x1 || x >= x2 || z <= z1 || z >= z2)
}

function clearLine(start: Vector3, end: Vector3) {
  const sample = new Vector3()
  const samples = Math.ceil(start.distanceTo(end) * 12)
  for (let i = 1; i <= samples; i++) {
    if (!clear(sample.lerpVectors(start, end, i / samples))) return false
  }
  return true
}

function travelPath(start: Vector3, end: Vector3) {
  if (clearLine(start, end)) return (t: number, out: Vector3) => out.lerpVectors(start, end, t)
  const nodes = [start, end, ...waypoints.map(point => new Vector3(...point))]
  const remaining = new Set(nodes.keys())
  const distance = nodes.map((_, i) => i === 0 ? 0 : Infinity)
  const previous = nodes.map(() => -1)
  while (remaining.size) {
    const current = [...remaining].reduce((a, b) => distance[a] < distance[b] ? a : b)
    if (current === 1 || !Number.isFinite(distance[current])) break
    remaining.delete(current)
    for (const next of remaining) {
      const cost = distance[current] + nodes[current].distanceTo(nodes[next])
      if (cost < distance[next] && clearLine(nodes[current], nodes[next])) {
        distance[next] = cost
        previous[next] = current
      }
    }
  }
  if (!Number.isFinite(distance[1])) return (_: number, out: Vector3) => out.copy(start)
  const path: Vector3[] = []
  for (let i = 1; i >= 0; i = previous[i]) path.unshift(nodes[i])
  const curve = new CatmullRomCurve3(path)
  if (Array.from({ length: 72 }, (_, i) => curve.getPoint(i / 71)).every(clear)) {
    return (t: number, out: Vector3) => curve.getPointAt(t, out)
  }
  return (t: number, out: Vector3) => {
    let offset = t * distance[1]
    for (let i = 1; i < path.length; i++) {
      const length = path[i - 1].distanceTo(path[i])
      if (offset <= length || i === path.length - 1) return out.lerpVectors(path[i - 1], path[i], Math.min(1, offset / length))
      offset -= length
    }
    return out.copy(end)
  }
}

export const introStart: Pose = { position: [.76, 1.82, 6.03], target: [-.49, 1.83, -4.8], fov: 53 }

export function inspectionPose(product: Product): Pose {
  const target = new Vector3(...product.position)
  target.y += product.height * (product.type === 'hoodie' ? .52 : .56)
  const position = new Vector3(...product.camera)
  const direction = target.clone().sub(position)
  const shift = .20
  target.x -= direction.z * shift
  target.z += direction.x * shift
  return { position: product.camera, target: target.toArray() as Point, fov: product.area === 'accessories' ? 39 : 41 }
}

function productOwner(object: Object3D | null): string | undefined {
  while (object && !object.userData.productId) object = object.parent
  return object?.userData.productId
}

export function CameraRig({ assign, markerNodes }: {
  assign: (controls: Controls) => void; markerNodes: Map<string, HTMLButtonElement>
}) {
  const { camera: base, scene, gl, invalidate } = useThree()
  const camera = base as PerspectiveCamera
  const rig = useMemo(() => ({ yaw: 0, pitch: 0, desiredYaw: 0, desiredPitch: 0, moving: false, tween: null as gsap.core.Tween | null }), [])
  const projected = useMemo(() => new Vector3(), [])
  const facing = useMemo(() => new Vector3(), [])
  const anchor = useMemo(() => new Vector3(), [])
  const occlusion = useRef<(direction: Vector3, distance: number, id: string) => boolean>(() => false)

  useLayoutEffect(() => {
    const direction = new Vector3()
    const ray = new Raycaster()
    const cursor = new Vector2()
    const roots = products.flatMap(product => {
      const root = scene.getObjectsByProperty('type', 'Group').find(node => node.userData.productId === product.id)
      return root ? [root] : []
    })
    const visibilityRay = new Raycaster()
    const impact = new Vector3()
    const obstacles: { mesh: Mesh; bounds: Box3; owner?: string }[] = []
    scene.updateMatrixWorld(true)
    scene.traverse(object => {
      const mesh = object as Mesh
      if (!mesh.isMesh || !mesh.visible || mesh.geometry.type === 'PlaneGeometry') return
      const bounds = new Box3().setFromObject(mesh)
      if (!bounds.isEmpty()) obstacles.push({ mesh, bounds, owner: productOwner(mesh) })
    })
    occlusion.current = (direction, distance, id) => {
      visibilityRay.set(camera.position, direction)
      visibilityRay.far = Math.max(0, distance - .10)
      for (const item of obstacles) {
        if (item.owner === id || !visibilityRay.ray.intersectBox(item.bounds, impact)
          || impact.distanceTo(camera.position) >= visibilityRay.far) continue
        if (visibilityRay.intersectObject(item.mesh, false).length) return true
      }
      return false
    }
    function angles() {
      camera.getWorldDirection(direction)
      rig.yaw = rig.desiredYaw = Math.atan2(direction.x, -direction.z)
      rig.pitch = rig.desiredPitch = Math.asin(direction.y)
    }
    function stop() {
      rig.tween?.kill()
      rig.moving = false
    }
    function cut(pose: Pose) {
      stop()
      camera.position.set(...pose.position)
      camera.lookAt(...pose.target)
      camera.fov = pose.fov
      camera.updateProjectionMatrix()
      angles()
      invalidate()
    }
    function fly(pose: Pose, seconds = 1.52, done?: () => void) {
      stop()
      if (seconds === 0) {
        cut(pose)
        done?.()
        return
      }
      const position = new Vector3(...pose.position)
      const target = new Vector3(...pose.target)
      const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, target, up))
      const startRotation = camera.quaternion.clone()
      const startFov = camera.fov
      const path = travelPath(camera.position.clone(), position)
      const progress = { value: 0 }
      rig.moving = true
      rig.tween = gsap.to(progress, {
        value: 1, duration: seconds, ease: 'power2.inOut',
        onUpdate() {
          const t = progress.value
          path(t, camera.position)
          camera.quaternion.slerpQuaternions(startRotation, rotation, t)
          camera.fov = MathUtils.lerp(startFov, pose.fov, t)
          camera.updateProjectionMatrix()
          invalidate()
        },
        onComplete() {
          rig.moving = false
          angles()
          done?.()
        },
      })
    }
    function drag(dx: number, dy: number) {
      if (rig.moving) return
      rig.desiredYaw -= dx * .0041
      rig.desiredPitch = MathUtils.clamp(rig.desiredPitch + dy * .0039, -.79, .67)
      invalidate()
    }
    function snapshot(): Pose {
      camera.getWorldDirection(direction)
      direction.multiplyScalar(3).add(camera.position)
      return { position: camera.position.toArray() as Point, target: direction.toArray() as Point, fov: camera.fov }
    }
    function pick(clientX: number, clientY: number) {
      if (rig.moving) return
      const rect = gl.domElement.getBoundingClientRect()
      cursor.set((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1)
      ray.setFromCamera(cursor, camera)
      const hit = ray.intersectObjects(roots, true)[0]
      if (!hit) return
      const id = productOwner(hit.object)
      if (id && !occlusion.current(ray.ray.direction, hit.distance, id)) return productById[id]
    }
    cut(introStart)
    assign({ fly, cut, drag, snapshot, pick })
    return stop
  }, [assign, camera, gl, invalidate, rig, scene])

  useFrame(({ size }, delta) => {
    if (!rig.moving && Math.abs(rig.desiredYaw - rig.yaw) + Math.abs(rig.desiredPitch - rig.pitch) > .00013) {
      const dt = Math.min(delta, .09)
      rig.yaw = MathUtils.damp(rig.yaw, rig.desiredYaw, 15, dt)
      rig.pitch = MathUtils.damp(rig.pitch, rig.desiredPitch, 15, dt)
      const level = Math.cos(rig.pitch)
      facing.set(Math.sin(rig.yaw) * level, Math.sin(rig.pitch), -Math.cos(rig.yaw) * level).add(camera.position)
      camera.lookAt(facing)
      invalidate()
    }
    camera.updateMatrixWorld()
    camera.getWorldDirection(facing)
    if (rig.moving) return
    const visible: { marker: HTMLButtonElement; x: number; y: number; distance: number }[] = []
    for (const product of products) {
      const marker = markerNodes.get(product.id)
      if (!marker) continue
      anchor.set(...product.position)
      anchor.y += product.height * (product.type === 'tee' ? .61 : .54)
      const inset = product.area === 'accessories' ? .09 : .16
      anchor.x += Math.sin(product.rotation) * inset
      anchor.z += Math.cos(product.rotation) * inset
      projected.copy(anchor).project(camera)
      anchor.sub(camera.position)
      const distance = anchor.length()
      const inFrame = projected.z < 1 && projected.z > -1 && Math.abs(projected.x) < .963 && Math.abs(projected.y) < .87
        && anchor.dot(facing) > .23 && distance < (product.area === 'accessories' ? 7.3 : 9.7)
      marker.dataset.visible = 'false'
      if (inFrame && !occlusion.current(anchor.normalize(), distance, product.id)) visible.push({
        marker, distance, x: (projected.x + 1) * size.width * .5, y: (1 - projected.y) * size.height * .5,
      })
    }
    const occupied: typeof visible = []
    for (const item of visible.sort((a, b) => a.distance - b.distance)) {
      if (occupied.some(placed => Math.hypot(item.x - placed.x, item.y - placed.y) < 33)) continue
      occupied.push(item)
      item.marker.dataset.visible = 'true'
      item.marker.dataset.align = item.x < size.width * .40 ? 'right' : 'left'
      item.marker.style.left = `${item.x}px`
      item.marker.style.top = `${item.y}px`
    }
  })
  return null
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const viewDuration = () => reducedMotion() ? 0 : 1.52
export { overview }
