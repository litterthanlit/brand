/** Kits as links. The link holds only what was changed; everything else is drawn from the project again. */
import { fromBase64Url, toBase64Url } from '../lib/urlState'
import { makeKit, type Kit } from './doc'
import { hash } from './shapes'
import type { Sketch } from './project'

export interface KitLink {
  /** A partial document. `readDoc` checks every value before it is used. */
  doc: unknown
  sketch?: Sketch
}

const strings = (v: unknown, count: number, length: number) =>
  Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, count).map((s) => s.slice(0, length)) : []

function readSketch(v: unknown): Sketch | undefined {
  if (!v || typeof v !== 'object') return
  const { name, about, topics, files } = v as Record<string, unknown>
  if (typeof name !== 'string' || !name.trim()) return
  return { name: name.slice(0, 60), about: typeof about === 'string' ? about.slice(0, 400) : '', topics: strings(topics, 20, 40), files: strings(files, 200, 160) }
}

/** Agents copy links letter by letter. The check at the end catches a slip that would otherwise change the kit unnoticed. */
const checkOf = (body: string) => hash(body).toString(36)

export function encodeLink({ doc, sketch }: KitLink) {
  const body = toBase64Url(JSON.stringify({ doc, sketch }))
  return `${body}.${checkOf(body)}`
}

export function decodeKit(data: string): KitLink | null {
  const [body, check] = data.split('.')
  if (check !== checkOf(body)) return null
  try {
    const raw = JSON.parse(fromBase64Url(body))
    return raw && typeof raw === 'object' ? { doc: raw.doc ?? {}, sketch: readSketch(raw.sketch) } : null
  } catch {
    return null
  }
}

/** Post ids are made up on each load, so they are left out. */
const same = (a: unknown, b: unknown) => {
  const plain = (v: unknown) => JSON.stringify(v, (key, value) => (key === 'id' ? undefined : value))
  return plain(a) === plain(b)
}

export function encodeKit({ project, doc }: Kit, sketch?: Sketch) {
  const fresh = makeKit(project).doc
  const changed = Object.fromEntries(
    Object.entries(doc).filter(([key, value]) => !same(value, fresh[key as keyof typeof fresh])),
  )
  // Posts that name no motif follow the main one, so a new main motif means spelling them out.
  if (changed.posts || changed.motif) changed.posts = doc.posts.map(({ id: _, ...post }) => post)
  return sketch || Object.keys(changed).length ? encodeLink({ doc: changed, sketch }) : ''
}
