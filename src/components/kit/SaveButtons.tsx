import type { Format, Subject } from '../../kit/export'
import { useStudio } from './studio'

const FORMATS: { id: Format; label: string; hint: string }[] = [
  { id: 'png', label: 'PNG', hint: 'This frame as an image, at twice the size' },
  { id: 'svg', label: 'SVG', hint: 'This frame as vectors, with fonts embedded' },
  { id: 'mp4', label: 'MP4', hint: 'The whole loop as video' },
]

export function SaveButtons({ subject }: { subject: Subject }) {
  const { save } = useStudio()
  return (
    <div role="group" aria-label="Save as" className="flex gap-1">
      {FORMATS.map((f) => (
        <button
          key={f.id}
          type="button"
          title={f.hint}
          onClick={() => save(subject, f.id)}
          className={`h-9 rounded-full px-4 text-[13px] transition-[background-color,opacity] duration-200 ${
            f.id === 'mp4' ? 'bg-ink font-medium text-paper hover:opacity-85' : 'bg-paper-2 text-ink hover:bg-line-2'
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  )
}
