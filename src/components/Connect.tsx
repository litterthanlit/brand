import { useId, useRef, useState } from 'react'
import { CloseIcon } from './Icons'
import { IconButton } from './IconButton'

const endpoint = () => `${location.origin}/api/mcp`

const APPS: { name: string; steps: string; copy: () => string; where?: { label: string; href: string } }[] = [
  {
    name: 'Claude',
    steps: 'Add a custom connector, paste this address and choose "No sign-in". Then ask for a kit in any chat. It shows up right there.',
    copy: endpoint,
    where: { label: 'Open connectors', href: 'https://claude.ai/customize/connectors' },
  },
  {
    name: 'ChatGPT',
    steps: 'Add a custom MCP server, paste this address and choose "No authentication". Then install it.',
    copy: endpoint,
    where: { label: 'Open plugins', href: 'https://chatgpt.com/plugins' },
  },
  { name: 'Claude Code', steps: 'Run this once in a terminal.', copy: () => `claude mcp add --scope user --transport http brand-playground ${endpoint()}` },
  { name: 'Codex', steps: 'Run this once in a terminal.', copy: () => `codex mcp add brand-playground --url ${endpoint()}` },
  {
    name: 'Cursor and others',
    steps: 'Add this to your MCP settings, such as .cursor/mcp.json.',
    copy: () => JSON.stringify({ mcpServers: { 'brand-playground': { url: endpoint() } } }, null, 2),
  },
]

function Copyable({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setState('copied'),
      () => setState('failed'),
    )
  return (
    <div className="flex items-start gap-2 rounded-md bg-paper p-2 pl-3">
      <pre tabIndex={0} aria-label={label} className="max-h-36 min-w-0 flex-1 overflow-auto py-1.5 font-mono text-[12.5px] leading-[1.5] wrap-anywhere whitespace-pre-wrap text-ink-2">
        {text}
      </pre>
      <button type="button" onClick={copy} aria-label={`Copy ${label}`} className="h-8 w-20 shrink-0 rounded-md bg-line-2 text-[13px] text-ink transition-opacity duration-200 hover:opacity-80">
        <span aria-live="polite">{{ idle: 'Copy', copied: 'Copied', failed: 'Select it' }[state]}</span>
      </button>
    </div>
  )
}

/** Shows how to connect an AI. Inside a kit it also hands over that kit. */
export function ConnectButton({ kitLink }: { kitLink?: () => string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [open, setOpen] = useState(false)
  const [app, setApp] = useState(APPS[0])
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true)
          dialog.current?.showModal()
        }}
        className={kitLink ? 'mr-2 h-8 px-1 text-ink-2 transition-colors duration-200 hover:text-ink' : 'transition-colors duration-200 hover:text-ink'}
      >
        {kitLink ? 'Edit with AI' : 'Use with AI'}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={id}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        // Studio shortcuts should not fire behind the dialog.
        onKeyDown={(e) => e.key !== 'Escape' && e.stopPropagation()}
        className="m-auto w-[min(560px,calc(100vw-32px))] rounded-xl border border-line-2 bg-paper-2 p-0 text-left text-ink backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        {open && (
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <h2 id={id} className="text-[20px] leading-[1.3] font-normal tracking-[-0.015em]">
                Use the AI you already have
              </h2>
              <IconButton label="Close" onClick={() => dialog.current?.close()}>
                <CloseIcon size={14} />
              </IconButton>
            </div>
            <p className="mt-2 max-w-[52ch] text-[14px] leading-[1.6] text-ink-2">
              Connect once, then describe what you want. It uses your own subscription, so there is no API key and no account here.
            </p>
            <div role="group" aria-label="Your AI app" className="mt-5 mb-4 flex flex-wrap gap-1">
              {APPS.map((a) => (
                <button
                  key={a.name}
                  type="button"
                  aria-pressed={a === app}
                  onClick={() => setApp(a)}
                  className={`h-8 rounded-full px-3 text-[13px] transition-colors duration-200 ${a === app ? 'bg-line-2 text-ink' : 'text-ink-3 hover:text-ink'}`}
                >
                  {a.name}
                </button>
              ))}
            </div>
            <p className="mb-3 text-[14px] leading-[1.6] text-ink-2">{app.steps}</p>
            <Copyable key={app.name} text={app.copy()} label={`setup for ${app.name}`} />
            {app.where && (
              <a href={app.where.href} target="_blank" rel="noreferrer" className="mt-3 inline-block text-[14px] text-ink underline decoration-ink-3 underline-offset-4">
                {app.where.label}
              </a>
            )}
            <h3 className="mt-7 mb-3 text-[14px] font-normal">{kitLink ? 'Then paste this to work on this kit' : 'Then try asking'}</h3>
            <Copyable
              text={
                kitLink
                  ? `Use Brand Playground to edit this kit: ${kitLink()}\n\nI want it to feel `
                  : 'Use Brand Playground to make a brand kit for my project. Read the project first, then write the posts yourself.'
              }
              label="prompt"
            />
          </div>
        )}
      </dialog>
    </>
  )
}
