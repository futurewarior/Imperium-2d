import type { PlanetId } from '../src/data/atlas'
import type { ProductId } from '../src/data/production'
import type { ScenarioId } from '../src/data/scenarios'
import { outcome } from '../src/sim/campaign'
import type { Command } from '../src/sim/commands'
import { localAt } from '../src/sim/movement'
import { startGame, type GameState } from '../src/sim/state'
import { act, play, stop, wait } from './scenario'

// Reproducible command scripts. Time can advance only as far as the next
// mandatory acknowledgement, contact or campaign result.
class Pilot {
  s: GameState
  constructor(mode: ScenarioId, storms = true) {
    this.s = startGame({ version: '2.8.0', commit: 'lokal' }, mode, storms)
  }
  issue(...commands: Command[]) {
    this.s = act(this.s, ...commands)
    return this
  }
  until(tick: number) {
    if (tick < this.s.ticks) throw new Error('Zeitreise')
    for (let step = 0; step < 100; step++) {
      const { battle, expedition, ticks } = this.s
      if (battle) this.issue({ type: battle.report ? 'closeBattle' : 'resolveBattle', id: battle.id })
      else if (expedition?.warning) this.issue({ type: 'acknowledge', start: expedition.warning })
      else if (ticks === tick || outcome(this.s)) return this.s.paused ? this : this.issue(stop)
      else this.issue(play, wait((tick - ticks) * 1000))
    }
    throw new Error('Zeitgrenze nicht erreicht')
  }
  policy(planet: PlanetId, choice: 'tithe' | 'industry' = 'tithe') {
    return this.issue({ type: 'charter', planet, choice, id: this.s.lastDebitId + 1 })
  }
  buy(planet: PlanetId, product: ProductId) {
    return this.issue({ type: 'order', planet, product, id: this.s.lastDebitId + 1 })
  }
  train(planet: PlanetId, schedule: [number, ProductId][]) {
    for (const [at, product] of schedule) this.until(at).buy(planet, product)
    return this
  }
  move(from: PlanetId, to: PlanetId, count = localAt(this.s, from).total) {
    return this.issue({ type: 'select', id: from }, { type: 'beginMove' }, { type: 'previewMove', to },
      { type: 'setCargo', count }, { type: 'sendFleet' })
  }
  land(planet: PlanetId) {
    return this.issue({ type: 'select', id: planet }, { type: 'land', planet }).until(this.s.ticks)
  }
}

export function heart(storms = true, flank = true) {
  const p = new Pilot('heart', storms).policy('asterion').policy('karth').buy('asterion', 'garrison').buy('karth', 'ship')
  if (flank) {
    p.move('karth', 'helion').move('asterion', 'silex').until(7).land('helion').policy('helion')
      .land('silex').policy('silex').move('helion', 'karth').move('silex', 'asterion')
  } else {
    p.move('asterion', 'helion').until(8).land('helion').until(10).policy('helion').move('helion', 'asterion')
  }
  for (const at of [20, 40, 60]) p.until(at).buy('karth', 'ship').until(at + 10).buy('asterion', 'troop')
  if (flank) {
    p.train('asterion', [[80,'troop'], [90,'troop']]).until(95).move('asterion','karth')
      .train('karth', [[95,'ship'], [100,'ship'], [120,'ship'], [130,'ship']])
  } else {
    p.until(75).move('asterion','karth').train('karth', [[90,'ship'], [110,'ship'], [130,'ship'], [140,'ship']])
  }
  const depart = flank ? 136 : 146
  return p.until(depart).move('karth', 'helion').until(depart + 7).land('helion')
    .until(flank ? 143 : 163).move('helion', 'varkos').until(flank ? 155 : 175).s
}

export function fire(storms = true, pincer = true) {
  const p = new Pilot('fire', storms).policy('varkos').policy('moros').buy(pincer ? 'moros' : 'varkos','shipyard')
    .move('varkos','helion').move('moros','silex').until(10).land('silex').policy('silex')
    .until(12).land('helion').policy('helion')
  if (!pincer) {
    return p.move('helion','varkos').train('varkos', [[20,'ship'], [30,'troop'], [30,'ship'], [40,'troop'],
      [50,'ship'], [60,'troop'], [70,'ship'], [90,'ship'], [110,'ship'], [120,'troop']])
      .until(125).move('varkos','helion').until(137).land('helion').move('helion','karth')
      .until(144).land('karth').move('karth','asterion').until(150).s
  }
  return p.train('moros', [[20,'ship'], [30,'ship'], [30,'ship'], [40,'troop'], [50,'troop']])
    .until(60).buy('helion','orbit1').train('moros', [[80,'ship'], [90,'troop'], [100,'ship'], [110,'troop'],
      [120,'ship'], [130,'ship'], [150,'ship'], [160,'troop'], [170,'ship'], [180,'troop'], [190,'troop']])
    .until(194).move('moros','silex').until(204).land('silex').move('silex','asterion').until(211).s
}

function nivis(storms = true) {
  return new Pilot('salvage', storms).policy('varkos').policy('moros').buy('moros','shipyard')
    .move('varkos','moros').until(8).buy('moros','ship').until(13).move('moros','nivis').until(19).land('nivis')
}

export function salvage(storms = true, cold = true) {
  const p = nivis(storms)
  if (!cold) p.policy('nivis')
  p.until(24)
  if (storms) p.issue({ type: 'recover', id: 'b1' })
  if (!cold) p.buy('nivis','shipyard')
  p.until(27).move('nivis','helion',1).until(30).buy('moros','ship').until(34).land('helion')
  if (cold) p.buy('helion','shipyard')
  p.until(40).buy('moros','troop').until(44).move('moros','silex').until(50)
  if (cold) p.policy('helion')
  else p.buy('nivis','ship')
  p.until(54).land('silex')
  if (cold) p.policy('nivis','industry')
  return p.until(70).s
}

export const stormScenes = {
  'Schwarzes-Herz': () => heart(),
  'Feuer-von-Moros': () => fire(),
  'Grosse-Bergung': () => salvage(),
  'Aetherboee-Helion': () => new Pilot('heart').until(30)
    .issue({ type: 'beginMove' }, { type: 'previewMove', to: 'helion' }).s,
  'Wrackwelle-Nivis': () => nivis().until(24).s,
  'Schmelzsturm-Moros': () => new Pilot('fire').until(70).issue({ type: 'select', id: 'moros' }).s,
  'Unterbrochener-Nachschub': () => new Pilot('heart').move('asterion','helion').until(8)
    .land('helion').move('helion','asterion').until(62).s,
}
