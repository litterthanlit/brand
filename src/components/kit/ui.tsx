import type { ReactNode } from 'react'

export function PanelHeading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-7 items-center justify-between px-5 pt-5 pb-2">
      <h3 className="text-[13px] font-normal text-ink-3">{children}</h3>
      {action}
    </div>
  )
}

export function TextButton({ onClick, title, children }: { onClick: () => void; title?: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={title} className="rounded-md px-1.5 py-1 text-[13px] text-ink-3 transition-colors duration-200 hover:text-ink">
      {children}
    </button>
  )
}

export function QuietButton({ onClick, children, className = '' }: { onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 rounded-md bg-paper-2 px-3 text-[13px] text-ink-2 transition-colors duration-200 hover:bg-line-2 hover:text-ink ${className}`}
    >
      {children}
    </button>
  )
}

/** The ring that marks a chosen picture. */
export const chosen = (on: boolean) => (on ? 'outline outline-offset-2 outline-ink' : '')

interface PageProps {
  title: string
  about: string
  actions?: ReactNode
  /** A strip beside the main area, such as the list of posts. */
  rail?: ReactNode
  /** Settings, on the right on wide screens and below on phones. */
  panel: ReactNode
  children: ReactNode
}

/**
 * Every page but the overview: one large picture, and what you can change about it.
 * On phones `main` has no box of its own, so a sticky picture stays in view while the settings scroll under it.
 */
export function StudioPage({ title, about, actions, rail, panel, children }: PageProps) {
  return (
    <div className={`flex min-h-0 flex-1 flex-col gap-4 px-5 pt-2 lg:grid lg:gap-0 lg:p-0 ${rail ? 'lg:grid-cols-[112px_minmax(0,1fr)_320px]' : 'lg:grid-cols-[minmax(0,1fr)_320px]'}`}>
      {rail}
      <main className="contents min-h-0 flex-col gap-4 lg:flex lg:overflow-y-auto lg:px-5 lg:pt-2 lg:pb-5">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 className="text-[20px] leading-[1.3] font-normal tracking-[-0.015em] text-ink">{title}</h2>
            <p className="mt-1 max-w-[62ch] text-[14px] leading-[1.5] text-ink-2">{about}</p>
          </div>
          {actions}
        </div>
        {children}
      </main>
      <aside aria-label={`${title} settings`} className="-mx-5 min-h-0 border-t border-line pb-10 lg:mx-0 lg:overflow-y-auto lg:border-t-0 lg:border-l">
        {panel}
      </aside>
    </div>
  )
}
