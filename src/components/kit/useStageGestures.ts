import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'

interface Gestures {
  /** Movement since the press, as fractions of the canvas. `start` is where it began. */
  onDrag(move: { dx: number; dy: number; start: { x: number; y: number }; first: boolean }): void
  onZoom(factor: number): void
  /** Arrow keys, for people who cannot drag. */
  onNudge(dx: number, dy: number, shift: boolean): void
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

export const positionIn = (e: { clientX: number; clientY: number; currentTarget: Element }) => {
  const r = e.currentTarget.getBoundingClientRect()
  return { x: (e.clientX - r.x) / r.width, y: (e.clientY - r.y) / r.height }
}

/** Drag, scroll to zoom, and arrow keys on the main canvas. */
export function useStageGestures(canvas: RefObject<HTMLCanvasElement | null>, { onDrag, onZoom, onNudge }: Gestures) {
  const press = useRef<{ start: { x: number; y: number }; moved: boolean } | null>(null)
  const zoom = useRef(onZoom)
  useEffect(() => {
    zoom.current = onZoom
  })

  // React listens for wheel passively, which would let the page scroll as well.
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      // On small screens the page itself scrolls, so leave the wheel to it.
      if (!matchMedia('(min-width: 1024px)').matches) return
      e.preventDefault()
      zoom.current(Math.exp(-e.deltaY * 0.0015))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [canvas])

  const release = () => {
    press.current = null
  }
  return {
    onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
      e.currentTarget.setPointerCapture(e.pointerId)
      press.current = { start: positionIn(e), moved: false }
    },
    onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
      if (!press.current) return
      const { start, moved } = press.current
      const now = positionIn(e)
      const [dx, dy] = [now.x - start.x, now.y - start.y]
      const { width, height } = e.currentTarget.getBoundingClientRect()
      // A click that trembles by a pixel or two is not a drag.
      if (!moved && Math.hypot(dx * width, dy * height) < 3) return
      press.current.moved = true
      onDrag({ dx, dy, start, first: !moved })
    },
    onPointerUp: release,
    onPointerCancel: release,
    onKeyDown(e: KeyboardEvent<HTMLCanvasElement>) {
      const arrow = ARROWS[e.key]
      if (!arrow || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      onNudge(arrow[0] * 0.02, arrow[1] * 0.02, e.shiftKey)
    },
  }
}
