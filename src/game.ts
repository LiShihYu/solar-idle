export const GOAL_KWH = 50_000
export const PRICE_PER_KWH = 0.5
export const WEATHER_MIN_SECONDS = 20
export const WEATHER_MAX_SECONDS = 60
export const OFFLINE_MAX_SECONDS = 8 * 60 * 60
export const OFFLINE_WEATHER = 0.4
export const OFFLINE_GAP_SECONDS = 5 * 60
export const SPEEDS = [1, 2, 3]
export const DEFAULT_SPEED = 2

export interface State {
  money: number
  totalKwh: number
  panels: number
  efficiency: number
  speed: number
}

export interface Weather {
  name: string
  factor: number
}

export const WEATHERS: Weather[] = [
  { name: '晴', factor: 1 },
  { name: '多雲', factor: 0.6 },
  { name: '雨', factor: 0.25 },
]

export interface Game {
  state: State
  weather: Weather
  weatherLeft: number
}

export function newState(speed = DEFAULT_SPEED): State {
  return { money: 0, totalKwh: 0, panels: 1, efficiency: 0, speed }
}

/** 各種天氣機率相同；roll 為 0（含）到 1（不含）的亂數 */
export function pickWeather(roll: number): Weather {
  return WEATHERS[Math.floor(roll * WEATHERS.length)]
}

/** 這次天氣持續的秒數；roll 為 0（含）到 1（不含）的亂數 */
export function weatherDuration(roll: number): number {
  return WEATHER_MIN_SECONDS + roll * (WEATHER_MAX_SECONDS - WEATHER_MIN_SECONDS)
}

export function newGame(state: State, random = Math.random): Game {
  return { state, weather: pickWeather(random()), weatherLeft: weatherDuration(random()) }
}

/** 每秒發電量(kWh)，不含速度倍率 */
export function kwhPerSecond(state: State, weatherFactor: number): number {
  return state.panels * (1 + 0.25 * state.efficiency) * weatherFactor
}

export function panelPrice(state: State): number {
  return 10 * 1.15 ** (state.panels - 1)
}

export function efficiencyPrice(state: State): number {
  return 100 * 2.5 ** state.efficiency
}

export function buyPanel(state: State): State {
  const price = panelPrice(state)
  if (state.money < price) return state
  return { ...state, money: state.money - price, panels: state.panels + 1 }
}

export function buyEfficiency(state: State): State {
  const price = efficiencyPrice(state)
  if (state.money < price) return state
  return { ...state, money: state.money - price, efficiency: state.efficiency + 1 }
}

export function reachedGoal(state: State): boolean {
  return state.totalKwh >= GOAL_KWH
}

function addKwh(state: State, kwh: number): State {
  return {
    ...state,
    totalKwh: state.totalKwh + kwh,
    money: state.money + kwh * PRICE_PER_KWH,
  }
}

export function applyOffline(state: State, seconds: number): State {
  const counted = Math.min(Math.max(seconds, 0), OFFLINE_MAX_SECONDS)
  return addKwh(state, counted * kwhPerSecond(state, OFFLINE_WEATHER))
}

/** 推進遊戲；seconds 為真實經過秒數，跨過天氣重抽時分段計算 */
export function advance(game: Game, seconds: number, random = Math.random): Game {
  if (seconds <= 0) return game
  if (seconds > OFFLINE_GAP_SECONDS) {
    return newGame(applyOffline(game.state, seconds), random)
  }

  let { state, weather, weatherLeft } = game
  while (seconds > 0) {
    const step = Math.min(seconds, weatherLeft)
    state = addKwh(state, step * kwhPerSecond(state, weather.factor) * state.speed)
    seconds -= step
    weatherLeft -= step
    if (weatherLeft <= 0) {
      weather = pickWeather(random())
      weatherLeft = weatherDuration(random())
    }
  }
  return { state, weather, weatherLeft }
}
