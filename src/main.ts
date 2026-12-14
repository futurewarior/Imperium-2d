import type { PlanetId } from './data/sector'
import { mapCanvas } from './render/mapCanvas'
import { initialState, selectPlanet, togglePause } from './sim/state'
import { byId, hud } from './ui/hud'
import './ui/styles.css'
import './ui/responsive.css'

let state = initialState({ version: __VERSION__, commit: __COMMIT__ })

function inspect(id: PlanetId) {
  state = selectPlanet(state, id)
  ui.showPlanet(state.selected)
  map.select(state.selected)
}

const ui = hud(state, {
  select: inspect,
  pause() {
    state = togglePause(state)
    ui.showPause(state.paused)
  },
  reset: () => map.reset(),
  zoomBy: factor => map.zoomBy(factor),
})

const map = mapCanvas(byId('map'), state.selected, {
  select(id) {
    ui.collapse()
    inspect(id)
  },
  scale: ui.scale,
})

if (import.meta.hot) import.meta.hot.dispose(() => map.dispose())
