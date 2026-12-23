import { useEffect, useState } from 'react'
import { groundColour } from '../../kit/colours'
import { drawMark, drawPost } from '../../kit/compose'
import { SIZES, type Kit } from '../../kit/doc'
import { Player } from '../../kit/player'
import { Live } from './Live'
import { PlayerContext } from './studio'

/** A whole kit in a small space, for showing inside a chat. */
export function KitCard({ kit, onOpen }: { kit: Kit; onOpen?: () => void }) {
  const [player] = useState(() => new Player())
  const { doc, project } = kit
  useEffect(() => {
    player.seconds = doc.seconds
  }, [player, doc.seconds])
  useEffect(() => {
    player.setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    return () => player.setPlaying(false)
  }, [player])

  const [first, ...rest] = doc.posts
  const { ground, lead, support, depth, text } = doc.colours
  return (
    <PlayerContext value={player}>
      <main className="p-3">
        <div className="mb-3 flex items-center justify-between gap-4 pl-1">
          <h1 className="truncate text-[14px] font-normal">{project.name}</h1>
          <button type="button" onClick={onOpen} className="h-8 shrink-0 rounded-full bg-ink px-4 text-[13px] font-medium text-paper transition-opacity duration-200 hover:opacity-85">
            Edit
          </button>
        </div>
        <div className="grid h-[300px] grid-cols-3 grid-rows-[1fr_40px] gap-2">
          <Live
            main
            label={`First post: ${first.title}`}
            className="col-span-2 row-span-2 h-full w-full rounded-md"
            draw={(g, w, h, t) => {
              const k = Math.min(w, h) / 1080
              g.scale(k, k)
              drawPost(g, kit, first, t, { w: w / k, h: h / k })
            }}
          />
          <Live label="Logo" className="h-full min-h-0 w-full rounded-md" draw={(g, w, h, t) => drawMark(g, kit, w, h, groundColour(doc.colours, 'brand'), 0.45, t)} />
          <div role="img" aria-label={`Colours: ${[ground, lead, support, depth, text].join(', ')}`} className="flex overflow-hidden rounded-md">
            {[ground, lead, support, depth, text].map((c, i) => (
              <span key={i} className="flex-1" style={{ background: c }} />
            ))}
          </div>
        </div>
        <ul aria-label="Posts" className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {rest.map((post) => {
            const s = SIZES[post.size]
            return (
              <li key={post.id} className="shrink-0">
                <Live
                  label={`${s.name}: ${post.title || 'no words'}`}
                  className="h-28 rounded-sm"
                  style={{ aspectRatio: `${s.w} / ${s.h}` }}
                  draw={(g, w, _h, t) => {
                    g.scale(w / s.w, w / s.w)
                    drawPost(g, kit, post, t)
                  }}
                />
              </li>
            )
          })}
        </ul>
      </main>
    </PlayerContext>
  )
}
