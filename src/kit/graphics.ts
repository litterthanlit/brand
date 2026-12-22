/** Flat, poster-like motifs. One for each subject a project can be about, plus two drawn from its structure. */
import { contrast, luminance, mix } from '../lib/color'
import type { Rng } from '../lib/random'
import { escapeXml } from '../lib/svg'
import { routes } from './routes'
import { against, box, clip, dot, hash, path, polygon, r1, TAU, wave, wrap } from './shapes'
import { codeMark, codeWeave, floorPlan, floorPlanMark } from './structure'
import { cube, cylinder, flower, moon, mosaic, movingPart, stillPart, type PartKind } from './tiles'
import type { Colours, Picture, Project } from './types'

export interface Graphic {
  name: string
  idea(project: Project): string
  draw(picture: Picture): string
  /** The same idea as a logo, drawn in the lead colour inside a square of side `s`. */
  mark(s: number, project: Project, c: Colours, t: number): string
}

const all = (c: Colours) => [c.ground, c.lead, c.support, c.depth, c.text]
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Pick a colour that differs from the last one, if one retry can find it. */
function pickNext(rng: Rng, colours: string[], last: string) {
  const first = rng.pick(colours)
  return first === last ? rng.pick(colours) : first
}

const forms: Graphic = {
  name: 'Forms',
  idea: ({ units }) => `One rule, many results. Each form is one of the ${count(units.list.length, 'file', 'files')} in ${units.dir || 'the project'}, shaped by its own name.`,
  draw({ w, h, project, c, rng, t }) {
    const names = project.units.list.length ? project.units.list.map((u) => u.name) : [project.name]
    let last = ''
    let i = rng.int(0, 50)
    return mosaic(w, h, 4, rng)
      .map((tile) => {
        const large = tile.n > 1
        let id = hash(names[i++ % names.length] + project.name)
        // Plain three and four petal flowers look empty at large sizes.
        while (large && (id % 6 < 2 || (id >>> 12) % 4 === 0)) id = hash(`${id}x`)
        const ground = pickNext(rng, [c.ground, c.lead, c.support, c.depth, c.text, c.ground], last)
        last = ground
        const strong = against(ground, all(c)).filter((x) => contrast(x, ground) > 1.7)
        const fill = rng.pick(strong.slice(0, 3))
        const [cx, cy, r] = [tile.x + tile.w / 2, tile.y + tile.h / 2, Math.min(tile.w, tile.h) * 0.46]
        const petals = (radius: number, colour: string, direction = 1) => polygon(flower(cx, cy, radius, id, t, direction), colour)
        let heart = (id >>> 6) % 3 ? dot(cx, cy, r * 0.26, ground) : petals(r * 0.45, ground, -1)
        if (large) {
          const [middle = ground] = against(fill, [c.lead, c.support, c.ground, c.depth]).filter((x) => x !== ground)
          heart = petals(r * 0.62, middle, -1) + petals(r * 0.3, ground)
        }
        return box(tile.x - 0.5, tile.y - 0.5, tile.w + 1, tile.h + 1, ground) + petals(r, fill) + heart
      })
      .join('')
  },
  mark(s, project, c, t) {
    const id = (hash(project.name) | 16) >>> 0
    return polygon(flower(s / 2, s / 2, s / 2, id, t), c.lead) + polygon(flower(s / 2, s / 2, s * 0.24, id, t, -1), c.ground)
  },
}

const routing: Graphic = {
  name: 'Routes',
  idea: ({ units }) => `Requests come in, get routed, and arrive. The lines turn through a grid the way traffic moves through ${count(units.list.length, 'module', 'modules')}.`,
  draw: routes,
  mark: (s, _, c) =>
    [1, 0.68, 0.36].map((k, i) => path(`M0,${r1(s)}V${r1(s - s * k)}A${r1(s * k)},${r1(s * k)} 0 0 1 ${r1(s * k)},${r1(s)}Z`, i === 1 ? c.ground : c.lead)).join(''),
}

const moons: Graphic = {
  name: 'Moons',
  idea: () => 'Seven across, like a week. The moon fills and empties across the days, and one day is marked.',
  draw({ w, h, project, c, rng, t }) {
    const cols = w / h > 2.4 ? 14 : 7
    const sx = w / cols
    const rows = Math.max(2, Math.round(h / sx))
    const sy = h / rows
    const r = Math.min(sx, sy) * 0.4
    const today = rng.int(cols, cols * rows - 2)
    const start = rng()
    const [lightest] = all(c).sort((a, b) => luminance(b) - luminance(a))
    const bands = [c.ground, c.depth, c.support, c.lead]
    let out = ''
    for (let y = 0; y < rows; y++) {
      const ground = bands[(y + (hash(project.name) % 4)) % 4]
      const [lit] = against(ground, [c.lead, c.support, c.ground, c.text, lightest])
      const dark = mix(ground, luminance(ground) > 0.3 ? c.text : lightest, 0.16)
      const [marker] = against(ground, [c.lead, c.support, c.depth, c.ground])
      out += box(0, y * sy, w, sy + 1, ground)
      for (let x = 0; x < cols; x++) {
        const day = y * cols + x
        const [cx, cy] = [(x + 0.5) * sx, (y + 0.5) * sy]
        out +=
          day === today
            ? dot(cx, cy, r * (1.18 + 0.08 * wave(t * 2)), marker) + dot(cx, cy, r * 0.5, ground)
            : moon(cx, cy, r, ((day + 0.5) / 28 + start + t) % 1, dark, lit)
      }
    }
    return out
  },
  mark: (s, _, c, t) => moon(s / 2, s / 2, s / 2, (0.36 + t) % 1, mix(c.ground, c.lead, 0.35), c.lead),
}

const stacks: Graphic = {
  name: 'Stacks',
  idea: ({ units }) => `Data is kept in layers. Each stack is a file${units.dir ? ` in ${units.dir}` : ''}, and taller stacks are bigger files.`,
  draw({ w, h, project, c, rng, t }) {
    const sizes = (project.units.list.length > 3 ? project.units.list : project.files).slice(0, 40).map((f) => Math.sqrt(f.size))
    if (!sizes.length) sizes.push(1)
    const biggest = Math.max(...sizes)
    const short = Math.min(w, h)
    const rx = short * 0.2
    const ry = rx * 0.4
    const height = short * 0.085
    const pitch = rx * 2.16
    const colours = [c.lead, c.support, c.depth, c.text].filter((x) => x !== c.ground)
    const shade = (x: string) => mix(x, luminance(x) > 0.05 ? '#000000' : '#ffffff', 0.24)
    let out = box(0, 0, w, h, c.ground)
    let k = rng.int(0, 30)
    for (let row = 0; row < 3; row++) {
      for (let i = -1; i <= Math.ceil(w / pitch); i++) {
        const levels = 2 + Math.round((sizes[k++ % sizes.length] / biggest) * (row === 0 ? 7 : 5))
        const cx = (i + (row % 2 ? 0.5 : 0)) * pitch + rx * 0.4
        const base = h * (0.62 + row * 0.32)
        const first = rng.int(0, 3)
        const sliding = rng.chance(0.4) ? rng.int(1, levels - 1) : -1
        const spacing = height * (1.1 + 0.07 * wave(t + i * 0.11 + row * 0.3))
        for (let j = 0; j < levels; j++) {
          const colour = colours[(first + (levels > 5 ? j >> 1 : j)) % colours.length]
          const slide = j === sliding ? rx * 0.42 * wave(t + k * 0.137) : 0
          out += cylinder(cx + slide, base - (j + 1) * spacing, rx, ry, height, colour, shade(colour))
        }
      }
    }
    return out
  },
  mark: (s, _, c, t) =>
    [2, 1, 0]
      .map((j) => cylinder(s / 2 + (j === 1 ? 0.09 : -0.05) * s * Math.cos(TAU * t), s * (0.19 + j * 0.235), s * 0.42, s * 0.165, s * 0.18, c.lead, mix(c.lead, c.ground, 0.42)))
      .join(''),
}

const blocks: Graphic = {
  name: 'Blocks',
  idea: () => 'Solid blocks on a grid, lit from one side. Heights come from real file sizes.',
  draw({ w, h, project, c, rng, t }) {
    const sizes = project.files.length ? project.files.map((f) => Math.log(f.size + 2)) : [1]
    const biggest = Math.max(...sizes)
    const s = Math.min(w, h) * 0.15
    const colours = [c.lead, c.support, c.depth, c.text]
    let out = box(0, 0, w, h, c.ground)
    for (let row = -2; row < Math.ceil((h / s) * 2) + 8; row++) {
      for (let i = -1; i < w / s / 2 + 1; i++) {
        const kind = rng()
        const colour = colours[Math.floor(rng() * 3.4)]
        if (kind < 0.1) continue
        const flat = kind < 0.28
        const rise = (kind < 0.8 ? 1.4 : 3.2) * (0.72 + 0.28 * wave(t - row * 0.05 - i * 0.09))
        const z = flat ? 0 : (sizes[(row * 7 + i * 3 + 90) % sizes.length] / biggest) * s * rise
        const faces: [string, string, string] = [mix(colour, '#ffffff', 0.12), mix(colour, '#000000', 0.14), mix(colour, '#000000', 0.42)]
        out += cube(i * 2 * s + (row % 2 ? s : 0), (row * s) / 2, s, z, faces)
      }
    }
    return out
  },
  mark: (s, _, c, t) => cube(s / 2, s * 0.75, s / 2, s * (0.42 + 0.08 * Math.cos(TAU * t)), [c.lead, mix(c.lead, c.ground, 0.3), mix(c.lead, c.ground, 0.58)]),
}

/** One half-wave of a vibrating string: a leaf shape between two still points. */
const leaf = (x: number, y: number, w: number, k: number, fill: string, bend = 0.32) => {
  const [a, b] = [r1(x + w * bend), r1(x + w * (1 - bend))]
  const [start, end] = [`${r1(x)},${r1(y)}`, `${r1(x + w)},${r1(y)}`]
  return path(`M${start}C${a},${r1(y - k)} ${b},${r1(y - k)} ${end}C${b},${r1(y + k)} ${a},${r1(y + k)} ${start}Z`, fill)
}

const strings: Graphic = {
  name: 'Strings',
  idea: () => 'The harmonic series. One string moves as one wave, then two, then three. Every note is built from these.',
  draw({ w, h, project, c, rng, t }) {
    const rows = Math.max(3, Math.round((h / Math.min(w, h)) * 6))
    const rowH = h / rows
    const visible = [c.lead, c.support, c.text, c.depth].filter((x) => contrast(x, c.ground) > 1.35)
    const upsideDown = rng.chance(0.5)
    const fewest = w > h * 1.4 ? 2 : 1
    let out = ''
    for (let r = 0; r < rows; r++) {
      const ground = r % 3 === 2 ? c.depth : c.ground
      const waves = fewest + (upsideDown ? rows - 1 - r : r)
      const length = w / waves
      const y = (r + 0.5) * rowH
      const odd = r % 2
      const pair = [visible[r % visible.length], visible[(r + 1 + (hash(project.name) % 2)) % visible.length]]
      out += box(0, r * rowH, w, rowH + 1, ground)
      for (let i = 0; i < waves; i++) {
        const swing = Math.cos(TAU * (t * (1 + odd) + i * 0.5 * odd + r * 0.13)) ** 2
        const k = rowH * 0.66 * (0.42 + 0.58 * swing)
        const colour = pair[i % 2]
        const fill = colour === ground ? against(ground, [c.lead, c.support, c.ground])[0] : colour
        out += leaf(i * length, y, length, k, fill)
        if (length > rowH * 1.6) out += leaf(i * length + length * 0.17, y, length * 0.66, k * 0.5, ground, 0.35)
      }
    }
    return out
  },
  mark: (s, _, c, t) =>
    [1, 2, 3]
      .flatMap((waves, r) => {
        const k = s * 0.2 * (0.35 + 0.65 * Math.cos(TAU * t + r * 0.6 * wave(t)) ** 2)
        return Array.from({ length: waves }, (_x, i) => leaf((i * s) / waves, s * (0.18 + r * 0.32), s / waves, k, c.lead, 0.3))
      })
      .join(''),
}

const GLYPH_FONT = 'Young Serif'
let ruler: CanvasRenderingContext2D | null = null

/** Ink bounds of a glyph at size 1, so punctuation can be centred by what is visible. */
function inkBounds(glyph: string) {
  ruler ??= document.createElement('canvas').getContext('2d')!
  ruler.font = `200px '${GLYPH_FONT}'`
  const m = ruler.measureText(glyph)
  return {
    up: m.actualBoundingBoxAscent / 200,
    h: (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 200,
    w: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 200,
  }
}

const glyphs: Graphic = {
  name: 'Glyphs',
  idea: () => 'The marks people type, set as large as posters, next to the text they turn into.',
  draw({ w, h, c, rng, t }) {
    const marks = rng.shuffle(['#', '*', '>', '[ ]', '_', '`', '1.', '!', '**', '-'])
    let used = 0
    let last = ''
    return mosaic(w, h, 4, rng, 0.8)
      .map((tile, k) => {
        const ground = pickNext(rng, [c.ground, c.lead, c.support, c.depth, c.ground], last)
        last = ground
        const ink = rng.pick(against(ground, all(c)).slice(0, 2))
        let out = box(tile.x, tile.y, tile.w + 1, tile.h + 1, ground)
        if (tile.n > 1 || rng.chance(0.4)) {
          const glyph = marks[used++ % marks.length]
          const b = inkBounds(glyph)
          const size = Math.min((tile.h * 0.7) / b.h, (tile.w * 0.74) / b.w, tile.h * 2.1)
          const [cx, cy] = [r1(tile.x + tile.w / 2), r1(tile.y + tile.h / 2)]
          const tilt = r1(9 * wave(t + k * 0.17))
          out += `<g transform="rotate(${tilt} ${cx} ${cy})"><text x="${cx}" y="${r1(cy + size * (b.up - b.h / 2))}" font-family="${GLYPH_FONT}" font-size="${r1(size)}" text-anchor="middle" fill="${ink}">${escapeXml(glyph)}</text></g>`
          return clip(tile.x, tile.y, tile.w, tile.h, out)
        }
        const lines = 5
        const gap = tile.h / (lines + 1.6)
        for (let j = 0; j < lines; j++) {
          const full = tile.w * (j === lines - 1 ? 0.3 + rng() * 0.2 : 0.62 + rng() * 0.12)
          out += box(tile.x + tile.w * 0.14, tile.y + gap * (j + 1), full * (0.62 + 0.38 * Math.cos(TAU * (t - j * 0.07 - k * 0.11))), gap * 0.52, ink)
        }
        return out
      })
      .join('')
  },
  mark(s, _, c) {
    const bar = s * 0.17
    return box(s * 0.22, 0, bar, s, c.lead) + box(s * 0.61, 0, bar, s, c.lead) + box(0, s * 0.22, s, bar, c.lead) + box(0, s * 0.61, s * 0.61 + bar, bar, c.lead)
  },
}

const arrows: Graphic = {
  name: 'Arrows',
  idea: () => 'The prompt, repeated until it picks up speed. The block at the end is the cursor, waiting.',
  draw({ w, h, project, c, rng, t }) {
    const rows = Math.max(1, Math.round((h / Math.min(w, h)) * 2 + rng.int(0, 1)))
    const rowH = h / rows
    const shrink = 0.9
    let out = box(0, 0, w, h, c.ground)
    for (let r = 0; r < rows; r++) {
      const ground = [c.ground, c.depth, c.lead][(r + (hash(project.name) % 3)) % 3]
      const colours = against(ground, [c.lead, c.support, c.text, c.ground])
        .filter((x) => contrast(x, ground) > 1.6)
        .slice(0, 3)
      const y = r * rowH
      const tip = rowH * 0.5
      const end = w - rowH * (rng.chance(0.5) ? 0.9 : 0.55)
      const widest = rowH * 0.42
      let row = box(0, y, w, rowH + 1, ground)
      // Each arrow is 0.9 of the one before. One loop moves every arrow along by a whole colour cycle.
      for (let i = -2; i < 90; i++) {
        const place = i - t * colours.length
        const aw = widest * shrink ** place
        const x = end - 14.5 * widest * (1 - shrink ** place)
        if (x < -tip || aw < 0.4) break
        const left = x - aw - tip
        const colour = colours[wrap(i, colours.length)]
        row += polygon([[left, y], [left + aw, y], [left + aw + tip, y + rowH / 2], [left + aw, y + rowH], [left, y + rowH], [left + tip, y + rowH / 2]], colour)
      }
      row += box(end, y, w - end, rowH + 1, ground)
      if ((t * 4 + 0.3) % 1 < 0.62) row += box(end + rowH * 0.12, y + rowH * 0.2, rowH * 0.32, rowH * 0.6, colours[r % colours.length])
      out += clip(0, y, w, rowH, row)
    }
    return out
  },
  mark: (s, _, c) =>
    polygon([[0, s * 0.12], [s * 0.26, s * 0.12], [s * 0.6, s * 0.5], [s * 0.26, s * 0.88], [0, s * 0.88], [s * 0.34, s * 0.5]], c.lead) +
    box(s * 0.68, s * 0.12, s * 0.28, s * 0.76, c.lead),
}

interface ArcStyle {
  colours: string[]
  rng: Rng
  smallest: number
  /** -1 to 1. Arcs flatten through 0 and come out on the other side. */
  flip: number
}

/** A half disc on a line, holding smaller half discs on the same line. */
function nestedArcs(x: number, y: number, w: number, up: boolean, depth: number, style: ArcStyle, i: number): string {
  if (w < style.smallest || depth < 0) return ''
  const { colours, rng, flip } = style
  const r = w / 2
  let out = path(`M${r1(x)},${r1(y)}a${r1(r)},${r1(Math.max(0.1, r * Math.abs(flip)))} 0 0 ${up === flip > 0 ? 1 : 0} ${r1(w)},0z`, colours[i % colours.length])
  const parts = rng.pick([1, 2, 2, 3])
  if (parts === 1) return out + nestedArcs(x + w * 0.16, y, w * 0.68, up, depth - 1, style, i + 1)
  const cuts = [0, ...Array.from({ length: parts - 1 }, () => rng.range(0.25, 0.75)).sort((a, b) => a - b), 1]
  for (let k = 0; k < parts; k++) out += nestedArcs(x + cuts[k] * w, y, (cuts[k + 1] - cuts[k]) * w, up, depth - 1, style, i + 1 + (k % 2))
  return out
}

const arcs: Graphic = {
  name: 'Arcs',
  idea: () => 'A chain of thoughts, each one holding smaller ones. Every arc links two points on the same line.',
  draw({ w, h, project, c, rng, t }) {
    const rows = Math.max(1, Math.round((h / Math.min(w, h)) * 2))
    const rowH = Math.round(h / rows)
    let out = box(0, 0, w, h, c.ground)
    for (let r = 0; r < rows; r++) {
      const ground = [c.ground, c.depth, c.support][(r + (hash(project.name) % 2)) % 3]
      const colours = against(ground, [c.lead, c.text, c.support, c.ground, c.depth]).slice(0, 4)
      const line = r * rowH + rowH / 2
      let row = box(0, r * rowH, w, rowH + 1, ground)
      let x = -rowH * rng() * 0.5
      let up = rng.chance(0.5)
      while (x < w) {
        const d = rowH * rng.pick([0.98, 0.98, 0.62, 0.36])
        const turn = Math.cos(TAU * (t + x / (rowH * 9) + r * 0.2))
        // The root makes arcs hurry through the flat moment, where there is little to see.
        const style = { colours, rng, smallest: rowH * 0.13, flip: Math.sign(turn) * Math.abs(turn) ** 0.6 }
        row += nestedArcs(x, line, d, up, 3, style, rng.int(0, 1))
        if (d > rowH * 0.6 && rng.chance(0.6)) row += nestedArcs(x + d * rng.pick([0.62, -0.18]), line, d * 0.56, !up, 2, style, 1)
        x += d
        up = !up
      }
      out += clip(0, r * rowH, w, rowH, row)
    }
    return out
  },
  mark: (s, _, c) =>
    path(`M0,${r1(s * 0.5)}a${r1(s / 2)},${r1(s / 2)} 0 0 1 ${r1(s)},0h${r1(-s * 0.36)}a${r1(s * 0.32)},${r1(s * 0.32)} 0 0 0 ${r1(-s * 0.64)},0z`, c.lead) +
    path(`M${r1(s)},${r1(s * 0.5)}a${r1(s * 0.32)},${r1(s * 0.32)} 0 0 1 ${r1(-s * 0.64)},0z`, c.lead),
}

const parts: Graphic = {
  name: 'Tiles',
  idea: ({ units }) => `A kit of parts. A few simple shapes that fit together in any order, like the ${units.list.length || 'many'} pieces inside.`,
  draw: ({ w, h, c, rng, t }) =>
    mosaic(w, h, 4, rng)
      .map((tile, i) => {
        const ground = rng.pick([c.ground, c.lead, c.support, c.depth])
        const fill = rng.pick(against(ground, all(c)).slice(0, 3))
        // the golden ratio spreads the start times evenly without a visible pattern
        return movingPart(tile, ground, fill, rng.int(0, 5) as PartKind, rng.int(0, 3), t, (i * 0.381966) % 1)
      })
      .join(''),
  mark: (s, _, c) =>
    stillPart(0, 0, s / 2, s / 2, c.lead, 0, 2) + stillPart(s / 2, 0, s / 2, s / 2, c.lead, 1, 0) + box(0, s / 2, s / 2, s / 2, c.lead) + stillPart(s / 2, s / 2, s / 2, s / 2, c.lead, 0, 0),
}

const plan: Graphic = {
  name: 'Floor plan',
  idea: () => 'Your folders as rooms and your files as furniture. Bigger files take more floor. Each file type has its own shape.',
  draw: floorPlan,
  mark: (s, project, c) => floorPlanMark(s, project, c),
}

const weave: Graphic = {
  name: 'Code weave',
  idea: () => 'Your two largest source files with the letters removed. Every bar keeps the length and indent of a real line.',
  draw: (picture) => codeWeave(picture) ?? parts.draw(picture),
  mark: (s, project, c) => codeMark(s, project, c),
}

export const GRAPHICS = { forms, routes: routing, moons, stacks, blocks, strings, glyphs, arrows, arcs, tiles: parts, plan, weave }
export type GraphicId = keyof typeof GRAPHICS
