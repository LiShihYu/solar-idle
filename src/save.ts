import { SPEEDS, type State } from './game.ts'

const KEY = 'solar-idle'

export interface Save {
  state: State
  savedAt: number
}

function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function isCount(value: unknown, min: number): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min
}

/** 內容有任何問題都回傳 null，由呼叫端從頭開始 */
export function parseSave(raw: string | null): Save | null {
  if (raw === null) return null
  try {
    const { state, savedAt } = JSON.parse(raw)
    const { money, totalKwh, panels, efficiency, speed } = state
    const valid =
      isAmount(savedAt) &&
      isAmount(money) &&
      isAmount(totalKwh) &&
      isCount(panels, 1) &&
      isCount(efficiency, 0) &&
      SPEEDS.includes(speed)
    return valid ? { state: { money, totalKwh, panels, efficiency, speed }, savedAt } : null
  } catch {
    return null
  }
}

export function loadSave(): Save | null {
  try {
    return parseSave(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function writeSave(state: State, now: number): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ state, savedAt: now }))
  } catch {
    // 瀏覽器停用或塞滿 localStorage 時，遊戲照常進行，只是不存檔
  }
}
