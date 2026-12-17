import './check-bundle.mjs'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { mkdir, readFile, readdir, copyFile, rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import branding from '../src/data/branding.json' with { type: 'json' }

const offline = branding.fileStem + '.html'
const files = [
  ['dist/index.html', 'dist-pages/index.html'],
  ['dist/index.html', 'dist-offline/' + offline],
  ['pages/v2.0.1/index.html', 'dist-pages/v2.0.1/index.html'],
]
const digest = async path => createHash('sha256').update(await readFile(path)).digest('hex')
for (const [source, file] of files) {
  await mkdir(dirname(file), { recursive: true })
  await copyFile(source, file)
  const actual = await digest(file)
  assert.equal(actual, await digest(source), 'SHA-256-Abweichung in ' + file)
  console.log(actual + '  ' + file)
}

assert.deepEqual((await readdir('dist-pages')).sort(), ['index.html', 'v2.0.1'])
assert.deepEqual(await readdir('dist-pages/v2.0.1'), ['index.html'])
// A checkout used for v2.9 may still contain the previous generated artifact.
await rm('dist-offline/imperium-2d.html', { force: true })
assert.deepEqual(await readdir('dist-offline'), [offline])
