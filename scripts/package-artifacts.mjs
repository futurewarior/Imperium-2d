import './check-bundle.mjs'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { mkdir, readFile, readdir, copyFile } from 'node:fs/promises'
import { dirname, basename } from 'node:path'

const source = 'dist/index.html'
const files = ['dist-pages/index.html', 'dist-offline/imperium-2d.html']
const digest = async path => createHash('sha256').update(await readFile(path)).digest('hex')
const hash = await digest(source)
for (const file of files) {
  await mkdir(dirname(file), { recursive: true })
  await copyFile(source, file)
  assert.deepEqual(await readdir(dirname(file)), [basename(file)], 'Unerwartete Dateien in ' + dirname(file))
  const actual = await digest(file)
  assert.equal(actual, hash, 'SHA-256-Abweichung in ' + file)
  console.log(actual + '  ' + file)
}
