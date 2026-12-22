import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'

// Writes the list of built files into sw.js, so the app opens with no network.
const precache = (): Plugin => ({
  name: 'precache', apply: 'build',
  closeBundle() {
    const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter(f => f.isFile())
      .map(f => `${f.parentPath}/${f.name}`.replace(/^dist\//, './')).filter(f => !/sw\.js$|\.map$|\.woff$/.test(f))
    const sw = readFileSync('dist/sw.js', 'utf8')
    writeFileSync('dist/sw.js', sw.replace('__FILES__', JSON.stringify(['./', ...files])).replace('__VERSION__', String(Date.now())))
  },
})
export default defineConfig({ base: './', plugins: [react(), precache()], build: { chunkSizeWarningLimit: 900 } })
