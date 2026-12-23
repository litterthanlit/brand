import { useState } from 'react'
import { groundColour, inkOn } from '../../kit/colours'
import { headline } from '../../kit/doc'
import { BODY_FACE, TYPEFACES, weightOf, type Typeface } from '../../kit/fonts'
import { useStudio } from './studio'
import { PanelHeading, StudioPage } from './ui'

export function Type() {
  const { kit, edit } = useStudio()
  const { doc, project } = kit
  const [sample, setSample] = useState(headline(project.about) || project.name)
  const ground = groundColour(doc.colours, 'brand')
  return (
    <StudioPage
      title="Type"
      about={`${doc.typeface} for names and headlines, ${BODY_FACE} for reading.`}
      panel={
        <>
          <PanelHeading>Headline typeface</PanelHeading>
          <ul className="grid gap-1 px-3">
            {(Object.keys(TYPEFACES) as Typeface[]).map((face) => {
              const on = face === doc.typeface
              return (
                <li key={face}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => edit((d) => ({ ...d, typeface: face }))}
                    className={`w-full rounded-md px-2 py-2.5 text-left transition-colors duration-200 hover:bg-paper-2 ${on ? 'bg-paper-2' : ''}`}
                  >
                    <span className="block truncate text-[22px] leading-[1.3] text-ink" style={{ fontFamily: `'${face}'`, fontWeight: weightOf(face) }}>
                      {project.name}
                    </span>
                    <span className="text-[13px] text-ink-3">{face}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      }
    >
      <textarea
        aria-label="Sample text"
        value={sample}
        onChange={(e) => setSample(e.target.value)}
        spellCheck={false}
        className="min-h-[50dvh] w-full flex-1 resize-none rounded-md p-[clamp(20px,4vw,56px)] text-[clamp(36px,6vw,88px)] leading-[1.05] tracking-[-0.02em] outline-none focus-visible:outline"
        style={{ background: ground, color: inkOn(doc.colours, ground), fontFamily: `'${doc.typeface}'`, fontWeight: weightOf(doc.typeface) }}
      />
      <p className="text-[13px] text-ink-3">Type over the sample to try your own words. It is not saved.</p>
    </StudioPage>
  )
}
