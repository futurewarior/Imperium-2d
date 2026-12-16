import { relative } from 'node:path'

// Inspect the file path before Vite can turn an accidental import into a data URL.
export function assertGameAsset(id: string): void {
  const file = id.replace(/[?#].*$/, '').replaceAll('\\', '/')
  const path = relative(process.cwd(), file).replaceAll('\\', '/')
  const productionSource = /^(?:media|assets\/(?:preview|references))\//i.test(path)
  if (productionSource || /\.(?:blend\d*|exr|mov|mp4|m4v|webm|mkv|avi|ogv)$/i.test(file)) {
    throw new Error('Produktionsmedium im Spiel-Build gesperrt: ' + path)
  }
}
