import { classIds } from '../archetypes'
import { planetIds, type Seat } from '../atlas'
import { artIds, type Campaign, type FactionPack } from './contract'
import { imperium } from './imperium'
import { chaos } from './chaos'
import { klans } from './klans'

// Seats are the two starting positions and storage keys used since v4.
// A pack's identity is independent of its position, artwork and human/AI role.
export const fronts = {
  imperium: { capital: 'asterion', base: 'karth', visitors: 'visitingShips', firstOrder: 'garrison' },
  chaos: { capital: 'varkos', base: 'moros', visitors: 'chaosVisitors', firstOrder: 'shipyard' },
} as const

const positive = (n: number) => Number.isSafeInteger(n) && n > 0
const present = (s: string) => !!s?.trim()
export function register<const T extends readonly FactionPack[]>(entries: T) {
  if (!entries.length) throw new Error('Keine Fraktionspakete registriert')
  const ids = new Set<string>()
  for (const p of entries) {
    const fail = (why: string): never => { throw new Error('Fraktionspaket ' + p.id + ' · ' + why) }
    if (!/^(imperium|chaos|pack-[a-z][a-z0-9-]*)$/.test(p.id) || ids.has(p.id)) fail('Ungültige oder doppelte Kennung')
    ids.add(p.id)
    if (!artIds.includes(p.art)) fail('Unbekannter Bildsatz')
    if (![p.identity.name, p.identity.short, p.article, p.control, p.noFleet,
      p.codex.title, p.codex.story, p.forts?.orbit, p.forts?.ground].every(present)) fail('Fehlender Text')
    if (p.alternate && (p.alternate.rival === p.rival || p.alternate.seat === p.seat)) {
      fail('Doppelte Kampagne')
    }
    for (const id of classIds) {
      const unit = p.units[id]
      if (!unit || !positive(unit.cost) || !positive(unit.ticks) || unit.ticks < 2
        || ![unit.name, unit.weapon, p.stories[id]].every(present)) fail('Unvollständige Einheit ' + id)
    }
    for (const chapter of p.alternate ? [p, p.alternate] : [p]) {
      const rival = entries.find(other => other.id === chapter.rival)
      if (!rival || rival.id === p.id || !Object.hasOwn(fronts, chapter.seat) || rival.seat === chapter.seat
        || rival.alternate?.rival === p.id) throw new Error('Kein eindeutiger Gegner für ' + p.id)
      if (!/^#[a-f0-9]{6}$/i.test(p.identity.color) || !/^M[\dMLHVQZCAT. ,+-]+$/i.test(p.emblem)
        || p.emblem === rival.emblem || p.identity.color.toLowerCase() === rival.identity.color.toLowerCase()
        || p.identity.short === rival.identity.short) fail('Fraktionen müssen unterscheidbar sein')
      if (![chapter.banner, chapter.briefing, chapter.citadel, chapter.codex.rule, chapter.codex.rivalRule]
        .every(present)) fail('Fehlender Kampagnentext')
      for (const id of planetIds) {
        const site = chapter.sites[id]
        if (id === fronts[rival.seat].capital) {
          if (site !== null) fail('Keine Doktrin am Kampagnenziel')
        } else if (!site || !positive(site.tithe) || !positive(site.reduction) || !present(site.name)
          || !site.products.length || new Set(site.products).size !== site.products.length
          || site.products.some(key => key !== 'shipyard' && key !== 'garrison' && !classIds.includes(key))) {
          fail('Ungültige Doktrin auf ' + id)
        }
      }
    }
  }
  type Id = T[number]['id']
  return Object.freeze(Object.fromEntries(entries.map(p => [p.id, p]))) as
    Readonly<Record<Id, FactionPack & { readonly id: Id, readonly rival: Id }>>
}

// Add a new local pack here. The chooser, codex, validators and art tables use this same list.
export const packs = register([imperium, chaos, klans])
export type Army = keyof typeof packs
export const armyIds = Object.keys(packs) as Army[]
export const isArmy = (key: unknown): key is Army => typeof key === 'string' && Object.hasOwn(packs, key)
export function byArmy<T>(make: (id: Army) => T): Record<Army, T> {
  return Object.fromEntries(armyIds.map(id => [id, make(id)])) as Record<Army, T>
}

export const defaultPlayer: Army = imperium.id
export type Session = { readonly player?: Army, readonly rival?: Army }
export const playerOf = (state: Session): Army => state.player ?? defaultPlayer
export const rivalOf = (state: Session): Army => state.rival ?? packs[playerOf(state)].rival
export const activeArmies = (state: Session) => [playerOf(state), rivalOf(state)] as const
export const opposing = (state: Session, side: Army) => side === playerOf(state) ? rivalOf(state) : playerOf(state)

// Each declared campaign is playable in either direction. A pack may offer a
// second starting position without allocating a new faction ID or save slot.
function offers(side: Army, other: Army) {
  return packs[side].rival === other || packs[side].alternate?.rival === other
}
export function canPair(player: Army, rival: Army) {
  return player !== rival && (offers(player, rival) || offers(rival, player))
}
export function campaignFor(side: Army, state: Session): Campaign {
  const pack = packs[side]
  return pack.alternate?.rival === opposing(state, side) ? pack.alternate : pack
}
export const seatOf = (side: Army, state: Session): Seat => campaignFor(side, state).seat
export const frontOf = (side: Army, state: Session) => fronts[seatOf(side, state)]
export const capitalOf = (state: Session) => frontOf(playerOf(state), state).capital
export const objectiveOf = (state: Session) => frontOf(rivalOf(state), state).capital
