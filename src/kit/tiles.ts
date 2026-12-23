/** Shared building blocks for the graphic motifs: a mosaic layout, flowers, solids and turning tiles. */
import type { Rng } from '../lib/random'
import { box, clip, dot, ellipse, path, polygon, r1, TAU, wave, type Point } from './shapes'

export interface Tile {
  x: number
  y: number
  w: number
  h: number
  /** Size in grid cells. */
  n: number
}

/** Fill a frame with square tiles of one to three cells, `short` cells along the short side. */
export function mosaic(w: number, h: number, short: number, rng: Rng, big = 0.5): Tile[] {
  const cell = Math.min(w, h) / short
  const cols = Math.ceil(w / cell - 0.05)
  const rows = Math.ceil(h / cell - 0.05)
  const used = new Uint8Array(cols * rows)
  const tiles: Tile[] = []
  const free = (x: number, y: number, n: number) => {
    if (x + n > cols || y + n > rows) return false
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (used[(y + j) * cols + x + i]) return false
    return true
  }
  const take = (x: number, y: number, n: number) => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) used[(y + j) * cols + x + i] = 1
    const left = Math.round((x * w) / cols)
    const top = Math.round((y * h) / rows)
    tiles.push({ x: left, y: top, w: Math.round(((x + n) * w) / cols) - left, h: Math.round(((y + n) * h) / rows) - top, n })
  }
  const least = Math.min(cols, rows)
  if (least >= 3) {
    const n = least >= 4 ? 3 : 2
    take(rng.int(0, cols - n), rng.int(0, rows - n), n)
  }
  for (let k = 0; k < cols * rows * big * 0.3; k++) {
    const x = rng.int(0, Math.max(0, cols - 2))
    const y = rng.int(0, Math.max(0, rows - 2))
    if (free(x, y, 2)) take(x, y, 2)
  }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (free(x, y, 1)) take(x, y, 1)
  return tiles.sort((a, b) => b.n - a.n)
}

const PETALS = [3, 4, 5, 6, 8, 12]

/** A flower whose petal count, shape and depth come from a hash. It turns by whole petals, so the loop closes. */
export function flower(cx: number, cy: number, r: number, h: number, t: number, direction = 1): Point[] {
  const petals = PETALS[h % 6]
  const kind = (h >>> 4) % 4
  const depth = [0.18, 0.3, 0.42, 0.24][(h >>> 12) % 4]
  const turn = (((h >>> 8) % 8) * Math.PI) / 8 + (direction * t * TAU * (petals > 5 ? 2 : 1)) / petals
  return Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * TAU
    const c = Math.cos(petals * a)
    let k: number
    if (kind === 0) k = 1 - depth + depth * c
    else if (kind === 1) k = 1 - depth * 1.5 * (1 - Math.abs(Math.cos((petals * a) / 2)))
    else if (kind === 2) k = 1 - depth + depth * Math.tanh(c * 5)
    else k = 1 - depth * 1.3 * Math.abs((((petals * a) / Math.PI) % 2) - 1)
    return [cx + Math.cos(a + turn) * r * k, cy + Math.sin(a + turn) * r * k] as const
  })
}

export const cylinder = (cx: number, y: number, rx: number, ry: number, height: number, top: string, side: string) =>
  path(`M${r1(cx - rx)},${r1(y)}v${r1(height)}a${r1(rx)},${r1(ry)} 0 0 0 ${r1(2 * rx)},0v${r1(-height)}z`, side) + ellipse(cx, y, rx, ry, top)

/** An isometric block standing on (x, y), lit from the top left. */
export const cube = (x: number, y: number, s: number, z: number, [top, left, right]: [string, string, string]) =>
  polygon([[x, y - z - s / 2], [x + s, y - z], [x, y - z + s / 2], [x - s, y - z]], top) +
  polygon([[x - s, y - z], [x, y - z + s / 2], [x, y + s / 2], [x - s, y]], left) +
  polygon([[x + s, y - z], [x, y - z + s / 2], [x, y + s / 2], [x + s, y]], right)

/** The moon at `phase` 0 to 1: new, waxing, full, waning. */
export function moon(cx: number, cy: number, r: number, phase: number, dark: string, lit: string) {
  const k = Math.cos(phase * TAU)
  const waxing = phase < 0.5
  const inner = waxing ? k > 0 : k < 0
  const top = `${r1(cx)},${r1(cy - r)}`
  return (
    dot(cx, cy, r, dark) +
    path(`M${top}A${r1(r)},${r1(r)} 0 0 ${waxing ? 1 : 0} ${r1(cx)},${r1(cy + r)}A${r1(Math.abs(k) * r)},${r1(r)} 0 0 ${inner ? 0 : 1} ${top}Z`, lit)
  )
}

/** Quarter circle, ellipse, stripes, triangle, dots, half circle. */
export type PartKind = 0 | 1 | 2 | 3 | 4 | 5

/** One simple shape filling a square cell. `beat` scales stripe and dot weight. */
function partShape(kind: PartKind, x: number, y: number, w: number, h: number, turn: number, fill: string, beat: (i: number) => number) {
  const [l, t, r, b] = [x, y, x + w, y + h]
  switch (kind) {
    case 0: {
      const [cx, cy, sx, sy] = [[l, t, 1, 1], [r, t, -1, 1], [r, b, -1, -1], [l, b, 1, -1]][turn]
      return path(`M${r1(cx)},${r1(cy)}h${r1(sx * w)}A${r1(w)},${r1(h)} 0 0 ${sx * sy > 0 ? 1 : 0} ${r1(cx)},${r1(cy + sy * h)}Z`, fill)
    }
    case 1:
      return ellipse(x + w / 2, y + h / 2, w * 0.42, h * 0.42, fill)
    case 2:
      return [0, 1, 2, 3].map((i) => (turn % 2 ? box(x + (w * i) / 4, y, (w / 8) * beat(i), h, fill) : box(x, y + (h * i) / 4, w, (h / 8) * beat(i), fill))).join('')
    case 3: {
      const corners: Point[] = [[l, t], [r, t], [r, b], [l, b]]
      const missing = [2, 3, 0, 1][turn]
      return polygon(corners.filter((_, i) => i !== missing), fill)
    }
    case 4: {
      let out = ''
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out += dot(x + (w * (i + 0.5)) / 3, y + (h * (j + 0.5)) / 3, Math.min(w, h) * 0.09 * beat(i + j), fill)
      return out
    }
    case 5: {
      const [edge, sweep] = turn % 2 ? [t, 1] : [b, 0]
      return path(`M${r1(l)},${r1(edge)}h${r1(w)}A${r1(w / 2)},${r1(h / 2)} 0 0 ${sweep} ${r1(l)},${r1(edge)}Z`, fill)
    }
  }
}

/** Four quarter turns per loop, each with a rest, so it reads as a mechanism and not a spin. */
function quarterTurns(phase: number) {
  const v = (phase % 1) * 4
  const i = Math.floor(v)
  const e = Math.min(1, (v - i) * 2.2)
  return i + e * e * (3 - 2 * e)
}

/** A shape on a tile, still. Long tiles repeat the shape along their length. */
export function stillPart(x: number, y: number, w: number, h: number, fill: string, kind: PartKind, turn: number) {
  const cells = Math.max(1, Math.round(Math.max(w, h) / Math.min(w, h)))
  const [dx, dy] = w >= h ? [w / cells, 0] : [0, h / cells]
  let out = ''
  for (let i = 0; i < cells; i++) out += partShape(kind, x + i * dx, y + i * dy, dx || w, dy || h, (turn + i) % 4, fill, () => 1)
  return out
}

/** The same shape in motion. `offset` staggers neighbours. */
export function movingPart(tile: Omit<Tile, 'n'>, background: string, fill: string, kind: PartKind, turn: number, t: number, offset: number) {
  const { x, y, w, h } = tile
  const cells = Math.max(1, Math.round(Math.max(w, h) / Math.min(w, h)))
  const [dx, dy] = w >= h ? [w / cells, 0] : [0, h / cells]
  let out = box(x, y, w + 0.6, h + 0.6, background)
  for (let i = 0; i < cells; i++) {
    const [cx, cy, cw, ch] = [x + i * dx, y + i * dy, dx || w, dy || h]
    const phase = t + offset + i * 0.13
    const way = (turn + i) % 4
    if (kind === 0 || kind === 3 || kind === 5) {
      const spin = `translate(${r1(cx + cw / 2)},${r1(cy + ch / 2)}) scale(${r1(cw * 10) / 1000},${r1(ch * 10) / 1000}) rotate(${r1(quarterTurns(phase) * 90)})`
      out += clip(cx, cy, cw, ch, `<g transform="${spin}">${partShape(kind, -50, -50, 100, 100, way, fill, () => 1)}</g>`)
    } else if (kind === 1) {
      const k = 0.82 + 0.18 * wave(phase)
      out += partShape(1, cx + (cw * (1 - k)) / 2, cy + (ch * (1 - k)) / 2, cw * k, ch * k, way, fill, () => 1)
    } else {
      out += partShape(kind, cx, cy, cw, ch, way, fill, (i) => 1 + 0.5 * wave(phase - i * 0.12))
    }
  }
  return out
}
