import { describe, expect, it } from 'vitest'
import { home, target, type PlanetId } from '../src/data/sector'
import { battleOutcome, landingBlocker, type Battle } from '../src/sim/combat'
import { dailyIncome, dispatch, type Command } from '../src/sim/commands'
import { cargoAt, knownEnemies, plannedTroops, shipsAt, type Flight, type Side } from '../src/sim/movement'
import { controlBlocker, orderBlocker } from '../src/sim/production'
import { initialState, type GameState } from '../src/sim/state'
import { landingBalance } from '../src/sim/support'
import { reportDetails, transportLoss } from '../src/ui/report'
import { favoredSide, landingSites, routeAdvice } from '../src/ui/tactics'

const start = () => initialState({ version: '0.5.0', commit: 'a77e1f2' })
const begin = { type: 'beginMove' } as const
const send = { type: 'sendFleet' } as const
const load = { type: 'setCargo', count: 1 } as const
const run = { type: 'pause', paused: false } as const
const preview = (to: PlanetId) => ({ type: 'previewMove', to } as const)
const select = (id: PlanetId) => ({ type: 'select', id } as const)
const wait = (elapsedMs: number) => ({ type: 'advance', elapsedMs } as const)
const land = (planet: PlanetId) => ({ type: 'land', planet } as const)
const resolve = (id: number) => ({ type: 'resolveBattle', id } as const)
const close = (id: number) => ({ type: 'closeBattle', id } as const)
const order = (id: number, product: 'shipyard' | 'ship' | 'garrison' | 'troop') =>
  ({ type: 'order', id, product, planet: home } as const)

function apply(state: GameState, ...commands: Command[]): GameState {
  return commands.reduce((previous, command) => {
    const result = dispatch(previous, command)
    if (!result.ok) throw new Error(result.reason)
    return result.state
  }, state)
}

function blocked(state: GameState, ...commands: Command[]): void {
  const snapshot = structuredClone(state)
  for (const command of commands) {
    const result = dispatch(state, command)
    if (result.ok) throw new Error('Befehl unerwartet angenommen: ' + command.type)
    expect(result.reason).toMatch(/\S/)
    expect(result.state).toBe(state)
  }
  expect(state).toEqual(snapshot)
}

function flight(id: number, faction: Side, from: PlanetId, to: PlanetId, ships: number, troops: number): Flight {
  return { id, faction, from, to, ships, troops, remainingMs: 200, durationMs: 8000 }
}

describe('Taktische Vorschau', () => {
  it('wertet Gleichstand nur im Orbit als Angriffsvorteil und ändert kein Gefecht', () => {
    for (const kind of ['ground', 'orbit'] as const) {
      for (const [attack, defense] of [[1, 0], [1, 1], [1, 3], [3, 1], [3, 3]] as const) {
        const battle: Battle = Object.freeze({ id: 1, planet: target, kind, attack, defense,
          attacker: 'imperium', defender: 'chaos', report: null })
        const expected = (kind === 'orbit' ? attack >= defense : attack > defense) ? 'imperium' : 'chaos'
        expect(favoredSide(battle)).toBe(expected)
        expect(battleOutcome(battle).winner).toBe(expected)
      }
    }
  })

  it('zählt nur vorhandene Trupps und geplante Fracht, keine noch reisenden Verstärkungen', () => {
    const sent = apply(start(), begin, preview('helion'), load, send, select('karth'), begin, preview('helion'), load, send)
    expect(landingSites(sent)).toEqual([])
    const one = apply(sent, run, wait(7000))
    expect(landingSites(one)).toEqual(['helion'])
    expect(landingBalance(one, 'helion').aboard).toBe(1)
    const plan = apply(one, select('helion'), begin, preview(target))
    const snapshot = structuredClone(plan)
    expect(routeAdvice(plan)).toEqual({ orbit: 'Orbit 1:1', risk: true, text: 'Boden 1:1 · 1 Trupp fehlt' })
    expect(landingSites(plan)).toEqual([])
    expect(plan).toEqual(snapshot)
    const reinforced = apply(plan, wait(1000))
    expect(routeAdvice(reinforced)).toEqual({ orbit: 'Orbit 1:1', risk: false, text: 'Boden 2:1 · Vorteil' })
    const canceled = apply(reinforced, { type: 'cancelMove' })
    expect(landingSites(canceled)).toEqual(['helion'])
    expect(landingSites(apply(canceled, land('helion')))).toEqual([])
    expect(routeAdvice(canceled)).toBeNull()
  })

  it('warnt zuerst bei Unterlegenheit im Orbit und berücksichtigt eigene Trupps im Zielorbit', () => {
    const plan = apply(start(), begin, preview('helion'))
    const enemy = { ...plan, chaosVisitors: { ...plan.chaosVisitors, helion: 3 } }
    expect(routeAdvice(enemy)).toMatchObject({ risk: true, text: 'Orbit 1:3 · 2 Schiffe fehlen' })
    const ready = apply(start(), select('karth'), begin, preview('helion'), load, send, run, wait(7000),
      select(home), begin, preview('helion'))
    expect(plannedTroops(ready)).toBe(0)
    expect(routeAdvice(ready)).toMatchObject({ risk: false, text: 'Nach Ankunft Landung starten' })
  })
})

describe('Transport und getrennte Landung', () => {
  it('schifft nur bei Bestätigung ein und nimmt die Fracht über neutrale Zwischenstopps mit', () => {
    const planning = apply(start(), begin)
    blocked(planning, load)
    const previewed = apply(planning, preview('helion'))
    expect(plannedTroops(previewed)).toBe(0)
    blocked(previewed, { type: 'setCargo', count: true } as unknown as Command)
    const loaded = apply(previewed, load)
    expect(plannedTroops(loaded)).toBe(1)
    expect(apply(loaded, { type: 'setCargo', count: 0 })).toEqual(previewed)
    expect(apply(loaded, { type: 'changeDestination' })).toEqual(planning)
    expect(apply(loaded, { type: 'cancelMove' })).toEqual(start())
    const sent = apply(loaded, send)
    expect(sent.production[home].units.troop).toBe(0)
    expect(sent.flights[0]).toMatchObject({ faction: 'imperium', troops: 1 })
    const hop = apply(sent, run, wait(8000), select('helion'), begin, preview('nivis'))
    expect(hop.production.helion.units.troop).toBe(0)
    expect(cargoAt(hop, 'helion')).toBe(1)
    expect(plannedTroops(hop)).toBe(1)
    blocked(hop, load, land('helion'))
    const onward = apply(hop, send, wait(6000), select('nivis'), begin, preview(home))
    expect(cargoAt(onward, 'helion')).toBe(0)
    expect(cargoAt(onward, 'nivis')).toBe(1)
    const returned = apply(onward, send, wait(10000))
    expect(returned.production[home].units).toEqual({ ship: 1, troop: 1 })
    expect(cargoAt(returned, home)).toBe(0)
  })

  it('übernimmt eine neutrale Welt erst nach erfolgreicher Landung und ändert kein Tageseinkommen', () => {
    const empty = apply(start(), begin, preview('nivis'), send, run, wait(10000))
    expect(landingBlocker(empty, 'nivis')).toContain('Keine Bodentruppen')
    blocked(empty, land('nivis'), land(home), land('constructor' as PlanetId), land(target))
    const orbit = apply(start(), begin, preview('nivis'), load, send, run, wait(10000))
    expect(orbit.battle).toBeNull()
    expect(orbit.owners.nivis).toBe('neutral')
    const landing = apply(orbit, land('nivis'))
    expect(landing).toMatchObject({ selected: 'nivis', paused: true, battle: {
      kind: 'ground', attacker: 'imperium', defender: 'neutral', attack: 1, defense: 0,
    } })
    expect(landing.owners.nivis).toBe('neutral')
    const captured = apply(landing, resolve(1), close(1))
    expect(captured.owners.nivis).toBe('imperium')
    expect(captured.production.nivis.units).toEqual({ ship: 1, troop: 1 })
    expect(captured.visitingShips.nivis).toBe(0)
    expect(cargoAt(captured, 'nivis')).toBe(0)
    expect(controlBlocker(captured, 'nivis')).toBeNull()
    expect(orderBlocker(captured, 'nivis', 'shipyard')).toBeNull()
    expect(dailyIncome(captured)).toBe(10)
    blocked(captured, land('nivis'))
  })

  it('beendet Gleichstand im Orbit zugunsten des Angreifers und am Boden zugunsten der Verteidiger', () => {
    const orbit = apply(start(), begin, preview('helion'), load, send, run, wait(8000),
      select('helion'), begin, preview(target), send, wait(100000))
    expect(orbit.ticks).toBe(20)
    expect(orbit.battle).toMatchObject({ kind: 'orbit', attack: 1, defense: 1 })
    blocked(orbit, land(target), close(1), resolve(2), run, select(home), begin, order(1, 'garrison'))
    const report = apply(orbit, resolve(1))
    expect(report.battle?.report).toEqual({
      winner: 'imperium', survivors: 1, attackerLosses: 0, defenderLosses: 1, cargoLost: 0,
    })
    expect(apply(report, wait(100000))).toBe(report)
    expect(report.owners[target]).toBe('chaos')
    expect(cargoAt(report, target)).toBe(1)
    blocked(report, resolve(1), close(2), land(target), run, { type: 'debit', id: 1 })
    const ready = apply(report, close(1))
    expect(ready.paused).toBe(true)
    blocked(ready, close(1), resolve(1))
    const failed = apply(ready, land(target), resolve(2))
    expect(failed.battle?.report?.winner).toBe('chaos')
    expect(failed.owners[target]).toBe('chaos')
    expect(shipsAt(failed, target)).toBe(1)
    expect(cargoAt(failed, target)).toBe(0)
    expect(knownEnemies(failed, target)).toEqual({ ship: 0, troop: 1 })
    blocked(apply(failed, close(2)), land(target))
  })

  it('übernimmt mit überlegener Bodentruppe nur die Überlebenden und behält die Garnison', () => {
    const state = apply(start(), order(1, 'garrison'), run, wait(6000), order(2, 'troop'), wait(4000),
      begin, preview('nivis'), { type: 'setCargo', count: 2 }, send, wait(10000), select('nivis'), begin, preview(target), send,
      wait(8000), resolve(1), close(1), land(target), resolve(2))
    expect(state.battle?.report).toMatchObject({ winner: 'imperium', survivors: 1, attackerLosses: 1, defenderLosses: 1 })
    expect(state.owners[target]).toBe('imperium')
    expect(state.production[target]).toEqual({ buildings: ['garrison'], units: { ship: 1, troop: 1 }, queue: [] })
    expect(knownEnemies(state, target)).toEqual({ ship: 0, troop: 0 })
    const won = apply(state, close(2))
    blocked(won, run)
    expect(apply(won, wait(1000000))).toBe(won)
  })
})

describe('Gefechtsbericht aus dem gespeicherten Ergebnis', () => {
  it('trennt Trupps an Bord vom Boden und wechselt die Garnison erst nach der Eroberung', () => {
    const contact = apply(start(), order(1, 'garrison'), run, wait(6000), order(2, 'troop'), wait(4000),
      begin, preview('helion'), { type: 'setCargo', count: 2 }, send, wait(8000), select('helion'),
      begin, preview(target), send, wait(12000))
    expect(reportDetails(contact)).toBeNull()
    const orbit = apply(contact, resolve(1))
    expect(reportDetails(orbit)).toEqual({
      attack: { won: true, losses: 0, survivors: 1 }, defense: { won: false, losses: 1, survivors: 0 },
      aboard: 2, stationed: 1, garrison: { from: 'chaos', to: 'chaos' },
    })
    const captured = apply(orbit, close(1), land(target), resolve(2))
    const snapshot = structuredClone(captured)
    expect(reportDetails(captured)).toEqual({
      attack: { won: true, losses: 1, survivors: 1 }, defense: { won: false, losses: 1, survivors: 0 },
      aboard: 0, stationed: 1, garrison: { from: 'chaos', to: 'imperium' },
    })
    expect(reportDetails(captured)).toEqual(reportDetails(snapshot))
    expect(captured).toEqual(snapshot)
  })

  it('zeigt bei Abwehr die Überlebenden der Verteidigung und erfindet keine Garnison auf neutralen Welten', () => {
    const viaHelion = apply(start(), begin, preview('helion'), load, send, run, wait(8000))
    expect(reportDetails(apply(viaHelion, land('helion'), resolve(1)))).toMatchObject({
      aboard: 0, stationed: 1, garrison: null,
    })
    const failed = apply(viaHelion, select('helion'), begin, preview(target), send, wait(12000),
      resolve(1), close(1), land(target), resolve(2))
    expect(reportDetails(failed)).toEqual({
      attack: { won: false, losses: 1, survivors: 0 }, defense: { won: true, losses: 0, survivors: 1 },
      aboard: 0, stationed: 1, garrison: { from: 'chaos', to: 'chaos' },
    })
  })

  it('zeigt die Übernahme einer leeren Garnison durch das Chaos auch bei einer Niederlage', () => {
    const orbit = apply(start(), order(1, 'garrison'), begin, preview('helion'), load, send, run, wait(100000), resolve(1))
    expect(reportDetails(orbit)).toMatchObject({ aboard: 1, stationed: 0, garrison: { from: 'imperium', to: 'imperium' } })
    const fallen = apply(orbit, close(1), run, wait(10000), resolve(2))
    expect(reportDetails(fallen)).toMatchObject({ aboard: 0, stationed: 1, garrison: { from: 'imperium', to: 'chaos' } })
  })
})

describe('Ereigniszeit und Chaos-KI', () => {
  it('akzeptiert weder einen fremden Flugplan noch die Chaos-Rolle aus einem Spielerbefehl', () => {
    const forgedFlight = { ...send, side: 'chaos', plan: { from: target, to: 'nivis', ships: 1, troopsToLoad: 1 } }
    blocked(start(), forgedFlight)
    const orbit = apply(start(), run, wait(100000), resolve(1), close(1))
    const forgedLanding = { ...land(home), side: 'chaos' }
    blocked(orbit, forgedLanding)
    expect(apply(orbit, run, wait(10000)).battle?.attacker).toBe('chaos')
  })

  it('entscheidet bei Tick 80 und 90 unabhängig vom Spielerplan und pausiert genau bei Tick 100', () => {
    const planning = apply(start(), run, begin, preview('helion'), load)
    const before = apply(planning, wait(79999))
    expect(before.flights).toHaveLength(0)
    const invasion = apply(before, wait(1))
    expect(invasion.flights[0]).toMatchObject({ from: target, to: 'nivis', ships: 1, troops: 1, faction: 'chaos' })
    expect(invasion.production[target].units).toEqual({ ship: 0, troop: 0 })
    expect(invasion.plan).toEqual(planning.plan)
    const next = apply(invasion, wait(10000))
    expect(next.flights[0]).toMatchObject({ from: 'nivis', to: home, troops: 1, faction: 'chaos' })
    expect(next.plan).toEqual(planning.plan)
    const contact = apply(next, wait(10000))
    expect(contact).toEqual(apply(planning, wait(Number.MAX_SAFE_INTEGER)))
    expect(contact).toMatchObject({
      ticks: 100, remainderMs: 0, selected: home, plan: null, paused: true, requisition: 200,
      battle: { kind: 'orbit', attacker: 'chaos', attack: 1, defense: 1 },
    })
    const orbit = apply(contact, resolve(1), close(1))
    expect(cargoAt(orbit, home, 'chaos')).toBe(1)
    const landing = apply(orbit, run, wait(400000))
    expect(landing).toMatchObject({ ticks: 110, battle: { kind: 'ground', attacker: 'chaos' } })
    const defended = apply(landing, resolve(2), close(2), run, wait(1000000))
    expect(defended.owners[home]).toBe('imperium')
    expect(defended.battle).toBeNull()
    expect(cargoAt(defended, home, 'chaos')).toBe(0)
  })

  it('stellt die KI über Nivis und beendet bei Verlust der Angreifer weitere Entscheidungen', () => {
    const intercepted = apply(start(), order(1, 'shipyard'), run, wait(8000), order(2, 'ship'), wait(6000),
      begin, preview('nivis'), send, wait(100000))
    expect(intercepted).toMatchObject({
      ticks: 88, selected: 'nivis', battle: { attacker: 'chaos', attack: 1, defense: 2 },
    })
    const report = apply(intercepted, resolve(1))
    expect(report.battle?.report).toMatchObject({ winner: 'imperium', survivors: 1, cargoLost: 1 })
    expect(transportLoss(intercepted.battle!)).toBeNull()
    expect(transportLoss(report.battle!)).toEqual({ side: 'chaos', troops: 1 })
    const final = apply(report, close(1), run, wait(1000000000))
    expect(final.flights).toEqual([])
    expect(final.battle).toBeNull()
    expect(shipsAt(final, 'nivis')).toBe(1)
    expect(shipsAt(final, 'nivis', 'chaos')).toBe(0)
  })

  it('löst auch über leerem feindlichem Orbit ein Gefecht aus und stoppt Einkommen erst nach Bodenerfolg', () => {
    const contact = apply(start(), begin, preview('helion'), load, send, run, wait(200000))
    expect(contact.battle).toMatchObject({ kind: 'orbit', attack: 1, defense: 0 })
    const orbit = apply(contact, resolve(1), close(1), run, wait(9000), order(1, 'shipyard'))
    expect(dailyIncome(orbit)).toBe(10)
    const invasion = apply(orbit, wait(20000))
    expect(invasion.production[home].queue[0]?.elapsedTicks).toBe(1)
    const lost = apply(invasion, resolve(2), close(2))
    expect(lost.owners[home]).toBe('chaos')
    expect(lost.production[home].queue).toEqual([])
    expect(dailyIncome(lost)).toBe(0)
    blocked(lost, run)
    expect(apply(lost, wait(120000))).toBe(lost)
    blocked(lost, order(2, 'shipyard'))
  })

  it('löst beim Stapellauf gegen eine Blockade sofort einen Gegenangriff aus', () => {
    const contact = apply(start(), order(1, 'shipyard'), run, wait(100000))
    const counter = apply(contact, resolve(1), close(1), order(2, 'ship'), run, wait(100000))
    expect(counter).toMatchObject({ ticks: 106, battle: { attacker: 'imperium', attack: 1, defense: 1 } })
    const result = apply(counter, resolve(2), close(2), run, wait(60000))
    expect(result.battle).toBeNull()
    expect(result.production[home].units).toEqual({ ship: 1, troop: 1 })
  })
})

describe('Gleichzeitige Kontakte', () => {
  it('verarbeitet jeden Ort genau einmal und entlädt Rückkehrer erst nach gewonnenem Orbit', () => {
    const base = start()
    const state = {
      ...base, paused: false, lastFlightId: 3,
      flights: [
        flight(1, 'imperium', 'helion', home, 1, 3),
        flight(2, 'chaos', 'nivis', home, 1, 2),
        flight(3, 'imperium', 'helion', target, 1, 1),
      ],
    }
    const contact = apply(state, wait(90000))
    expect(contact).toEqual(apply(state, wait(199), wait(1)))
    expect(contact.remainderMs).toBe(200)
    expect(contact.battle?.planet).toBe(home)
    expect(contact.pendingBattles[0]?.planet).toBe(target)
    expect(contact.production[home].units.troop).toBe(1)
    expect(cargoAt(contact, home)).toBe(3)
    const first = apply(contact, resolve(1))
    expect(first.production[home].units.troop).toBe(4)
    expect(first.battle?.report?.cargoLost).toBe(2)
    const second = apply(first, close(1))
    expect(second.battle).toMatchObject({ planet: target, id: 2 })
    expect(second.paused).toBe(true)
    blocked(second, run, resolve(1))
    const done = apply(second, resolve(2), close(2))
    expect(done.pendingBattles).toEqual([])
    expect(done.battle).toBeNull()
    expect(done.paused).toBe(true)
  })

  it('verliert die mitgeführten Truppen bei einer gescheiterten Rückkehr durch die Blockade', () => {
    const contact = apply(start(), run, wait(100000), resolve(1), close(1))
    const defended = { ...contact, chaosVisitors: { ...contact.chaosVisitors, asterion: 3 },
      flights: [flight(3, 'imperium', 'helion', home, 1, 2)], lastFlightId: 3 }
    const report = apply(defended, run, wait(200), resolve(2))
    expect(report.battle?.report).toMatchObject({ winner: 'chaos', survivors: 2, cargoLost: 2 })
    expect(transportLoss(report.battle!)).toEqual({ side: 'imperium', troops: 2 })
    expect(report.production[home].units.troop).toBe(1)
    expect(cargoAt(report, home)).toBe(0)
  })
})
