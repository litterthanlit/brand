/** Twelve abstract motifs. Each one loops, takes its structure from the project, and lists its own controls. */
import type { NumberParam } from '../tools/types'
import { createPeriodicNoise, type PeriodicNoise } from '../lib/noise'
import { createRng } from '../lib/random'
import { clamp, hash, lerp, TAU, wave, wrap } from './shapes'
import type { Sheet } from './sheet'
import { rooms } from './structure'
import type { Project } from './types'

export type Values = Record<string, number>

/** A project reduced to the numbers the motifs draw from. */
export interface Signals {
  id: number
  /** `weight` grows with the log of the file size, about 0.1 to 1.2. */
  files: { group: number; weight: number; id: number }[]
  groups: string[]
  /** Line lengths, 0 to 1, for each source file. */
  code: number[][]
}

export function signalsOf(project: Project): Signals {
  const groups = rooms(project)
  const files = groups.flatMap((g, group) => g.files.map((f) => ({ group, weight: Math.log(f.size + 2) / 12, id: hash(f.path) })))
  const code = project.code.filter((f) => f.lines.length > 12).map((f) => f.lines.map(([, length]) => length / 100))
  return {
    id: hash(project.name),
    files: files.length ? files : [{ group: 0, weight: 0.5, id: 7 }],
    groups: groups.length ? groups.map((g) => g.name) : ['root'],
    code: code.length ? code : [Array.from({ length: 200 }, (_, i) => (hash(project.name + i) % 100) / 100)],
  }
}

export interface Motif {
  name: string
  idea(d: Signals): string
  params: NumberParam[]
  /** Starting values that depend on the project, laid over the defaults. */
  start?(d: Signals): Values
  draw(s: Sheet, q: Values, d: Signals, seed: number, t: number): void
}

const slider = (key: string, label: string, min: number, max: number, step: number, value: number): NumberParam => ({
  type: 'number',
  key,
  label,
  min,
  max,
  step,
  default: value,
})

const caches = new WeakMap<Signals, Map<string, unknown>>()

/** Keep work that does not depend on time, so each frame only moves what was already worked out. */
function once<T>(d: Signals, key: string, make: () => T): T {
  let cache = caches.get(d)
  if (!cache) caches.set(d, (cache = new Map()))
  if (!cache.has(key)) {
    if (cache.size > 24) cache.clear()
    cache.set(key, make())
  }
  return cache.get(key) as T
}

const noiseFor = (d: Signals, seed: number): PeriodicNoise => once(d, `noise ${seed}`, () => createPeriodicNoise(d.id + seed))

const GOLDEN_ANGLE = 2.399963

/** Turn a point around the vertical axis, then tip it towards the viewer. */
function turn(x: number, y: number, z: number, around: number, tip: number): [number, number, number] {
  const [c, s] = [Math.cos(around), Math.sin(around)]
  const rx = x * c + z * s
  const rz = z * c - x * s
  const [k, q] = [Math.cos(tip), Math.sin(tip)]
  return [rx, y * k - rz * q, y * q + rz * k]
}

const signal: Motif = {
  name: 'Signal',
  idea: () => 'Every line joins two of your files through the folders they live in. Pulses travel along them.',
  params: [
    slider('lines', 'Lines', 60, 1200, 10, 520),
    slider('pull', 'Pull to centre', 0, 1, 0.01, 0.72),
    slider('twist', 'Twist', -2, 2, 0.01, 0.5),
    slider('wide', 'Line width', 0.3, 3, 0.1, 0.9),
    slider('pulse', 'Pulses', 0, 1, 0.01, 0.6),
    slider('dot', 'Dot size', 0, 3, 0.1, 1.1),
  ],
  draw(s, q, d, seed, t) {
    const { files } = d
    const n = files.length
    const groups = d.groups.length
    const radius = 0.47
    const { angles, hubs } = once(d, 'signal ring', () => {
      const gap = 0.16
      const spacing = (TAU - groups * gap) / n
      const angles = files.map((f, i) => i * spacing + f.group * gap)
      const hubs = d.groups.map((_, g) => {
        const own = angles.filter((_a, i) => files[i].group === g)
        return own.reduce((a, b) => a + b, 0) / own.length
      })
      return { angles, hubs }
    })
    // Five control points of one curve: file, folder, centre, folder, file.
    const curve = new Float64Array(10)
    const control = (i: number, angle: number, r: number) => {
      const a = angle + q.twist * (1 - r / radius) * 1.5
      curve[i * 2] = Math.cos(a) * r
      curve[i * 2 + 1] = Math.sin(a) * r
    }
    const at = (u: number): [number, number] => {
      const v = 1 - u
      const b = [v ** 4, 4 * v ** 3 * u, 6 * v * v * u * u, 4 * v * u ** 3, u ** 4]
      let x = 0
      let y = 0
      for (let i = 0; i < 5; i++) {
        x += b[i] * curve[i * 2]
        y += b[i] * curve[i * 2 + 1]
      }
      return [x, y]
    }
    const steps = 24
    s.lineWidth = q.wide * 0.0011
    for (let i = 0; i < q.lines; i++) {
      const h = hash(`${seed}.${i}`)
      const from = i % n
      const to = (from + 1 + (h % Math.max(1, n - 1))) % n
      const [a, b] = [files[from], files[to]]
      const spread = (((h >>> 9) % 100) / 100 - 0.5) * 0.09
      const breath = 1 + 0.35 * wave(t + a.group / groups)
      control(0, angles[from] + spread, radius * (0.9 + 0.01 * ((h >>> 4) % 10)))
      control(1, hubs[a.group], lerp(0.4, 0.17 * breath, q.pull))
      control(2, (hubs[a.group] + hubs[b.group]) / 2, lerp(0.2, 0.012, q.pull))
      control(3, hubs[b.group], lerp(0.4, 0.17, q.pull))
      control(4, angles[to] - spread, radius)
      const points: number[] = []
      for (let k = 0; k <= steps; k++) points.push(...at(k / steps))
      const [toneA, toneB] = [(a.group + 0.5) / groups, (b.group + 0.5) / groups]
      s.line(points, (u) => lerp(toneA, toneB, u), (u) => 0.22 + 0.3 * Math.abs(u - 0.5))
      if (q.dot) s.dot(points[0], points[1], q.dot * 0.0026 * (0.5 + a.weight), toneA, 0.9)
      if ((h >>> 12) % 100 < q.pulse * 60) {
        const [x, y] = at((t * (1 + (h % 2)) + (h % 997) / 997) % 1)
        s.dot(x, y, q.dot * 0.0032 + 0.0008, 0.98)
      }
    }
  },
}

const contours: Motif = {
  name: 'Contours',
  idea: (d) => `A landscape seen from above. Your ${Math.min(8, d.files.length)} biggest files raise the hills.`,
  params: [
    slider('levels', 'Levels', 3, 34, 1, 22),
    slider('scale', 'Feature size', 0.4, 3, 0.05, 1.2),
    slider('dot', 'Weight', 0.4, 5, 0.1, 1.9),
    slider('scatter', 'Scatter', 0, 1, 0.01, 0.12),
    slider('move', 'Travel', 0, 2, 0.05, 0.7),
    slider('solid', 'Dots to lines', 0, 1, 0.01, 0),
  ],
  draw(s, q, d, seed, t) {
    const noise = noiseFor(d, seed)
    const cell = clamp(0.016 / Math.min(1.6, s.zoom), 0.008, 0.026)
    const [right, bottom] = [s.right + cell, s.bottom + cell]
    const cols = Math.ceil((2 * right) / cell)
    const rows = Math.ceil((2 * bottom) / cell)
    const stride = cols + 1
    const scale = 1.7 / q.scale
    const hills = once(d, 'biggest files', () => d.files.slice().sort((a, b) => b.weight - a.weight).slice(0, 8)).map((f) => {
      const a = ((f.id % 1000) / 1000) * TAU
      const r = 0.1 + ((f.id >>> 10) % 100) / 210
      return {
        x: Math.cos(a + TAU * t) * 0.05 * q.move + Math.cos(a * 3) * r * 1.4,
        y: Math.sin(a + TAU * t) * 0.05 * q.move + Math.sin(a * 5) * r,
        height: f.weight * 0.3,
      }
    })
    const turns = Math.round(q.move * 4)
    const height = new Float32Array(stride * (rows + 1))
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const [x, y] = [-right + i * cell, -bottom + j * cell]
        let v = noise(x * scale * 1.3 + 9, y * scale * 1.3 + 9, t * turns, Math.max(1, turns)) * 0.75 + noise(x * scale * 3.1, y * scale * 3.1, 3.3) * 0.17
        for (const hill of hills) v += hill.height * Math.exp((-((x - hill.x) ** 2 + (y - hill.y) ** 2) * 26) / q.scale)
        height[j * stride + i] = v
      }
    }
    s.lineWidth = q.dot * 0.0011
    for (let level = 0; level < q.levels; level++) {
      const v = -0.42 + (level / q.levels) * 1.12
      const tone = level / Math.max(1, q.levels - 1)
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          // Marching squares: find where this level crosses the edges of the cell.
          const o = j * stride + i
          const [a, b, c, e] = [height[o] - v, height[o + 1] - v, height[o + stride] - v, height[o + stride + 1] - v]
          if (a > 0 === b > 0 && a > 0 === c > 0 && a > 0 === e > 0) continue
          const [x, y] = [-right + i * cell, -bottom + j * cell]
          const p: number[] = []
          if (a > 0 !== b > 0) p.push(x + (cell * a) / (a - b), y)
          if (b > 0 !== e > 0) p.push(x + cell, y + (cell * b) / (b - e))
          if (c > 0 !== e > 0) p.push(x + (cell * c) / (c - e), y + cell)
          if (a > 0 !== c > 0) p.push(x, y + (cell * a) / (a - c))
          if (q.solid > 0) s.line(p.slice(0, 4), tone, 0.85 * q.solid)
          if (q.solid < 1) {
            const h = hash(`${i},${j},${level}`)
            const stray = (byte: number) => ((byte & 255) / 255 - 0.5) * q.scatter * 0.09
            s.dot((p[0] + p[2]) / 2 + stray(h), (p[1] + p[3]) / 2 + stray(h >>> 8), q.dot * 0.0016, tone, (0.55 + ((h >>> 16) & 7) / 15) * (1 - q.solid))
          }
        }
      }
    }
  },
}

interface Stream {
  points: number[]
  tone: number
  offset: number
  alpha: number
}

const current: Motif = {
  name: 'Current',
  idea: () => 'Particles carried along by a wind that belongs to this project alone. The name sets the weather.',
  params: [
    slider('lines', 'Streams', 60, 1100, 10, 520),
    slider('length', 'Length', 20, 160, 2, 90),
    slider('swirl', 'Swirl', 0.2, 3, 0.05, 1.1),
    slider('scale', 'Feature size', 0.4, 3, 0.05, 1.3),
    slider('dot', 'Dot size', 0.4, 5, 0.1, 1.5),
    slider('trail', 'Trails', 0, 1, 0.01, 0.35),
  ],
  draw(s, q, d, seed, t) {
    const [right, bottom] = [s.right + 0.12, s.bottom + 0.12]
    const key = ['streams', seed, q.lines, q.length, q.swirl, q.scale, right.toFixed(2), bottom.toFixed(2)].join()
    const streams = once(d, key, () => {
      const noise = noiseFor(d, seed)
      const rng = createRng(d.id ^ (seed * 77))
      const scale = 1.25 / q.scale
      return Array.from({ length: q.lines }, (): Stream => {
        let x = rng.range(-right, right)
        let y = rng.range(-bottom, bottom)
        const tone = noise(x * 1.4 + 3, y * 1.4 + 3, 7.7) * 0.9 + 0.5
        const points: number[] = []
        for (let i = 0; i < q.length; i++) {
          points.push(x, y)
          const a = noise(x * scale + 5, y * scale + 5, 2.5) * TAU * q.swirl + (d.id % 7)
          x += Math.cos(a) * 0.0085
          y += Math.sin(a) * 0.0085
        }
        return { points, tone, offset: rng(), alpha: rng.range(0.45, 1) }
      })
    })
    const spacing = 9
    s.lineWidth = q.dot * 0.0007
    for (const { points, tone, offset, alpha } of streams) {
      const length = points.length / 2
      if (q.trail) s.line(points, tone, (u) => Math.sin(u * Math.PI) * q.trail * 0.6)
      for (let k = 0; k < length / spacing; k++) {
        const at = (k + ((t * 2 + offset) % 1)) * spacing
        const i = Math.floor(at)
        if (i >= length - 1) continue
        const x = lerp(points[i * 2], points[i * 2 + 2], at - i)
        const y = lerp(points[i * 2 + 1], points[i * 2 + 3], at - i)
        s.dot(x, y, q.dot * 0.0017, tone, Math.sin((at / length) * Math.PI) * alpha)
      }
    }
  },
}

const planet: Motif = {
  name: 'Planet',
  idea: (d) => (d.groups.length === 1 ? 'A turning body of dots with one peak, for your one main folder.' : `A turning body of dots with ${d.groups.length} peaks, one for each main folder. Fuller folders rise higher.`),
  params: [
    slider('dots', 'Dots', 600, 9000, 100, 5200),
    slider('ripple', 'Ripple', 0, 1.2, 0.01, 0.55),
    slider('detail', 'Detail', 0.6, 5, 0.1, 1.9),
    slider('dot', 'Dot size', 0.4, 5, 0.1, 1.5),
    slider('tilt', 'Tilt', -1.5, 1.5, 0.05, 0.4),
    slider('back', 'See through', 0, 1, 0.01, 0.35),
  ],
  draw(s, q, d, seed, t) {
    const noise = noiseFor(d, seed)
    const groups = d.groups.length
    const peaks = once(d, `peaks ${seed}`, () => {
      const counts = d.groups.map((_, g) => d.files.filter((f) => f.group === g).length)
      const most = Math.max(...counts)
      const rng = createRng(d.id ^ (seed * 401))
      const offset = rng() * TAU
      return counts.map((count, g) => {
        const y = clamp(1 - (2 * (g + 0.5)) / groups + (rng() - 0.5) * 0.3, -0.95, 0.95)
        const r = Math.sqrt(1 - y * y)
        const a = g * GOLDEN_ANGLE + offset
        return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, height: 0.45 + 0.55 * Math.sqrt(count / most) }
      })
    })
    const [driftX, driftY] = [Math.cos(TAU * t) * 0.45, wave(t) * 0.45]
    for (let i = 0; i < q.dots; i++) {
      const y = 1 - (2 * (i + 0.5)) / q.dots
      const r = Math.sqrt(1 - y * y)
      const a = i * GOLDEN_ANGLE
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]
      let v = noise(x * 2 + driftX + 9, y * 2 + driftY + 9, z * 2 + 9) * 0.45 - 0.3
      for (const p of peaks) v += 0.85 * p.height * Math.exp((x * p.x + y * p.y + z * p.z - 1) * 5 * q.detail)
      const [px, py, pz] = turn(x, y, z, TAU * t, q.tilt)
      const front = pz * 0.5 + 0.5
      const near = 1 / (1.35 - pz * 0.35)
      const k = 0.37 * (1 + v * q.ripple) * near * 1.3
      s.dot(px * k, py * k, q.dot * 0.0019 * near * (0.55 + 0.6 * front), v * 1.15 + 0.5, pz > 0 ? 0.35 + 0.65 * front : q.back * 0.6 * front + 0.02)
    }
  },
}

const voice: Motif = {
  name: 'Voiceprint',
  idea: () => 'Your real code as a voice. Each ridge follows the length of actual lines, one after another.',
  params: [
    slider('rows', 'Rows', 10, 90, 1, 48),
    slider('high', 'Height', 0.1, 3, 0.05, 1.3),
    slider('focus', 'Focus', 0.15, 2, 0.05, 0.55),
    slider('detail', 'Detail', 0.3, 3, 0.05, 1),
    slider('wide', 'Line width', 0.4, 4, 0.1, 1.5),
    slider('spread', 'Spread', 0.4, 1.6, 0.02, 0.86),
  ],
  draw(s, q, d, seed, t) {
    const steps = 150
    const half = Math.min(s.right * 1.02, 0.95 * Math.max(1, q.focus))
    const gap = q.spread / q.rows
    s.lineWidth = q.wide * 0.0014
    for (let r = 0; r < q.rows; r++) {
      const lengths = d.code[r % d.code.length]
      const n = lengths.length
      const y0 = -q.spread / 2 + (r + 1) * gap + 0.03
      // A short file scrolls all the way round once per loop. A long one would blur, so it sways instead.
      const start = (hash(`${r}-${seed}`) % n) + (n < 60 ? t * n : 0) + wave(t + r / q.rows) * 1.6
      const swell = 0.75 + 0.25 * wave(t * 2 - r / 9)
      const points: number[] = []
      for (let k = 0; k <= steps; k++) {
        const u = (k / steps) * 2 - 1
        const at = start + (u + 1) * 9 * q.detail
        const i = Math.floor(at)
        const e = at - i
        const v = lerp(lengths[wrap(i, n)], lengths[wrap(i + 1, n)], e * e * (3 - 2 * e))
        const x = u * half
        const envelope = Math.exp(-((x / (q.focus * 0.42)) ** 2))
        points.push(x, y0 - envelope * (v * v * 0.75 + v * 0.25) * 0.2 * q.high * swell)
      }
      s.mask([...points, half, y0 + gap * 2, -half, y0 + gap * 2])
      s.line(points, r / q.rows, (u) => Math.min(1, (1 - Math.abs(u * 2 - 1)) * 3))
    }
  },
}

const silk: Motif = {
  name: 'Silk',
  idea: (d) => `Threads that fold over each other like cloth. The number of main folders, ${d.groups.length}, sets the finest fold.`,
  params: [
    slider('threads', 'Threads', 12, 260, 1, 130),
    slider('folds', 'Folds', 0.3, 4, 0.05, 1.15),
    slider('spread', 'Spread', 0.1, 1.6, 0.02, 0.72),
    slider('twist', 'Twist', 0, 2, 0.02, 0.8),
    slider('wide', 'Thread width', 0.3, 4, 0.1, 0.9),
    slider('shade', 'Shading', 0, 1, 0.01, 0.7),
  ],
  draw(s, q, d, seed, t) {
    const rng = createRng(d.id ^ (seed * 131))
    const phase = [rng(), rng(), rng(), rng()]
    const finest = 0.5 + d.groups.length * 0.12
    const steps = 110
    const half = s.right + 0.05
    s.lineWidth = q.wide * 0.0011
    for (let i = 0; i < q.threads; i++) {
      const u = i / (q.threads - 1)
      const points: number[] = []
      for (let k = 0; k <= steps; k++) {
        const x = ((k / steps) * 2 - 1) * half
        const f = x * q.folds
        const fold = 0.3 * wave(f * 0.42 + t + phase[0] + u * 0.42 * q.twist) + 0.17 * wave(f * 0.83 - t + phase[1] + u * 0.85 * q.twist) + 0.07 * wave(f * finest + t * 2 + phase[2] - u)
        points.push(x + 0.05 * q.twist * wave(u * 1.3 + f * 0.4 + t + phase[3]), q.spread * (fold + (u - 0.5) * 0.22))
      }
      s.line(points, (v) => 0.5 + 0.5 * wave(u * 0.7 + v * 0.55 + phase[2]), (v) => 1 - q.shade * (0.5 + 0.5 * wave(u * 1.6 + v * 1.3 - t)))
    }
  },
}

const KNOTS = [[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [1, 4], [4, 3], [2, 7]]

const knot: Motif = {
  name: 'Knot',
  idea: () => 'One continuous path, tied by the name. No start and no end, turning in space.',
  params: [
    slider('p', 'Turns', 1, 7, 1, 2),
    slider('q', 'Loops', 2, 9, 1, 3),
    slider('strands', 'Strands', 3, 70, 1, 30),
    slider('tube', 'Thickness', 0.02, 0.5, 0.01, 0.22),
    slider('wind', 'Wind', -6, 6, 1, 2),
    slider('wide', 'Line width', 0.3, 4, 0.1, 1),
  ],
  start: (d) => {
    const [p, q] = KNOTS[d.id % KNOTS.length]
    return { p, q }
  },
  draw(s, q, d, _seed, t) {
    const steps = 260
    // At every step along the path: its position, the way out of the tube, and the way across it.
    const path = once(d, `knot ${q.p} ${q.q}`, () => {
      const centre = Array.from({ length: steps + 1 }, (_, i) => {
        const a = (i / steps) * TAU
        const [f, g] = [q.p * a, q.q * a]
        const r = 0.25 + 0.115 * Math.cos(g)
        return { at: [r * Math.cos(f), r * Math.sin(f), 0.115 * Math.sin(g)], out: [Math.cos(f) * Math.cos(g), Math.sin(f) * Math.cos(g), Math.sin(g)] }
      })
      return centre.map(({ at, out }, i) => {
        const [next, last] = [centre[(i + 1) % steps].at, centre[(i - 1 + steps) % steps].at]
        const ahead = next.map((v, k) => v - last[k])
        const length = Math.hypot(...ahead) || 1
        const [x, y, z] = ahead.map((v) => v / length)
        return { at, out, across: [y * out[2] - z * out[1], z * out[0] - x * out[2], x * out[1] - y * out[0]] }
      })
    })
    const [around, tip] = [wave(t) * 0.75, 0.5 + Math.cos(TAU * t) * 0.35]
    s.lineWidth = q.wide * 0.0013
    for (let k = 0; k < q.strands; k++) {
      const points: number[] = []
      const depth: number[] = []
      path.forEach(({ at, out, across }, i) => {
        const w = TAU * (k / q.strands + (i / steps) * q.wind + t)
        const [c, e] = [Math.cos(w) * q.tube * 0.32, Math.sin(w) * q.tube * 0.32]
        const [x, y, z] = turn(at[0] + out[0] * c + across[0] * e, at[1] + out[1] * c + across[1] * e, at[2] + out[2] * c + across[2] * e, around, tip)
        const near = 1.12 / (1.12 - z * 0.7)
        points.push(x * near, y * near)
        depth.push(z)
      })
      s.line(points, (u) => 1 - Math.abs(((u + (k / q.strands) * 0.25) % 1) * 2 - 1), (u) => clamp(0.42 + depth[Math.round(u * steps)] * 1.9, 0.06, 1))
    }
  },
}

/** Shapes of the Dust formula that fill the frame well. Most random numbers collapse to a few points. */
export const DUST_SHAPES = [
  [-2.69, 2.33, 2.57, 0.38], [1.24, 2.49, -0.22, 2.46], [2.51, -0.5, -2.07, 2.16], [1.18, 2.12, -0.79, -2.3],
  [2.72, 1.75, -0.48, -2.62], [0.57, -2.59, -0.92, -2.36], [2.65, 0.55, 1.97, -2.45], [1.36, 1.23, 2.12, -2.39],
].map(([a, b, c, d]) => ({ a, b, c, d }))

const dust: Motif = {
  name: 'Dust',
  idea: () => 'One small formula, repeated thousands of times. The numbers in it come from the project name.',
  params: [
    slider('dots', 'Dots', 3000, 40000, 500, 22000),
    slider('a', 'Shape A', -3, 3, 0.01, 0),
    slider('b', 'Shape B', -3, 3, 0.01, 0),
    slider('c', 'Shape C', -3, 3, 0.01, 0),
    slider('d', 'Shape D', -3, 3, 0.01, 0),
    slider('drift', 'Drift', 0, 1, 0.01, 0.35),
    slider('dot', 'Grain', 0.3, 3, 0.1, 0.8),
  ],
  start: (d) => DUST_SHAPES[(d.id >>> 3) % DUST_SHAPES.length],
  draw(s, q, d, seed, t) {
    // Measured from the shape at rest, so the picture does not jump about as it drifts.
    const { x: mx, y: my, k } = once(d, ['dust', q.a, q.b, q.c, q.d].join(), () => {
      let [x, y] = [0.1, 0.1]
      let [left, right, top, bottom] = [9, -9, 9, -9]
      for (let i = 0; i < 3000; i++) {
        ;[x, y] = [Math.sin(q.a * y) - Math.cos(q.b * x), Math.sin(q.c * x) - Math.cos(q.d * y)]
        if (i < 20) continue
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
      return { x: (left + right) / 2, y: (top + bottom) / 2, k: 0.88 / Math.max(bottom - top, (right - left) * 0.75, 0.5) }
    })
    const drift = q.drift * 0.14
    const a = q.a + drift * Math.sin(TAU * t)
    const b = q.b + drift * Math.cos(TAU * t)
    const c = q.c + drift * Math.sin(TAU * t + 2)
    const e = q.d + drift * Math.cos(TAU * t + 1)
    // Many short paths instead of one long one. The formula is chaotic, so on a long path every dot would jump on every frame.
    const settle = 5
    const kept = 6
    const rng = createRng(d.id ^ (990 + seed))
    for (let i = 0; i < q.dots / kept; i++) {
      let x = rng.range(-2, 2)
      let y = rng.range(-2, 2)
      for (let j = 0; j < settle + kept; j++) {
        const nx = Math.sin(a * y) - Math.cos(b * x)
        const ny = Math.sin(c * x) - Math.cos(e * y)
        const speed = Math.hypot(nx - x, ny - y)
        x = nx
        y = ny
        if (j >= settle) s.dot((x - mx) * k, (y - my) * k, q.dot * 0.0011, speed / 3.4, 0.55)
      }
    }
  },
}

const bloom: Motif = {
  name: 'Bloom',
  idea: () => 'Seeds packed the way a sunflower packs them. Shift the angle a little and the whole pattern changes.',
  params: [
    slider('dots', 'Dots', 40, 3600, 10, 1500),
    slider('shift', 'Angle shift', 0, 1, 0.01, 0.2),
    slider('waves', 'Waves', 0, 8, 1, 3),
    slider('dot', 'Dot size', 0.4, 5, 0.1, 2),
    slider('arms', 'Petals', 0, 12, 1, 5),
    slider('open', 'Open centre', 0, 0.9, 0.01, 0.1),
  ],
  draw(s, q, _d, seed, t) {
    const angle = GOLDEN_ANGLE + ((seed % 9) - 4) * 0.0009 * q.shift + q.shift * 0.0021 * wave(t)
    const hole = q.open * q.open
    for (let i = 0; i < q.dots; i++) {
      const f = i / q.dots
      const r = Math.sqrt(hole + f * (1 - hole)) * 0.49
      const a = i * angle
      const pulse = 0.5 + 0.5 * wave(f * q.waves - t)
      const petal = q.arms ? 0.5 + 0.5 * Math.cos(q.arms * (a % TAU) + TAU * (t + f * 1.4)) : 1
      const size = (0.34 + 0.66 * pulse) * (0.5 + 0.5 * petal)
      s.dot(Math.cos(a) * r, Math.sin(a) * r, q.dot * 0.0042 * size * (0.45 + 0.75 * f), f * 0.55 + petal * 0.45, 0.4 + 0.6 * size)
    }
  },
}

const interference: Motif = {
  name: 'Interference',
  idea: () => 'Two sets of rings passing through each other. Where they cross, a third pattern appears that nobody drew.',
  params: [
    slider('rings', 'Rings', 3, 90, 1, 40),
    slider('apart', 'Distance', 0, 0.6, 0.01, 0.17),
    slider('wide', 'Line width', 0.4, 9, 0.1, 2.6),
    slider('sides', 'Sides', 2, 8, 1, 2),
    slider('bend', 'Bend', 0, 0.4, 0.01, 0.08),
    slider('size', 'Size', 0.3, 2.4, 0.05, 1.1),
  ],
  draw(s, q, _d, _seed, t) {
    const steps = 90
    const corner = TAU / q.sides
    s.lineWidth = q.wide * 0.0014
    // The gaps make this pattern, so lines keep their exact width on every ground.
    s.weight = 1
    for (const way of [-1, 1]) {
      const swing = TAU * t + (way > 0 ? Math.PI : 0)
      const [ox, oy] = [Math.cos(swing) * q.apart * 0.5, Math.sin(swing) * q.apart * 0.5]
      for (let i = 1; i <= q.rings; i++) {
        const share = i / q.rings
        const points: number[] = []
        for (let j = 0; j <= steps; j++) {
          const a = (j / steps) * TAU
          // Two sides cannot make a shape, so 2 means a circle.
          const edge = q.sides < 3 ? 1 : Math.cos(corner / 2) / Math.cos(wrap(a + way * t * corner, corner) - corner / 2)
          const r = share * 0.6 * q.size * edge * (1 + q.bend * Math.sin(a * 3 + way * TAU * t))
          points.push(ox + Math.cos(a) * r, oy + Math.sin(a) * r)
        }
        s.line(points, way > 0 ? 0.12 + 0.3 * share : 0.98 - 0.3 * share, 0.9)
      }
    }
  },
}

const needles: Motif = {
  name: 'Needles',
  idea: () => 'A field of small needles, all listening. They turn with the wind and lean toward your pointer.',
  params: [
    slider('grid', 'Density', 12, 70, 1, 34),
    slider('long', 'Length', 0.2, 2, 0.05, 0.95),
    slider('wide', 'Thickness', 0.4, 9, 0.1, 2.6),
    slider('scale', 'Feature size', 0.4, 3, 0.05, 1.3),
    slider('swirl', 'Turn', 0.2, 2, 0.05, 0.8),
    slider('vary', 'Vary length', 0, 1, 0.01, 0.6),
  ],
  draw(s, q, d, seed, t) {
    const noise = noiseFor(d, seed)
    const gap = 1 / q.grid
    const cols = Math.ceil(s.right / gap)
    const rows = Math.ceil(s.bottom / gap)
    const scale = 1.6 / q.scale
    s.bends = false
    s.lineWidth = q.wide * 0.0013
    for (let j = -rows; j <= rows; j++) {
      for (let i = -cols; i <= cols; i++) {
        const [x, y] = [i * gap, j * gap]
        const wind = noise(x * scale + 7, y * scale + 7, t * 3, 3)
        const gust = noise(x * scale + 40, y * scale + 40, t * 3 + 0.5, 3)
        let a = wind * TAU * q.swirl
        if (s.pointer.force) {
          const [dx, dy] = [s.pointer.x - x, s.pointer.y - y]
          const off = Math.atan2(dy, dx) - a
          a += Math.atan2(Math.sin(off), Math.cos(off)) * Math.exp(-(dx * dx + dy * dy) * 9) * s.pointer.force
        }
        const half = gap * 0.5 * q.long * (1 - q.vary * 0.75 * (0.5 - gust))
        const [cx, cy] = [Math.cos(a) * half, Math.sin(a) * half]
        s.line([x - cx, y - cy, x + cx, y + cy], wind + 0.5, clamp(0.62 + gust * 1.2, 0.12, 1))
        s.dot(x + cx, y + cy, q.wide * 0.0011, wind + 0.5)
      }
    }
  },
}

const swell: Motif = {
  name: 'Swell',
  idea: () => 'A calm sea of dots stretching to the horizon, with waves rolling through it.',
  params: [
    slider('rows', 'Rows', 16, 90, 1, 52),
    slider('high', 'Wave height', 0, 1, 0.01, 0.42),
    slider('scale', 'Wave length', 0.4, 3, 0.05, 1.2),
    slider('dot', 'Dot size', 0.4, 6, 0.1, 2.2),
    slider('horizon', 'Horizon', -0.4, 0.2, 0.01, -0.14),
    slider('chop', 'Chop', 0, 1, 0.01, 0.4),
  ],
  draw(s, q, d, seed, t) {
    const noise = noiseFor(d, seed)
    const wide = Math.max(1, s.right / 0.8)
    const cols = Math.ceil(q.rows * 2.6 * wide)
    for (let j = 0; j < q.rows; j++) {
      const far = 0.35 + ((q.rows - 1 - j) / q.rows) ** 1.5 * 4.2
      const near = 1 / far
      for (let i = 0; i <= cols; i++) {
        const x = ((i / cols) * 2 - 1) * 3.2 * wide
        const px = x * near * 0.42
        if (Math.abs(px) > s.right + 0.05) continue
        const roll = wave((x * 0.16 + far * 0.3) / q.scale - t) * 0.6 + wave((x * 0.09 - far * 0.42) / q.scale + t) * 0.4
        const v = roll + noise((x * 0.9) / q.scale, (far * 1.1) / q.scale + 5, t * 3, 3) * q.chop * 1.4
        s.dot(px, q.horizon + near * (0.21 - v * 0.09 * q.high), q.dot * 0.0021 * clamp(near * 0.95, 0.22, 2.4), v * 0.36 + 0.5, clamp(near * 1.4 - 0.12, 0.08, 1))
      }
    }
  },
}

export const MOTIFS = { signal, contours, current, planet, voice, silk, knot, dust, bloom, interference, needles, swell }
export type AbstractId = keyof typeof MOTIFS

export const startOf = (motif: Motif, d: Signals): Values => ({ ...Object.fromEntries(motif.params.map((p) => [p.key, p.default])), ...motif.start?.(d) })
