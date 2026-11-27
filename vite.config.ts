import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ['three'] },
  optimizeDeps: {
    include: [
      'three/addons/geometries/RoundedBoxGeometry.js',
      'three/addons/loaders/GLTFLoader.js',
      'three/addons/loaders/RGBELoader.js',
      'three/addons/lights/RectAreaLightUniformsLib.js',
    ],
  },
  build: {
    // Vite only builds the root index.html by default -- list every page here so all four ship in
    // production, not just the landing page (this is what silently left showroom360-test.html and
    // panorama-test.html out of `dist/` before). Paths are relative to this config file's directory
    // (Vite's root), so no Node path/__dirname helpers (and no @types/node dependency) are needed.
    rollupOptions: {
      input: {
        landing: 'index.html',
        showroom: 'showroom/index.html',
        showroom360: 'showroom360/index.html',
        panorama: 'panorama/index.html',
      },
    },
  },
})
