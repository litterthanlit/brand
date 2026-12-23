import { useEffect, useRef, useSyncExternalStore } from 'react'
import { LOOP_SECONDS } from '../../kit/doc'
import { PauseIcon, PlayIcon } from '../Icons'
import { IconButton } from '../IconButton'
import { useStudio } from './studio'

/** Play, scrub, and set how long the loop lasts. */
export function Transport() {
  const { kit, edit, player } = useStudio()
  const { seconds } = kit.doc
  const slider = useRef<HTMLInputElement>(null)
  const clock = useRef<HTMLSpanElement>(null)
  const playing = useSyncExternalStore(player.subscribe, () => player.playing)

  // Written straight to the page: sixty React renders a second would only move one slider.
  useEffect(() => {
    const show = () => {
      if (!slider.current || !clock.current) return
      slider.current.value = String(player.t)
      slider.current.style.setProperty('--fill', `${player.t * 100}%`)
      clock.current.textContent = `${(player.t * seconds).toFixed(1)} s`
    }
    show()
    return player.subscribe(show)
  }, [player, seconds])

  return (
    <div className="flex shrink-0 items-center gap-3">
      <IconButton label={playing ? 'Pause (Space)' : 'Play (Space)'} onClick={() => player.setPlaying(!playing)}>
        {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
      </IconButton>
      <input
        ref={slider}
        type="range"
        aria-label="Position in the loop"
        className="range min-w-0 flex-1"
        min={0}
        max={0.999}
        step={0.001}
        defaultValue={player.t}
        onChange={(e) => {
          // Pausing redraws this slider at the old position, so read the new one first.
          const t = e.target.valueAsNumber
          player.setPlaying(false)
          player.seek(t)
        }}
      />
      <span ref={clock} className="w-10 text-right text-[13px] text-ink-2 tabular-nums" />
      <label className="flex items-center gap-2 text-[13px] text-ink-3">
        <span className="sr-only sm:not-sr-only">Loop</span>
        <select
          value={seconds}
          aria-label="Loop length"
          onChange={(e) => edit((doc) => ({ ...doc, seconds: Number(e.target.value) }))}
          className="h-8 rounded-md bg-paper-2 px-2 text-[13px] text-ink"
        >
          {LOOP_SECONDS.map((s) => (
            <option key={s} value={s}>
              {s} s
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
