import { useEffect, useMemo, useState } from 'react'
import { kitHref } from '../../hooks/useHashRoute'
import example from '../../kit/example.json'
import { decodeKit, type KitLink } from '../../kit/link'
import { projectFrom, readRepo } from '../../kit/project'
import type { Project } from '../../kit/types'
import type { RepoRef } from '../../lib/repo'
import { ArrowLeftIcon } from '../Icons'
import { RepoForm } from '../RepoForm'
import { KitEditor } from './KitEditor'

type Loaded = { status: 'reading' } | { status: 'failed'; message: string } | { status: 'ready'; project: Project }

/** This app's own repo, read once and shipped with it, so the example opens without asking GitHub. */
const EXAMPLE = example as unknown as Project

/** GitHub allows about 60 requests an hour, so a reload within the same tab reuses the last read. */
const cacheKey = ({ owner, name }: RepoRef) => `brand-playground:repo:${owner}/${name}`.toLowerCase()

export async function openRepo(repo: RepoRef): Promise<Project> {
  try {
    const cached = sessionStorage.getItem(cacheKey(repo))
    if (cached) return JSON.parse(cached) as Project
  } catch {
    // no storage in this window
  }
  const project = await readRepo(repo)
  try {
    sessionStorage.setItem(cacheKey(repo), JSON.stringify(project))
  } catch {
    // storage is full or blocked, so the next reload reads GitHub again
  }
  return project
}

function RepoKit({ repo, link, damaged }: { repo: RepoRef; link: KitLink | null; damaged: boolean }) {
  const [state, setState] = useState<Loaded>({ status: 'reading' })
  const [attempt, setAttempt] = useState(1)
  useEffect(() => {
    let current = true
    openRepo(repo).then(
      (project) => current && setState({ status: 'ready', project }),
      (e: Error) => current && setState({ status: 'failed', message: e.message }),
    )
    return () => {
      current = false
    }
  }, [repo, attempt])

  if (state.status === 'ready') return <KitEditor project={state.project} repo={repo} link={link} damaged={damaged} />
  return (
    <main className="flex min-h-dvh flex-col px-5">
      <a href="#/" className="inline-flex h-14 items-center gap-1.5 self-start text-[13px] text-ink-3 transition-colors duration-200 hover:text-ink">
        <ArrowLeftIcon size={14} />
        Index
      </a>
      <div className="m-auto w-full max-w-[380px] pb-14">
        {state.status === 'reading' ? (
          <p role="status" className="animate-[dawn_600ms_300ms_var(--ease-out-soft)_both] text-center text-[14px] text-ink-2">
            Reading {repo.owner}/{repo.name}
          </p>
        ) : (
          <>
            <h1 className="text-[20px] font-normal tracking-[-0.015em]">That repo could not be read</h1>
            <p role="alert" className="mt-2 mb-6 text-[14px] leading-[1.55] text-ink-2">
              {state.message}
            </p>
            <RepoForm />
            <div className="mt-6 flex gap-6 text-[14px] text-ink-2">
              <button
                type="button"
                onClick={() => {
                  setState({ status: 'reading' })
                  setAttempt(attempt + 1)
                }}
                className="transition-colors duration-200 hover:text-ink"
              >
                Try again
              </button>
              <a href={kitHref()} className="transition-colors duration-200 hover:text-ink">
                Open the example
              </a>
            </div>
          </>
        )}
      </div>
    </main>
  )
}

export function KitRoute({ repo, data }: { repo: RepoRef | null; data: string | null }) {
  const link = useMemo(() => (data ? decodeKit(data) : null), [data])
  // key: another repo or another link starts a fresh editor
  const key = kitHref(repo, data ?? '')
  const damaged = !!data && !link
  if (repo) return <RepoKit key={key} repo={repo} link={link} damaged={damaged} />
  return <KitEditor key={key} project={link?.sketch ? projectFrom(link.sketch) : EXAMPLE} repo={null} link={link} damaged={damaged} />
}
