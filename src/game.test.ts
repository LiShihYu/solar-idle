import { describe, expect, it } from 'vitest'
import {
  WEATHERS,
  advance,
  applyOffline,
  buyEfficiency,
  buyPanel,
  efficiencyPrice,
  kwhPerSecond,
  newGame,
  newState,
  panelPrice,
  pickWeather,
  reachedGoal,
  weatherDuration,
  type Game,
} from './game.ts'

const [sunny, cloudy, rainy] = WEATHERS
const alwaysSunny = () => 0
const alwaysRainy = () => 0.99

function sunnyGame(speed: number): Game {
  return { state: newState(speed), weather: sunny, weatherLeft: 30 }
}

describe('初始狀態', () => {
  it('1 片板子、0 元、速度 2 倍', () => {
    expect(newState()).toEqual({ money: 0, totalKwh: 0, panels: 1, efficiency: 0, speed: 2 })
  })
})

describe('發電', () => {
  it('板數 × 效率加成 × 天氣係數', () => {
    const state = { ...newState(), panels: 4, efficiency: 2 }
    expect(kwhPerSecond(state, 1)).toBeCloseTo(6)
    expect(kwhPerSecond(state, 0.25)).toBeCloseTo(1.5)
  })

  it.each([1, 2, 3])('速度 %i 倍時發電量與收入同步放大', (speed) => {
    const { state } = advance(sunnyGame(speed), 10)
    expect(state.totalKwh).toBeCloseTo(10 * speed)
    expect(state.money).toBeCloseTo(5 * speed)
  })

  it('經過時間為 0 或負數時不變', () => {
    const game = sunnyGame(1)
    expect(advance(game, 0)).toBe(game)
    expect(advance(game, -5)).toBe(game)
  })
})

describe('購買', () => {
  it('板子價格', () => {
    expect(panelPrice(newState())).toBeCloseTo(10)
    expect(panelPrice({ ...newState(), panels: 3 })).toBeCloseTo(13.225)
  })

  it('效率價格', () => {
    expect(efficiencyPrice(newState())).toBeCloseTo(100)
    expect(efficiencyPrice({ ...newState(), efficiency: 2 })).toBeCloseTo(625)
  })

  it('錢剛好夠可以買，並扣款', () => {
    expect(buyPanel({ ...newState(), money: 10 })).toMatchObject({ money: 0, panels: 2 })
    expect(buyEfficiency({ ...newState(), money: 100 })).toMatchObject({ money: 0, efficiency: 1 })
  })

  it('錢不夠時不變', () => {
    const poorForPanel = { ...newState(), money: 9.99 }
    const poorForEfficiency = { ...newState(), money: 99.99 }
    expect(buyPanel(poorForPanel)).toBe(poorForPanel)
    expect(buyEfficiency(poorForEfficiency)).toBe(poorForEfficiency)
  })
})

describe('天氣', () => {
  it('三種天氣機率相同', () => {
    expect(pickWeather(0)).toBe(sunny)
    expect(pickWeather(0.333)).toBe(sunny)
    expect(pickWeather(0.334)).toBe(cloudy)
    expect(pickWeather(0.666)).toBe(cloudy)
    expect(pickWeather(0.667)).toBe(rainy)
    expect(pickWeather(0.999)).toBe(rainy)
  })

  it('每次持續 20 到 60 秒', () => {
    expect(weatherDuration(0)).toBe(20)
    expect(weatherDuration(0.5)).toBe(40)
    expect(weatherDuration(0.999)).toBeLessThan(60)
  })

  it('重抽時一併決定下次的間隔', () => {
    const rolls = [0.5, 0.25]
    const game = advance(sunnyGame(1), 30, () => rolls.shift()!)
    expect(game.weather).toBe(cloudy)
    expect(game.weatherLeft).toBeCloseTo(30)
  })

  it('時間到才重抽，不受速度影響', () => {
    expect(advance(sunnyGame(3), 29, alwaysRainy).weather).toBe(sunny)
    expect(advance(sunnyGame(3), 30, alwaysRainy).weather).toBe(rainy)
  })

  it('一次經過較長時間時，依各段天氣分別計算', () => {
    const { state, weatherLeft } = advance(sunnyGame(1), 40, alwaysRainy)
    expect(state.totalKwh).toBeCloseTo(30 + 10 * 0.25)
    expect(weatherLeft).toBeCloseTo(weatherDuration(0.99) - 10)
  })
})

describe('離線收益', () => {
  it('係數 0.4，且不乘速度倍率', () => {
    const state = applyOffline(newState(3), 100)
    expect(state.totalKwh).toBeCloseTo(40)
    expect(state.money).toBeCloseTo(20)
  })

  it('上限 8 小時', () => {
    expect(applyOffline(newState(), 8 * 3600).totalKwh).toBeCloseTo(11520)
    expect(applyOffline(newState(), 100 * 3600).totalKwh).toBeCloseTo(11520)
  })

  it('時間倒退時為 0', () => {
    expect(applyOffline(newState(), -100)).toEqual(newState())
  })

  it('遊戲開著但間隔超過 5 分鐘時改用離線規則', () => {
    expect(advance(sunnyGame(3), 300, alwaysSunny).state.totalKwh).toBeCloseTo(900)
    expect(advance(sunnyGame(3), 301, alwaysSunny).state.totalKwh).toBeCloseTo(301 * 0.4)
  })
})

describe('目標', () => {
  it('滿 50,000 kWh 達成，之後仍可繼續發電', () => {
    expect(reachedGoal({ ...newState(), totalKwh: 49_999.99 })).toBe(false)
    const done = { ...newState(1), totalKwh: 50_000 }
    expect(reachedGoal(done)).toBe(true)
    expect(advance(newGame(done, alwaysSunny), 1).state.totalKwh).toBeCloseTo(50_001)
  })
})
