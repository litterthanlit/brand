/** The kit preview shown inside a chat. The host sends each tool result here, and the kit is drawn from its link. */
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { KitCard } from './components/kit/KitCard'
import { openRepo } from './components/kit/KitRoute'
import { parseHash } from './hooks/useHashRoute'
import './index.css'
import { makeKit, type Kit } from './kit/doc'
import { KIT_FONTS } from './kit/fonts'
import { decodeKit } from './kit/link'
import { projectFrom } from './kit/project'
import { loadFonts } from './lib/fonts'

const send = (message: object) => window.parent.postMessage({ jsonrpc: '2.0', ...message }, '*')
let nextId = 1

async function kitFrom(url: string): Promise<Kit> {
  const route = parseHash(new URL(url).hash)
  const link = route.name === 'kit' && route.data ? decodeKit(route.data) : null
  if (route.name !== 'kit' || !link) throw new Error('This kit link could not be read.')
  const [project] = await Promise.all([link.sketch ? projectFrom(link.sketch) : route.repo ? openRepo(route.repo) : null, loadFonts(KIT_FONTS)])
  if (!project) throw new Error('This kit link has no project.')
  return makeKit(project, link.doc)
}

function Embed() {
  const [url, setUrl] = useState<string | null>(null)
  const [kit, setKit] = useState<Kit | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const id = nextId++
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent) return
      const { id: reply, method, params } = e.data ?? {}
      if (reply === id && !method) send({ method: 'ui/notifications/initialized' })
      else if (method === 'ui/notifications/tool-result') {
        const next = params?.structuredContent?.url
        if (typeof next === 'string') setUrl(next)
        else setError(params?.content?.[0]?.text ?? 'No kit was made.')
      } else if (method === 'ui/resource-teardown') send({ id: reply, result: {} })
    }
    window.addEventListener('message', onMessage)
    send({ id, method: 'ui/initialize', params: { protocolVersion: '2026-01-26', appInfo: { name: 'brand-playground', version: '1.0.0' }, appCapabilities: {} } })
    const size = new ResizeObserver(() =>
      send({ method: 'ui/notifications/size-changed', params: { width: document.documentElement.clientWidth, height: Math.ceil(document.body.getBoundingClientRect().height) } }),
    )
    size.observe(document.body)
    return () => {
      window.removeEventListener('message', onMessage)
      size.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!url) return
    let current = true
    setError(null)
    kitFrom(url).then(
      (next) => current && setKit(next),
      (e: Error) => current && setError(e.message),
    )
    return () => {
      current = false
    }
  }, [url])

  const open = url && (() => send({ id: nextId++, method: 'ui/open-link', params: { url } }))
  if (kit && !error) return <KitCard kit={kit} onOpen={open || undefined} />
  return (
    <div className="flex min-h-40 flex-col items-start justify-center gap-4 p-5 text-[14px] text-ink-2">
      <p role="status">{error ?? 'Drawing the kit'}</p>
      {error && open && (
        <button type="button" onClick={open} className="text-ink">
          Open in Brand Playground
        </button>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Embed />
  </StrictMode>,
)
