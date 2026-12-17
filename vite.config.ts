import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vitest/config'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { version } from './package.json'
import branding from './src/data/branding.json'
import { assertGameAsset } from './scripts/media-policy'

function commitId(): string {
  const sha = process.env.GITHUB_SHA ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (!/^[a-f0-9]{40}$/i.test(sha)) throw new Error('Ungültige Git-Revision')
  return sha.slice(0, 7)
}

export default defineConfig({
  publicDir: false,
  plugins: [
    {
      name: 'imperium-offline-media',
      enforce: 'pre',
      load(id) {
        assertGameAsset(id)
        return null
      },
      buildEnd() {
        // CSS url() and new URL(..., import.meta.url) can bypass the module loader.
        for (const file of this.getWatchFiles()) assertGameAsset(file)
      },
    },
    viteSingleFile(),
  ],
  define: {
    'import.meta.env.GAME_NAME': JSON.stringify(branding.name),
    'import.meta.env.GAME_SUBTITLE': JSON.stringify(branding.subtitle),
    __VERSION__: JSON.stringify(version),
    __COMMIT__: JSON.stringify(commitId()),
  },
  build: { target: 'es2022', modulePreload: false, sourcemap: false },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
