import { emptyRosters, initialState, type BuildInfo } from '../sim/state'
import { isVersion2, isVersion3, record, version, type SaveFile } from './schema'

const original = ['asterion', 'helion', 'varkos', 'nivis']
const known = (id: unknown) => typeof id === 'string' && original.includes(id)
const oldMap = (value: unknown): value is Record<string, unknown> => record(value) && Object.keys(value).length === original.length
  && original.every(id => Object.hasOwn(value, id))

// Extend only exact four-world maps. Missing fields or references to a world
// that did not exist in v0.6 must not become valid by filling in defaults.
function expandSector(file: Record<string, unknown>, build: BuildInfo): unknown {
  const old = file.state
  if (!record(old) || Object.hasOwn(old, 'log') || !known(old.selected)) return null
  const { production, owners, visitingShips, chaosVisitors, cargo, plan, flights, battle, pendingBattles } = old
  if (!oldMap(production) || !oldMap(owners) || !oldMap(visitingShips) || !oldMap(chaosVisitors)
    || !record(cargo) || Object.keys(cargo).length !== 2 || !oldMap(cargo.imperium) || !oldMap(cargo.chaos)) return null
  if (plan !== null && (!record(plan) || !known(plan.from) || (plan.to !== null && !known(plan.to)))) return null
  if (!Array.isArray(flights) || !flights.every(f => record(f) && known(f.from) && known(f.to))) return null
  if (battle !== null && (!record(battle) || !known(battle.planet))) return null
  if (!Array.isArray(pendingBattles) || !pendingBattles.every(b => record(b) && known(b.planet))) return null

  const start = initialState(build)
  return {
    ...file, version: 2, state: {
      ...old, log: [],
      production: { ...start.production, ...production },
      owners: { ...start.owners, ...owners },
      visitingShips: { ...start.visitingShips, ...visitingShips },
      chaosVisitors: { ...start.chaosVisitors, ...chaosVisitors },
      cargo: {
        imperium: { ...start.cargo.imperium, ...cargo.imperium },
        chaos: { ...start.cargo.chaos, ...cargo.chaos },
      },
    },
  }
}

// Freeze the old all-or-none choice at the saved ground strength, before time resumes.
export function migrate(file: Record<string, unknown>, build: BuildInfo): SaveFile | null {
  const previous = file.version === 1 ? expandSector(file, build) : file
  if (!isVersion2(previous) && !isVersion3(previous)) return null
  const { state, format } = previous
  const newIds = ['cruiser', 'battleship', 'elite', 'walker', 'industry', 'tithe']
  if (state.log.some(e => newIds.includes(e.kind)) || Object.values(state.production)
    .some(site => site.queue.some(job => newIds.includes(job.product)))) return null
  let plan = state.plan
  if (plan && 'loadCargo' in plan) {
    const { loadCargo, ...route } = plan
    const troopsToLoad = loadCargo ? state.production[route.from].units.troop : 0
    if (loadCargo && !troopsToLoad) return null
    plan = { ...route, troopsToLoad }
  }
  return { format, version, state: { ...state, plan, rosters: emptyRosters(), chaosOrders: 0 } }
}
