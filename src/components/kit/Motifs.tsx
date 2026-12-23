import { useId, useRef, useState } from 'react'
import { blendsFor, groundColour, rampOf } from '../../kit/colours'
import { fillMotif } from '../../kit/compose'
import { GROUNDS, isAbstract, motifName, valuesOf, viewOf, type Look } from '../../kit/doc'
import { GRAPHICS } from '../../kit/graphics'
import { MOTIFS } from '../../kit/motifs'
import { clamp } from '../../kit/shapes'
import type { Ground, View } from '../../kit/types'
import { previewOf, variationOf } from '../../kit/vary'
import type { NumberParam, SelectParam } from '../../tools/types'
import { Controls } from '../Controls'
import { Live } from './Live'
import { MotifPicker } from './MotifPicker'
import { SaveButtons } from './SaveButtons'
import { useStudio } from './studio'
import { Transport } from './Transport'
import { chosen, PanelHeading, QuietButton, StudioPage, TextButton } from './ui'
import { positionIn, useStageGestures } from './useStageGestures'

export const GROUND: SelectParam = {
  type: 'select',
  key: 'ground',
  label: 'Background',
  default: 'dark',
  options: Object.entries(GROUNDS).map(([value, label]) => ({ value, label })),
}
const ZOOM: NumberParam = { type: 'number', key: 'zoom', label: 'Zoom', min: 0.3, max: 4, step: 0.01, default: 1, randomize: false }
const NONE = new Set<string>()
const nothing = () => {}
const VARIATIONS = [0, 1, 2, 3, 4, 5]

interface MotifsProps {
  /** Which set of variations is showing. The V key moves on to the next. */
  batch: number
  onMore: () => void
}

export function Motifs({ batch, onMore }: MotifsProps) {
  const { kit, edit, editPost, go, player } = useStudio()
  const { doc } = kit
  const id = doc.motif
  const abstract = isAbstract(id)
  const view = viewOf(doc, id)
  const ground = groundColour(doc.colours, doc.ground)
  const [locked, setLocked] = useState<Set<string>>(NONE)
  const canvas = useRef<HTMLCanvasElement>(null)
  const from = useRef(view)
  const hint = useId()

  const setLook = (change: (look: Look) => Look, gesture?: string) =>
    edit((d) => ({ ...d, looks: { ...d.looks, [d.motif]: change(d.looks[d.motif] ?? {}) } }), gesture)
  const setView = (change: Partial<View>, gesture: string) => {
    // Graphic motifs fill the frame edge to edge, so they zoom but do not move.
    const next = abstract ? { ...view, ...change } : { ...view, zoom: change.zoom ?? view.zoom }
    setLook((look) => ({ ...look, view: { zoom: clamp(next.zoom, ZOOM.min, ZOOM.max), x: clamp(next.x, -1.5, 1.5), y: clamp(next.y, -1.5, 1.5) } }), `${id} ${gesture}`)
  }
  const toggleLock = (key: string) =>
    setLocked((old) => {
      const next = new Set(old)
      if (!next.delete(key)) next.add(key)
      return next
    })

  const gestures = useStageGestures(canvas, {
    onDrag({ dx, dy, first }) {
      if (first) from.current = view
      setView({ x: from.current.x + dx, y: from.current.y + dy }, 'drag')
    },
    onZoom: (factor) => setView({ zoom: view.zoom * factor }, 'zoom'),
    onNudge: (dx, dy) => setView({ x: view.x + dx, y: view.y + dy }, 'nudge'),
  })

  const variations = VARIATIONS.map((i) => variationOf(kit, id, batch, i, locked))
  const apply = ({ seed, values, blend }: (typeof variations)[number]) => {
    edit((d) => ({ ...d, blend: blend ?? d.blend, looks: { ...d.looks, [id]: { ...d.looks[id], seed, ...(values && { values }) } } }))
    onMore()
  }

  return (
    <StudioPage
      title={motifName(id)}
      about={abstract ? MOTIFS[id].idea(kit.signals) : GRAPHICS[id].idea(kit.project)}
      actions={<SaveButtons subject={{ kind: 'motif' }} />}
      panel={
        <>
          {abstract && (
            <>
              <PanelHeading>Colour blend</PanelHeading>
              <div role="group" aria-label="Colour blend" className="grid grid-cols-3 gap-2 px-5 pb-2">
                {blendsFor(doc.colours, ground).map((stops, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={i === doc.blend}
                    aria-label={`Blend ${i + 1}`}
                    onClick={() => edit((d) => ({ ...d, blend: i }))}
                    className={`h-8 rounded-sm ${chosen(i === doc.blend)}`}
                    style={{ background: `linear-gradient(90deg, ${rampOf(stops).filter((_, k) => k % 4 === 0).join()})` }}
                  />
                ))}
              </div>
            </>
          )}
          <Controls
            params={[GROUND]}
            values={{ ground: doc.ground }}
            locked={NONE}
            showLocks={false}
            onChange={(_, v) => edit((d) => ({ ...d, ground: v as Ground }))}
            onToggleLock={nothing}
          />
          <PanelHeading action={<TextButton onClick={() => edit((d) => ({ ...d, looks: { ...d.looks, [id]: undefined } }))}>Reset</TextButton>}>Shape</PanelHeading>
          <Controls
            params={[...(abstract ? MOTIFS[id].params : []), ZOOM]}
            values={{ ...(abstract && valuesOf(kit, id)), zoom: view.zoom }}
            locked={locked}
            onChange={(key, v) => {
              if (key === 'zoom') setView({ zoom: v as number }, 'zoom')
              else setLook((look) => ({ ...look, values: { ...look.values, [key]: v as number } }), `${id} ${key}`)
            }}
            onToggleLock={toggleLock}
          />
          <div className="grid gap-2 px-5 pt-3">
            <QuietButton onClick={() => setLook((look) => ({ ...look, seed: 1 + Math.floor(Math.random() * 9999) }))}>New arrangement</QuietButton>
            <QuietButton
              onClick={() => {
                editPost({ motif: id })
                go('Posts')
              }}
            >
              Use on the current post
            </QuietButton>
          </div>
          <MotifPicker value={id} onPick={(motif) => edit((d) => ({ ...d, motif }))} />
        </>
      }
    >
      <div className="sticky top-0 z-10 h-[44dvh] shrink-0 overflow-hidden rounded-md lg:relative lg:h-auto lg:min-h-[260px] lg:flex-1" style={{ background: ground }}>
        <Live
          ref={canvas}
          main
          tabIndex={0}
          label={`${motifName(id)}, live preview`}
          aria-describedby={hint}
          className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
          draw={(g, w, h, t, pointer) => fillMotif(g, kit, id, w, h, t, { pointer })}
          {...gestures}
          onPointerMove={(e) => {
            if (e.pointerType !== 'touch') player.pointAt(positionIn(e))
            gestures.onPointerMove(e)
          }}
          onPointerLeave={() => player.pointAt(null)}
        />
      </div>
      <p id={hint} className="hidden text-[13px] text-ink-3 lg:block">
        {abstract ? 'Move over it to bend it. Drag or use the arrow keys to move it, scroll to zoom.' : 'Scroll to zoom.'}
      </p>
      <Transport />
      <section aria-label="Variations" className="shrink-0">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[13px] font-normal text-ink-3">Variations</h3>
          <TextButton title="Show six more (V)" onClick={onMore}>
            More
          </TextButton>
        </div>
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
          {variations.map((variation, i) => (
            <button key={i} type="button" aria-label={`Use variation ${i + 1}`} onClick={() => apply(variation)} className="overflow-hidden rounded-sm transition-opacity duration-200 hover:opacity-80">
              <Live still className="aspect-[16/10] w-full" draw={(g, w, h, t) => fillMotif(g, kit, id, w, h, t, previewOf(id, variation))} />
            </button>
          ))}
        </div>
      </section>
    </StudioPage>
  )
}
