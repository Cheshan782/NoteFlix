import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub serves this project at /NoteFlix/, while local development uses /.
  base: process.env.GITHUB_ACTIONS ? '/NoteFlix/' : '/',
})
