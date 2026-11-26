import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Box3, CatmullRomCurve3, CurvePath, LineCurve3, MathUtils, Matrix4, PerspectiveCamera, QuadraticBezierCurve3, Quaternion, Raycaster, Vector2, Vector3, type Mesh, type Object3D } from 'three'
import { overview, productById, products, type Point, type Pose, type Product } from '../catalog'

export type Controls = {
  fly: (pose: Pose, seconds?: number, done?: () => void) => void
  cut: (pose: Pose) => void
  interrupt: () => void
  setDragging: (active: boolean) => void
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
  [3.0, 5.5, 2.2, 4.1],
  [-3.0, -1.6, 3.9, 5.5],
  [2.9, 5.2, -5.4, -4.3],
  [1.5, 5.8, -6.1, -5.3],
  [-3.3, -1.1, 5.1, 6.1],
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
  const rounded = new CurvePath<Vector3>()
  let previousPoint = start
  for (let i = 1; i < path.length - 1; i++) {
    const corner = path[i]
    const radius = Math.min(.32, corner.distanceTo(path[i - 1]) * .3, corner.distanceTo(path[i + 1]) * .3)
    const entry = corner.clone().addScaledVector(path[i - 1].clone().sub(corner).normalize(), radius)
    const exit = corner.clone().addScaledVector(path[i + 1].clone().sub(corner).normalize(), radius)
    const bend = new QuadraticBezierCurve3(entry, corner, exit)
    if (bend.getPoints(12).every(clear)) {
      rounded.add(new LineCurve3(previousPoint, entry))
      rounded.add(bend)
      previousPoint = exit
    } else {
      rounded.add(new LineCurve3(previousPoint, corner))
      previousPoint = corner
    }
  }
  rounded.add(new LineCurve3(previousPoint, end))
  return (t: number, out: Vector3) => out.copy(rounded.getPoint(t))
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

type Flight = {
  elapsed: number
  duration: number
  path: ReturnType<typeof travelPath>
  from: Quaternion
  to: Quaternion
  startFov: number
  endFov: number
  done?: () => void
}

const lookEpsilon = .00035

export function CameraRig({ assign, markerNodes, markerLayer, markersEnabled, cameraMoving }: {
  assign: (controls: Controls) => void
  markerNodes: Map<string, HTMLButtonElement>
  markerLayer: RefObject<HTMLDivElement | null>
  markersEnabled: boolean
  cameraMoving: RefObject<boolean>
}) {
  const camera = useThree(state => state.camera) as PerspectiveCamera
  const scene = useThree(state => state.scene)
  const gl = useThree(state => state.gl)
  const invalidate = useThree(state => state.invalidate)
  const rig = useMemo(() => ({
    yaw: 0, pitch: 0, desiredYaw: 0, desiredPitch: 0, dragging: false,
    flight: null as Flight | null, animating: false, markersDirty: true, width: 0, height: 0,
  }), [])
  const projected = useMemo(() => new Vector3(), [])
  const facing = useMemo(() => new Vector3(), [])
  const anchor = useMemo(() => new Vector3(), [])
  const occlusion = useRef<(direction: Vector3, distance: number, id: string) => boolean>(() => false)

  useLayoutEffect(() => {
    rig.markersDirty = true
    invalidate()
  }, [markersEnabled, invalidate, rig])

  useLayoutEffect(() => {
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
    function interrupt() {
      rig.flight = null
      camera.getWorldDirection(facing)
      rig.yaw = rig.desiredYaw = Math.atan2(facing.x, -facing.z)
      rig.pitch = rig.desiredPitch = Math.asin(facing.y)
      rig.markersDirty = true
      invalidate()
    }
    function cut(pose: Pose) {
      camera.position.set(...pose.position)
      camera.lookAt(...pose.target)
      camera.fov = pose.fov
      camera.updateProjectionMatrix()
      interrupt()
    }
    function fly(pose: Pose, seconds = 1.52, done?: () => void) {
      interrupt()
      rig.dragging = false
      if (seconds === 0) {
        cut(pose)
        done?.()
        return
      }
      const position = new Vector3(...pose.position)
      const target = new Vector3(...pose.target)
      rig.flight = {
        elapsed: 0,
        duration: seconds,
        path: travelPath(camera.position.clone(), position),
        from: camera.quaternion.clone(),
        to: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, target, up)),
        startFov: camera.fov,
        endFov: pose.fov,
        done,
      }
      invalidate()
    }
    function setDragging(active: boolean) {
      rig.dragging = active
      invalidate()
    }
    function drag(dx: number, dy: number) {
      if (rig.flight) return
      rig.desiredYaw -= dx * .0041
      rig.desiredPitch = MathUtils.clamp(rig.desiredPitch + dy * .0039, -.79, .67)
      invalidate()
    }
    function snapshot(): Pose {
      const direction = new Vector3()
      camera.getWorldDirection(direction)
      direction.multiplyScalar(3).add(camera.position)
      return { position: camera.position.toArray() as Point, target: direction.toArray() as Point, fov: camera.fov }
    }
    function pick(clientX: number, clientY: number) {
      if (rig.flight || rig.dragging || rig.animating) return
      const rect = gl.domElement.getBoundingClientRect()
      cursor.set((clientX - rect.left) / rect.width * 2 - 1, -(clientY - rect.top) / rect.height * 2 + 1)
      ray.setFromCamera(cursor, camera)
      const hit = ray.intersectObjects(roots, true)[0]
      if (!hit) return
      const id = productOwner(hit.object)
      if (id && !occlusion.current(ray.ray.direction, hit.distance, id)) return productById[id]
    }
    cut(introStart)
    assign({ fly, cut, interrupt, setDragging, drag, snapshot, pick })
    return () => { rig.flight = null }
  }, [assign, camera, facing, gl, invalidate, rig, scene])

  useFrame(({ size }, delta) => {
    const flight = rig.flight
    const turning = rig.yaw !== rig.desiredYaw || rig.pitch !== rig.desiredPitch
    const starting = !rig.animating
    const dt = starting ? 1 / 60 : Math.min(delta, .05)
    rig.animating = Boolean(flight || turning)
    if (flight) {
      flight.elapsed = Math.min(flight.duration, flight.elapsed + dt)
      const t = MathUtils.smootherstep(flight.elapsed, 0, flight.duration)
      flight.path(t, camera.position)
      camera.quaternion.slerpQuaternions(flight.from, flight.to, t)
      if (flight.startFov !== flight.endFov) {
        camera.fov = MathUtils.lerp(flight.startFov, flight.endFov, t)
        camera.updateProjectionMatrix()
      }
      rig.markersDirty = true
      if (flight.elapsed < flight.duration) invalidate()
      else {
        rig.flight = null
        camera.getWorldDirection(facing)
        rig.yaw = rig.desiredYaw = Math.atan2(facing.x, -facing.z)
        rig.pitch = rig.desiredPitch = Math.asin(facing.y)
        rig.animating = false
        flight.done?.()
      }
    } else if (turning) {
      rig.yaw = MathUtils.damp(rig.yaw, rig.desiredYaw, 17, dt)
      rig.pitch = MathUtils.damp(rig.pitch, rig.desiredPitch, 17, dt)
      if (Math.abs(rig.desiredYaw - rig.yaw) + Math.abs(rig.desiredPitch - rig.pitch) < lookEpsilon) {
        rig.yaw = rig.desiredYaw
        rig.pitch = rig.desiredPitch
        rig.animating = false
      }
      const level = Math.cos(rig.pitch)
      facing.set(Math.sin(rig.yaw) * level, Math.sin(rig.pitch), -Math.cos(rig.yaw) * level).add(camera.position)
      camera.lookAt(facing)
      rig.markersDirty = true
      if (rig.animating) invalidate()
    }

    const moving = rig.animating || rig.dragging
    cameraMoving.current = moving
    const layer = markerLayer.current
    const motion = moving ? 'true' : 'false'
    if (layer && layer.dataset.moving !== motion) layer.dataset.moving = motion
    if (moving || !markersEnabled) return
    if (!rig.markersDirty && rig.width === size.width && rig.height === size.height) return
    rig.markersDirty = false
    rig.width = size.width
    rig.height = size.height
    if (!layer) {
      rig.markersDirty = true
      return
    }
    camera.updateMatrixWorld()
    camera.getWorldDirection(facing)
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
