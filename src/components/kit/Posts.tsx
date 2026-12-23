import { useId, useRef } from 'react'
import { drawPost } from '../../kit/compose'
import { isAbstract, LAYOUTS, motifName, newId, SIZES, type LayoutId, type Post, type SizeId } from '../../kit/doc'
import { clamp } from '../../kit/shapes'
import type { Frame } from '../../kit/sheet'
import { HOME_VIEW, type View } from '../../kit/types'
import type { Param } from '../../tools/types'
import { Controls } from '../Controls'
import { PlusIcon } from '../Icons'
import { Live } from './Live'
import { GROUND } from './Motifs'
import { MotifPicker } from './MotifPicker'
import { SaveButtons } from './SaveButtons'
import { useStudio } from './studio'
import { Transport } from './Transport'
import { chosen, PanelHeading, QuietButton, StudioPage, TextButton } from './ui'
import { positionIn, useStageGestures } from './useStageGestures'

const LOOK: Param[] = [
  { type: 'select', key: 'layout', label: 'Layout', default: 'cover', options: Object.entries(LAYOUTS).map(([value, label]) => ({ value, label })) },
  GROUND,
  { type: 'boolean', key: 'logo', label: 'Show logo', default: true },
  { type: 'number', key: 'textScale', label: 'Headline size', min: 0.4, max: 2, step: 0.02, default: 1 },
  { type: 'number', key: 'zoom', label: 'Motif zoom', min: 0.3, max: 4, step: 0.01, default: 1 },
]
const NONE = new Set<string>()
const nothing = () => {}

const FIELD = 'mt-2 block w-full resize-y rounded-md bg-paper-2 px-2.5 py-2 text-[14px] leading-[1.45] text-ink outline-none transition-colors hover:bg-line-2 focus:bg-line-2'

export function Posts() {
  const { kit, edit, editPost, post, choosePost, go } = useStudio()
  const { posts } = kit.doc
  const size = SIZES[post.size]
  const canvas = useRef<HTMLCanvasElement>(null)
  const title = useRef<HTMLTextAreaElement>(null)
  /** Where the words were last drawn, in post pixels. */
  const words = useRef<Frame | null>(null)
  const from = useRef<{ target: 'words' | 'motif'; post: Post }>({ target: 'motif', post })
  const id = useId()

  const onWords = ({ x, y }: { x: number; y: number }) => {
    const f = words.current
    const [px, py] = [x * size.w, y * size.h]
    return f !== null && px > f.x - 20 && px < f.x + f.w + 20 && py > f.y - 20 && py < f.y + f.h + 20
  }
  const moveWords = (start: Post, dx: number, dy: number, gesture: string) =>
    editPost({ textX: clamp(start.textX + dx, -0.9, 0.9), textY: clamp(start.textY + dy, -0.9, 0.9) }, `${post.id} ${gesture}`)
  const setView = (view: Partial<View>, gesture: string) => {
    const next = { ...post.view, ...view }
    editPost({ view: { zoom: clamp(next.zoom, 0.3, 4), x: clamp(next.x, -1.5, 1.5), y: clamp(next.y, -1.5, 1.5) } }, `${post.id} ${gesture}`)
  }
  const movable = isAbstract(post.motif)

  const gestures = useStageGestures(canvas, {
    onDrag({ dx, dy, start, first }) {
      if (first) from.current = { target: onWords(start) ? 'words' : 'motif', post }
      const { target, post: begun } = from.current
      if (target === 'words') moveWords(begun, dx, dy, 'words')
      else if (movable) setView({ x: begun.view.x + dx, y: begun.view.y + dy }, 'motif')
    },
    onZoom: (factor) => setView({ zoom: post.view.zoom * factor }, 'zoom'),
    onNudge(dx, dy, shift) {
      if (!shift) moveWords(post, dx, dy, 'nudge words')
      else if (movable) setView({ x: post.view.x + dx, y: post.view.y + dy }, 'nudge motif')
    },
  })

  const duplicate = () => {
    const copy = { ...post, id: newId() }
    edit((d) => ({ ...d, posts: d.posts.flatMap((p) => (p.id === post.id ? [p, copy] : [p])) }))
    choosePost(copy.id)
  }
  const remove = () => {
    const i = posts.indexOf(post)
    edit((d) => ({ ...d, posts: d.posts.filter((p) => p.id !== post.id) }))
    choosePost((posts[i + 1] ?? posts[i - 1]).id)
  }

  return (
    <StudioPage
      title={size.name}
      about={`${size.w} × ${size.h} pixels.`}
      actions={<SaveButtons subject={{ kind: 'post', post }} />}
      rail={
        <nav aria-label="Posts" className="-mx-5 flex shrink-0 items-center gap-3 overflow-x-auto px-5 py-2 lg:mx-0 lg:flex-col lg:items-stretch lg:overflow-x-visible lg:overflow-y-auto lg:px-5">
          {posts.map((p, i) => {
            const s = SIZES[p.size]
            return (
              <button key={p.id} type="button" aria-label={`Post ${i + 1}, ${s.name}`} aria-pressed={p === post} onClick={() => choosePost(p.id)} className={`shrink-0 rounded-sm ${chosen(p === post)}`}>
                <Live
                  still
                  className="h-16 w-auto rounded-sm lg:h-auto lg:w-full"
                  style={{ aspectRatio: `${s.w} / ${s.h}` }}
                  draw={(g, w, _h, t) => {
                    g.scale(w / s.w, w / s.w)
                    drawPost(g, kit, p, t)
                  }}
                />
              </button>
            )
          })}
          <button
            type="button"
            onClick={duplicate}
            aria-label="Duplicate this post"
            title="Duplicate this post"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-paper-2 text-ink-2 transition-colors duration-200 hover:bg-line-2 hover:text-ink lg:w-full"
          >
            <PlusIcon size={14} />
          </button>
        </nav>
      }
      panel={
        <>
          <PanelHeading>Words</PanelHeading>
          <div className="px-5 text-[13px] text-ink-2">
            <label htmlFor={`${id}-title`}>Headline</label>
            <textarea
              ref={title}
              id={`${id}-title`}
              rows={2}
              maxLength={400}
              value={post.title}
              onChange={(e) => editPost({ title: e.target.value }, `${post.id} title`)}
              className={`${FIELD} mb-3`}
            />
            <label htmlFor={`${id}-body`}>Text</label>
            <textarea id={`${id}-body`} rows={3} maxLength={1200} value={post.body} onChange={(e) => editPost({ body: e.target.value }, `${post.id} body`)} className={FIELD} />
          </div>
          <PanelHeading action={<TextButton onClick={() => editPost({ textScale: 1, textX: 0, textY: 0, view: HOME_VIEW })}>Reset</TextButton>}>Look</PanelHeading>
          <Controls
            params={LOOK}
            values={{ layout: post.layout, ground: post.ground, logo: post.logo, textScale: post.textScale, zoom: post.view.zoom }}
            locked={NONE}
            showLocks={false}
            onToggleLock={nothing}
            onChange={(key, v) => {
              if (key === 'zoom') setView({ zoom: v as number }, 'zoom')
              else if (key === 'layout') editPost({ layout: v as LayoutId, textX: 0, textY: 0 })
              else editPost({ [key]: v }, key === 'textScale' ? `${post.id} size` : undefined)
            }}
          />
          <div className="grid gap-2 px-5 pt-3">
            <QuietButton
              onClick={() => {
                edit((d) => ({ ...d, motif: post.motif }))
                go('Motifs')
              }}
            >
              Edit {motifName(post.motif)}
            </QuietButton>
            {posts.length > 1 && <QuietButton onClick={remove}>Delete this post</QuietButton>}
          </div>
          <MotifPicker value={post.motif} onPick={(motif) => editPost({ motif })} />
        </>
      }
    >
      <div className="sticky top-0 z-10 grid h-[44dvh] shrink-0 place-items-center bg-paper [container-type:size] lg:relative lg:h-auto lg:min-h-[260px] lg:flex-1">
        <Live
          ref={canvas}
          main
          tabIndex={0}
          label={`${size.name} post, live preview`}
          aria-describedby={`${id}-hint`}
          className="cursor-grab touch-none active:cursor-grabbing"
          style={{ width: `min(100cqw, ${(100 * size.w) / size.h}cqh)`, aspectRatio: `${size.w} / ${size.h}` }}
          draw={(g, w, _h, t) => {
            g.scale(w / size.w, w / size.w)
            words.current = drawPost(g, kit, post, t)
          }}
          {...gestures}
          onPointerMove={(e) => {
            if (!e.buttons) e.currentTarget.style.cursor = onWords(positionIn(e)) ? 'move' : ''
            gestures.onPointerMove(e)
          }}
          onDoubleClick={(e) => {
            if (onWords(positionIn(e))) title.current?.select()
          }}
        />
      </div>
      <p id={`${id}-hint`} className="hidden text-[13px] text-ink-3 lg:block">
        Drag the words{movable ? ' or the motif' : ''} to move them. Arrow keys move the words{movable ? ', and Shift with arrows moves the motif' : ''}.
      </p>
      <Transport />
      <div role="group" aria-label="Size" className="grid shrink-0 grid-cols-3 gap-1 lg:grid-cols-6">
        {(Object.entries(SIZES) as [SizeId, (typeof SIZES)[SizeId]][]).map(([sizeId, s]) => {
          const on = sizeId === post.size
          return (
            <button
              key={sizeId}
              type="button"
              aria-pressed={on}
              onClick={() => editPost({ size: sizeId, textX: 0, textY: 0 })}
              className={`h-12 rounded-md text-[13px] leading-[1.35] transition-colors duration-200 ${on ? 'bg-paper-2 text-ink' : 'text-ink-3 hover:text-ink'}`}
            >
              {s.name}
              <span className="block text-ink-3">{s.ratio}</span>
            </button>
          )
        })}
      </div>
    </StudioPage>
  )
}
