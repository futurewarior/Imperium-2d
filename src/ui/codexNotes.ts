import { frontOf, packs } from '../data/addons/registry'
import { galeSites, phaseLength, phenomena, pressureSites, warningLead } from '../data/anomalies'
import { planetIds, worlds } from '../data/atlas'
import type { Industry } from '../data/charters'
import type { CodexEntry } from '../data/codex'
import { numerals, startingTiers } from '../data/defenses'
import { products } from '../data/production'
import { scenarios } from '../data/scenarios'
import { valueOfWreck } from '../sim/salvage'
import { el } from './folio'

function note(label: string, ...lines: string[]) {
  const block = el('section', 'codex-note')
  block.append(el('h4', 'kicker', label), ...lines.map(text => el('p', '', text)))
  return block
}

function doctrine(site: Industry) {
  const targets = site.products.map(id => products[id].name).join(' und ')
  return site.name + ' verkürzt die Bauzeit für ' + targets + ' um ' + site.reduction
    + ' Ticks. Alternativ bringt der Zehnt +' + site.tithe + ' Requisition pro Tag.'
}

function clanFront(rival: 'imperium' | 'chaos') {
  const { capital, base } = frontOf('pack-klans', { player: 'pack-klans', rival })
  return worlds[capital].name + ' und ' + worlds[base].name
}

// Authoritative play information is separate from the quoted in-world accounts.
export function gameNote(entry: CodexEntry): HTMLElement | undefined {
  const { subject, id } = entry
  if (subject?.kind === 'Grenzraum') {
    return subject.motif === 'ferrum'
      ? note('Grenzraum', 'Ferrum-IX liegt außerhalb der ' + planetIds.length + ' spielbaren Welten. Die Ruinen sind nur im Archiv verzeichnet.')
      : note('Grenzraum', 'Dieser Bericht gehört zur Geschichte von Vespera. Die Gruppe ist keine spielbare Fraktion.')
  }
  if (subject?.kind === 'Szenario') {
    const mission = scenarios[subject.scenario]
    return note('Siegbedingung im Spiel', mission.objective)
  }
  if (subject?.kind === 'Anomalie') {
    const kind = subject.phenomenon
    const event = phenomena[kind]
    const sites = kind === 'gale' ? galeSites : pressureSites
    const rule = kind === 'drift'
      ? 'Pro Feld erhalten die Nietklans ' + valueOfWreck('pack-klans') + ' Requisition, Imperium und Chaos je '
        + valueOfWreck('imperium') + '. Bergung zählt nicht zum Tageseinkommen.'
      : sites.map(site => worlds[site].name).join(' · ') + ' – ' + warningLead + ' Ticks Vorwarnzeit, '
        + phaseLength + ' Ticks Dauer. Bereits laufende Aufträge und Flüge behalten ihre Dauer.'
    return note('Im Spiel · ' + event.name, event.effect, rule)
  }
  const klans = packs['pack-klans'].sites
  const imperial = packs.imperium.sites
  if (id === 'KODEX-05') return note('Startwelten im Spiel',
    'Gegen Chaos beginnen auch die Nietklans auf ' + clanFront('chaos') + '.')
  if (id === 'KODEX-08' || id === 'KODEX-35' || id === 'KODEX-53') {
    const relay = imperial.nivis!
    return note('Nivis im Spiel',
      'Nivis startet neutral. Gegen das Imperium beginnen die Nietklans auf ' + clanFront('imperium') + '.',
      doctrine(klans.nivis!),
      relay.name + ' (Imperium) und ' + packs.chaos.sites.nivis!.name + ' (Chaos) beschleunigen dagegen '
        + relay.products.map(key => products[key].name).join(' und ') + '.')
  }
  if (id === 'KODEX-32') return note('Imperium · Asterion', doctrine(imperial.asterion!))
  if (id === 'KODEX-36') return note('Nietklans · Silex', doctrine(klans.silex!))
  if (id === 'KODEX-38') {
    const [orbit, ground] = startingTiers.varkos
    return note('Varkos im Spiel', 'Varkos beginnt mit einer Orbitalanlage der Stufe ' + numerals[orbit]
      + ' und einem Bunker der Stufe ' + numerals[ground] + '. Erst eine erfolgreiche Landung überträgt den Bodenbesitz.')
  }
  if (id === 'KODEX-42') return note('Im Spiel', 'In einer Partie stehen sich zwei Gegner gegenüber. Es gibt keine Bündnisbefehle.')
  if (id === 'KODEX-51') return note('Imperium · Helion', doctrine(imperial.helion!))
  return undefined
}
