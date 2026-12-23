/** 依序蓋起的建築：民宅、商店、公寓、學校、工廠，數字為屋頂可放的板數 */
export const ROOF_CAPACITIES = [4, 8, 12, 16, 20]

export interface Roof {
  built: boolean
  panels: number
}

export interface Layout {
  roofs: Roof[]
  /** 所有屋頂都放滿後，放不下的板數 */
  extra: number
}

/** 前一棟放滿後才蓋下一棟 */
export function layoutPanels(panels: number): Layout {
  let left = panels
  let built = true
  const roofs = ROOF_CAPACITIES.map((capacity) => {
    const roof = { built, panels: Math.min(left, capacity) }
    left -= roof.panels
    built = roof.panels === capacity
    return roof
  })
  return { roofs, extra: left }
}
