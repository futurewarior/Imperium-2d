import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { confirmLoad } from '../src/sim/commands'
import { group } from '../src/sim/formations'
import { loadAdvice, previewLoad } from '../src/sim/loadAdvice'
import { setGround, setOrbit } from '../src/sim/orbit'
import { freshGame, type GameState } from '../src/sim/state'
import { act, play, stop, wait } from './scenario'

const build = { version: '2.9.0', commit: 'test' }
const preview = act(freshGame(build, 'heart', false),
  { type: 'beginMove' }, { type: 'previewMove', to: 'helion' }, { type: 'sendFleet' },
  play, wait(8000), stop, { type: 'select', id: 'karth' },
  { type: 'beginMove' }, { type: 'previewMove', to: 'helion' })

function order(state: GameState) {
  const suggestion = loadAdvice(state, 'karth', 'helion')
  if (!state.plan || suggestion.kind !== 'suggestion') throw new Error(suggestion.kind)
  return { type: 'confirmLoad', plan: state.plan, suggestion } as const
}

describe('Verstärkung bei gesichertem Orbit', () => {
  it('protokolliert ausschließlich die manuell verfügbaren Befehle und bleibt wiederholbar', () => {
    const result = confirmLoad(preview, order(preview))
    if (!result.ok) throw new Error(result.reason)
    expect(result.state).toEqual(act(preview, { type: 'setLoad', unit: 'troop', count: 1 }))
    expect(result.state.flights).toHaveLength(0)
    expect(confirmLoad(result.state, order(result.state)).ok).toBe(false)
    const saved = serialize(result.state)
    const replay = deserialize(saved, build)
    if (!replay.ok) throw new Error(replay.reason)
    expect(serialize(replay.state)).toBe(saved)
  })

  it('empfiehlt bei gleicher Kopfzahl die günstigste siegreiche Mischung und weist die Reserve aus', () => {
    const stock = setGround(preview, 'karth', group(3, { medium: 1, heavy: 1 }))
    expect(order(stock).suggestion).toMatchObject({ load: group(1), reserve: group(2, { medium: 1, heavy: 1 }) })
    const guarded = setGround(stock, 'helion', 1)
    expect(order(guarded).suggestion.load).toEqual(group(1, { medium: 1, heavy: 0 }))
    expect(loadAdvice(setOrbit(stock, 'helion', 'imperium', 1, 1), 'karth', 'helion').kind).toBe('ready')
  })

  it('verwirft eine veraltete oder verfälschte Prognose ohne Teilauftrag', () => {
    const check = order(preview)
    const changed = setGround(preview, 'karth', 2)
    expect(confirmLoad(changed, check)).toMatchObject({ ok: false, state: changed })
    expect(confirmLoad(preview, { ...check, suggestion: { ...check.suggestion, cost: 0 } })).toMatchObject({ ok: false, state: preview })
    expect(confirmLoad(preview, { ...check, plan: { ...check.plan } }).ok).toBe(false)
  })

  it('sperrt bei gleichzeitigem Feindkontakt und aktualisiert erst bei relevanter Änderung', () => {
    const advice = previewLoad()
    const first = advice(preview, 'karth', 'helion')
    expect(advice({ ...preview, speed: 2 }, 'karth', 'helion')).toBe(first)
    const enemy = { id: 2, from: 'varkos', to: 'helion', faction: 'chaos', ships: 1, troops: 0,
      durationMs: 12000, remainingMs: 7001 } as const
    expect(advice({ ...preview, flights: [enemy] }, 'karth', 'helion')).toMatchObject({ kind: 'suggestion', enemyIncoming: true })
    expect(advice({ ...preview, flights: [{ ...enemy, remainingMs: 7000 }] }, 'karth', 'helion').kind).toBe('contact')
  })
})
