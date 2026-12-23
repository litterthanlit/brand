import { useEffect, useState } from 'react'
import { parseRepo, type RepoRef } from '../lib/repo'

export type Route = { name: 'home' } | { name: 'tool'; id: string; data: string | null } | { name: 'kit'; repo: RepoRef | null; data: string | null }

export function parseHash(hash: string): Route {
  const kit = hash.match(/^#\/kit(?:\/([^?]+))?(?:\?(.*))?$/)
  if (kit) return { name: 'kit', repo: parseRepo(kit[1] ?? ''), data: new URLSearchParams(kit[2] ?? '').get('d') }
  const m = hash.match(/^#\/t\/([\w-]+)(?:\?(.*))?$/)
  if (!m) return { name: 'home' }
  const data = new URLSearchParams(m[2] ?? '').get('d')
  return { name: 'tool', id: m[1], data }
}

export const toolHref = (id: string, data?: string) => `#/t/${id}${data ? `?d=${data}` : ''}`

/** The brand kit for a repo, or the example kit. `data` holds edits, see kit/link.ts. */
export const kitHref = (repo?: RepoRef | null, data?: string) => (repo ? `#/kit/${repo.owner}/${repo.name}` : '#/kit') + (data ? `?d=${data}` : '')

/** Minimal hash router. Only reacts to real navigations (replaceState updates are ignored). */
export function useHashRoute() {
  const [route, setRoute] = useState(() => parseHash(location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseHash(location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
