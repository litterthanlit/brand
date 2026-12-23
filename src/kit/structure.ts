/** Two graphic motifs that show how the project is built: its folders as a floor plan, and its code as woven lines. */
import { contrast, mix } from '../lib/color'
import { against, box, hash, wave } from './shapes'
import { movingPart, stillPart, type PartKind } from './tiles'
import type { Colours, Picture, Project, RepoFile } from './types'

const BINARY = /\.(woff2?|png|jpe?g|gif|ico|wasm)$/i

export interface Room {
  name: string
  files: RepoFile[]
  weight: number
}

const weightOf = (f: RepoFile) => Math.sqrt(f.size) + 8

/** The project's main folders, at the shallowest depth where no single folder dominates. */
export function rooms(project: Project): Room[] {
  const files = project.files.filter((f) => !BINARY.test(f.path))
  let groups = new Map<string, RepoFile[]>()
  for (let depth = 1; depth <= 4; depth++) {
    groups = new Map()
    for (const f of files) {
      const parts = f.path.split('/')
      const key = parts.slice(0, Math.min(depth, parts.length - 1)).join('/') || 'root'
      groups.set(key, [...(groups.get(key) ?? []), f])
    }
    const sizes = [...groups.values()].map((g) => g.reduce((sum, f) => sum + Math.sqrt(f.size), 0))
    if (groups.size >= 3 && Math.max(...sizes) / sizes.reduce((a, b) => a + b, 0) < 0.62) break
  }
  return [...groups]
    .map(([name, list]) => {
      const biggest = list.sort((a, b) => b.size - a.size).slice(0, 26)
      return { name, files: biggest, weight: biggest.reduce((sum, f) => sum + weightOf(f), 0) }
    })
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 7)
}

type Place<T> = (item: T, x: number, y: number, w: number, h: number) => void

/** Divide a rectangle between items by weight, always cutting the longer side. */
function divide<T>(items: T[], x: number, y: number, w: number, h: number, weigh: (item: T) => number, place: Place<T>) {
  if (items.length === 0) return
  if (items.length === 1) return place(items[0], x, y, w, h)
  const total = items.reduce((sum, item) => sum + weigh(item), 0)
  let first = weigh(items[0])
  let count = 1
  while (count < items.length - 1 && first + weigh(items[count]) <= total * 0.55) first += weigh(items[count++])
  const share = first / total
  const [a, b] = [items.slice(0, count), items.slice(count)]
  if (w >= h) {
    divide(a, x, y, w * share, h, weigh, place)
    divide(b, x + w * share, y, w * (1 - share), h, weigh, place)
  } else {
    divide(a, x, y, w, h * share, weigh, place)
    divide(b, x, y + h * share, w, h * (1 - share), weigh, place)
  }
}

/** File types get their own shape: markup, styles, native code, config, everything else. Prose is drawn as text lines. */
function shapeOf(path: string): PartKind | 'prose' {
  if (/\.(tsx|jsx|vue|svelte|html)$/i.test(path)) return 1
  if (/\.(css|scss)$/i.test(path)) return 2
  if (/\.(json|ya?ml|toml|lock)$/i.test(path) || /(^|\/)\./.test(path)) return 4
  if (/\.(md|txt)$/i.test(path)) return 'prose'
  if (/\.(c|cc|cpp|h|hpp|rs|go)$/i.test(path)) return 3
  return hash(path) % 3 ? 0 : 5
}

export function floorPlan({ w, h, project, c, rng, t }: Picture) {
  const short = Math.min(w, h)
  const gap = short * 0.012
  const grounds = rng.shuffle([c.lead, c.support, c.ground, c.depth, c.text])
  let out = box(0, 0, w, h, c.text)
  let i = 0
  divide(rooms(project), gap, gap, w - gap, h - gap, (r) => r.weight, (room, x, y, roomW, roomH) => {
    const [rw, rh] = [roomW - gap, roomH - gap]
    const ground = grounds[i++ % grounds.length]
    const inks = against(ground, [c.lead, c.support, c.ground, c.depth, c.text])
      .filter((x) => contrast(x, ground) > 1.5)
      .slice(0, 3)
    out += box(x, y, rw, rh, ground)
    const most = Math.max(1, Math.floor((rw * rh) / (short * 0.07) ** 2))
    divide(room.files.slice(0, most), x, y, rw, rh, weightOf, (file, fx, fy, fw, fh) => {
      const kind = shapeOf(file.path)
      const id = hash(file.path)
      const ink = inks[id % inks.length]
      const floor = (id >>> 5) % 3 === 0 ? mix(ground, inks[0], 0.12) : ground
      if (kind !== 'prose') {
        out += movingPart({ x: fx, y: fy, w: fw, h: fh }, floor, ink, kind, (id >>> 3) % 4, t, (id % 97) / 97)
        return
      }
      out += box(fx, fy, fw + 0.6, fh + 0.6, floor)
      const lines = Math.max(2, Math.min(7, Math.round(fh / (short * 0.022))))
      const pitch = fh / (lines + 0.6)
      for (let j = 0; j < lines; j++) out += box(fx + fw * 0.12, fy + pitch * (j + 0.7), fw * (0.4 + ((id >>> j) % 5) * 0.09), pitch * 0.42, inks[0])
    })
  })
  return out
}

export function floorPlanMark(s: number, project: Project, c: Colours) {
  const gap = s * 0.05
  const kinds: PartKind[] = [0, 1, 5, 0, 3]
  let out = ''
  let i = 0
  divide(rooms(project).slice(0, 5), 0, 0, s + gap, s + gap, (r) => r.weight, (_, x, y, w, h) => {
    out += i === 1 || i === 3 ? box(x, y, w - gap, h - gap, c.lead) : stillPart(x, y, w - gap, h - gap, c.lead, kinds[i], (i + 1) % 4)
    i++
  })
  return out
}

/** Two real source files interlocking, one from each side. Line lengths and indents are the file's own. */
export function codeWeave({ w, h, project, c, rng, t }: Picture) {
  const sources = project.code.map((f) => f.lines.filter(([, length, kind]) => kind && length > 4)).filter((lines) => lines.length > 8)
  if (!sources.length) return null
  const rows = Math.round(h / (Math.min(w, h) / 20))
  const pitch = h / rows
  const unit = (w * 0.62) / 78
  const inks = against(c.ground, [c.lead, c.support, c.text, c.depth]).filter((x) => contrast(x, c.ground) > 1.4)
  // colour by line kind: comment, module, string, code, closing. The second file uses a shifted order.
  const inkFor = (kind: number, side: number) => inks[(side ? [0, 0, 2, inks.length - 1, 1, 0] : [0, inks.length - 1, 1, 2, 0, 1])[kind] % inks.length]
  let out = box(0, 0, w, h, c.ground)
  for (const side of [0, 1]) {
    const lines = sources[side % sources.length]
    const start = rng.int(0, Math.max(0, lines.length - rows - 1))
    for (let r = 0; r < rows; r++) {
      const [indent, length, kind] = lines[(start + r) % lines.length]
      const y = Math.round(r * pitch)
      const inset = Math.max(0, indent - 1) * 3.4 * unit
      const full = Math.max(unit * 5, Math.min(78, length) * unit - inset * 0.4) * (side ? 0.66 : 1)
      const width = full * (0.8 + 0.2 * wave(t - r / rows + side * 0.5))
      out += box(side ? w - inset - width : inset, y, width, Math.round((r + 1) * pitch) - y, inkFor(kind, side))
    }
  }
  return out
}

export function codeMark(s: number, project: Project, c: Colours) {
  const lines = (project.code[0]?.lines ?? []).filter(([, , kind]) => kind)
  const row = s / 6
  return Array.from({ length: 6 }, (_, i) => {
    const [indent, length] = lines[Math.floor(((i + 0.5) / 6) * lines.length)] ?? [i % 3, 40 + i * 9]
    const x = Math.min(3, indent) * s * 0.14
    return box(x, i * row, Math.max(s * 0.24, Math.min(s - x, (length / 62) * s)), row * 0.74, c.lead)
  }).join('')
}
