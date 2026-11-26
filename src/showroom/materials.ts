import { useLoader } from '@react-three/fiber'
import { useMemo } from 'react'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2 } from 'three'
import { brand } from '../catalog'

export const roomMaps = [
  'floor-color', 'floor-normal', 'floor-roughness', 'wall-color', 'wall-normal', 'wall-roughness',
  'fabric-normal', 'leather-normal', 'metal-normal',
].map(name => `/textures/${name}.webp`)

export function useRoomMaterials() {
  const textures = useLoader(TextureLoader, roomMaps)
  return useMemo(() => {
    const [floorColor, floorNormal, floorRough, wallColor, wallNormal, wallRough, fabric, leather, steel] = textures
    for (const map of textures) {
      map.wrapS = map.wrapT = RepeatWrapping
      map.anisotropy = 8
    }
    floorColor.colorSpace = wallColor.colorSpace = SRGBColorSpace
    for (const map of [floorColor, floorNormal, floorRough]) map.repeat.set(5, 4.8)
    for (const map of [wallColor, wallNormal, wallRough]) map.repeat.set(1.05, 1.5)
    fabric.repeat.set(6, 6)
    leather.repeat.set(2.5, 2.5)

    return {
      floor: { color: '#928d82', map: floorColor, normalMap: floorNormal, normalScale: new Vector2(.3, .3), roughnessMap: floorRough, roughness: .51, metalness: .14, envMapIntensity: .62 },
      wall: { color: '#807b70', map: wallColor, normalMap: wallNormal, normalScale: new Vector2(.42, .42), roughnessMap: wallRough, roughness: .94, envMapIntensity: .18 },
      ceiling: { color: '#514e45', map: wallColor, normalMap: wallNormal, roughness: .83, envMapIntensity: .24 },
      steel: { color: '#555750', normalMap: steel, normalScale: new Vector2(.13, .13), roughness: .36, metalness: .82 },
      polished: { color: '#898a83', normalMap: steel, normalScale: new Vector2(.17, .17), roughness: .27, metalness: .74, envMapIntensity: .8 },
      black: { color: '#252620', roughness: .59, metalness: .5 },
      leather: { color: '#2a2722', normalMap: leather, normalScale: new Vector2(.32, .32), roughness: .47, metalness: .04 },
      cloth: { color: '#72716a', normalMap: fabric, normalScale: new Vector2(.27, .27), roughness: .92, metalness: 0 },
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
