/** The kit document: everything a person can edit, and nothing that can be worked out from the project. */
import { isHex } from '../lib/color'
import { briefOf, type Brief } from './brief'
import { TYPEFACES, type Typeface } from './fonts'
import { GRAPHICS, type GraphicId } from './graphics'
import { MOTIFS, signalsOf, startOf, type AbstractId, type Signals, type Values } from './motifs'
import { clamp } from './shapes'
import { HOME_VIEW, type Colours, type Ground, type Project, type View } from './types'

export type MotifId = AbstractId | GraphicId
export const isAbstract = (id: MotifId): id is AbstractId => id in MOTIFS
const isMotif = (id: unknown): id is MotifId => typeof id === 'string' && (Object.hasOwn(MOTIFS, id) || Object.hasOwn(GRAPHICS, id))
export const motifName = (id: MotifId) => (isAbstract(id) ? MOTIFS[id] : GRAPHICS[id]).name

export const SIZES = {
  square: { name: 'Square', ratio: '1:1', w: 1080, h: 1080 },
  portrait: { name: 'Portrait', ratio: '4:5', w: 1080, h: 1350 },
  story: { name: 'Story', ratio: '9:16', w: 1080, h: 1920 },
  slide: { name: 'Slide', ratio: '16:9', w: 1920, h: 1080 },
  link: { name: 'Link card', ratio: '1.91:1', w: 1200, h: 630 },
  readme: { name: 'README', ratio: '4:1', w: 1600, h: 400 },
}
export type SizeId = keyof typeof SIZES

export const LAYOUTS = { cover: 'Cover', statement: 'Statement', number: 'Number', picture: 'Picture' }
export type LayoutId = keyof typeof LAYOUTS

export const GROUNDS: Record<Ground, string> = { dark: 'Dark', brand: 'Brand', light: 'Light' }
export const MARK_NAMES = { symbol: 'Symbol', seed: 'Seed', loop: 'Loop', rings: 'Rings', plan: 'Plan', code: 'Code' }
export type MarkId = keyof typeof MARK_NAMES
export const LOOP_SECONDS = [4, 6, 8, 12, 16]

export interface Post {
  id: string
  layout: LayoutId
  size: SizeId
  motif: MotifId
  ground: Ground
  title: string
  body: string
  textScale: number
  /** How far the words were dragged, as fractions of the post. */
  textX: number
  textY: number
  logo: boolean
  /** Framing for this post, on top of the motif's own. */
  view: View
}

/** How one motif is set. Anything left out follows the project. */
export interface Look {
  values?: Values
  seed?: number
  view?: View
}

export interface KitDoc {
  colours: Colours
  typeface: Typeface
  /** Index into `blendsFor`. */
  blend: number
  ground: Ground
  mark: MarkId
  seconds: number
  motif: MotifId
  looks: Partial<Record<MotifId, Look>>
  posts: Post[]
}

/** What everything is drawn from: the project, what was read from it, and the document. */
export interface Kit {
  project: Project
  signals: Signals
  brief: Brief
  doc: KitDoc
}

export const valuesOf = ({ signals, doc }: Kit, id: AbstractId): Values => ({ ...startOf(MOTIFS[id], signals), ...doc.looks[id]?.values })
export const viewOf = ({ looks }: KitDoc, id: MotifId) => looks[id]?.view ?? HOME_VIEW
export const seedOf = ({ looks }: KitDoc, id: MotifId) => looks[id]?.seed ?? 1

/** The first sentence, or the part before a colon, for headlines. */
export const headline = (text: string) => text.split(/[:.](?:\s|$)/)[0]

export const newId = () => Math.random().toString(36).slice(2, 9)

/** The posts every kit starts with, in order. */
export const FIRST_POSTS: SizeId[] = ['portrait', 'square', 'slide', 'link', 'story', 'readme']

function freshDoc(project: Project, { subject, colours }: Brief): KitDoc {
  const [main, second, third] = subject.motifs
  const line = project.about.replace(/\s+/g, ' ')
  const post = (size: SizeId, layout: LayoutId, motif: MotifId, ground: Ground, title: string, body: string): Post => ({
    id: size,
    layout,
    size,
    motif,
    ground,
    title,
    body,
    textScale: 1,
    textX: 0,
    textY: 0,
    logo: true,
    view: HOME_VIEW,
  })
  return {
    colours,
    typeface: subject.typeface,
    blend: 0,
    ground: 'dark',
    mark: 'symbol',
    seconds: 8,
    motif: main,
    looks: {},
    posts: [
      post('portrait', 'cover', main, 'dark', project.name, line),
      post('square', 'statement', second, 'brand', headline(line) || project.name, ''),
      post('slide', 'number', third, 'dark', project.fileCount.toLocaleString('en'), `files make up ${project.name}`),
      post('link', 'cover', subject.graphic, 'brand', project.name, line),
      post('story', 'picture', second, 'dark', '', ''),
      post('readme', 'cover', main, 'dark', project.name, headline(line)),
    ],
  }
}

type Loose = Record<string, unknown>
const asObject = (v: unknown): Loose => (v && typeof v === 'object' ? (v as Loose) : {})
const oneOf = <T extends string>(options: Record<T, unknown>, v: unknown, fallback: T) => (typeof v === 'string' && Object.hasOwn(options, v) ? (v as T) : fallback)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const between = (v: unknown, min: number, max: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : fallback)
const readView = (v: unknown): View => {
  const o = asObject(v)
  return { zoom: between(o.zoom, 0.3, 4, 1), x: between(o.x, -1.5, 1.5, 0), y: between(o.y, -1.5, 1.5, 0) }
}

function readLook(id: MotifId, raw: unknown): Look {
  const o = asObject(raw)
  const look: Look = {}
  if (typeof o.seed === 'number') look.seed = Math.round(between(o.seed, 1, 99999, 1))
  if (o.view) look.view = readView(o.view)
  if (o.values && isAbstract(id)) {
    const saved = asObject(o.values)
    look.values = Object.fromEntries(MOTIFS[id].params.filter((p) => typeof saved[p.key] === 'number').map((p) => [p.key, between(saved[p.key], p.min, p.max, p.default)]))
  }
  return look
}

/**
 * Turn a saved or shared document into a valid one. Anything missing or out of range falls back to the fresh kit,
 * so a document can hold only what was changed. A post falls back to the first post of the size it was made from.
 */
function readDoc(raw: unknown, fresh: KitDoc): KitDoc {
  const o = asObject(raw)
  const posts: unknown[] = Array.isArray(o.posts) && o.posts.length ? o.posts.slice(0, 60) : fresh.posts.map(({ size }) => ({ size }))
  const motif = isMotif(o.motif) ? o.motif : fresh.motif
  const colours = asObject(o.colours)
  const role = (k: keyof Colours) => (isHex(colours[k]) ? colours[k] : fresh.colours[k])
  return {
    colours: { ground: role('ground'), text: role('text'), lead: role('lead'), support: role('support'), depth: role('depth') },
    typeface: oneOf(TYPEFACES, o.typeface, fresh.typeface),
    blend: Math.round(between(o.blend, 0, 5, fresh.blend)),
    ground: oneOf(GROUNDS, o.ground, fresh.ground),
    mark: oneOf(MARK_NAMES, o.mark, fresh.mark),
    seconds: LOOP_SECONDS.includes(o.seconds as number) ? (o.seconds as number) : fresh.seconds,
    motif,
    looks: Object.fromEntries(Object.entries(asObject(o.looks)).flatMap(([id, look]) => (isMotif(id) ? [[id, readLook(id, look)]] : []))),
    posts: posts.map((raw) => {
      const p = asObject(raw)
      const size = oneOf(SIZES, p.size, 'square')
      const first = fresh.posts.find((f) => f.size === oneOf(SIZES, p.from, size))!
      return {
        id: newId(),
        layout: oneOf(LAYOUTS, p.layout, first.layout),
        size,
        motif: isMotif(p.motif) ? p.motif : first.motif === fresh.motif ? motif : first.motif,
        ground: oneOf(GROUNDS, p.ground, first.ground),
        title: text(p.title ?? first.title, 400),
        body: text(p.body ?? first.body, 1200),
        textScale: between(p.textScale, 0.4, 2, 1),
        textX: between(p.textX, -0.9, 0.9, 0),
        textY: between(p.textY, -0.9, 0.9, 0),
        logo: p.logo !== false,
        view: readView(p.view),
      }
    }),
  }
}

export function makeKit(project: Project, saved?: unknown): Kit {
  const brief = briefOf(project)
  const doc = freshDoc(project, brief)
  return { project, signals: signalsOf(project), brief, doc: saved ? readDoc(saved, doc) : doc }
}
