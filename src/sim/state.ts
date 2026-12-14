import { home, type PlanetId } from '../data/sector'

export interface BuildInfo {
  readonly version: string
  readonly commit: string
}

export interface GameState {
  readonly selected: PlanetId
  readonly paused: boolean
  readonly build: BuildInfo
}

export function initialState(build: BuildInfo): GameState {
  return { selected: home, paused: true, build }
}

export function selectPlanet(state: GameState, selected: PlanetId): GameState {
  return state.selected === selected ? state : { ...state, selected }
}

export function togglePause(state: GameState): GameState {
  return { ...state, paused: !state.paused }
}
