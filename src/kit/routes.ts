/** The "Routes" graphic: striped roads that turn through a grid without crossing, with dots travelling along them. */
import { against, dot, r1, type Point } from './shapes'
import type { Picture } from './types'

const STRIPES = 5
/** Right, down, left, up. A direction is an index into this list, so +1 is a right turn. */
const HEADINGS: Point[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]

interface Leg {
  x: number
  y: number
  entering: number
  leaving: number
}

/** One grid cell of road in a unit square, running left to right. Ends reach past the cell a little, so no gap shows between cells. */
function roadTile({ entering, leaving }: Leg, colours: string[]) {
  const turn = (leaving - entering + 4) % 4
  const width = 1 / STRIPES
  let out = ''
  for (let i = 0; i < STRIPES; i++) {
    if (turn === 0) {
      out += `<rect x="-.51" y="${-0.5 + i * width}" width="1.02" height="${width + 0.004}" fill="${colours[i]}"/>`
      continue
    }
    // Corners are nested quarter discs, drawn from the widest in, so inner ones cover outer ones.
    const right = turn === 1
    const colour = colours[right ? i : STRIPES - 1 - i]
    const r = 1 - i * width
    const side = right ? 1 : -1
    out += `<path d="M-.51,${0.5 * side}V${(0.5 - r) * side}H-.5A${r},${r} 0 0 ${right ? 1 : 0} ${r - 0.5},${0.5 * side}V${0.51 * side}H-.51Z" fill="${colour}"/>`
  }
  return out
}

/** Where a traveller is inside a cell, as an offset from its centre, `u` of the way through. */
function pointOnLeg({ entering, leaving }: Leg, u: number): Point {
  const a = HEADINGS[entering]
  const b = HEADINGS[leaving]
  if (entering === leaving) return [(u - 0.5) * a[0], (u - 0.5) * a[1]]
  const angle = (u * Math.PI) / 2
  const along = (k: 0 | 1) => (b[k] - a[k]) / 2 - (b[k] / 2) * Math.cos(angle) + (a[k] / 2) * Math.sin(angle)
  return [along(0), along(1)]
}

export function routes({ w, h, c, rng, t }: Picture) {
  const cell = Math.min(w, h) / 3
  const cols = Math.round(w / cell)
  const rows = Math.round(h / cell)
  const sx = w / cols
  const sy = h / rows
  const small = Math.min(sx, sy)
  const roads = [
    [c.lead, c.ground, c.text, c.ground, c.lead],
    [c.support, c.ground, c.support, c.ground, c.support],
    [c.depth, c.lead, c.depth, c.text, c.depth],
  ]
  const used = new Set<number>()
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows
  const taken = (x: number, y: number) => inside(x, y) && used.has(y * cols + x)
  const place = (leg: Leg, inner: string) => `<g transform="translate(${r1((leg.x + 0.5) * sx)},${r1((leg.y + 0.5) * sy)}) scale(${r1(sx)},${r1(sy)}) rotate(${leg.entering * 90})">${inner}</g>`

  const range = (n: number) => Array.from({ length: n }, (_, i) => i)
  const entrances = rng.shuffle([...range(rows).map((y) => [0, y, 0]), ...range(cols).map((x) => [x, 0, 1]), ...range(rows).map((y) => [cols - 1, y, 2])])

  let out = `<rect x="0" y="0" width="${w}" height="${h}" fill="${c.ground}"/>`
  const trips: Leg[][] = []
  for (const [startX, startY, startHeading] of entrances) {
    if (taken(startX, startY)) continue
    const colours = roads[trips.length % roads.length]
    const legs: Leg[] = []
    let [x, y, entering] = [startX, startY, startHeading]
    while (inside(x, y) && legs.length < 14) {
      used.add(y * cols + x)
      // Straight on is twice as likely as a turn, and a road never leaves by the left edge straight away.
      const options = [0, 0, 1, 3]
        .map((k) => (entering + k) % 4)
        .filter((k) => !taken(x + HEADINGS[k][0], y + HEADINGS[k][1]) && !(x + HEADINGS[k][0] < 0 && legs.length < 3))
      if (!options.length) {
        for (let i = STRIPES; i > 0; i--) out += dot((x + 0.5) * sx, (y + 0.5) * sy, (small / 2) * (i / STRIPES), colours[i - 1])
        break
      }
      const leg = { x, y, entering, leaving: rng.pick(options) }
      legs.push(leg)
      out += place(leg, roadTile(leg, colours))
      x += HEADINGS[leg.leaving][0]
      y += HEADINGS[leg.leaving][1]
      entering = leg.leaving
    }
    trips.push(legs)
  }

  const [ink] = against(c.ground, [c.text, c.lead, c.support, c.depth])
  for (const legs of trips) {
    const travellers = Math.ceil(legs.length / 3)
    for (let i = 0; i < travellers; i++) {
      const at = ((t + i / travellers) % 1) * legs.length
      const leg = legs[Math.floor(at)]
      const [dx, dy] = pointOnLeg(leg, at % 1)
      // Shrink to nothing at both ends, so a dot can jump back to the start unseen.
      const size = Math.min(1, at * 2.5, (legs.length - at) * 2.5) * small
      const [px, py] = [(leg.x + 0.5 + dx) * sx, (leg.y + 0.5 + dy) * sy]
      out += dot(px, py, size * 0.13, c.ground) + dot(px, py, size * 0.085, ink)
    }
  }
  return out
}
