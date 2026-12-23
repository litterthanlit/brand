import type { RepoRef } from '../lib/repo'
import { hash } from './shapes'
import type { CodeLine, Project, RepoFile } from './types'

const CODE = /\.(tsx?|jsx?|mjs|cjs|py|rs|go|rb|java|kt|swift|c|cc|cpp|vue|svelte|php|cs|lua|ex|zig)$/i
const NOT_SOURCE =
  /(^|\/)(node_modules|dist|build|vendor|\.git|\.github|coverage|test|tests|__tests__|fixtures|bench|benchmarks|examples?|cdn|deps)\/|\.(min|test|spec|d)\.[mc]?[tj]s$|\.map$|(package-lock|pnpm-lock|yarn\.lock|tsbuildinfo)/i
const GENERATED = /(^|\/)[\w.-]*lock(file)?(\.\w+)?$|\.map$/i
const THEME_CSS = /(^|\/)(index|globals?|app|main|styles?|theme|tokens|variables)\.s?css$/i

const isSource = (path: string) => CODE.test(path) && !NOT_SOURCE.test(path)
const folderOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')))
const stemOf = (path: string) => path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, '')

/** 0 blank, 1 comment, 2 module statement, 3 contains a string, 4 other code, 5 closing brackets. */
function lineKind(body: string) {
  if (!body) return 0
  if (/^(\/\/|\/?\*|#(?!include)|<!--)/.test(body)) return 1
  if (/^(import|export|from|use|require|#include|module)\b/.test(body)) return 2
  if (/['"`]/.test(body)) return 3
  return /^[)}\]>;,]+$/.test(body) ? 5 : 4
}

const lineShapes = (text: string): CodeLine[] =>
  text
    .split('\n')
    .slice(0, 420)
    .map((raw) => {
      const line = raw.replace(/\t/g, '  ').trimEnd()
      const body = line.trimStart()
      return [Math.min(12, Math.floor((line.length - body.length) / 2)), Math.min(100, body.length), lineKind(body)]
    })

const plainText = (markdown: string) =>
  markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\S+/g, ' ')

const largestSources = (files: RepoFile[]) =>
  files
    .filter((f) => isSource(f.path) && f.size < 160_000)
    .sort((a, b) => b.size - a.size)
    .slice(0, 3)

function busiestFolder(files: RepoFile[]): Project['units'] {
  const folders = new Map<string, RepoFile[]>()
  for (const f of files) {
    if (!isSource(f.path)) continue
    const dir = folderOf(f.path)
    folders.set(dir, [...(folders.get(dir) ?? []), f])
  }
  const [dir, list] = [...folders].sort((a, b) => b[1].length - a[1].length)[0] ?? ['', []]
  return { dir, list: list.sort((a, b) => a.path.localeCompare(b.path)).map((f) => ({ name: stemOf(f.path), size: f.size })) }
}

const cssColours = (css: string): Project['colours'] =>
  [...css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-f]{6})\b/gi)].map(([, name, hex]) => ({
    name,
    hex: hex.toLowerCase(),
    key: /accent|primary|brand/i.test(name),
  }))

/** What an agent says about a project that GitHub cannot show us: a private repo, or an idea with no code yet. */
export interface Sketch {
  name: string
  about: string
  topics: string[]
  files: string[]
}

export function projectFrom({ name, about, topics, files: paths }: Sketch): Project {
  // Sizes are unknown, so the path gives each file a steady one between 500 and 8,500 bytes.
  const files = paths.map((path) => ({ path, size: 500 + (hash(path) % 8000) }))
  return { owner: '', name, about, topics, readme: '', fileCount: files.length, files, units: busiestFolder(files), code: [], colours: [] }
}

async function request(url: string, what: string) {
  let res: Response
  try {
    res = await fetch(url)
  } catch {
    throw new Error('GitHub could not be reached. Check your connection and try again.')
  }
  if (res.ok) return res
  if (res.status === 404) throw new Error(`${what} was not found. Only public repos can be read.`)
  if (res.status === 409) throw new Error(`${what} is empty. Push some files and try again.`)
  if (res.status === 403 || res.status === 429) throw new Error('GitHub allows about 60 reads an hour without signing in. Try again later.')
  throw new Error(`GitHub answered with an error (${res.status}). Try again later.`)
}

interface RepoMeta {
  name: string
  default_branch: string
  description: string | null
  topics?: string[]
}
interface RepoTree {
  tree: { path: string; type: string; size?: number }[]
}

/** Reads a public repo straight from GitHub. The browser talks to GitHub only; nothing passes through a server of ours. */
export async function readRepo({ owner, name }: RepoRef): Promise<Project> {
  const what = `${owner}/${name}`
  const api = `https://api.github.com/repos/${what}`
  const meta = (await (await request(api, what)).json()) as RepoMeta
  const { tree } = (await (await request(`${api}/git/trees/${encodeURIComponent(meta.default_branch)}?recursive=1`, what)).json()) as RepoTree
  const files = tree.filter((t) => t.type === 'blob' && !/(^|\/)node_modules\//.test(t.path)).map((t) => ({ path: t.path, size: t.size || 1 }))

  const text = async (path?: string) => {
    if (!path) return ''
    const at = `${what}/${meta.default_branch}/${path}`.split('/').map(encodeURIComponent).join('/')
    // A missing README or stylesheet makes a plainer kit, not a failed one.
    return request(`https://raw.githubusercontent.com/${at}`, path).then(
      (r) => r.text(),
      () => '',
    )
  }
  const sources = largestSources(files)
  const [readme, pkg, css, ...code] = await Promise.all([
    text(files.find((f) => /^readme(\.\w+)?$/i.test(f.path))?.path),
    text(files.find((f) => f.path === 'package.json')?.path),
    text(files.find((f) => THEME_CSS.test(f.path) && !NOT_SOURCE.test(f.path))?.path),
    ...sources.map((f) => text(f.path)),
  ])
  let manifest: { description?: unknown; keywords?: unknown } = {}
  try {
    manifest = JSON.parse(pkg) ?? {}
  } catch {
    /* no package.json, or not valid JSON */
  }
  const intro = plainText(readme)
  const firstSentence = intro
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 40 && !/^[#|>*-]/.test(l))
  const about = [meta.description, manifest.description, firstSentence].find((s): s is string => typeof s === 'string' && s.trim() !== '')
  const keywords = Array.isArray(manifest.keywords) ? manifest.keywords.filter((k): k is string => typeof k === 'string') : []

  return {
    owner,
    name: meta.name,
    about: about?.trim() ?? '',
    topics: [...(meta.topics ?? []), ...keywords],
    readme: intro.slice(0, 7000),
    fileCount: files.length,
    files: files.filter((f) => !GENERATED.test(f.path)).slice(0, 1200),
    units: busiestFolder(files),
    code: sources.map((f, i) => ({ path: f.path, lines: lineShapes(code[i]) })),
    colours: cssColours(css),
  }
}
