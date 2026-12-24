import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // The same build works at / and at /<repository>/ on GitHub Pages.
  base: './',
})
