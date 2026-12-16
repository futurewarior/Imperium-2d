import { classNames, unitStats } from '../data/classes'
import type { CodexEntry } from '../data/codex'
import { unitArt } from './arsenal'
import type { Browse } from './economy'
import { el, globe, link } from './folio'
import { factionTag } from './forces'
import { icon } from './icons'

export function codexBadge(entry: CodexEntry) {
  if (entry.army) return factionTag(entry.army)
  const tag = el('span', 'faction-tag neutral', 'Subsektor')
  tag.prepend(icon('target'))
  return tag
}

function illustration(entry: CodexEntry) {
  const art = el('div', 'codex-art')
  art.setAttribute('aria-hidden', 'true')
  if (entry.category === 'Einheit') {
    art.append(unitArt(entry.army, entry.unit))
  } else if (entry.category === 'Planet') {
    art.append(globe(entry.planet))
  } else if (entry.army) {
    art.append(icon(entry.army))
  } else {
    art.classList.add('codex-system')
    art.append(globe('asterion'), globe('helion'), globe('silex'))
  }
  return art
}

export function codexPage(entry: CodexEntry, browse: Browse) {
  const page = el('article', 'codex-page ' + (entry.army ?? 'neutral'))
  page.dataset.record = entry.id
  page.dataset.category = entry.category
  page.setAttribute('aria-labelledby', 'codex-title')

  const cover = el('div', 'codex-cover')
  const meta = el('div', 'codex-meta')
  meta.append(codexBadge(entry), el('span', '', entry.id))
  const heading = el('div', 'codex-heading')
  const title = el('h3', 'folio-title', entry.title)
  title.id = 'codex-title'
  const subject = entry.category === 'Einheit' ? 'Einheit · ' + classNames[entry.unit] : entry.category
  heading.append(el('span', 'kicker', subject), title, el('p', 'codex-subtitle', entry.subtitle))
  cover.append(meta, illustration(entry), heading)
  const text = el('div', 'codex-text')
  for (const paragraph of entry.paragraphs) text.append(el('p', '', paragraph))
  const citation = el('figure', 'codex-citation')
  citation.append(el('blockquote', '', entry.quote), el('figcaption', '', entry.source))
  page.append(cover, text, citation)

  if (entry.category === 'Einheit') {
    // All three armies are available here. Only show base values, independent of the current pair.
    const stats = unitStats(entry.army, entry.unit)
    const details = el('section', 'codex-facts')
    const facts = el('div', 'folio-brief')
    facts.append(el('span', '', stats.cost + ' Req.'), el('span', '', stats.ticks + ' Ticks'),
      el('span', '', 'Stärke ' + stats.power), el('span', '', 'Kontert ' + classNames[stats.strong]),
      el('span', '', 'Schwach gegen ' + classNames[stats.weak]))
    details.append(el('h4', 'kicker', 'Grundwerte im Spiel'), facts)
    page.append(details)
  } else if (entry.category === 'Planet') {
    const world = link('Zur Wirtschaft von ' + entry.title, () => browse(entry.planet), 'codex-link')
    world.append(icon('right'))
    page.append(world)
  }
  return page
}
