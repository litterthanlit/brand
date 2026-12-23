import { fillMotif } from '../../kit/compose'
import { isAbstract, motifName, type MotifId } from '../../kit/doc'
import { GRAPHICS } from '../../kit/graphics'
import { MOTIFS } from '../../kit/motifs'
import { HOME_VIEW } from '../../kit/types'
import { smallValues } from '../../kit/vary'
import { Live } from './Live'
import { useStudio } from './studio'
import { chosen, PanelHeading } from './ui'

const GROUPS = [
  { name: 'Abstract', ids: Object.keys(MOTIFS) as MotifId[] },
  { name: 'Graphic', ids: Object.keys(GRAPHICS) as MotifId[] },
]

export function MotifPicker({ value, onPick }: { value: MotifId; onPick: (id: MotifId) => void }) {
  const { kit } = useStudio()
  return GROUPS.map((group) => (
    <section key={group.name}>
      <PanelHeading>{group.name}</PanelHeading>
      <ul className="grid grid-cols-3 gap-x-2 gap-y-3 px-5">
        {group.ids.map((id) => {
          const on = id === value
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onPick(id)}
                className={`w-full text-left text-[13px] transition-colors duration-200 ${on ? 'text-ink' : 'text-ink-3 hover:text-ink'}`}
              >
                <Live
                  still
                  className={`aspect-[4/3] w-full rounded-sm ${chosen(on)}`}
                  draw={(g, w, h, t) =>
                    fillMotif(g, kit, id, w, h, t, isAbstract(id) ? { ground: 'dark', view: HOME_VIEW, values: smallValues(kit, id) } : { ground: 'brand', view: HOME_VIEW })
                  }
                />
                <span className="mt-1.5 block truncate">{motifName(id)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  ))
}
