import { useEffect, useMemo, useState } from 'react'
import { toolHref } from '../../hooks/useHashRoute'
import { fillMotif } from '../../kit/compose'
import { KIT_PALETTES } from '../../kit/brief'
import type { Colours } from '../../kit/types'
import { contrast, luminance } from '../../lib/color'
import { defaultState, sanitizeParams, type DocState } from '../../lib/engine'
import { encodeState } from '../../lib/urlState'
import { TOOLS } from '../../tools'
import { Preview } from '../Preview'
import { Live } from './Live'
import { useStudio } from './studio'
import { PanelHeading, QuietButton, StudioPage } from './ui'

const ROLES: { id: keyof Colours; name: string; share: string }[] = [
  { id: 'ground', name: 'Ground', share: '3fr' },
  { id: 'lead', name: 'Lead', share: '1.5fr' },
  { id: 'support', name: 'Support', share: '1.5fr' },
  { id: 'depth', name: 'Depth', share: '1fr' },
  { id: 'text', name: 'Text', share: '1fr' },
]
const inOrder = (c: Colours) => ROLES.map((r) => c[r.id])

/** The colours once they stop changing. Redrawing every generator at each step of a drag would stall it. */
function useSettled(colours: Colours) {
  const [settled, setSettled] = useState(colours)
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(colours), 350)
    return () => window.clearTimeout(id)
  }, [colours])
  return settled
}

/** The app's generators that take a palette, set to the kit's colours. */
function useGenerators(colours: Colours) {
  return useMemo(
    () =>
      TOOLS.flatMap((tool) => {
        const palette = tool.params.find((p) => p.type === 'palette')
        if (!palette) return []
        const base = defaultState(tool)
        // Their sample words are about something else, so the kit's versions start without them.
        const state: DocState = { ...base, type: { ...base.type, enabled: false }, params: sanitizeParams(tool, { ...base.params, [palette.key]: inOrder(colours) }) }
        return [{ tool, state, href: toolHref(tool.id, encodeState(state)) }]
      }),
    [colours],
  )
}

export function Colour() {
  const { kit, edit, notify } = useStudio()
  const { colours, motif } = kit.doc
  const reading = contrast(colours.text, colours.ground)
  const generators = useGenerators(useSettled(colours))

  const copyCss = async () => {
    const css = `:root {\n${ROLES.map((r) => `  --${r.id}: ${colours[r.id]};`).join('\n')}\n}`
    try {
      await navigator.clipboard.writeText(css)
      notify('CSS copied')
    } catch {
      notify('Could not access the clipboard')
    }
  }

  return (
    <StudioPage
      title="Colour"
      about="Pick a colour to change it. Every motif, post and logo follows."
      actions={<QuietButton onClick={copyCss}>Copy CSS</QuietButton>}
      panel={
        <>
          <PanelHeading>Palettes</PanelHeading>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-4 px-5">
            {Object.entries(KIT_PALETTES).map(([name, palette]) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => edit((d) => ({ ...d, colours: palette }))}
                  className="w-full text-left text-[13px] text-ink-3 transition-colors duration-200 hover:text-ink"
                >
                  <span aria-hidden="true" className="flex h-11 overflow-hidden rounded-sm">
                    {inOrder(palette).map((c, i) => (
                      <span key={i} style={{ background: c, flex: i === 0 ? 2.4 : 1 }} />
                    ))}
                  </span>
                  <span className="mt-1.5 block">{name}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      }
    >
      <div className="grid shrink-0 grid-cols-2 overflow-hidden rounded-md lg:[grid-template-columns:var(--shares)]" style={{ ['--shares' as string]: ROLES.map((r) => r.share).join(' ') }}>
        {ROLES.map((role) => (
          <label
            key={role.id}
            className="relative flex min-h-28 cursor-pointer flex-col justify-end p-4 text-[14px] first:col-span-2 first:min-h-40 focus-within:shadow-[inset_0_0_0_2px_currentColor] lg:min-h-64 lg:first:col-span-1"
            style={{ background: colours[role.id], color: luminance(colours[role.id]) > 0.18 ? '#111111' : '#ffffff' }}
          >
            {role.name}
            <span className="tabular-nums">{colours[role.id]}</span>
            <input
              type="color"
              value={colours[role.id]}
              onChange={(e) => {
                const hex = e.target.value
                edit((d) => ({ ...d, colours: { ...d.colours, [role.id]: hex } }), `colour ${role.id}`)
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        ))}
      </div>
      <p className="text-[14px] text-ink-2">
        Text on ground is {reading.toFixed(1)}:1. {reading >= 4.5 ? 'That passes the 4.5:1 reading standard.' : 'That is hard to read. Aim for 4.5:1.'}
      </p>
      <div className="grid shrink-0 grid-cols-3 gap-2">
        <Live className="aspect-square w-full rounded-md lg:aspect-video" draw={(g, w, h, t) => fillMotif(g, kit, motif, w, h, t, { ground: 'dark' })} />
        <Live className="aspect-square w-full rounded-md lg:aspect-video" draw={(g, w, h, t) => fillMotif(g, kit, kit.brief.subject.graphic, w, h, t, { ground: 'brand' })} />
        <Live className="aspect-square w-full rounded-md lg:aspect-video" draw={(g, w, h, t) => fillMotif(g, kit, motif, w, h, t, { ground: 'light' })} />
      </div>
      <section aria-labelledby="generators" className="pt-6">
        <h3 id="generators" className="text-[14px] text-ink">
          Your colours in the generators
        </h3>
        <p className="mt-1 mb-4 max-w-[62ch] text-[14px] leading-[1.5] text-ink-2">Each one opens in its own editor, already set to this palette.</p>
        <ul className="grid grid-cols-2 gap-x-2 gap-y-5 sm:grid-cols-3 xl:grid-cols-4">
          {generators.map(({ tool, state, href }) => (
            <li key={tool.id}>
              <a href={href} className="block text-[13px] text-ink-3 transition-colors duration-200 hover:text-ink">
                <Preview tool={tool} state={state} lazy cover className="aspect-[4/3] w-full overflow-hidden rounded-md" label={`${tool.name} in your colours`} />
                <span className="mt-1.5 block">{tool.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </StudioPage>
  )
}
