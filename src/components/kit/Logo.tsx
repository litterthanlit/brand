import { groundColour } from '../../kit/colours'
import { drawLockup, drawMark } from '../../kit/compose'
import { MARK_NAMES, type MarkId } from '../../kit/doc'
import { Live } from './Live'
import { SaveButtons } from './SaveButtons'
import { useStudio } from './studio'
import { Transport } from './Transport'
import { chosen, PanelHeading, StudioPage } from './ui'

export function Logo() {
  const { kit, edit } = useStudio()
  const { colours, mark } = kit.doc
  const [dark, brand, light] = (['dark', 'brand', 'light'] as const).map((g) => groundColour(colours, g))
  return (
    <StudioPage
      title="Logo"
      about="Six marks, all drawn from the same project. The one you pick appears on every post."
      actions={<SaveButtons subject={{ kind: 'logo' }} />}
      panel={
        <>
          <PanelHeading>Mark</PanelHeading>
          <ul className="grid grid-cols-3 gap-x-2 gap-y-3 px-5">
            {(Object.entries(MARK_NAMES) as [MarkId, string][]).map(([id, name]) => {
              const on = id === mark
              return (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => edit((d) => ({ ...d, mark: id }))}
                    className={`w-full text-left text-[13px] transition-colors duration-200 ${on ? 'text-ink' : 'text-ink-3 hover:text-ink'}`}
                  >
                    <Live className={`aspect-square w-full rounded-sm ${chosen(on)}`} draw={(g, w, h, t) => drawMark(g, kit, w, h, brand, 0.5, t, id)} />
                    <span className="mt-1.5 block">{name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="px-5 pt-6 text-[13px] leading-[1.55] text-ink-3">PNG and SVG save the frame you see. Pause to choose it. The SVG has no background, so it can go on anything.</p>
        </>
      }
    >
      <div className="grid gap-2 lg:min-h-0 lg:flex-1 lg:grid-cols-6 lg:grid-rows-[minmax(260px,1fr)_auto]">
        <Live main label="Logo" className="aspect-[16/10] w-full rounded-md lg:col-span-3 lg:aspect-auto lg:h-full lg:min-h-0" draw={(g, w, h, t) => drawMark(g, kit, w, h, brand, 0.46, t)} />
        <Live label="Logo with the project name" className="aspect-[3/1] w-full rounded-md lg:col-span-3 lg:aspect-auto lg:h-full lg:min-h-0" draw={(g, w, h, t) => drawLockup(g, kit, w, h, dark, t)} />
        <div className="grid grid-cols-3 gap-2 lg:col-span-6">
          {[dark, colours.lead, light].map((ground, i) => (
            <Live key={i} className="aspect-square w-full rounded-md lg:aspect-[16/9]" draw={(g, w, h, t) => drawMark(g, kit, w, h, ground, 0.42, t)} />
          ))}
        </div>
      </div>
      <Transport />
    </StudioPage>
  )
}
