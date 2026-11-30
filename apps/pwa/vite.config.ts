import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { injectBuildAssets, injectCacheVersion } from './src/pwa/precache.ts'

const projectDirectory = dirname(fileURLToPath(import.meta.url))

function staticShellPrecachePlugin(): Plugin {
  return {
    name: 'superapp-static-shell-precache',
    apply: 'build',
    async closeBundle() {
      const outputDirectory = resolve(projectDirectory, 'dist')
      const assetsDirectory = resolve(outputDirectory, 'assets')
      const workerPath = resolve(outputDirectory, 'sw.js')
      const entries = await readdir(assetsDirectory, { withFileTypes: true })
      const assetUrls = entries
        .filter((entry) => entry.isFile() && !entry.name.endsWith('.map'))
        .map((entry) => `/assets/${entry.name}`)
      const cacheVersion = createHash('sha256')
        .update(assetUrls.sort().join('\n'))
        .digest('hex')
        .slice(0, 12)
      const workerSource = await readFile(workerPath, 'utf8')
      const preparedWorker = injectCacheVersion(
        injectBuildAssets(workerSource, assetUrls),
        cacheVersion,
      )
      await writeFile(workerPath, preparedWorker, 'utf8')
    },
  }
}

export default defineConfig({
  base: '/',
  plugins: [react(), staticShellPrecachePlugin()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
