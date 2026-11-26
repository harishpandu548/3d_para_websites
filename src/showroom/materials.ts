import { useLoader } from '@react-three/fiber'
import { useMemo } from 'react'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2 } from 'three'
import { brand } from '../catalog'

const surfaces = ['cast-floor', 'board-concrete', 'smoked-wood', 'jersey'] as const
const channels = ['albedo', 'normal', 'roughness', 'ao'] as const
export const roomMaps = [...surfaces.flatMap(surface => channels.map(channel => `${surface}-${channel}`)), 'metal-normal']
  .map(name => `/textures/${name}.webp`)

export function useRoomMaterials() {
  const textures = useLoader(TextureLoader, roomMaps)
  return useMemo(() => {
    for (const map of textures) {
      map.wrapS = map.wrapT = RepeatWrapping
      map.anisotropy = 12
    }
    function physicalMaps(index: number, x: number, y: number, normal: number) {
      const [map, normalMap, roughnessMap, aoMap] = textures.slice(index * 4, index * 4 + 4)
      map.colorSpace = SRGBColorSpace
      for (const texture of [map, normalMap, roughnessMap, aoMap]) texture.repeat.set(x, y)
      return { map, normalMap, roughnessMap, aoMap, normalScale: new Vector2(normal, normal) }
    }
    const floor = physicalMaps(0, 4.35, 4.0, .37)
    const concrete = physicalMaps(1, 1.28, 1.59, .44)
    const wood = physicalMaps(2, 1.28, 1.08, .29)
    const fabric = physicalMaps(3, 5.3, 5.3, .38)
    const steel = textures[16]
    return {
      floor: { ...floor, color: '#8a8379', roughness: .66, metalness: .035, aoMapIntensity: .77, envMapIntensity: .27 },
      wall: { ...concrete, color: '#b7ab9b', roughness: .97, aoMapIntensity: .72, envMapIntensity: .18 },
      ceiling: { ...concrete, color: '#6d6961', roughness: .96, aoMapIntensity: .38, envMapIntensity: .16 },
      wood: { ...wood, color: '#9d8575', roughness: .83, aoMapIntensity: .69, metalness: .02, envMapIntensity: .23 },
      steel: { color: '#65605a', normalMap: steel, normalScale: new Vector2(.11, .11), roughness: .42, metalness: .78 },
      polished: { color: '#8c8880', normalMap: steel, normalScale: new Vector2(.11, .11), roughness: .34, metalness: .76, envMapIntensity: .51 },
      black: { color: '#32302b', normalMap: steel, normalScale: new Vector2(.045, .045), roughness: .69, metalness: .25 },
      cloth: { ...fabric, color: '#8b8479', roughness: .94, metalness: 0 },
    }
  }, [textures])
}

export type RoomMaterials = ReturnType<typeof useRoomMaterials>

export function paintedTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export function signalMark(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, ink: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.moveTo(-45, -41); ctx.lineTo(-18, -41); ctx.lineTo(0, -3); ctx.lineTo(19, -41)
  ctx.lineTo(45, -41); ctx.lineTo(13, 24); ctx.lineTo(-13, 24); ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-31, 12); ctx.lineTo(-18, 39); ctx.lineTo(-4, 12); ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(21, 14); ctx.lineTo(44, 14); ctx.lineTo(31, 39); ctx.lineTo(8, 39); ctx.closePath(); ctx.fill()
  ctx.restore()
}

export function makeSign(text: string, sub: string, ink = '#f0ebdb') {
  return paintedTexture(1024, 256, ctx => {
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 115px "Barlow Condensed", Impact, sans-serif'
    ctx.fillText(text, 512, sub ? 99 : 127, 985)
    if (sub) {
      ctx.font = '27px "Space Mono", monospace'
      ctx.fillStyle = brand.accent
      ctx.letterSpacing = '7px'
      ctx.fillText(sub.toUpperCase(), 512, 194, 985)
    }
  })
}

export function falloffTexture() {
  return paintedTexture(128, 128, ctx => {
    const shadow = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
    shadow.addColorStop(0, 'rgba(0,0,0,.86)')
    shadow.addColorStop(.38, 'rgba(0,0,0,.61)')
    shadow.addColorStop(.72, 'rgba(0,0,0,.25)')
    shadow.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = shadow
    ctx.fillRect(0, 0, 128, 128)
  })
}
