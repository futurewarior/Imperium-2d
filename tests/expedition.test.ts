import { expect, it } from 'vitest'
import { modes, scenarios } from '../src/data/scenarios'
import { activeArmies, armyIds, canPair } from '../src/data/addons/registry'
import { initialState, startGame } from '../src/sim/state'
import { finalBlocker, held, track } from '../src/sim/objectives'
import { act, play, wait } from './scenario'
import { setOrbit } from '../src/sim/orbit'
import { outcome } from '../src/sim/campaign'
import { forecast, weather } from '../src/sim/events'
import { dispatch } from '../src/sim/commands'
import { shadow } from '../src/sim/intel'
import { travelTime } from '../src/ui/travel'
import { recoverBlocker, settleFields } from '../src/sim/salvage'
import { jobDuration, quote } from '../src/sim/charters'
import { chooseAction } from '../src/sim/ai'

const build = { version: '2.8.0', commit: 'lokal' }
it('18 Starts, freie Duelle behalten v2.7 ohne Wetter', () => {
  let total = 0
  for (const storms of [false, true]) {
    for (const player of armyIds) for (const rival of armyIds) if (canPair(player, rival)) {
      const match = startGame(build, 'free', storms, player, rival)
      expect(activeArmies(match)).toEqual([player, rival])
      if (!storms) expect(match).toEqual(initialState(build, player, rival))
      total++
    }
    for (const id of modes) if (id !== 'free') {
      const match = startGame(build, id, storms)
      expect(activeArmies(match)).toEqual([scenarios[id].player, scenarios[id].rival])
      expect(match).toMatchObject({ paused: true, requisition: 100, expedition: { mode: id, storms } })
      expect(match.defenses?.sites.varkos.orbit?.hp).toBe(26)
      total++
    }
  }
  expect(total).toBe(18)
})


it('Versorgung pro Korridor, Unterbrechung und Zange', () => {
  const s = startGame(build, 'heart', false)
  const at = track({ ...s, owners: { ...s.owners, helion: 'imperium' } })
  expect(finalBlocker(act(at, play, wait(9999)))).toBeTruthy()
  const done = act(at, play, wait(10000))
  expect(finalBlocker(done)).toBeNull()
  expect(held(track(setOrbit(done, 'helion', 'chaos', 1, 0)), 'helion')).toBe(0)
  const fire = startGame(build, 'fire', false)
  expect(finalBlocker(fire)).toBeTruthy()
  expect(finalBlocker({ ...fire, owners: { ...fire.owners, karth: 'chaos' } })).toBeNull()
  expect(finalBlocker({ ...fire, owners: { ...fire.owners, helion: 'chaos', silex: 'chaos' } })).toBeNull()
})
it('Zehnt und Werften, 20 vollständige Ticks, exakter Wirtschaftssieg', () => {
  const s = startGame(build, 'salvage', false)
  const yard = s.production.karth
  const a = act({ ...s, owners: { ...s.owners, helion: 'pack-klans', nivis: 'pack-klans', silex: 'pack-klans' },
    production: { ...s.production, helion: yard, nivis: yard } },
    { type: 'charter', planet: 'nivis', choice: 'tithe', id: 1 },
    { type: 'charter', planet: 'silex', choice: 'tithe', id: 2 })
  expect(finalBlocker(a)).toBeNull()
  expect(outcome(act(a, play, wait(19999)))).toBeNull()
  const end = act(a, play, wait(90000))
  expect(outcome(end)).toBe('victory')
  expect(end.ticks).toBe(20)
  expect(end.paused).toBe(true)
})

it('Ankündigung, halboffene Zeitfenster, Rotation und ausgeschaltete Ereignisse', () => {
  const s = startGame(build, 'heart')
  expect(forecast({ ...s, ticks: 20 })).toMatchObject({ start: 30, end: 50, kind: 'gale' })
  expect(weather(s, 29)).toBeNull()
  expect([30, 49, 50, 70, 90, 110, 150, 230].map(n => weather(s, n)?.planet))
    .toEqual(['helion', 'helion', 'helion', 'moros', 'silex', 'nivis', 'nivis', 'silex'])
  expect(weather(s, 50)?.kind).toBe('drift')
  expect(weather(startGame(build, 'free'), 30)).toBeNull()
})

it('Zeitüberschuss verfällt bei der Warnung, Bestätigung und Aufträge lassen die Uhr stehen', () => {
  const s = startGame(build, 'fire')
  const warn = act(s, play, wait(125000))
  expect(warn.ticks).toBe(20)
  expect(warn.expedition?.warning).toBe(30)
  expect(dispatch(warn, play).ok).toBe(false)
  const ack = { type: 'acknowledge', start: 30 } as const
  const ordered = act(warn, ack, { type: 'order', id: 1, product: 'shipyard', planet: 'moros' }, wait(50000))
  expect(ordered.requisition).toBe(80)
  expect(ordered.production.moros.queue[0]?.elapsedTicks).toBe(0)
  expect(dispatch(ordered, ack).ok).toBe(false)
  const slow = act(ordered, play, wait(40000))
  expect(slow.expedition?.warning).toBe(70)
  const fast = act(ordered, { type: 'speed', speed: 2 }, play, ...Array(20).fill(wait(1000)))
  expect(fast).toEqual({ ...slow, speed: 2 })
})

it('Flugzeit bei Abflug, Funkschatten auf beiden Seiten, keine rückwirkende Verzögerung', () => {
  const s = startGame(build, 'free', true)
  const before = act(s, play, wait(20000), { type: 'acknowledge', start: 30 }, play, wait(9900),
    { type: 'beginMove' }, { type: 'previewMove', to: 'helion' }, { type: 'sendFleet' })
  const now = act(before, wait(100))
  expect(shadow(now, 'helion', 'chaos')).toBe(true)
  expect(travelTime('helion', 'asterion', 2, now).time).toBe('4,5 s')
  const after = act(now, { type: 'select', id: 'karth' }, { type: 'beginMove' },
    { type: 'previewMove', to: 'helion' }, { type: 'sendFleet' })
  expect(after.flights.map(f => f.durationMs)).toEqual([8000, 8000])
  expect(shadow(act(after, wait(7900)), 'helion')).toBe(false)
})

it.each(['imperium', 'pack-klans'] as const)('Bergung %s, nur einmal, auch zwischen Ticks', side => {
  const s = startGame(build, 'free', true, side)
  const field = settleFields(setOrbit({ ...s, ticks: 50 }, 'helion', side, 1, 0), 49)
  const claim = { type: 'recover', id: 'd50' } as const
  const active = act(field, play, wait(275), claim)
  expect(dispatch(active, claim).ok).toBe(false)
  const pending = act(active, wait(2999))
  expect(pending.requisition).toBe(100)
  const done = act(pending, wait(1))
  expect(done.requisition).toBe(side === 'imperium' ? 106 : 109)
  expect(dispatch(done, claim).ok).toBe(false)
  expect(recoverBlocker(done, field.expedition!.fields[0]!)).toContain('40 Ticks')
  const gone = act(active, { type: 'select', id: 'helion' }, { type: 'beginMove' },
    { type: 'previewMove', to: 'karth' }, { type: 'sendFleet' }, wait(5000))
  expect(gone.requisition).toBe(100)
  expect(gone.expedition!.fields[0]?.claim).toBeNull()
})

it('Druckspitzen sind örtlich, nur neue Aufträge und keine rückwirkenden Änderungen', () => {
  const s = { ...startGame(build, 'fire'), ticks: 70 }
  expect(quote(s, 'chaos', 'fixOrbit2', 'moros')).toBe(6)
  expect(quote(s, 'chaos', 'orbit2', 'moros')).toBe(12)
  expect(quote(s, 'chaos', 'walker', 'varkos')).toBe(11)
  const job = act(s, { type: 'order', id: 1, product: 'walker', planet: 'moros' }).production.moros.queue[0]!
  expect(jobDuration({ ...s, ticks: 90 }, 'chaos', job)).toBe(13)
  expect(quote({ ...s, ticks: 90 }, 'chaos', 'walker', 'moros')).toBe(11)
})

it('Flankenziel ab Tick 30, keine blinde Offensive im Funkschatten, Bergung per Dispatcher', () => {
  const s = { ...startGame(build, 'salvage', false), ticks: 30 }
  expect(chooseAction(s)).toMatchObject({ type: 'sendFleet', plan: { from: 'karth', to: 'helion' } })
  expect(chooseAction({ ...startGame(build, 'salvage'), ticks: 30 })?.type).toBe('order')
  const field = settleFields(setOrbit({ ...startGame(build, 'free', true), ticks: 50 }, 'helion', 'chaos', 1, 0), 49)
  expect(chooseAction(field)).toEqual({ type: 'recover', id: 'd50' })
})
