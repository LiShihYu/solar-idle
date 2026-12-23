import type { State } from './game.ts'
import { layoutPanels } from './layout.ts'

// 正面俯瞰的街景。座標 x 向右、y 向下（地面深度）、z 向上（高度）
const DEPTH_SCALE = 0.82
const HEIGHT_SCALE = 0.62
const FONT = `font-family="'Microsoft JhengHei',sans-serif"`
const MAX_SHADE_LEVEL = 5

type Point = [x: number, y: number, z: number]

const fix = (n: number) => Number(n.toFixed(2))

function project(x: number, y: number, z = 0): [number, number] {
  return [fix(x), fix(y * DEPTH_SCALE - z * HEIGHT_SCALE)]
}

function plane(scaleY: number, x: number, y: number, z: number, content: string): string {
  return `<g transform="matrix(1 0 0 ${scaleY.toFixed(4)} ${project(x, y, z)})">${content}</g>`
}

/** 建築正面，內容座標從左上角開始 */
const front = (x: number, y: number, z: number, content: string) =>
  plane(HEIGHT_SCALE, x, y, z, content)

/** 水平面，例如地面和平屋頂 */
const flat = (x: number, y: number, z: number, content: string) =>
  plane(DEPTH_SCALE, x, y, z, content)

/** 向前傾斜的面，往前 depth、往下 drop */
const slope = (x: number, y: number, z: number, depth: number, drop: number, content: string) =>
  plane((depth * DEPTH_SCALE + drop * HEIGHT_SCALE) / Math.hypot(depth, drop), x, y, z, content)

const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${fix(x)}" y="${fix(y)}" width="${fix(w)}" height="${fix(h)}" fill="${fill}" ${extra}/>`

const circle = (x: number, y: number, r: number, fill: string, extra = '') =>
  `<circle cx="${fix(x)}" cy="${fix(y)}" r="${fix(r)}" fill="${fill}" ${extra}/>`

const shade = (points: Point[]) =>
  `<polygon class="shade" points="${points.map((p) => project(...p)).join(' ')}"/>`

const times = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join('')

const text = (x: number, y: number, size: number, fill: string, content: string, extra = '') =>
  `<text x="${fix(x)}" y="${fix(y)}" text-anchor="middle" font-size="${size}" fill="${fill}" ${FONT} ${extra}>${content}</text>`

function box(
  x: number, y: number, z: number, w: number, d: number, h: number, top: string, face: string,
): string {
  return front(x, y + d, z + h, rect(0, 0, w, h, face)) + flat(x, y, z + h, rect(0, 0, w, d, top))
}

function boxShade(x: number, y: number, w: number, d: number, h: number, z = 0): string {
  const right = h * 0.5
  const down = h * 0.22
  return shade([
    [x, y + d, z],
    [x + right, y + d + down, z],
    [x + w + right, y + d + down, z],
    [x + w + right, y + down, z],
    [x + w, y, z],
    [x, y, z],
  ])
}

/** 固定種子的亂數，讓花草每次重畫都在同一個位置 */
function seededRandom(seed: number): () => number {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

// ---- 太陽能板 ----

function panel(w: number, h: number): string {
  const m = 1.6
  const cellW = (w - 2 * m) / 6
  const cellH = (h - 2 * m) / 4
  const glare = (a: number, b: number) =>
    `M${fix(w * a)} ${m}H${fix(w * b)}L${fix(w * (b - 0.32))} ${fix(h - m)}H${fix(w * (a - 0.32))}Z`
  return (
    rect(0, 0, w, h, '#dfe6ec', 'rx="1"') +
    rect(m, m, w - 2 * m, h - 2 * m, 'url(#cell)') +
    times(5, (i) => rect(m + cellW * (i + 1) - 0.25, m, 0.5, h - 2 * m, '#9cc3ea', 'opacity=".6"')) +
    times(3, (i) => rect(m, m + cellH * (i + 1) - 0.25, w - 2 * m, 0.5, '#9cc3ea', 'opacity=".6"')) +
    `<path d="${glare(0.5, 0.72)}${glare(0.78, 0.84)}" fill="#fff" opacity=".17"/>`
  )
}

/** 平屋頂上用支架架高的板子 */
function rackPanel(x: number, y: number, z: number, w: number, depth: number, rise: number): string {
  const footY = project(0, y + depth, z)[1] - 1
  return (
    shade([
      [x + 6, y + 4, z],
      [x + w + 9, y + 4, z],
      [x + w + 9, y + depth + 5, z],
      [x + 6, y + depth + 5, z],
    ]) +
    rect(x + 5, footY, 3, 4, '#5b6873') +
    rect(x + w - 8, footY, 3, 4, '#5b6873') +
    slope(x, y, z + rise + 2, depth, rise, panel(w, Math.hypot(depth, rise))) +
    front(x, y + depth, z + 2, rect(0, 0, w, 3, '#aebbc6'))
  )
}

// ---- 建築零件 ----

function windowPane(x: number, y: number, w: number, h: number, frame = '#fff'): string {
  return (
    rect(x - 2.5, y - 3, w + 5, h + 6, frame) +
    rect(x, y, w, h, 'url(#glass)') +
    `<path d="M${x + w * 0.15} ${y + h}L${x + w * 0.5} ${y}h${w * 0.2}L${x + w * 0.35} ${y + h}Z" fill="#fff" opacity=".35"/>` +
    rect(x + w / 2 - 0.7, y, 1.4, h, frame) +
    rect(x, y + h * 0.45, w, 2, frame) +
    rect(x - 4, y + h + 3, w + 8, 3, '#cdbfae')
  )
}

/** 有女兒牆的平屋頂；front 牆面由各建築自己畫 */
function flatRoof(
  x: number, y: number, w: number, d: number, h: number, rim: string, content: string,
): string {
  const t = 6
  const innerW = w - 2 * t
  const innerD = d - 2 * t
  return (
    flat(x, y, h, rect(0, 0, w, d + (8 * HEIGHT_SCALE) / DEPTH_SCALE, rim)) +
    flat(
      x + t, y + t, h - 8,
      rect(0, 0, innerW, innerD, 'url(#deck)') +
        times(Math.floor((innerW - 14) / 20) + 1, (i) => rect(20 * i + 14, 0, 0.6, innerD, '#8f99a1', 'opacity=".6"')) +
        times(Math.floor((innerD - 16) / 20) + 1, (i) => rect(0, 20 * i + 16, innerW, 0.6, '#8f99a1', 'opacity=".6"')) +
        `<rect class="shade" width="9" height="${innerD}"/>`,
    ) +
    front(x + t, y + t, h, rect(0, 0, innerW, 8, '#cfc8bb')) +
    content +
    flat(x, y + d - t, h, rect(0, 0, w, t, rim))
  )
}

function airConditioner(x: number, y: number, z: number): string {
  return (
    boxShade(x, y, 28, 28, 18, z) +
    box(x, y, z, 28, 28, 15, '#eef2f4', '#c3ccd2') +
    flat(
      x, y, z + 15,
      circle(14, 14, 11, '#5b6770') +
        circle(14, 14, 8.5, '#7d8992') +
        '<path d="M14 5.5v17M5.5 14h17" stroke="#4a555d" stroke-width="2"/>' +
        circle(14, 14, 2.4, '#dde3e7'),
    ) +
    front(x, y + 28, z + 15, times(3, (i) => rect(4, 4 + i * 4, 20, 1.4, '#8f9ba4')))
  )
}

// ---- 五棟建築 ----

function house(panels: number): string {
  const x = 71, y = 188, w = 150, d = 112, h = 70, rise = 44, eave = 8
  const frontY = y + d
  const ridgeY = y + d / 2
  const ridgeZ = h + rise
  const depth = d / 2 + eave
  const drop = (rise * depth) / (d / 2)
  const slopeLength = Math.hypot(depth, drop)
  const roofW = w + 2 * eave
  const [roofX, roofTop] = project(x - eave, y - eave, ridgeZ - drop)
  const ridge = project(0, ridgeY, ridgeZ)[1] - roofTop
  const roofH = project(0, ridgeY + depth, ridgeZ - drop)[1] - roofTop
  const slots = [[26, 7], [88, 7], [26, 44], [88, 44]].slice(0, panels)
  const [chimneyX, chimneyY] = project(x + 116, ridgeY - 14, ridgeZ + 16)

  const wall =
    rect(0, 0, w, h, 'url(#house-wall)') +
    times(8, (i) => rect(0, 8 * i + 6, w, 1, '#d8c39f', 'opacity=".6"')) +
    rect(0, 0, w, 22, '#6f5a40', 'opacity=".22"') +
    rect(0, h - 7, w, 7, '#aaa091') +
    windowPane(16, 26, 34, 25) +
    windowPane(100, 26, 34, 25) +
    rect(62, 20, 26, h - 20, '#fff') +
    rect(64.5, 23, 21, h - 23, '#2f6f73') +
    rect(67.5, 27, 15, 14, 'url(#glass)') +
    rect(67.5, 46, 15, 18, '#275d61') +
    circle(83, 46, 1.4, '#f0c95a')

  const flowerBox = (offset: number) =>
    front(x + offset - 2, frontY + 4, 17, rect(0, 0, 42, 8, '#8a5b3b')) +
    times(8, (i) => {
      const [a, b] = project(x + offset + 1 + i * 5.2, frontY + 4, 19)
      return circle(a, b, 3, ['#e8627a', '#5a9d52', '#f5c64f', '#5a9d52'][i % 4])
    })

  const chimney =
    `<path class="shade" d="M${chimneyX + 20} ${chimneyY + 13}l14 9v12l-14-8Z"/>` +
    rect(chimneyX, chimneyY + 12, 20, 16, '#b9684f') +
    times(2, (i) => rect(chimneyX, chimneyY + 17 + i * 5, 20, 0.8, '#8f4a37')) +
    rect(chimneyX - 2, chimneyY, 24, 13, '#efe6da') +
    rect(chimneyX + 3, chimneyY + 3, 14, 7, '#4b3a33') +
    rect(chimneyX - 2, chimneyY + 12, 24, 2.5, '#cbbdac')

  return (
    boxShade(x, y, w, d, h + 16) +
    rect(roofX, roofTop, roofW, ridge + 1, '#a34c36') +
    times(3, (i) => rect(roofX, roofTop + 4 + i * 6, roofW, 0.8, '#7f3523', 'opacity=".5"')) +
    front(x, frontY, h, wall) +
    box(x + 59, frontY, 0, 32, 8, 4, '#e2ddd2', '#bdb7aa') +
    flowerBox(13) +
    flowerBox(97) +
    slope(
      x - eave, ridgeY, ridgeZ, depth, drop,
      rect(0, 0, roofW, slopeLength, 'url(#roof)') +
        rect(0, 0, roofW, slopeLength, 'url(#tiles)') +
        slots.map(([a, b]) => `<rect class="shade" x="${a + 4}" y="${b + 4}" width="52" height="31"/>`).join('') +
        slots
          .map(([a, b]) => `<g transform="translate(${a} ${b})">${rect(0, 2, 52, 31, '#8593a0')}${panel(52, 31)}</g>`)
          .join(''),
    ) +
    front(x - eave, ridgeY + depth, ridgeZ - drop, rect(0, 0, roofW, 6, '#fffaf0')) +
    rect(roofX, roofTop, 3, roofH, '#f3ece1') +
    rect(roofX + roofW - 3, roofTop, 3, roofH, '#ddd3c5') +
    rect(roofX, roofTop + ridge - 2, roofW, 4, '#e08a6c', 'rx="1.5"') +
    chimney
  )
}

function shop(panels: number): string {
  const x = 290, y = 158, w = 240, d = 142, h = 96
  const frontY = y + d
  const roof =
    airConditioner(x + w - 41, y + 20, h - 8) +
    airConditioner(x + w - 41, y + 82, h - 8) +
    times(panels, (i) => rackPanel(x + 12 + (i % 4) * 45, y + (i < 4 ? 18 : 78), h - 8, 40, 36, 19))

  const wall =
    rect(0, 0, w, h, 'url(#shop-wall)') +
    rect(0, 0, w, 3, '#fff') +
    rect(8, 7, w - 16, 26, '#1f5a5e', 'rx="2"') +
    rect(10, 9.5, w - 20, 21, 'none', 'rx="1.5" stroke="#e9c56a"') +
    rect(10, 44, 90, 45, '#40352c') +
    rect(12.5, 47, 85, 39, 'url(#glass)') +
    rect(54, 47, 2, 39, '#40352c') +
    rect(106, 44, 32, 52, '#40352c') +
    rect(108.5, 47, 12.7, 46, 'url(#glass)') +
    rect(122.8, 47, 12.7, 46, 'url(#glass)') +
    rect(144, 44, 86, 45, '#40352c') +
    rect(146.5, 47, 81, 39, 'url(#glass)') +
    rect(186, 47, 2, 39, '#40352c') +
    times(8, (i) => rect(15 + i * 10.2, 72 - (i % 3) * 3, 7, 14 + (i % 3) * 3, ['#d9604c', '#e7a93c', '#4f9a68'][i % 3], 'rx="1"')) +
    times(7, (i) => `<ellipse cx="${152 + i * 11.5}" cy="80" rx="4.6" ry="7" fill="${['#e2703a', '#d94b4b', '#e9b93f'][i % 3]}"/>`) +
    rect(10, 88, 90, 8, '#b98c5e') +
    rect(144, 88, 86, 8, '#b98c5e')

  return (
    flat(x, frontY, 0, rect(0, 0, w, 30, '#dcd8ce') + times(12, (i) => rect(i * 20, 0, 0.7, 30, '#bbb7ac'))) +
    boxShade(x, y, w, d, h) +
    flatRoof(x, y, w, d, h, '#fbf6ec', roof) +
    front(x, frontY, h, wall) +
    text(x + w / 2 + 4, project(0, frontY, h - 20)[1] + 4.4, 12.5, '#fff3d0', '日光商店', 'font-weight="700" letter-spacing="8"') +
    slope(x + 4, frontY, 60, 13, 9, times(16, (i) => rect(i * 14.5, 0, 14.7, Math.hypot(13, 9), i % 2 ? '#fff8ea' : '#d9543f'))) +
    front(x + 4, frontY + 13, 51, times(16, (i) => `<path d="M${i * 14.5} 0h14.7v5a7.3 5 0 0 1-14.7 0Z" fill="${i % 2 ? '#efe5d2' : '#c04733'}"/>`))
  )
}

function apartment(panels: number): string {
  const x = 612, y = 150, w = 240, d = 150, h = 140
  const frontY = y + d
  const deck = h - 8
  const [tankX, tankY] = project(x + 210, y + 104, deck + 26)
  const roof =
    boxShade(x + 188, y + 20, 44, 34, 30, deck) +
    box(x + 188, y + 20, deck, 44, 34, 28, '#e9ecec', '#bfc8c9') +
    front(x + 188, y + 54, deck + 28, rect(15, 6, 14, 22, '#6f8389')) +
    `<ellipse class="shade" cx="${tankX + 9}" cy="${tankY + 19}" rx="21" ry="15"/>` +
    `<path d="M${tankX - 17} ${tankY}v16a17 12 0 0 0 34 0v-16Z" fill="url(#steel)"/>` +
    `<ellipse cx="${tankX}" cy="${tankY}" rx="17" ry="12.5" fill="#e6ecef"/><ellipse cx="${tankX}" cy="${tankY}" rx="6" ry="4.4" fill="#b4c0c7"/>` +
    times(panels, (i) => rackPanel(x + 11 + (i % 4) * 43, y + 17 + Math.floor(i / 4) * 46, deck, 38, 30, 16))

  const floor = (row: number) => {
    const top = 9 + row * 33
    return times(5, (i) => {
      const left = 8 + i * 48
      if (row === 3 && i === 2) {
        return (
          rect(left - 3, top - 2, 38, 36, '#8c4f37') +
          rect(left + 1, top + 3, 14, 31, 'url(#glass)') +
          rect(left + 17, top + 3, 14, 31, 'url(#glass)')
        )
      }
      return (
        rect(left, top, 32, 24, '#fff') +
        rect(left + 2, top + 2, 13, 22, 'url(#glass)') +
        rect(left + 17, top + 2, 13, 22, 'url(#glass)') +
        rect(left - 3, top + 15, 38, 11, '#f9fbfb') +
        times(8, (k) => rect(left - 1 + k * 4.6, top + 17, 1.4, 8, '#9fb0b5')) +
        rect(left - 3, top + 26, 38, 2.5, '#a9b5b8') +
        ((row + i) % 3 ? '' : circle(left + 5, top + 14, 3.6, '#5a9d52') + circle(left + 10, top + 14, 3, '#79b865'))
      )
    })
  }

  return (
    flat(x, frontY, 0, rect(98, 0, 44, 30, '#dcd8ce') + times(3, (i) => rect(98, 7 + i * 9, 44, 0.8, '#bbb7ac'))) +
    boxShade(x, y, w, d, h) +
    flatRoof(x, y, w, d, h, '#f4f6f5', roof) +
    front(
      x, frontY, h,
      rect(0, 0, w, h, 'url(#apartment-wall)') +
        rect(0, 0, w, 3, '#fff') +
        times(4, (i) => rect(43.5 + i * 48, 3, 5, h - 3, '#c9785a')) +
        times(4, floor),
    )
  )
}

function school(panels: number): string {
  const x = 70, y = 555, w = 380, d = 150, h = 90
  const frontY = y + d
  const roof = times(panels, (i) => {
    const column = i % 8
    return rackPanel(x + 11 + column * 38 + (column > 3 ? 56 : 0), y + (i < 8 ? 20 : 84), h - 8, 34, 36, 18)
  })
  const windows = times(8, (i) => {
    const left = 12 + i * 38 + (i > 3 ? 62 : 0)
    return windowPane(left, 14, 24, 22) + windowPane(left, 52, 24, 22)
  })

  // 中央鐘塔
  const towerX = x + 164, towerW = 52, towerH = 128
  const [clockX, clockY] = project(towerX + towerW / 2, frontY + 5, towerH - 24)
  const tower =
    boxShade(towerX, frontY - 45, towerW, 50, 40, h - 8) +
    front(
      towerX, frontY + 5, towerH,
      rect(0, 0, towerW, towerH, 'url(#school-tower)') +
        rect(0, 46, towerW, 3, '#cdb891') +
        rect(8, 84, towerW - 16, 44, '#fff') +
        rect(11, 88, 14, 40, 'url(#glass)') +
        rect(27, 88, 14, 40, 'url(#glass)') +
        windowPane(14, 56, 24, 17),
    ) +
    flat(towerX - 3, frontY - 48, towerH, rect(0, 0, towerW + 6, 56, '#b5533c') + rect(4, 4, towerW - 2, 48, '#cf6c4d')) +
    front(towerX - 3, frontY + 8, towerH, rect(0, 0, towerW + 6, 5, '#fff4e0')) +
    circle(clockX, clockY, 9.5, '#7a4a35') +
    circle(clockX, clockY, 7.8, '#fffdf6') +
    `<path d="M${clockX} ${clockY - 5.5}V${clockY}l4 2.5" fill="none" stroke="#33312e" stroke-width="1.4" stroke-linecap="round"/>`

  return (
    flat(x, frontY, 0, rect(168, 0, 44, 80, '#d9d2c2') + times(8, (i) => rect(168, 8 + i * 9, 44, 0.8, '#b9b09d'))) +
    boxShade(x, y, w, d, h) +
    flatRoof(x, y, w, d, h, '#fff4e0', roof) +
    front(
      x, frontY, h,
      rect(0, 0, w, h, 'url(#school-wall)') +
        rect(0, 0, w, h, 'url(#bricks)') +
        rect(0, 0, w, 4, '#fff4e0') +
        rect(0, 43, w, 3, '#f0dcc0') +
        rect(0, h - 6, w, 6, '#9b8d80') +
        windows,
    ) +
    tower +
    times(4, (i) => bush(x + 24 + i * 38, frontY + 14, 0.75) + bush(x + 242 + i * 38, frontY + 14, 0.75))
  )
}

function factory(panels: number): string {
  const x = 530, y = 555, w = 400, d = 150, h = 86
  const frontY = y + d
  const chimney = (left: number) => {
    const [a, b] = project(left, y - 4, 132)
    const bottom = project(0, y - 4)[1]
    return (
      rect(a, b, 22, bottom - b, 'url(#steel)') +
      rect(a, b + 8, 22, 7, '#d9543f') +
      rect(a, b + 22, 22, 7, '#d9543f') +
      `<ellipse cx="${a + 11}" cy="${b}" rx="11" ry="7" fill="#dfe6ea"/><ellipse cx="${a + 11}" cy="${b}" rx="7.5" ry="4.6" fill="#48535c"/>`
    )
  }
  const roof = times(panels, (i) =>
    rackPanel(x + 12 + (i % 10) * 38, y + (i < 10 ? 20 : 84), h - 8, 34, 36, 18),
  )
  const door = (left: number) =>
    rect(left - 3, 33, 66, h - 33, '#f3c04a') +
    rect(left, 36, 60, h - 36, '#dfe5e8') +
    times(8, (i) => rect(left, 41 + i * 6, 60, 1.2, '#a9b4bb'))
  const crate = (left: number, top: number, size: number) =>
    boxShade(left, top, size, size, size) +
    box(left, top, 0, size, size, size, '#d7a566', '#b17f45') +
    front(left, top + size, size, rect(1.5, size / 2 - 1, size - 3, 2, '#8d6231')) +
    flat(left, top, size, rect(size / 2 - 1, 0, 2, size, '#b98a50'))

  return (
    flat(x, frontY, 0, rect(0, 0, w, 50, '#c5c8c8', 'rx="3"') + times(7, (i) => rect(50 + i * 50, 0, 0.8, 50, '#a3a8a9'))) +
    chimney(x + 300) +
    chimney(x + 340) +
    boxShade(x, y, w, d, h) +
    flatRoof(x, y, w, d, h, '#e8eef1', roof) +
    front(
      x, frontY, h,
      rect(0, 0, w, h, 'url(#factory-wall)') +
        times(57, (i) => rect(i * 7, 4, 1.2, h - 4, '#3f6f8c', 'opacity=".35"')) +
        rect(0, 0, w, 4, '#f5f9fb') +
        rect(0, h - 5, w, 5, '#56646e') +
        door(30) +
        door(112) +
        rect(200, 34, 24, h - 34, '#f5f9fb') +
        rect(203, 38, 18, 20, 'url(#glass)') +
        times(5, (i) => rect(242 + i * 30, 40, 24, 22, '#f5f9fb') + rect(244.5 + i * 30, 43, 19, 16, 'url(#glass)')) +
        rect(150, 8, 100, 20, '#f5f9fb', 'rx="2"'),
    ) +
    text(x + w / 2 + 3, project(0, frontY, h - 18)[1] + 4, 11, '#2d5670', '綠能工廠', 'font-weight="700" letter-spacing="6"') +
    crate(x + 250, frontY + 12, 20) +
    crate(x + 274, frontY + 14, 16) +
    crate(x + 350, frontY + 10, 22)
  )
}

/** 尚未蓋好的位置 */
function lot(x: number, y: number, w: number, d: number, name: string): string {
  const random = seededRandom(x)
  const [cx, cy] = project(x + w / 2, y + d / 2)
  const corners: [number, number][] = [
    [x + 4, y + 6],
    [x + w - 4, y + 6],
    [x + 4, y + d - 2],
    [x + w - 4, y + d - 2],
  ]
  return (
    flat(
      x, y, 0,
      rect(0, 0, w, d, '#cdb48a', 'rx="6"') +
        rect(5, 5, w - 10, d - 10, '#d8c29b', 'rx="4"') +
        times(40, () => rect(8 + random() * (w - 22), 8 + random() * (d - 14), 3 + random() * 5, 1.6, '#b2966a', 'rx="1" opacity=".55"')) +
        rect(12, 12, w - 24, d - 24, 'none', 'stroke="#fff" stroke-width="1.6" stroke-dasharray="8 6" opacity=".85"'),
    ) +
    corners
      .map((corner) => {
        const [a, b] = project(...corner)
        return rect(a - 2, b - 11, 4, 12, '#e58a3a') + rect(a - 2, b - 8, 4, 3, '#fff')
      })
      .join('') +
    rect(cx - 30, cy, 3, 13, '#80603f') +
    rect(cx + 27, cy, 3, 13, '#80603f') +
    rect(cx - 48, cy - 19, 96, 22, '#fbf6ea', 'rx="3" stroke="#80603f" stroke-width="1.5"') +
    text(cx, cy - 3.5, 13, '#5b4329', `${name}預定地`)
  )
}

// ---- 周邊景物 ----

function ground(): string {
  const random = seededRandom(7)
  const sidewalk = (y: number) =>
    rect(0, y, 1000, 24, '#d9d6cd') +
    times(50, (i) => rect(i * 20, y, 0.8, 24, '#b7b3a9')) +
    rect(0, y + 11.6, 1000, 0.8, '#b7b3a9')
  const onCrosswalk = (x: number) => x > 205 && x < 275
  return flat(
    0, 0, 0,
    rect(0, 0, 1000, 782, 'url(#grass)') +
      times(17, (i) => rect(i * 60, 0, 30, 782, '#fff', 'opacity=".045"')) +
      times(420, (i) => rect(random() * 1000, random() * 782, 1.4, 4, i % 3 ? '#5c9d4b' : '#b5dc87', 'opacity=".65"')) +
      times(46, (i) => circle(random() * 1000, random() * 782, 1.7, ['#fff', '#ffe27a', '#f3a5b5'][i % 3], 'opacity=".9"')) +
      rect(136, 300, 20, 30, '#cfc6b4') +
      times(3, (i) => rect(136, 307 + i * 9, 20, 0.9, '#aea490')) +
      sidewalk(330) +
      sidewalk(426) +
      rect(0, 352, 1000, 3, '#a7a49b') +
      rect(0, 423, 1000, 3, '#a7a49b') +
      rect(0, 355, 1000, 68, '#5a636d') +
      rect(0, 355, 1000, 4, '#4c545d') +
      times(25, (i) => (onCrosswalk(i * 40) ? '' : rect(8 + i * 40, 387.5, 22, 3, '#f2e9c8'))) +
      times(7, (i) => rect(222, 358 + i * 9.2, 50, 5, '#eef0ee')),
  )
}

function tree(x: number, y: number, k = 1): string {
  const [a, b] = project(x, y)
  const leaves: [number, number, number, string][] = [
    [11, -22, 15, '#3a7741'],
    [-12, -22, 15, '#43864a'],
    [0, -15, 14, '#3a7741'],
    [0, -29, 20, '#549a52'],
    [-6, -36, 14, '#65ac5b'],
    [-10, -40, 8, '#7fc06c'],
    [8, -31, 6, '#5fa658'],
    [12, -23, 4.5, '#4a8d4c'],
    [-15, -25, 5, '#62a859'],
    [-1, -19, 5, '#4a8d4c'],
    [-4, -45, 4, '#98d17f'],
    [3, -39, 3.5, '#7fc06c'],
  ]
  return (
    `<ellipse class="shade" cx="${a + 16 * k}" cy="${b + 2 * k}" rx="${27 * k}" ry="${17 * k}"/>` +
    rect(a - 3 * k, b - 16 * k, 6 * k, 17 * k, '#7a5638') +
    leaves.map(([dx, dy, r, fill]) => circle(a + dx * k, b + dy * k, r * k, fill)).join('')
  )
}

function bush(x: number, y: number, k = 1): string {
  const [a, b] = project(x, y)
  return (
    `<ellipse class="shade" cx="${a + 5 * k}" cy="${b}" rx="${14 * k}" ry="${8 * k}"/>` +
    circle(a + 6 * k, b - 4 * k, 7 * k, '#417f46') +
    circle(a - 6 * k, b - 4 * k, 7 * k, '#4f9450') +
    circle(a, b - 7 * k, 8 * k, '#66ad5c') +
    circle(a - 3 * k, b - 10 * k, 3.5 * k, '#8bc976')
  )
}

function fence(x: number, y: number, pickets: number): string {
  const w = pickets * 8
  return (
    shade([[x + 4, y, 0], [x + w, y, 0], [x + w + 6, y + 5, 0], [x + 8, y + 5, 0]]) +
    front(
      x, y, 24,
      rect(0, 6, w, 3, '#e4e1d8') +
        rect(0, 15, w, 3, '#e4e1d8') +
        times(pickets, (i) => `<path d="M${i * 8 + 1.5} 24V4l2.3-4l2.3 4V24Z" fill="#fff"/>`),
    )
  )
}

function lamp(x: number, y: number): string {
  const [a, b] = project(x, y)
  return (
    `<path class="shade" d="M${a} ${b}l34 13l-1 2.5l-34-13Z"/>` +
    `<path d="M${a} ${b}V${b - 52}q0-6 7-6h6" fill="none" stroke="#38444f" stroke-width="3"/>` +
    `<ellipse cx="${a}" cy="${b}" rx="5" ry="3.5" fill="#2c3640"/>` +
    rect(a + 8, b - 63, 19, 8, '#38444f', 'rx="3"') +
    rect(a + 10, b - 56, 15, 2.5, '#ffe9a8', 'rx="1"') +
    `<ellipse class="rain" cx="${a + 17}" cy="${b - 46}" rx="34" ry="28" fill="url(#glow)"/>`
  )
}

/** 水平位置由 CSS 動畫控制 */
function car(y: number, body: string, roof: string, dark: string, direction: 1 | -1): string {
  const b = project(0, y)[1]
  return (
    `<g class="car ${direction === 1 ? 'eastbound' : 'westbound'}">` +
    `<rect class="shade" x="-22" y="${b - 11}" width="52" height="24" rx="6"/>` +
    `<g transform="translate(0 ${b}) scale(${direction * 0.7} 0.7)">` +
    rect(-28, 9, 14, 9, '#23292f', 'rx="4"') +
    rect(14, 9, 14, 9, '#23292f', 'rx="4"') +
    rect(-35, -16, 70, 30, dark, 'rx="8"') +
    rect(-35, -19, 70, 29, body, 'rx="8"') +
    rect(-32, -17, 64, 3, '#fff', 'rx="1.5" opacity=".3"') +
    '<path d="M12 -16L21 -13Q23 -5 21 4L12 7ZM-17 -16L-25 -13Q-27 -5 -25 4L-17 7ZM-15 8H11L16 11H-20Z" fill="url(#glass)"/>' +
    rect(-17, -17, 29, 24, roof, 'rx="4"') +
    rect(-13, -14, 20, 3, '#fff', 'rx="1.5" opacity=".35"') +
    rect(32, -15, 3, 6, '#fff6cf', 'rx="1"') +
    rect(32, 1, 3, 6, '#fff6cf', 'rx="1"') +
    rect(-35, -15, 2.5, 6, '#d6453d', 'rx="1"') +
    rect(-35, 1, 2.5, 6, '#d6453d', 'rx="1"') +
    '</g></g>'
  )
}

// ---- 天氣與漸層 ----

function puddles(): string {
  return [[150, 333, 42], [455, 303, 34], [890, 335, 50]]
    .map(
      ([x, y, r]) =>
        `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.3}" fill="#a9bccb" opacity=".5"/>` +
        `<ellipse cx="${x - r * 0.2}" cy="${y - 1.5}" rx="${r * 0.5}" ry="${r * 0.1}" fill="#e3edf4" opacity=".5"/>`,
    )
    .join('')
}

/** 雲影和雨絲，疊在街景和車子上面 */
export function drawWeather(): string {
  const random = seededRandom(11)
  const clouds = [[170, 110, 250, 120], [560, 330, 280, 120], [880, 150, 220, 130], [260, 560, 260, 110], [900, 570, 200, 110]]
  const drops = times(150, () => {
    const length = 9 + random() * 10
    return `M${fix(random() * 1020)} ${fix(random() * 630)}l${fix(-length * 0.28)} ${fix(length)}`
  })
  const ripples = times(40, () => `<ellipse cx="${fix(random() * 1000)}" cy="${fix(275 + random() * 90)}" rx="5" ry="2.6"/>`)
  return (
    '<rect class="sun" width="1000" height="640" fill="url(#sunlight)"/>' +
    `<g class="cloud">${clouds.map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#cloud-shade)"/>`).join('')}</g>` +
    `<g class="rain" fill="none" stroke="#dbe8f2"><g stroke-width=".9" opacity=".6">${ripples}</g>` +
    `<path d="${drops}" stroke-width="1.3" stroke-linecap="round" opacity=".55"/></g>`
  )
}

/** 效率越高板子顏色越深，第 5 級後不再變化 */
function cellColors(efficiency: number): [string, string] {
  const t = Math.min(efficiency, MAX_SHADE_LEVEL) / MAX_SHADE_LEVEL
  const mix = (from: number[], to: number[]) => `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * t))})`
  return [mix([62, 134, 206], [32, 44, 66]), mix([26, 74, 138], [7, 11, 22])]
}

function definitions(efficiency: number): string {
  const vertical = 'x2="0" y2="1"'
  const diagonal = 'x2="1" y2="1"'
  const linear = (id: string, from: string, to: string, direction = vertical) =>
    `<linearGradient id="${id}" ${direction}><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`
  const radial = (id: string, color: string, opacity: number, attributes = '') =>
    `<radialGradient id="${id}" ${attributes}><stop stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
  return `<defs>${[
    linear('cell', ...cellColors(efficiency), diagonal),
    linear('glass', 'var(--glass-light)', 'var(--glass-dark)', diagonal),
    linear('grass', '#9ccf76', '#7fbd61', diagonal),
    linear('deck', '#bcc5cb', '#a4aeb6', diagonal),
    linear('roof', '#d4714f', '#bb5238'),
    linear('house-wall', '#fbecd0', '#efd8b0'),
    linear('shop-wall', '#f6e3cf', '#e8cdb2'),
    linear('apartment-wall', '#e6ecec', '#cfd8d9'),
    linear('school-wall', '#c9745a', '#b05e47'),
    linear('school-tower', '#fbeacb', '#ecd3a6'),
    linear('factory-wall', '#79b0cd', '#5b93b3'),
    linear('steel', '#eef2f4', '#a7b3bb', 'x2="1" y2="0"'),
    radial('glow', '#ffe9a8', 0.7),
    radial('sunlight', '#fff3b8', 0.2, 'cx="0" cy="0" r=".7"'),
    radial('cloud-shade', '#1d3145', 0.3),
  ].join('')}
<pattern id="tiles" width="12" height="16" patternUnits="userSpaceOnUse"><path d="M0 7.5h12M0 15.5h12" stroke="#8f3a26" opacity=".55"/><path d="M3 0v7.5M9 8v7.5" stroke="#8f3a26" stroke-width=".7" opacity=".45"/><path d="M0 .8h12M0 8.8h12" stroke="#f0a184" stroke-width=".7" opacity=".5"/></pattern>
<pattern id="bricks" width="12" height="10" patternUnits="userSpaceOnUse"><path d="M0 4.6h12M0 9.6h12M3 0v4.6M9 5v4.6" stroke="#8d4432" stroke-width=".6" opacity=".5"/></pattern></defs>`
}

// ---- 組合 ----

/** 車子獨立一層，重畫街景時才不會跳回起點 */
export function drawCars(): string {
  return (
    car(408, '#f3b63f', '#ffd16d', '#b87a17', 1) + car(373, '#4f8fc9', '#83b8e4', '#2f6496', -1)
  )
}

/** 地面與建築；天氣由外層 svg 的 data-weather 控制 */
export function drawStreet(state: State): string {
  const { roofs, extra } = layoutPanels(state.panels)
  const [, shopRoof, apartmentRoof, schoolRoof, factoryRoof] = roofs
  const trees: [number, number, number][] = [
    [30, 110, 1], [110, 95, 0.9], [205, 120, 0.85], [262, 150, 1], [566, 130, 0.95],
    [700, 48, 0.85], [800, 50, 0.9], [905, 120, 1], [960, 170, 0.9],
  ]

  const badge = extra
    ? rect(836, 602, 152, 28, '#fffdf6', 'rx="14" stroke="#80603f" stroke-width="1.5"') +
      text(912, 621, 14, '#5b4329', `另有 ${extra.toLocaleString('zh-TW')} 片`)
    : ''

  return (
    definitions(state.efficiency) +
    '<g class="world">' +
    ground() +
    `<g class="rain">${puddles()}</g>` +
    trees.map((t) => tree(...t)).join('') +
    house(roofs[0].panels) +
    (shopRoof.built ? shop(shopRoof.panels) : lot(290, 160, 240, 140, '商店')) +
    (apartmentRoof.built ? apartment(apartmentRoof.panels) : lot(612, 160, 240, 140, '公寓')) +
    bush(30, 215) + bush(28, 245, 0.8) + bush(256, 240, 0.9) + bush(560, 215) + bush(562, 245, 0.8) +
    fence(30, 322, 13) + fence(160, 322, 9) +
    tree(258, 316, 0.75) + tree(566, 318, 0.85) + tree(890, 300) + bush(935, 300) + bush(960, 312, 0.8) +
    lamp(275, 346) + lamp(590, 346) + lamp(880, 346) +
    (schoolRoof.built ? school(schoolRoof.panels) : lot(70, 510, 380, 215, '學校')) +
    (factoryRoof.built ? factory(factoryRoof.panels) : lot(530, 510, 400, 215, '工廠')) +
    tree(28, 560) + bush(30, 620, 0.9) + tree(32, 690, 0.9) +
    tree(490, 560, 0.95) + bush(490, 620) + tree(492, 700) +
    tree(968, 600) + bush(965, 690) +
    '</g>' +
    badge
  )
}
