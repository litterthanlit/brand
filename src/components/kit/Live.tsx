import { useContext, useEffect, useRef, type CanvasHTMLAttributes, type Ref } from 'react'
import type { Draw, LiveView } from '../../kit/player'
import { PlayerContext } from './studio'

interface LiveProps extends CanvasHTMLAttributes<HTMLCanvasElement> {
  draw: Draw
  /** The large picture on a page. It gets every frame and the highest resolution. */
  main?: boolean
  /** Draw only when something changes. */
  still?: boolean
  /** Describes the picture. Leave out when nearby text already does. */
  label?: string
  ref?: Ref<HTMLCanvasElement>
}

/** A canvas driven by the shared clock. */
export function Live({ draw, main = false, still = false, label, ref, className = '', ...rest }: LiveProps) {
  const player = useContext(PlayerContext)
  if (!player) throw new Error('Live needs a PlayerContext')
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<LiveView>(null)

  useEffect(() => {
    if (!canvas.current) return
    const added = player.add(canvas.current, main, still)
    view.current = added
    return () => player.remove(added)
  }, [player, main, still])

  // Runs after every render: a new draw function means something it depends on may have changed.
  useEffect(() => {
    if (view.current) player.show(view.current, draw)
  })

  return (
    <canvas
      {...rest}
      ref={(el) => {
        canvas.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`block ${className}`}
    />
  )
}
