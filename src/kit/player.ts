/** One clock for every live canvas, so the whole kit moves together and only what is on screen is drawn. */
import type { Pointer } from './types'

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number, t: number, pointer: Pointer | null) => void

export interface LiveView {
  canvas: HTMLCanvasElement
  /** Drawn every frame at the highest resolution. Others take turns. */
  main: boolean
  /** Drawn only when something changes. */
  still: boolean
  draw: Draw | null
  w: number
  h: number
  visible: boolean
  stale: boolean
}

/** Time each frame may spend on thumbnails, so a page of them never holds up the main picture. */
const STILL_BUDGET_MS = 8

export class Player {
  /** Position in the loop, 0 to 1. Starts a little way in, where most motifs look their best. */
  t = 0.15
  seconds = 8

  private running = false
  private suspended = false
  private readonly views = new Map<Element, LiveView>()
  private readonly listeners = new Set<() => void>()
  private readonly pointer = { x: 0.5, y: 0.5, force: 0 }
  private target: { x: number; y: number } | null = null
  private request = 0
  private last = 0
  private frame = 0
  /** Average gap between frames, and how far resolution is lowered because of it. */
  private gap = 16
  private quality = 1

  private readonly seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const view = this.views.get(e.target)
        if (view) view.visible = e.isIntersecting
      }
      this.wake()
    },
    { rootMargin: '80px' },
  )
  private readonly sized = new ResizeObserver((entries) => {
    for (const e of entries) {
      const view = this.views.get(e.target)
      if (!view) continue
      view.w = e.contentRect.width
      view.h = e.contentRect.height
      view.stale = true
    }
    this.wake()
  })

  add(canvas: HTMLCanvasElement, main: boolean, still: boolean) {
    const view: LiveView = { canvas, main, still, draw: null, w: 0, h: 0, visible: false, stale: true }
    this.views.set(canvas, view)
    // A new page may be lighter than the last one, so give it full resolution again.
    if (main) this.quality = 1
    this.seen.observe(canvas)
    this.sized.observe(canvas)
    return view
  }

  remove(view: LiveView) {
    this.views.delete(view.canvas)
    this.seen.unobserve(view.canvas)
    this.sized.unobserve(view.canvas)
  }

  show(view: LiveView, draw: Draw) {
    view.draw = draw
    view.stale = true
    this.wake()
  }

  /** Called on every frame and whenever playback changes. */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  get playing() {
    return this.running
  }

  setPlaying(on: boolean) {
    this.running = on
    this.refresh()
  }

  seek(t: number) {
    this.t = t
    this.refresh()
  }

  /** Stop drawing while a video is recorded, so the recording gets the whole machine. */
  setSuspended(on: boolean) {
    this.suspended = on
    this.refresh()
  }

  /** `at` is a position in the main canvas as fractions of its size, or null when the pointer leaves. */
  pointAt(at: { x: number; y: number } | null) {
    this.target = at
    if (at && this.pointer.force < 0.02) Object.assign(this.pointer, at)
    this.wake()
  }

  private refresh() {
    for (const view of this.views.values()) view.stale = true
    this.notify()
    this.wake()
  }

  private notify() {
    for (const listener of this.listeners) listener()
  }

  private wake() {
    if (this.request) return
    this.last = performance.now()
    this.request = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    this.request = 0
    if (this.suspended) return
    const dt = Math.max(0, Math.min(100, now - this.last))
    this.last = now
    this.frame++

    if (this.running) {
      this.t = (this.t + dt / 1000 / this.seconds) % 1
      this.notify()
      // Judged by the real time between frames, because painting carries on after this script ends.
      this.gap += (dt - this.gap) * 0.1
      if (this.gap > 26 && this.quality > 0.45) {
        this.quality *= 0.85
        this.gap = 16
      }
    }

    const { pointer, target } = this
    if (target) {
      pointer.x += (target.x - pointer.x) * 0.16
      pointer.y += (target.y - pointer.y) * 0.16
    }
    const force = pointer.force + ((target ? 1 : 0) - pointer.force) * 0.1
    const easing = Math.abs(force - pointer.force) > 0.0005 || (target !== null && Math.hypot(target.x - pointer.x, target.y - pointer.y) > 0.0005)
    pointer.force = force < 0.002 ? 0 : force

    let waiting = false
    let turn = 0
    let budget = STILL_BUDGET_MS
    for (const view of this.views.values()) {
      if (!view.visible) continue
      if (view.still) {
        if (!view.stale) continue
        if (budget <= 0) {
          waiting = true
          continue
        }
        const start = performance.now()
        this.paint(view)
        budget -= performance.now() - start
      } else if (view.stale || (this.running && (view.main || (this.frame + turn++) % 2 === 0)) || (view.main && easing)) {
        this.paint(view)
      }
    }
    if (this.running || easing || waiting) this.request = requestAnimationFrame(this.tick)
  }

  private paint(view: LiveView) {
    const { canvas, draw, main } = view
    const g = canvas.getContext('2d')
    if (!g || !draw) return
    const full = Math.min(devicePixelRatio || 1, main ? 2 : 1.5)
    const scale = this.running ? full * this.quality : full
    const w = Math.round(view.w * scale)
    const h = Math.round(view.h * scale)
    if (!w || !h) return
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    } else {
      g.reset()
    }
    draw(g, w, h, this.t, this.pointer.force ? this.pointer : null)
    view.stale = false
  }
}
