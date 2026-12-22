/** Paints the SVG written by shapes.ts, tiles.ts and compose.ts straight onto a canvas. Decoding an SVG image every frame is far too slow. */
import { TAU } from './shapes'

type Attributes = Record<string, string>

const TAG = /<(\/?)(\w+)([^>]*?)(\/?)>([^<]*)/g
const ATTRIBUTE = /([\w-]+)="([^"]*)"/g
const ENTITIES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&amp;': '&' }
const unescapeXml = (s: string) => s.replace(/&(?:lt|gt|quot|apos|amp);/g, (e) => ENTITIES[e])

function transform(g: CanvasRenderingContext2D, value: string) {
  for (const [, name, args] of value.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const n = args.split(/[\s,]+/).map(Number)
    if (name === 'translate') g.translate(n[0], n[1] ?? 0)
    else if (name === 'scale') g.scale(n[0], n[1] ?? n[0])
    else if (name === 'rotate') {
      const [cx, cy] = [n[1] ?? 0, n[2] ?? 0]
      g.translate(cx, cy)
      g.rotate((n[0] * Math.PI) / 180)
      g.translate(-cx, -cy)
    }
  }
}

function text(g: CanvasRenderingContext2D, a: Attributes, body: string) {
  const size = Number(a['font-size'])
  g.font = `${a['font-weight'] ?? 400} ${size}px '${a['font-family']}'`
  // A browser without canvas letterSpacing ignores this line and sets the text slightly wider.
  g.letterSpacing = `${parseFloat(a['letter-spacing'] ?? '0') * size}px`
  g.textAlign = a['text-anchor'] === 'middle' ? 'center' : 'left'
  g.fillText(unescapeXml(body), Number(a.x), Number(a.y))
}

function shape(g: CanvasRenderingContext2D, tag: string, a: Attributes, body: string) {
  switch (tag) {
    case 'rect':
      return g.fillRect(Number(a.x), Number(a.y), Number(a.width), Number(a.height))
    case 'circle':
      g.beginPath()
      g.arc(Number(a.cx), Number(a.cy), Math.max(0, Number(a.r)), 0, TAU)
      return g.fill()
    case 'ellipse':
      g.beginPath()
      g.ellipse(Number(a.cx), Number(a.cy), Math.max(0, Number(a.rx)), Math.max(0, Number(a.ry)), 0, 0, TAU)
      return g.fill()
    case 'path':
      return a.stroke ? g.stroke(new Path2D(a.d)) : g.fill(new Path2D(a.d))
    case 'text':
      return text(g, a, body)
  }
}

export function paintSvg(g: CanvasRenderingContext2D, svg: string) {
  const clips = new Map<string, Attributes>()
  let defining: string | null = null
  for (const [, closing, tag, raw, , body] of svg.matchAll(TAG)) {
    if (closing) {
      if (tag === 'g') g.restore()
      else if (tag === 'clipPath') defining = null
      continue
    }
    const a: Attributes = {}
    for (const [, name, value] of raw.matchAll(ATTRIBUTE)) a[name] = value
    if (tag === 'clipPath') {
      defining = a.id
    } else if (defining) {
      clips.set(defining, a)
    } else if (tag === 'g') {
      g.save()
      if (a.transform) transform(g, a.transform)
      if (a['stroke-width']) g.lineWidth = Number(a['stroke-width'])
      const area = clips.get(a['clip-path']?.slice(5, -1) ?? '')
      if (area) {
        g.beginPath()
        g.rect(Number(area.x), Number(area.y), Number(area.width), Number(area.height))
        g.clip()
      }
    } else {
      if (a.stroke) g.strokeStyle = a.stroke
      else g.fillStyle = a.fill
      shape(g, tag, a, body)
    }
  }
}
