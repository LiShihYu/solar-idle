import './style.css'
import {
  GOAL_KWH,
  advance,
  applyOffline,
  buyEfficiency,
  buyPanel,
  efficiencyPrice,
  kwhPerSecond,
  newGame,
  newState,
  panelPrice,
  reachedGoal,
  type State,
} from './game.ts'
import { loadSave, writeSave } from './save.ts'
import { drawCars, drawStreet, drawWeather } from './scene.ts'

const UPDATE_MS = 250
const SAVE_MS = 10_000

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

const sceneView = document.querySelector<SVGSVGElement>('#scene')!
const streetLayer = document.querySelector<SVGGElement>('#street')!
const moneyText = element('money')
const rateText = element('rate')
const weatherText = element('weather')
const totalText = element('total')
const goalText = element('goal')
const progressBar = element<HTMLProgressElement>('progress')
const panelButton = element<HTMLButtonElement>('buy-panel')
const efficiencyButton = element<HTMLButtonElement>('buy-efficiency')
const resetButton = element<HTMLButtonElement>('reset')
const speedButtons = document.querySelectorAll<HTMLButtonElement>('[data-speed]')

const twoDecimals = new Intl.NumberFormat('zh-TW', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

// 餘額無條件捨去、價格無條件進位，避免看起來夠錢卻不能買
const formatDown = (value: number) => twoDecimals.format(Math.floor(value * 100 + 1e-6) / 100)
const formatUp = (value: number) => twoDecimals.format(Math.ceil(value * 100 - 1e-6) / 100)

function loadState(): State {
  const save = loadSave()
  return save ? applyOffline(save.state, (Date.now() - save.savedAt) / 1000) : newState()
}

let game = newGame(loadState())
let lastUpdate = Date.now()
let drawnStreet = ''

// 每秒更新多次，只有板數或效率改變時才重畫街景
function renderScene(): void {
  const { state, weather } = game
  sceneView.dataset.weather = weather.name
  const key = `${state.panels}/${state.efficiency}`
  if (key === drawnStreet) return
  streetLayer.innerHTML = drawStreet(state)
  drawnStreet = key
}

function render(): void {
  const { state, weather } = game
  const percent = Math.min(state.totalKwh / GOAL_KWH, 1) * 100

  renderScene()
  moneyText.textContent = `${formatDown(state.money)} 元`
  rateText.textContent = `${twoDecimals.format(kwhPerSecond(state, weather.factor) * state.speed)} kWh`
  weatherText.textContent = `${weather.name}（×${weather.factor}）`
  totalText.textContent = `${formatDown(state.totalKwh)} kWh`
  progressBar.max = 100
  progressBar.value = percent
  goalText.textContent = reachedGoal(state)
    ? '已達成目標，可以繼續玩'
    : `目標 ${GOAL_KWH.toLocaleString('zh-TW')} kWh（${formatDown(percent)}%）`

  panelButton.textContent = `買太陽能板（目前 ${state.panels} 片）：${formatUp(panelPrice(state))} 元`
  panelButton.disabled = state.money < panelPrice(state)
  efficiencyButton.textContent = `升級效率（目前 ${state.efficiency} 級）：${formatUp(efficiencyPrice(state))} 元`
  efficiencyButton.disabled = state.money < efficiencyPrice(state)

  for (const button of speedButtons) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.speed) === state.speed))
  }
}

function update(): void {
  const now = Date.now()
  game = advance(game, (now - lastUpdate) / 1000)
  lastUpdate = now
  render()
}

function change(action: (state: State) => State): void {
  update()
  game = { ...game, state: action(game.state) }
  render()
}

panelButton.addEventListener('click', () => change(buyPanel))
efficiencyButton.addEventListener('click', () => change(buyEfficiency))
for (const button of speedButtons) {
  const speed = Number(button.dataset.speed)
  button.addEventListener('click', () => change((state) => ({ ...state, speed })))
}
resetButton.addEventListener('click', () => {
  if (!confirm('確定要重置遊戲嗎？目前進度會全部清除。')) return
  game = newGame(newState(game.state.speed))
  lastUpdate = Date.now()
  writeSave(game.state, lastUpdate)
  render()
})

document.querySelector('#cars')!.innerHTML = drawCars()
document.querySelector('#sky')!.innerHTML = drawWeather()

setInterval(update, UPDATE_MS)
setInterval(() => {
  update()
  writeSave(game.state, lastUpdate)
}, SAVE_MS)
render()
