import { describe, expect, it } from 'vitest'
import { layoutPanels } from './layout.ts'

const counts = (panels: number) => layoutPanels(panels).roofs.map((roof) => roof.panels)
const builtCount = (panels: number) => layoutPanels(panels).roofs.filter((roof) => roof.built).length

describe('屋頂配置', () => {
  it('依序放滿每一棟', () => {
    expect(counts(1)).toEqual([1, 0, 0, 0, 0])
    expect(counts(7)).toEqual([4, 3, 0, 0, 0])
    expect(counts(41)).toEqual([4, 8, 12, 16, 1])
  })

  it.each([
    [1, 1],
    [3, 1],
    [4, 2],
    [11, 2],
    [12, 3],
    [24, 4],
    [40, 5],
    [60, 5],
  ])('%i 片時蓋好 %i 棟', (panels, buildings) => {
    expect(builtCount(panels)).toBe(buildings)
  })

  it('超過 60 片的部分另外計算', () => {
    expect(layoutPanels(60).extra).toBe(0)
    expect(layoutPanels(75).extra).toBe(15)
    expect(counts(75)).toEqual([4, 8, 12, 16, 20])
  })
})
