import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ['three'] },
  optimizeDeps: {
    include: [
      'three/addons/geometries/DecalGeometry.js',
      'three/addons/geometries/RoundedBoxGeometry.js',
      'three/addons/loaders/GLTFLoader.js',
      'three/addons/loaders/RGBELoader.js',
      'three/addons/objects/Reflector.js',
    ],
  },
})
