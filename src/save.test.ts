import { afterEach, describe, expect, it, vi } from 'vitest'
import { newState } from './game.ts'
import { loadSave, parseSave, writeSave } from './save.ts'

const state = { money: 12.5, totalKwh: 80, panels: 3, efficiency: 1, speed: 3 }

function stubStorage(): void {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('存檔與讀檔', () => {
  it('存檔後可讀回相同內容', () => {
    stubStorage()
    writeSave(state, 1000)
    expect(loadSave()).toEqual({ state, savedAt: 1000 })
  })

  it('沒有存檔時回傳 null', () => {
    stubStorage()
    expect(loadSave()).toBeNull()
  })

  it('localStorage 無法使用時不會當掉', () => {
    const fail = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail })
    expect(loadSave()).toBeNull()
    expect(() => writeSave(newState(), 0)).not.toThrow()
  })
})

describe('存檔內容驗證', () => {
  it.each(['', '{壞掉', 'null', '123', '[]', '{}', '{"state":null,"savedAt":1}'])(
    '無法解讀的內容：%s',
    (raw) => {
      expect(parseSave(raw)).toBeNull()
    },
  )

  it.each([
    { money: -1 },
    { money: null },
    { money: '100' },
    { totalKwh: -1 },
    { panels: 0 },
    { panels: 1.5 },
    { efficiency: -1 },
    { efficiency: undefined },
    { speed: 0 },
    { speed: 10 },
    { speed: '2' },
  ])('不合理的數值：%o', (bad) => {
    expect(parseSave(JSON.stringify({ state: { ...state, ...bad }, savedAt: 1 }))).toBeNull()
  })

  it.each([undefined, null, 'x', -1])('不合理的存檔時間：%s', (savedAt) => {
    expect(parseSave(JSON.stringify({ state, savedAt }))).toBeNull()
  })
})
