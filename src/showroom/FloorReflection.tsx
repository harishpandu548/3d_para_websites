import { useLayoutEffect, useMemo } from 'react'
import { PlaneGeometry, Vector2, type ShaderMaterial } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

export function FloorReflection() {
  const mirror = useMemo(() => {
    const geometry = new PlaneGeometry(13.45, 12.62)
    const mirror = new Reflector(geometry, {
      textureWidth: 544,
      textureHeight: 304,
      clipBias: .001,
      multisample: 0,
      shader: {
        name: 'ConcreteReflection',
        uniforms: { tDiffuse: { value: null }, color: { value: null }, textureMatrix: { value: null }, texel: { value: new Vector2(1 / 544, 1 / 304) } },
        vertexShader: `
          uniform mat4 textureMatrix;
          varying vec4 reflectedUV;
          varying vec3 worldPosition;
          void main() {
            reflectedUV = textureMatrix * vec4(position, 1.);
            worldPosition = (modelMatrix * vec4(position, 1.)).xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          uniform vec2 texel;
          varying vec4 reflectedUV;
          varying vec3 worldPosition;
          void main() {
            vec2 uv = reflectedUV.xy / reflectedUV.w;
            float graze = 1. - abs(normalize(cameraPosition - worldPosition).y);
            vec2 blur = texel * mix(1.8, 3.1, graze);
            vec3 reflection = texture2D(tDiffuse, uv).rgb * .28;
            reflection += texture2D(tDiffuse, uv + vec2(blur.x, 0.)).rgb * .18;
            reflection += texture2D(tDiffuse, uv - vec2(blur.x, 0.)).rgb * .18;
            reflection += texture2D(tDiffuse, uv + vec2(0., blur.y)).rgb * .18;
            reflection += texture2D(tDiffuse, uv - vec2(0., blur.y)).rgb * .18;
            float luminance = dot(reflection, vec3(.21,.72,.07));
            float patina = .83 + .17 * sin(worldPosition.x * 2.4 + sin(worldPosition.z * 3.1));
            float intensity = patina * max(.0, graze - .20) * smoothstep(.07, .8, luminance);
            gl_FragColor = vec4(reflection, intensity * .26);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      },
    })
    const material = mirror.material as ShaderMaterial
    material.transparent = true
    material.depthWrite = false
    mirror.rotation.x = -Math.PI / 2
    mirror.position.y = .0035
    mirror.renderOrder = 1
    return mirror
  }, [])
  useLayoutEffect(() => () => { mirror.geometry.dispose(); mirror.dispose() }, [mirror])
  return <primitive object={mirror} />
}
