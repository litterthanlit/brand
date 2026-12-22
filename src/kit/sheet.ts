/** Where the abstract motifs draw. They describe dots and lines once; a sheet paints them on a canvas or writes them as SVG. */
import { luminance } from '../lib/color'
import { RAMP_STEPS } from './colours'
import { clamp, polygon, r1, TAU, type Point } from './shapes'
import type { Pointer, View } from './types'

/** Opacity is rounded to this many levels, so thousands of marks share a handful of draw calls. */
const ALPHA_LEVELS = 5
const BUCKETS = RAMP_STEPS * ALPHA_LEVELS
/** Marks thinner than this many pixels are drawn at this size and faded instead, or they would shimmer. */
const MIN_LINE = 0.4
const MIN_DOT = 0.35

const bucketOf = (tone: number, alpha: number) =>
  clamp(Math.floor(tone * RAMP_STEPS), 0, RAMP_STEPS - 1) * ALPHA_LEVELS + clamp(Math.ceil(alpha * ALPHA_LEVELS) - 1, 0, ALPHA_LEVELS - 1)

/** A value, or a function of the position along a line from 0 to 1. */
type Along = number | ((u: number) => number)

export interface Frame {
  x: number
  y: number
  w: number
  h: number
}

interface SheetOptions {
  frame: Frame
  view: View
  /** RAMP_STEPS colours. Motifs pick from it with a tone from 0 to 1. */
  ramp: string[]
  ground: string
  /** Leave out to write SVG instead. */
  target?: CanvasRenderingContext2D
  pointer?: Pointer | null
}

/**
 * Coordinates put (0, 0) at the centre and make the frame's short side 1 unit long.
 * `right` and `bottom` are how far the visible area reaches in those units.
 */
export class Sheet {
  readonly right: number
  readonly bottom: number
  readonly zoom: number
  /** Line width in units, used by every line up to the next flush. */
  lineWidth = 0.002
  /** Where the pointer is, in units, for motifs that react to it themselves. */
  readonly pointer: { x: number; y: number; force: number }
  /** Push marks away from the pointer. */
  bends = true
  /** Extra line weight on pale grounds, where light cannot add up. */
  weight: number

  private readonly o: SheetOptions
  private readonly glow: boolean
  private readonly unit: number
  private readonly cx: number
  private readonly cy: number
  private readonly reach: number
  private readonly dots: number[][] = Array.from({ length: BUCKETS }, () => [])
  private readonly lines: number[][] = Array.from({ length: BUCKETS }, () => [])
  private out = ''

  constructor(options: SheetOptions) {
    const { frame: f, view, ground, pointer } = options
    const short = Math.min(f.w, f.h)
    this.o = options
    this.zoom = view.zoom
    this.unit = short * view.zoom
    this.cx = f.x + f.w / 2 + view.x * f.w
    this.cy = f.y + f.h / 2 + view.y * f.h
    this.right = (f.w / 2 + Math.abs(view.x) * f.w) / this.unit
    this.bottom = (f.h / 2 + Math.abs(view.y) * f.h) / this.unit
    this.glow = luminance(ground) < 0.07
    this.weight = this.glow ? 1 : 1.45
    this.reach = (short * 0.24) / this.unit
    this.pointer = {
      x: (f.x + (pointer?.x ?? 0) * f.w - this.cx) / this.unit,
      y: (f.y + (pointer?.y ?? 0) * f.h - this.cy) / this.unit,
      force: pointer?.force ?? 0,
    }
  }

  private place(x: number, y: number): Point {
    const { pointer, reach } = this
    if (this.bends && pointer.force) {
      const dx = x - pointer.x
      const dy = y - pointer.y
      const d = Math.hypot(dx, dy) || 1
      if (d < reach * 2.2) {
        const push = (Math.exp(-(d * d) / (reach * reach)) * pointer.force * reach * 0.55) / d
        x += dx * push
        y += dy * push
      }
    }
    return [this.cx + x * this.unit, this.cy + y * this.unit]
  }

  dot(x: number, y: number, r: number, tone: number, alpha = 1) {
    if (alpha < 0.03) return
    const { frame: f } = this.o
    const [px, py] = this.place(x, y)
    const wanted = r * this.unit * (this.glow ? 1 : 1.25)
    const size = Math.max(MIN_DOT, wanted)
    if (px < f.x - size || py < f.y - size || px > f.x + f.w + size || py > f.y + f.h + size) return
    let a = this.glow ? alpha : Math.sqrt(alpha)
    if (wanted < MIN_DOT) a *= Math.max(0.6, (wanted / MIN_DOT) ** 2)
    this.dots[bucketOf(tone, a)].push(px, py, size)
  }

  /** A polyline through [x, y, x, y, ...]. */
  line(points: number[], tone: Along, alpha: Along = 1) {
    const n = points.length / 2
    let [x0, y0] = this.place(points[0], points[1])
    for (let i = 1; i < n; i++) {
      const [x, y] = this.place(points[i * 2], points[i * 2 + 1])
      const u = (i - 0.5) / (n - 1)
      const a = typeof alpha === 'function' ? alpha(u) : alpha
      if (a >= 0.03) this.lines[bucketOf(typeof tone === 'function' ? tone(u) : tone, this.glow ? a : Math.sqrt(a))].push(x0, y0, x, y)
      x0 = x
      y0 = y
    }
  }

  /** Cover an area with the background, hiding what was drawn behind it. */
  mask(points: number[]) {
    this.flush()
    const corners: Point[] = []
    for (let i = 0; i < points.length; i += 2) corners.push(this.place(points[i], points[i + 1]))
    const { target: g, ground } = this.o
    if (!g) {
      this.out += polygon(corners, ground)
      return
    }
    g.fillStyle = ground
    g.beginPath()
    for (const [x, y] of corners) g.lineTo(x, y)
    g.fill()
  }

  /** Draw everything collected so far, and return the SVG written up to now. */
  flush() {
    const wanted = this.lineWidth * this.unit * this.weight
    const width = Math.max(MIN_LINE, wanted)
    const dim = clamp(wanted / MIN_LINE, 0.3, 1)
    if (this.o.target) this.paint(this.o.target, width, dim)
    else this.write(width, dim)
    for (const bucket of this.lines) bucket.length = 0
    for (const bucket of this.dots) bucket.length = 0
    return this.out
  }

  private eachBucket(buckets: number[][], draw: (marks: number[], colour: string, alpha: number) => void) {
    buckets.forEach((marks, k) => {
      if (marks.length) draw(marks, this.o.ramp[Math.floor(k / ALPHA_LEVELS)], ((k % ALPHA_LEVELS) + 1) / ALPHA_LEVELS)
    })
  }

  private paint(g: CanvasRenderingContext2D, width: number, dim: number) {
    g.globalCompositeOperation = this.glow ? 'lighter' : 'source-over'
    g.lineWidth = width
    g.lineCap = 'butt'
    g.lineJoin = 'round'
    this.eachBucket(this.lines, (m, colour, alpha) => {
      g.strokeStyle = colour
      g.globalAlpha = alpha * dim
      g.beginPath()
      for (let i = 0; i < m.length; i += 4) {
        if (i === 0 || m[i] !== m[i - 2] || m[i + 1] !== m[i - 1]) g.moveTo(m[i], m[i + 1])
        g.lineTo(m[i + 2], m[i + 3])
      }
      g.stroke()
    })
    this.eachBucket(this.dots, (m, colour, alpha) => {
      g.fillStyle = colour
      g.globalAlpha = alpha
      g.beginPath()
      for (let i = 0; i < m.length; i += 3) {
        const r = m[i + 2]
        // Below about a pixel nobody can tell a square from a disc, and squares are several times faster.
        if (r < 1.1) g.rect(m[i] - r * 0.89, m[i + 1] - r * 0.89, r * 1.78, r * 1.78)
        else {
          g.moveTo(m[i] + r, m[i + 1])
          g.arc(m[i], m[i + 1], r, 0, TAU)
        }
      }
      g.fill()
    })
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
  }

  private write(width: number, dim: number) {
    const blend = this.glow ? ' style="mix-blend-mode:screen"' : ''
    let strokes = ''
    this.eachBucket(this.lines, (m, colour, alpha) => {
      let d = ''
      for (let i = 0; i < m.length; i += 4) {
        if (i === 0 || m[i] !== m[i - 2] || m[i + 1] !== m[i - 1]) d += `M${r1(m[i])},${r1(m[i + 1])}`
        d += `L${r1(m[i + 2])},${r1(m[i + 3])}`
      }
      strokes += `<path d="${d}" stroke="${colour}" stroke-opacity="${Math.round(alpha * dim * 1000) / 1000}"${blend}/>`
    })
    if (strokes) this.out += `<g fill="none" stroke-width="${r1(width)}">${strokes}</g>`
    this.eachBucket(this.dots, (m, colour, alpha) => {
      let d = ''
      for (let i = 0; i < m.length; i += 3) {
        const r = Math.round(m[i + 2] * 100) / 100
        const across = Math.round(r * 200) / 100
        d += `M${r1(m[i] - r)},${r1(m[i + 1])}a${r},${r} 0 1 0 ${across},0a${r},${r} 0 1 0 ${-across},0`
      }
      this.out += `<path d="${d}" fill="${colour}" fill-opacity="${alpha}"${blend}/>`
    })
  }
}
