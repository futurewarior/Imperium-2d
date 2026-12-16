import { codex, type CodexEntry } from './codex'

// Each pair of stable KODEX numbers defines both reading directions.
type Pair = readonly [number, number]
const references: readonly Pair[] = [
  [1, 39], [1, 42], [2, 31], [2, 43], [3, 34], [3, 44], [3, 54], [4, 35], [4, 45], [4, 53],
  [5, 32], [5, 43], [5, 44], [6, 33], [6, 43], [7, 37], [7, 39], [7, 51], [8, 35], [8, 45],
  [8, 53], [9, 37], [10, 36], [10, 41], [10, 45], [11, 41], [11, 44], [11, 54], [12, 38],
  [12, 43], [12, 44], [13, 31], [14, 31], [15, 38], [15, 41], [16, 51], [17, 33], [18, 38],
  [19, 34], [20, 34], [21, 41], [21, 44], [22, 51], [23, 54], [24, 54], [25, 40], [26, 35],
  [27, 36], [27, 41], [28, 51], [29, 53], [30, 53], [34, 54], [35, 40], [37, 45], [38, 43],
  [39, 47], [40, 45], [40, 48], [42, 48], [46, 47], [46, 51], [48, 52], [49, 50], [49, 52], [50, 52],
]

export function connectEntries(pairs: readonly Pair[]) {
  // readCodex has verified the ID, order and completeness of the packet.
  const index = new Map<CodexEntry, CodexEntry[]>(codex.map(entry => [entry, []]))
  for (const [left, right] of pairs) {
    const a = codex[left - 1], b = codex[right - 1]
    if (!a || !b || a === b || index.get(a)!.includes(b)) {
      throw new Error('Ungültiger Kodexverweis ' + left + ' ↔ ' + right)
    }
    index.get(a)!.push(b)
    index.get(b)!.push(a)
  }
  return (entry: CodexEntry): readonly CodexEntry[] => index.get(entry) ?? []
}

export const relatedEntries = connectEntries(references)
