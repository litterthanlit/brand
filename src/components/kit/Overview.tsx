import type { CSSProperties, ReactNode } from 'react'
import { groundColour, inkOn } from '../../kit/colours'
import { drawMark, drawPost, fillMotif } from '../../kit/compose'
import { isAbstract, motifName, SIZES, viewOf, type MotifId, type Post } from '../../kit/doc'
import { weightOf } from '../../kit/fonts'
import type { Draw } from '../../kit/player'
import { RepoForm } from '../RepoForm'
import { Live } from './Live'
import { useStudio } from './studio'
import { QuietButton } from './ui'
import { positionIn } from './useStageGestures'

interface TileProps {
  label: string
  onClick: () => void
  draw?: Draw
  main?: boolean
  className?: string
  style?: CSSProperties
  /** Posts speak for themselves, so their label is only read aloud. */
  quiet?: boolean
  children?: ReactNode
}

function Tile({ label, onClick, draw, main, className = '', style, quiet = false, children }: TileProps) {
  const { player } = useStudio()
  return (
    <button
      type="button"
      onClick={onClick}
      style={style}
      aria-label={quiet ? label : undefined}
      onPointerMove={main ? (e) => e.pointerType !== 'touch' && player.pointAt(positionIn(e)) : undefined}
      onPointerLeave={main ? () => player.pointAt(null) : undefined}
      className={`group relative block overflow-hidden rounded-md text-left after:absolute after:inset-0 after:rounded-md after:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)] after:transition-shadow after:duration-300 hover:after:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)] ${className}`}
    >
      {draw && <Live draw={draw} main={main} className="absolute inset-0 h-full w-full" />}
      {children}
      {!quiet && <span className="absolute top-3 left-3 rounded-full bg-paper/85 px-2.5 py-1 text-[13px] leading-none text-ink">{label}</span>}
    </button>
  )
}

/** The whole kit at a glance. Every tile opens the page that edits it. */
export function Overview() {
  const { kit, go, edit, choosePost, startOver } = useStudio()
  const { doc, project, brief } = kit
  const [dark, brand] = [groundColour(doc.colours, 'dark'), groundColour(doc.colours, 'brand')]
  const face = { fontFamily: `'${doc.typeface}'`, fontWeight: weightOf(doc.typeface) }
  const [second, third] = brief.subject.motifs.filter((id) => id !== doc.motif)

  const openMotif = (motif: MotifId) => {
    edit((d) => (d.motif === motif ? d : { ...d, motif }))
    go('Motifs')
  }
  const hero: Draw = (g, w, h, t, pointer) => {
    // A little smaller and higher than usual, so the name has room under it.
    const view = viewOf(doc, doc.motif)
    const raised = isAbstract(doc.motif) ? { zoom: view.zoom * 0.95, x: view.x + 0.03, y: view.y - 0.025 } : view
    fillMotif(g, kit, doc.motif, w, h, t, { ground: 'dark', view: raised, pointer })
    const shade = g.createLinearGradient(0, h * 0.6, 0, h)
    shade.addColorStop(0, `${dark}00`)
    shade.addColorStop(0.75, `${dark}e8`)
    shade.addColorStop(1, dark)
    g.fillStyle = shade
    g.fillRect(0, h * 0.6, w, h * 0.4 + 1)
  }
  const postTile = (post: Post | undefined, className: string) => {
    if (!post) return null
    return (
      <Tile
        key={post.id}
        quiet
        label={`Edit the ${SIZES[post.size].name.toLowerCase()} post`}
        className={className}
        style={{ background: groundColour(doc.colours, post.ground) }}
        onClick={() => {
          choosePost(post.id)
          go('Posts')
        }}
        draw={(g, w, h, t) => {
          // Laid out again for the tile's own shape, so no words are cropped.
          const k = Math.min(w, h) / 1080
          g.scale(k, k)
          drawPost(g, kit, post, t, { w: w / k, h: h / k })
        }}
      />
    )
  }

  return (
    <main className="px-5 pt-2 pb-16">
      <h2 className="sr-only">Overview</h2>
      <div className="grid auto-rows-[44vw] grid-cols-2 gap-2 [grid-auto-flow:dense] lg:auto-rows-[clamp(170px,23vw,340px)] lg:grid-cols-4">
        <Tile main label={motifName(doc.motif)} onClick={() => go('Motifs')} draw={hero} className="col-span-2 row-span-2">
          <span className="absolute right-6 bottom-5 left-6 line-clamp-2 pb-1 break-words text-[clamp(34px,5vw,68px)] leading-[1.05] tracking-[-0.02em]" style={{ ...face, color: inkOn(doc.colours, dark) }}>
            {project.name}
          </span>
        </Tile>
        <Tile label="Logo" onClick={() => go('Logo')} draw={(g, w, h, t) => drawMark(g, kit, w, h, brand, 0.4, t)} />
        <Tile label="Colour" onClick={() => go('Colour')}>
          <span aria-hidden="true" className="absolute inset-0 flex">
            {([['ground', 5], ['lead', 2.4], ['support', 2], ['depth', 1.6], ['text', 1.2]] as const).map(([role, share]) => (
              <span key={role} style={{ background: doc.colours[role], flex: share }} />
            ))}
          </span>
        </Tile>
        {postTile(doc.posts[0], 'row-span-2')}
        <Tile label={doc.typeface} onClick={() => go('Type')} style={{ background: brand, color: inkOn(doc.colours, brand) }}>
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-[clamp(56px,8vw,112px)]" style={face}>
            Aa
          </span>
        </Tile>
        {postTile(doc.posts[1], '')}
        <Tile label={motifName(second)} onClick={() => openMotif(second)} draw={(g, w, h, t) => fillMotif(g, kit, second, w, h, t)} />
        <Tile label={motifName(brief.subject.graphic)} onClick={() => openMotif(brief.subject.graphic)} draw={(g, w, h, t) => fillMotif(g, kit, brief.subject.graphic, w, h, t, { ground: 'brand' })} />
        {postTile(doc.posts[3], 'col-span-2')}
        <Tile label={motifName(third)} onClick={() => openMotif(third)} draw={(g, w, h, t) => fillMotif(g, kit, third, w, h, t, { ground: 'light' })} className="col-span-2" />
      </div>
      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] lg:gap-20">
        <section>
          <h3 className="text-[14px] text-ink">Why it looks like this</h3>
          <p className="mt-2 max-w-[62ch] text-[14px] leading-[1.6] text-ink-2">{brief.why.join(' ')}</p>
          <QuietButton onClick={startOver} className="mt-5">
            Start over
          </QuietButton>
        </section>
        <section>
          <h3 className="mb-3 text-[14px] text-ink">Another repo</h3>
          <RepoForm />
        </section>
      </div>
    </main>
  )
}
