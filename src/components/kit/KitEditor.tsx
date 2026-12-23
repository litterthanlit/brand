import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { kitHref } from '../../hooks/useHashRoute'
import { useHistory } from '../../hooks/useHistory'
import { encodeKit, type KitLink } from '../../kit/link'
import { makeKit, type Kit, type KitDoc, type Post } from '../../kit/doc'
import { exportStill, exportVideo, type Format, type Subject } from '../../kit/export'
import { Player } from '../../kit/player'
import { drawMark } from '../../kit/compose'
import type { Project } from '../../kit/types'
import type { RepoRef } from '../../lib/repo'
import { isTypingTarget } from '../../lib/keyboard'
import { ArrowLeftIcon, LinkIcon, RedoIcon, UndoIcon } from '../Icons'
import { ConnectButton } from '../Connect'
import { IconButton } from '../IconButton'
import { Toast, useToast } from '../Toast'
import { Colour } from './Colour'
import { Live } from './Live'
import { Logo } from './Logo'
import { Motifs } from './Motifs'
import { Overview } from './Overview'
import { Posts } from './Posts'
import { PAGES, PlayerContext, StudioContext, type Page, type StudioState } from './studio'
import { Type } from './Type'

const savedKey = ({ owner, name }: Project) => `brand-playground:kit:${owner}/${name}`

function loadSaved(project: Project): unknown {
  try {
    return JSON.parse(localStorage.getItem(savedKey(project)) ?? 'null')
  } catch {
    return null
  }
}

function saveDoc(project: Project, doc: KitDoc) {
  try {
    localStorage.setItem(savedKey(project), JSON.stringify(doc))
  } catch {
    // Private windows can refuse storage. The kit still works, it just is not remembered.
  }
}

/** Sliders and colour wells are inputs, but nobody types a space or a "v" into them. */
const isTyping = (el: EventTarget | null) => isTypingTarget(el) && !(el instanceof HTMLInputElement && (el.type === 'range' || el.type === 'color'))

/** The page is kept in the browser's history entry, so Back from a generator returns to where you were. */
const lastPage = (): Page => PAGES.find((name) => name === history.state?.kitPage) ?? 'Overview'

interface KitEditorProps {
  project: Project
  /** The repo in the address, or null for the example and for projects described in the link itself. */
  repo: RepoRef | null
  link: KitLink | null
  /** The address held edits that could not be read. */
  damaged: boolean
}

export function KitEditor({ project, repo, link, damaged }: KitEditorProps) {
  const [{ base, start }] = useState(() => {
    const saved = loadSaved(project)
    const own = makeKit(project, saved)
    if (!link) return { base: own, start: { now: own.doc } }
    // A link wins over your own version, which stays one undo away.
    const shared = makeKit(project, link.doc)
    return { base: shared, start: { now: shared.doc, past: saved && encodeKit(own) !== encodeKit(shared) ? [own.doc] : [] } }
  })
  const { now: doc, edit, undo, redo, canUndo, canRedo } = useHistory(() => start)
  const kit = useMemo<Kit>(() => ({ ...base, doc }), [base, doc])
  const [player] = useState(() => new Player())
  const [page, setPage] = useState<Page>(lastPage)
  const [postId, setPostId] = useState(doc.posts[0].id)
  const [batch, setBatch] = useState(1)
  const [recording, setRecording] = useState<{ share: number; stop: AbortController } | null>(null)
  const busy = useRef(false)
  const { message, key: toastKey, notify } = useToast()
  // Undo can bring back a kit without the post that was open.
  const post = doc.posts.find((p) => p.id === postId) ?? doc.posts[0]

  useEffect(() => {
    document.title = `${project.name} kit · Brand Playground`
  }, [project.name])

  useEffect(() => {
    if (damaged) notify('That link was damaged, so its edits are missing')
  }, [damaged, notify])

  // Looking at a kit saves nothing. The first edit does, and so does undoing it.
  const saved = useRef(doc)
  const addressAt = useRef(-Infinity)
  useEffect(() => {
    if (saved.current === doc) return
    saved.current = doc
    saveDoc(project, doc)
    // Keep the address up to date, so it always reopens exactly this kit.
    const update = () => {
      addressAt.current = performance.now()
      history.replaceState(history.state, '', kitHref(repo, encodeKit({ ...base, doc }, link?.sketch)))
    }
    // Browsers limit how often this may run. A single edit goes in at once; a drag waits until it slows down.
    if (performance.now() - addressAt.current > 400) return update()
    const id = window.setTimeout(update, 400)
    return () => window.clearTimeout(id)
  }, [project, doc, base, repo, link])

  const share = () => new URL(kitHref(repo, encodeKit(kit, link?.sketch)), location.href).href
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(share())
      notify('Link copied. It opens this exact kit.')
    } catch {
      notify('Could not access the clipboard')
    }
  }

  useEffect(() => {
    player.seconds = doc.seconds
  }, [player, doc.seconds])

  useEffect(() => {
    player.setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    return () => player.setPlaying(false)
  }, [player])

  const go = useCallback((next: Page) => {
    setPage(next)
    history.replaceState({ kitPage: next }, '')
    window.scrollTo(0, 0)
  }, [])
  const more = useCallback(() => setBatch((n) => n + 1), [])
  const editPost = useCallback(
    (change: Partial<Post>, gesture?: string) => edit((d) => ({ ...d, posts: d.posts.map((p) => (p.id === post.id ? { ...p, ...change } : p)) }), gesture),
    [edit, post.id],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.altKey) return
      if (e.metaKey || e.ctrlKey) {
        if (e.key.toLowerCase() !== 'z') return
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        player.setPlaying(!player.playing)
      } else if (e.key === 'v' && page === 'Motifs') {
        more()
      } else if (PAGES[Number(e.key) - 1]) {
        go(PAGES[Number(e.key) - 1])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo, player, page, more, go])

  const save = async (subject: Subject, format: Format) => {
    if (busy.current) return
    busy.current = true
    try {
      if (format !== 'mp4') return await exportStill(kit, subject, format, player.t)
      const stop = new AbortController()
      setRecording({ share: 0, stop })
      player.setSuspended(true)
      const saved = await exportVideo(kit, subject, stop.signal, (share) => setRecording({ share, stop }))
      notify(saved ? 'Video saved' : 'Recording cancelled')
    } catch (e) {
      notify(e instanceof Error ? e.message : 'That could not be saved')
    } finally {
      busy.current = false
      player.setSuspended(false)
      setRecording(null)
    }
  }

  const studio: StudioState = {
    kit,
    player,
    edit,
    go,
    post,
    editPost,
    choosePost: setPostId,
    startOver: () => edit(() => makeKit(project).doc),
    save,
    notify,
  }

  const pages: Record<Page, () => ReactNode> = {
    Overview: () => <Overview />,
    Motifs: () => <Motifs batch={batch} onMore={more} />,
    Posts: () => <Posts />,
    Logo: () => <Logo />,
    Colour: () => <Colour />,
    Type: () => <Type />,
  }

  return (
    <PlayerContext value={player}>
    <StudioContext value={studio}>
      <div className={`flex min-h-dvh flex-col ${page === 'Overview' ? '' : 'lg:h-dvh lg:overflow-hidden'}`}>
        <header className="flex shrink-0 flex-wrap items-center gap-x-5 px-5 text-[13px] lg:h-14 lg:flex-nowrap">
          <a href="#/" className="inline-flex h-14 items-center gap-1.5 text-ink-3 transition-colors duration-200 hover:text-ink">
            <ArrowLeftIcon size={14} />
            <span className="sr-only sm:not-sr-only">Index</span>
          </a>
          <div className="flex min-w-0 items-center gap-2.5">
            <Live still className="h-5 w-5 shrink-0" draw={(g, w, h, t) => drawMark(g, kit, w, h, '#0a0a0b', 1, t)} />
            <h1 className="truncate text-[14px] font-normal text-ink">{project.name}</h1>
          </div>
          <nav aria-label="Kit" className="order-last -mx-2 flex w-full overflow-x-auto pb-1 lg:order-none lg:w-auto lg:pb-0">
            {PAGES.map((name, i) => (
              <button
                key={name}
                type="button"
                title={`${name} (${i + 1})`}
                aria-current={name === page ? 'page' : undefined}
                onClick={() => go(name)}
                className={`h-9 shrink-0 px-2 text-[13px] transition-colors duration-200 ${name === page ? 'text-ink' : 'text-ink-3 hover:text-ink-2'}`}
              >
                {name}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center">
            <ConnectButton kitLink={share} />
            <IconButton label="Copy link to this kit" onClick={copyLink}>
              <LinkIcon size={14} />
            </IconButton>
            <IconButton label="Undo (⌘Z)" onClick={undo} disabled={!canUndo}>
              <UndoIcon size={14} />
            </IconButton>
            <IconButton label="Redo (⇧⌘Z)" onClick={redo} disabled={!canRedo}>
              <RedoIcon size={14} />
            </IconButton>
          </div>
        </header>
        {pages[page]()}
      </div>
      {recording && (
        <div className="fixed bottom-6 left-1/2 z-50 flex w-72 -translate-x-1/2 items-center justify-between gap-4 overflow-hidden rounded-xl border border-line-2 bg-paper-2 py-2.5 pr-2.5 pl-4 text-[13px] text-ink">
          <span>Recording {Math.round(recording.share * 100)}%</span>
          <button type="button" onClick={() => recording.stop.abort()} className="h-8 rounded-md bg-line-2 px-3 transition-opacity duration-200 hover:opacity-80">
            Cancel
          </button>
          <span aria-hidden="true" className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-ink" style={{ transform: `scaleX(${recording.share})` }} />
        </div>
      )}
      <Toast message={message} id={toastKey} />
    </StudioContext>
    </PlayerContext>
  )
}
