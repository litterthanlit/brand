/** What an agent can ask for, and how that becomes a kit document. */
import * as z from 'zod/v4'
import { KIT_PALETTES } from '../src/kit/brief'
import { FIRST_POSTS, GROUNDS, isAbstract, LAYOUTS, LOOP_SECONDS, MARK_NAMES, motifName, SIZES, type MotifId } from '../src/kit/doc'
import { TYPEFACES } from '../src/kit/fonts'
import { GRAPHICS } from '../src/kit/graphics'
import { MOTIFS } from '../src/kit/motifs'
import { contrast } from '../src/lib/color'

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]
const MOTIF_IDS = [...keys(MOTIFS), ...keys(GRAPHICS)] as [MotifId, ...MotifId[]]
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a six digit hex colour such as #ff5429')
const motif = z.enum(MOTIF_IDS)
const background = z.enum(keys(GROUNDS)).describe('dark, the brand colour, or light')

export const design = {
  palette: z.enum(keys(KIT_PALETTES)).optional().describe('A ready palette. `colours` is applied on top of it.'),
  colours: z
    .object({
      ground: hex.optional().describe('The main brand colour, used for large areas'),
      text: hex.optional().describe('Text on the ground. Aim for 4.5:1 contrast or better.'),
      lead: hex.optional().describe('The strongest accent'),
      support: hex.optional(),
      depth: hex.optional(),
    })
    .strict()
    .optional(),
  typeface: z.enum(keys(TYPEFACES)).optional().describe('Headline typeface. Reading text is always Geist.'),
  motif: motif.optional().describe('The main moving pattern. Posts that were never given their own motif follow it.'),
  background: background.optional(),
  logo: z.enum(keys(MARK_NAMES)).optional(),
  loop_seconds: z.union(LOOP_SECONDS.map((s) => z.literal(s))).optional(),
  blend: z.number().int().min(1).max(6).optional().describe('Which mix of the palette abstract motifs are drawn in'),
  motif_settings: z
    .array(
      z
        .object({
          motif,
          arrangement: z.number().int().min(1).max(99999).optional().describe('Any number. Each gives a different arrangement.'),
          zoom: z.number().min(0.3).max(4).optional(),
          sliders: z.record(z.string(), z.number()).optional().describe('Abstract motifs only. brand_options lists each name and range.'),
        })
        .strict(),
    )
    .max(24)
    .optional(),
  posts: z
    .array(
      z
        .object({
          post: z.number().int().min(1).max(60).describe(`1 to ${FIRST_POSTS.length} are the starting posts: ${FIRST_POSTS.join(', ')}. The next number adds one.`),
          remove: z.boolean().optional(),
          size: z.enum(keys(SIZES)).optional(),
          layout: z.enum(keys(LAYOUTS)).optional().describe('cover: name and text. statement: one sentence. number: a big figure. picture: mostly motif.'),
          motif: motif.optional(),
          background: background.optional(),
          headline: z.string().max(400).optional(),
          text: z.string().max(1200).optional(),
          headline_scale: z.number().min(0.4).max(2).optional(),
          show_logo: z.boolean().optional(),
        })
        .strict(),
    )
    .max(60)
    .optional()
    .describe('Only the posts to change'),
}

const Design = z.object(design)
export type Design = z.infer<typeof Design>
type Loose = Record<string, unknown>
const object = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {})
/** Drops keys that were not given, so they keep following the project. */
const given = (o: Loose) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

export const firstPosts = (): Loose[] => FIRST_POSTS.map((size) => ({ size }))

/** Apply a request to a partial document. Throws with advice the agent can act on. */
export function applyDesign(before: unknown, d: Design): Loose {
  const doc = { ...object(before) }
  Object.assign(doc, given({ typeface: d.typeface, motif: d.motif, ground: d.background, mark: d.logo, seconds: d.loop_seconds, blend: d.blend && d.blend - 1 }))
  if (d.palette || d.colours) doc.colours = { ...object(d.palette ? KIT_PALETTES[d.palette] : doc.colours), ...given(d.colours ?? {}) }

  for (const { motif: id, arrangement, zoom, sliders } of d.motif_settings ?? []) {
    const looks = object(doc.looks)
    const look = object(looks[id])
    const params = isAbstract(id) ? MOTIFS[id].params : []
    for (const [key, value] of Object.entries(sliders ?? {})) {
      const param = params.find((p) => p.key === key)
      if (!param) throw new Error(`${motifName(id)} has no slider "${key}". It has: ${params.map((p) => p.key).join(', ') || 'none'}.`)
      if (value < param.min || value > param.max) throw new Error(`${motifName(id)} "${key}" goes from ${param.min} to ${param.max}, not ${value}.`)
    }
    doc.looks = {
      ...looks,
      [id]: {
        ...look,
        ...given({ seed: arrangement }),
        ...(zoom && { view: { x: 0, y: 0, ...object(look.view), zoom } }),
        ...(sliders && { values: { ...object(look.values), ...sliders } }),
      },
    }
  }

  if (d.posts?.length) {
    const posts: (Loose | null)[] = Array.isArray(doc.posts) ? doc.posts.map(object) : firstPosts()
    for (const p of [...d.posts].sort((a, b) => a.post - b.post)) {
      const i = p.post - 1
      if (i > posts.length) throw new Error(`This kit has ${posts.length} posts, so the next new one is post ${posts.length + 1}, not ${p.post}.`)
      if (p.remove) {
        if (i === posts.length) throw new Error(`There is no post ${p.post} to remove.`)
        posts[i] = null
        continue
      }
      // A new post starts empty rather than borrowing words from the first post of its size.
      const old = posts[i] ?? { size: 'square', title: '', body: '' }
      posts[i] = {
        ...old,
        // Changing the size keeps the words and motif the post already had.
        ...(p.size && !old.from && { from: old.size }),
        ...given({ size: p.size, layout: p.layout, motif: p.motif, ground: p.background, title: p.headline, body: p.text, textScale: p.headline_scale, logo: p.show_logo }),
      }
    }
    doc.posts = posts.filter((p) => p !== null)
    if (!(doc.posts as Loose[]).length) throw new Error('A kit needs at least one post.')
  }
  return doc
}

/** Things worth telling the agent about what it just made. */
export function adviceOn(doc: Loose): string[] {
  const { ground, text } = object(doc.colours)
  if (typeof ground !== 'string' || typeof text !== 'string') return []
  const ratio = contrast(text, ground)
  return ratio < 4.5 ? [`Text on ground is only ${ratio.toFixed(1)}:1, which is hard to read. Aim for 4.5:1.`] : []
}

export const options = () => ({
  palettes: KIT_PALETTES,
  typefaces: Object.keys(TYPEFACES),
  logos: Object.keys(MARK_NAMES),
  post_sizes: Object.fromEntries(Object.entries(SIZES).map(([id, s]) => [id, `${s.w}x${s.h}`])),
  abstract_motifs: Object.fromEntries(
    keys(MOTIFS).map((id) => [id, Object.fromEntries(MOTIFS[id].params.map((p) => [p.key, `${p.label}, ${p.min} to ${p.max}`]))]),
  ),
  graphic_motifs: Object.keys(GRAPHICS),
})
