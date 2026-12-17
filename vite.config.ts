import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Writes sw.js with the exact list of built files, so one visit is enough to go offline. */
function serviceWorker(): Plugin {
  let publicDir = 'public'
  return {
    name: 'rung-service-worker',
    apply: 'build',
    configResolved(c) { publicDir = c.publicDir },
    generateBundle: {
      order: 'post',
      handler(_o, bundle) {
        const hash = createHash('sha256')
        const files = ['./']
        for (const [name, out] of Object.entries(bundle)) {
          hash.update(name).update(out.type === 'chunk' ? out.code : out.source)
          if (name !== 'index.html') files.push(`./${name}`)
        }
        for (const name of readdirSync(publicDir)) {
          hash.update(name).update(readFileSync(join(publicDir, name)))
          files.push(`./${name}`)
        }
        const source = readFileSync('src/sw.js', 'utf8')
        hash.update(source)
        this.emitFile({
          type: 'asset', fileName: 'sw.js',
          source: source.replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', hash.digest('hex').slice(0, 10)),
        })
      },
    },
  }
}

export default defineConfig({
  // Relative paths work on any host and in any sub-folder.
  base: './',
  plugins: [react(), serviceWorker()],
  build: { assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'], env: { TZ: 'Africa/Tunis' } },
})
