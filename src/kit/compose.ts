/** Puts motifs, words and the logo together. Screen, PNG and video share the canvas path; SVG export describes the same layout. */
import { contrast } from '../lib/color'
import { createRng } from '../lib/random'
import { escapeXml } from '../lib/svg'
import { blendsFor, groundColour, inkOn, rampOf, reground } from './colours'
import { isAbstract, seedOf, SIZES, valuesOf, viewOf, type Kit, type MarkId, type MotifId, type Post } from './doc'
import { BODY_FACE, weightOf, type Typeface } from './fonts'
import { GRAPHICS } from './graphics'
import { MOTIFS, startOf, type AbstractId, type Values } from './motifs'
import { paintSvg } from './paint'
import { box, hash, r1 } from './shapes'
import { Sheet, type Frame } from './sheet'
import { codeMark, floorPlanMark } from './structure'
import { HOME_VIEW, type Colours, type Ground, type Pointer, type View } from './types'

type Canvas = CanvasRenderingContext2D
type Face = Typeface | typeof BODY_FACE

// ---- Motifs ----

interface MotifOptions {
  ground: string
  view?: View
  values?: Values
  seed?: number
  blend?: number
  pointer?: Pointer | null
}

function graphicSvg(kit: Kit, id: Exclude<MotifId, AbstractId>, f: Frame, o: MotifOptions, t: number) {
  const { project, doc } = kit
  const zoom = o.view?.zoom ?? 1
  const rng = createRng(hash(project.name) + ((o.seed ?? seedOf(doc, id)) - 1) * 7919)
  const picture = GRAPHICS[id].draw({ w: f.w / zoom, h: f.h / zoom, project, c: reground(doc.colours, o.ground), rng, t })
  return `<g transform="translate(${r1(f.x)},${r1(f.y)}) scale(${Math.round(zoom * 1000) / 1000})">${picture}</g>`
}

function drawSheet(kit: Kit, id: AbstractId, frame: Frame, o: MotifOptions, t: number, target?: Canvas) {
  const ramp = rampOf(blendsFor(kit.doc.colours, o.ground)[o.blend ?? kit.doc.blend])
  const sheet = new Sheet({ frame, view: o.view ?? HOME_VIEW, ramp, ground: o.ground, pointer: o.pointer, target })
  MOTIFS[id].draw(sheet, o.values ?? valuesOf(kit, id), kit.signals, o.seed ?? seedOf(kit.doc, id), t)
  return sheet.flush()
}

const motifSvg = (kit: Kit, id: MotifId, f: Frame, o: MotifOptions, t: number) => (isAbstract(id) ? drawSheet(kit, id, f, o, t) : graphicSvg(kit, id, f, o, t))

function drawMotif(g: Canvas, kit: Kit, id: MotifId, f: Frame, o: MotifOptions, t: number) {
  g.save()
  g.beginPath()
  g.rect(f.x, f.y, f.w, f.h)
  g.clip()
  g.fillStyle = o.ground
  g.fillRect(f.x, f.y, f.w, f.h)
  if (isAbstract(id)) drawSheet(kit, id, f, o, t, g)
  else paintSvg(g, graphicSvg(kit, id, f, o, t))
  g.restore()
}

// ---- Logo ----

/** A motif reduced to a few heavy strokes in one colour. */
function solidMark(kit: Kit, id: AbstractId, s: number, c: Colours, t: number, values: Values) {
  const sheet = new Sheet({ frame: { x: 0, y: 0, w: s, h: s }, view: { ...HOME_VIEW, zoom: 1.02 }, ramp: rampOf([c.lead]), ground: '#808080' })
  MOTIFS[id].draw(sheet, { ...startOf(MOTIFS[id], kit.signals), ...values }, kit.signals, 1, t)
  return sheet.flush().replace(/ (?:stroke|fill)-opacity="[^"]*"/g, '')
}

const MARKS: Record<MarkId, (s: number, kit: Kit, c: Colours, t: number) => string> = {
  symbol: (s, kit, c, t) => GRAPHICS[kit.brief.subject.graphic].mark(s, kit.project, c, t),
  seed: (s, kit, c, t) => solidMark(kit, 'bloom', s, c, t, { dots: 46, shift: 0.5, waves: 1, dot: 15, arms: 0, open: 0.05 }),
  loop: (s, kit, c, t) => solidMark(kit, 'knot', s, c, t, { strands: 5, tube: 0.2, wind: 1, wide: 11 }),
  rings: (s, kit, c, t) => solidMark(kit, 'interference', s, c, t, { rings: 4, apart: 0.24, wide: 22, sides: 2, bend: 0.05, size: 0.62 }),
  plan: (s, kit, c) => floorPlanMark(s, kit.project, c),
  code: (s, kit, c) => codeMark(s, kit.project, c),
}

/** The lead colour when it stands out on the background, otherwise the text colour. */
const markColours = (c: Colours, ground: string): Colours => ({ ...c, ground, lead: contrast(c.lead, ground) > 2 ? c.lead : inkOn(c, ground) })

export const markSvg = (kit: Kit, s: number, ground: string, t: number, id = kit.doc.mark) => MARKS[id](s, kit, markColours(kit.doc.colours, ground), t)

/** Draw the logo in the middle of a frame, `share` of its short side across. */
export function drawMark(g: Canvas, kit: Kit, w: number, h: number, ground: string, share: number, t: number, id?: MarkId) {
  const s = Math.min(w, h) * share
  g.fillStyle = ground
  g.fillRect(0, 0, w, h)
  paintSvg(g, `<g transform="translate(${r1((w - s) / 2)},${r1((h - s) / 2)})">${markSvg(kit, s, ground, t, id)}</g>`)
}

// ---- Words ----

const HEADLINE_TRACKING = -0.02
let ruler: Canvas | null = null

function textWidth(text: string, face: Face, size: number) {
  ruler ??= document.createElement('canvas').getContext('2d')!
  ruler.font = `${weightOf(face)} 100px '${face}'`
  const tracking = face === BODY_FACE ? 0 : HEADLINE_TRACKING * text.length
  return (ruler.measureText(text).width / 100 + tracking) * size
}

const textSvg = (text: string, x: number, y: number, size: number, face: Face, fill: string) =>
  `<text x="${r1(x)}" y="${r1(y)}" font-family="${face}" font-weight="${weightOf(face)}" font-size="${r1(size)}" letter-spacing="${face === BODY_FACE ? 0 : HEADLINE_TRACKING}em" fill="${fill}">${escapeXml(text)}</text>`

/** Lines can break at spaces and after hyphens, since many project names have no spaces. */
function breakLines(text: string, face: Face, size: number, width: number) {
  return text.split('\n').flatMap((paragraph) => {
    const lines = ['']
    for (const piece of paragraph.match(/[^\s-]*[\s-]?/g) ?? []) {
      const last = lines[lines.length - 1]
      if (last && textWidth((last + piece).trimEnd(), face, size) > width) lines.push(piece)
      else lines[lines.length - 1] = last + piece
    }
    return lines.map((line) => line.trimEnd())
  })
}

/** The largest size, up to `size`, at which the text fits. */
function fitLines(text: string, face: Face, size: number, width: number, height: number, leading: number) {
  for (;;) {
    const lines = breakLines(text, face, size, width)
    const fits = lines.length * size * leading <= height && lines.every((l) => textWidth(l, face, size) <= width)
    if (fits || size < 9) return { lines, size }
    size *= 0.95
  }
}

/** The logo and the project name on one line. */
export function drawLockup(g: Canvas, kit: Kit, w: number, h: number, ground: string, t: number) {
  const { doc, project } = kit
  const s = h * 0.34
  const size = s * 0.92
  const width = s * 1.28 + textWidth(project.name, doc.typeface, size)
  const k = Math.min(1, (w * 0.82) / width)
  g.fillStyle = ground
  g.fillRect(0, 0, w, h)
  const name = textSvg(project.name, s * 1.28, s * 0.5 + size * 0.33, size, doc.typeface, inkOn(doc.colours, ground))
  paintSvg(g, `<g transform="translate(${r1((w - width * k) / 2)},${r1((h - s * k) / 2)}) scale(${k})">${markSvg(kit, s, ground, t)}${name}</g>`)
}

// ---- Posts ----

/** Room for the words. Without a `y` they sit at the bottom margin. */
interface Slot {
  y?: number
  w: number
  h: number
  title: number
  body: number
}

interface Template {
  art: Frame
  /** The motif dissolves into the background across this area, solid at the named edge. */
  fade?: Frame & { solid: 'left' | 'top' | 'bottom' }
  slot: Slot
}

function templateFor({ layout, motif, logo }: Post, w: number, h: number, pad: number, logoSize: number): Template {
  const short = Math.min(w, h)
  const soft = isAbstract(motif)
  if (layout === 'picture') return { art: { x: 0, y: 0, w, h }, slot: { w: w * 0.6, h: h * 0.3, title: short * 0.07, body: short * 0.026 } }

  if (w / h > 1.15) {
    const strip = w / h > 2.4
    const cut = Math.round(w * (strip ? 0.36 : 0.42))
    const left = soft ? cut - w * 0.1 : cut
    const title = layout === 'number' ? 0.4 : layout === 'statement' ? 0.115 : strip ? 0.24 : 0.14
    return {
      art: { x: left, y: 0, w: w - left, h },
      fade: soft ? { x: left, y: 0, w: w * 0.2, h, solid: 'left' } : undefined,
      slot: { y: strip ? h * 0.42 : undefined, w: cut - pad * (strip ? 1.6 : 2), h: h * (strip ? 0.3 : 0.5), title: h * title, body: h * (strip ? 0.062 : 0.03) },
    }
  }

  if (layout === 'statement') {
    const top = h * 0.36
    return {
      art: { x: 0, y: top, w, h: h - top },
      fade: soft ? { x: 0, y: top, w, h: h * 0.12, solid: 'top' } : undefined,
      slot: { y: pad * 1.1 + (logo ? logoSize * 1.6 : 0), w: w - pad * 2, h: h * 0.27, title: short * 0.098, body: short * 0.026 },
    }
  }
  const number = layout === 'number'
  const tall = h * (number ? 0.66 : h / w > 1.5 ? 0.72 : 0.7)
  return {
    art: { x: 0, y: 0, w, h: tall },
    fade: soft ? { x: 0, y: tall - h * 0.14, w, h: h * 0.141, solid: 'bottom' } : undefined,
    slot: { w: w - pad * 2, h: h * (number ? 0.36 : 0.2), title: short * (number ? 0.34 : 0.125), body: short * 0.029 },
  }
}

interface PostLayout extends Template {
  ground: string
  /** Words and logo, as SVG. */
  overlay: string
  /** Where the words ended up, for dragging. */
  words: Frame | null
}

function layoutPost(kit: Kit, post: Post, w: number, h: number, t: number): PostLayout {
  const { colours, typeface } = kit.doc
  const short = Math.min(w, h)
  const strip = w / h > 2.4
  const pad = short * (strip ? 0.13 : 0.07)
  const logoSize = short * (strip ? 0.17 : 0.085)
  const ground = groundColour(colours, post.ground)
  const ink = inkOn(colours, ground)
  const template = templateFor(post, w, h, pad, logoSize)
  let overlay = ''
  let words: Frame | null = null

  if (post.title || post.body) {
    const { slot } = template
    const leading = post.layout === 'number' ? 0.84 : 1.04
    const title = post.title ? fitLines(post.title, typeface, slot.title * post.textScale, slot.w, slot.h, leading) : { lines: [], size: 0 }
    const body = post.body ? breakLines(post.body, BODY_FACE, slot.body, Math.min(slot.w, slot.body * 34)) : []
    const titleH = title.lines.length * title.size * leading
    const bodyH = body.length ? body.length * slot.body * 1.45 + slot.body * 0.9 : 0
    const x = pad + post.textX * w
    const y = (slot.y ?? h - pad - bodyH - titleH) + post.textY * h
    title.lines.forEach((line, i) => (overlay += textSvg(line, x - title.size * 0.03, y + title.size * (0.79 + i * leading), title.size, typeface, ink)))
    body.forEach((line, i) => (overlay += textSvg(line, x, y + titleH + slot.body * (1.5 + i * 1.45), slot.body, BODY_FACE, ink)))
    const widths = [...title.lines.map((l) => textWidth(l, typeface, title.size)), ...body.map((l) => textWidth(l, BODY_FACE, slot.body))]
    words = { x, y, w: Math.max(...widths), h: titleH + bodyH }
  }
  if (post.logo) overlay += `<g transform="translate(${r1(pad)},${r1(pad)})">${markSvg(kit, logoSize, ground, t)}</g>`
  return { ...template, ground, overlay, words }
}

/** A post frames the motif on top of how the motif itself is framed. */
function postMotif(kit: Kit, post: Post, ground: string): MotifOptions {
  if (!isAbstract(post.motif)) return { ground, view: { ...HOME_VIEW, zoom: post.view.zoom } }
  const own = viewOf(kit.doc, post.motif)
  return { ground, view: { zoom: own.zoom * post.view.zoom, x: own.x + post.view.x, y: own.y + post.view.y } }
}

/**
 * Draws a post at its full size, or laid out again for another shape. Scale the canvas first to draw it smaller.
 * Returns where the words are.
 */
export function drawPost(g: Canvas, kit: Kit, post: Post, t: number, { w, h }: { w: number; h: number } = SIZES[post.size]) {
  const { ground, art, fade, overlay, words } = layoutPost(kit, post, w, h, t)
  g.fillStyle = ground
  g.fillRect(0, 0, w, h)
  drawMotif(g, kit, post.motif, art, postMotif(kit, post, ground), t)
  if (fade) {
    const { x, y, w: fw, h: fh, solid } = fade
    const from = solid === 'bottom' ? [x, y + fh] : [x, y]
    const to = solid === 'left' ? [x + fw, y] : solid === 'top' ? [x, y + fh] : [x, y]
    const gradient = g.createLinearGradient(from[0], from[1], to[0], to[1])
    gradient.addColorStop(0, ground)
    gradient.addColorStop(1, `${ground}00`)
    g.fillStyle = gradient
    // A little over the solid edge, or the artwork's own edge shows as a hairline.
    g.fillRect(x - 4, y - 4, fw + 4, fh + 8)
  }
  paintSvg(g, overlay)
  return words
}

const frameAttributes = (f: Frame) => `x="${r1(f.x)}" y="${r1(f.y)}" width="${r1(f.w)}" height="${r1(f.h)}"`

export function postSvg(kit: Kit, post: Post, t: number) {
  const { w, h } = SIZES[post.size]
  const { ground, art, fade, overlay } = layoutPost(kit, post, w, h, t)
  let out = box(0, 0, w, h, ground)
  out += `<clipPath id="art"><rect ${frameAttributes(art)}/></clipPath><g clip-path="url(#art)">${motifSvg(kit, post.motif, art, postMotif(kit, post, ground), t)}</g>`
  if (fade) {
    const ends = { left: 'x1="0" y1="0" x2="1" y2="0"', top: 'x1="0" y1="0" x2="0" y2="1"', bottom: 'x1="0" y1="1" x2="0" y2="0"' }[fade.solid]
    out += `<linearGradient id="fade" ${ends}><stop stop-color="${ground}"/><stop offset="1" stop-color="${ground}" stop-opacity="0"/></linearGradient><rect ${frameAttributes(fade)} fill="url(#fade)"/>`
  }
  return out + overlay
}

/** The chosen motif filling a frame, on the chosen background. */
export function fullMotifSvg(kit: Kit, w: number, h: number, t: number) {
  const { motif, ground: setting, colours } = kit.doc
  const ground = groundColour(colours, setting)
  return box(0, 0, w, h, ground) + motifSvg(kit, motif, { x: 0, y: 0, w, h }, { ground, view: viewOf(kit.doc, motif) }, t)
}

interface FillOptions extends Partial<Omit<MotifOptions, 'ground'>> {
  ground?: Ground
}

/** Fill a canvas with a motif, using its saved look unless told otherwise. */
export function fillMotif(g: Canvas, kit: Kit, id: MotifId, w: number, h: number, t: number, { ground = kit.doc.ground, ...rest }: FillOptions = {}) {
  drawMotif(g, kit, id, { x: 0, y: 0, w, h }, { view: viewOf(kit.doc, id), ...rest, ground: groundColour(kit.doc.colours, ground) }, t)
}
