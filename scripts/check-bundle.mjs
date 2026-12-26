import { readdir, readFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import branding from '../src/data/branding.json' with { type: 'json' }

const files = await readdir('dist')
assert.deepEqual(files, ['index.html'], 'Der Build muss genau eine index.html enthalten.')
const html = await readFile('dist/index.html', 'utf8')
assert.ok(html.includes('<title>' + branding.name + ': ' + branding.subtitle + '</title>'), 'Spieltitel fehlt.')
assert.match(html, /<script\b[^>]*>\s*\S[\s\S]+?<\/script>/i, 'Inline-Spielcode fehlt.')
assert.match(html, /<style\b[^>]*>\s*\S[\s\S]+?<\/style>/i, 'Inline-Stile fehlen.')
assert.match(html, /<canvas\b/i, 'Sternenkarte fehlt.')
assert.match(html, /<\/html>\s*$/i, 'HTML ist unvollständig.')
assert.doesNotMatch(html, /<(?:video|audio|source|track|iframe|object|embed)\b|data:(?:video|audio)\//i,
  'Audiovisuelle Medien gehören in die externe Produktion.')

// Check each exported image against the bytes in the application.
const embedded = [...html.matchAll(/data:image\/webp;base64,([a-z0-9+/=]+)/gi)].map(match => match[1])
const views = [
  'map', 'orbit', 'troop', 'garrison', 'shipyard', 'fort-orbit', 'fort-ground',
  'frigate', 'cruiser', 'battleship', 'infantry', 'elite', 'walker',
]
const planets = ['asterion', 'helion', 'varkos', 'nivis', 'karth', 'lyra', 'silex', 'moros']
const frontier = ['thalass', 'kor-vael', 'ferrum-ix', 'chitin-spaeher', 'gezeiten-waechter', 'panzer-schreiter', 'resonanz-koloss', 'resonanz-spaeher', 'schalen-behemoth']
const graphics = [...planets, ...frontier, ...['imperium', 'chaos', 'klans'].flatMap(side => views.map(view => side + '-' + view))]
assert.equal(embedded.length, graphics.length, 'Unerwartete Anzahl eingebetteter Spielgrafiken.')
assert.equal(new Set(embedded).size, 56, 'Die 56 Motive müssen verschieden sein.')
assert.deepEqual((await readdir('src/assets/sprites')).filter(n => n.endsWith('.webp')).sort(),
  graphics.map(n => n + '.webp').sort())
for (const name of graphics) {
  const file = name + '.webp'
  const expected = await readFile('src/assets/sprites/' + file, 'base64')
  assert.equal(embedded.filter(entry => entry === expected).length, 1, file + ' muss genau einmal vollständig eingebettet sein.')
}

// Pruefe auch relative Dateipfade. Das ns-Attribut von Inline-SVG ist keine Ressource.
const references = [
  /\b(?:src|srcset|href|poster|data-src|xlink:href)\s*=\s*["']?\s*(?!data:|#)([^\s"'<>`]+)/gi,
  /\burl\(\s*["']?\s*(?!data:|#)([^\s"')]+)/gi,
]
for (const pattern of references) {
  const refs = [...html.matchAll(pattern)].map(result => result[1])
  assert.deepEqual(refs, [], 'Externe Referenzen im Build')
}
assert.doesNotMatch(html, /@import\s|\bimport\s*\(|\bimport\s*["']|\bfrom\s*["'][^"']+\.m?js["']/i, 'Dynamische oder externe Imports')
console.log('Einzeldatei geprüft · ' + Buffer.byteLength(html) + ' Byte · ' + graphics.length + ' WebPs je einmal')
