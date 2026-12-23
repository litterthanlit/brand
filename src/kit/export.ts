import { downloadBlob } from '../lib/export'
import { withEmbeddedFonts } from '../lib/fonts'
import { wrapSvg } from '../lib/svg'
import { groundColour } from './colours'
import { drawMark, drawPost, fillMotif, fullMotifSvg, markSvg, postSvg } from './compose'
import { motifName, SIZES, type Kit, type Post } from './doc'
import { KIT_FONTS } from './fonts'
import { recordLoop } from './video'

export type Format = 'png' | 'svg' | 'mp4'
export type Subject = { kind: 'motif' } | { kind: 'logo' } | { kind: 'post'; post: Post }

/** One thing that can be saved, described once for every format. */
interface Sheet {
  name: string
  w: number
  h: number
  draw(g: CanvasRenderingContext2D, t: number): void
  svg(t: number): string
}

/** Marks paint their holes in the ground colour. A mask makes those real holes, so a saved logo can go on any background. */
function cutOut(mark: string, s: number, ground: string) {
  if (!mark.includes(ground)) return mark
  const stencil = mark.replace(/#[0-9a-f]{6}/gi, (colour) => (colour === ground ? '#000000' : '#ffffff'))
  return `<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="${s}" height="${s}">${stencil}</mask><g mask="url(#cut)">${mark}</g>`
}

function sheetFor(kit: Kit, subject: Subject): Sheet {
  if (subject.kind === 'post') {
    const { post } = subject
    const { name, w, h } = SIZES[post.size]
    return { name, w, h, draw: (g, t) => drawPost(g, kit, post, t), svg: (t) => postSvg(kit, post, t) }
  }
  if (subject.kind === 'logo') {
    const [w, h] = [1024, 1024]
    const ground = groundColour(kit.doc.colours, 'brand')
    return { name: 'logo', w, h, draw: (g, t) => drawMark(g, kit, w, h, ground, 0.6, t), svg: (t) => cutOut(markSvg(kit, w, ground, t), w, ground) }
  }
  const [w, h] = [1920, 1080]
  return { name: motifName(kit.doc.motif), w, h, draw: (g, t) => fillMotif(g, kit, kit.doc.motif, w, h, t), svg: (t) => fullMotifSvg(kit, w, h, t) }
}

const fileName = (kit: Kit, part: string, ext: string) => `${kit.project.name}-${part}`.toLowerCase().replace(/[^a-z0-9.]+/g, '-') + `.${ext}`

export async function exportStill(kit: Kit, subject: Subject, format: 'png' | 'svg', t: number) {
  const sheet = sheetFor(kit, subject)
  const { w, h } = sheet
  if (format === 'svg') {
    const svg = await withEmbeddedFonts(wrapSvg(w, h, sheet.svg(t)), KIT_FONTS)
    return downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), fileName(kit, sheet.name, 'svg'))
  }
  const canvas = document.createElement('canvas')
  canvas.width = w * 2
  canvas.height = h * 2
  const g = canvas.getContext('2d')!
  g.scale(2, 2)
  sheet.draw(g, t)
  const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
  if (!png) throw new Error('The image could not be saved. Your browser may be low on memory.')
  downloadBlob(png, fileName(kit, sheet.name, 'png'))
}

/** Returns false when cancelled. */
export async function exportVideo(kit: Kit, subject: Subject, signal: AbortSignal, onProgress: (share: number) => void) {
  const sheet = sheetFor(kit, subject)
  const video = await recordLoop({ w: sheet.w, h: sheet.h, seconds: kit.doc.seconds, draw: sheet.draw, signal, onProgress })
  if (video) downloadBlob(video, fileName(kit, sheet.name, 'mp4'))
  return video !== null
}
