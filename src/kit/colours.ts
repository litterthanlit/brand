import { byLuminance, contrast, luminance, mix } from '../lib/color'
import { against, clamp, lerp } from './shapes'
import type { Colours, Ground } from './types'

type Lab = [number, number, number]

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const encoded = (v: number) => (v <= 0.0031 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

function toLab(hex: string): Lab {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255))
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b)
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b)
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b)
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]
}

function toHex([L, a, b]: Lab) {
  const l = (L + 0.3963 * a + 0.2158 * b) ** 3
  const m = (L - 0.1056 * a - 0.0639 * b) ** 3
  const s = (L - 0.0895 * a - 1.2915 * b) ** 3
  const rgb = [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2685 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s]
  return '#' + rgb.map((v) => Math.round(clamp(encoded(v), 0, 1) * 255).toString(16).padStart(2, '0')).join('')
}

export const RAMP_STEPS = 28
const ramps = new Map<string, string[]>()

/** A smooth blend through the stops, mixed in OKLab so the middle stays clean instead of turning grey. */
export function rampOf(stops: string[]) {
  const key = stops.join()
  const known = ramps.get(key)
  if (known) return known
  const labs = stops.map(toLab)
  const out = Array.from({ length: RAMP_STEPS }, (_, i) => {
    if (labs.length < 2) return stops[0]
    const x = (i / (RAMP_STEPS - 1)) * (labs.length - 1)
    const k = Math.min(labs.length - 2, Math.floor(x))
    return toHex(labs[k].map((v, j) => lerp(v, labs[k + 1][j], x - k)) as Lab)
  })
  if (ramps.size > 200) ramps.clear()
  ramps.set(key, out)
  return out
}

/** Dark to light. */
export const ordered = (c: Colours) => byLuminance(Object.values(c))

export function groundColour(c: Colours, ground: Ground) {
  if (ground === 'brand') return c.ground
  const scale = ordered(c)
  return ground === 'light' ? mix(scale[scale.length - 1], '#ffffff', 0.35) : mix(scale[0], '#000000', 0.52)
}

/** The brand's own text colour when it reads at 4.5:1 or better, otherwise the nearest thing that does. */
export function inkOn(c: Colours, background: string) {
  if (contrast(c.text, background) >= 4.5) return c.text
  const [strongest] = against(background, ordered(c))
  if (strongest && contrast(strongest, background) >= 4.5) return strongest
  return luminance(background) > 0.18 ? '#111111' : '#ffffff'
}

/** Shift a colour's lightness until it is visible on the background, keeping its hue. */
function visibleOn(colour: string, background: string) {
  const lab = toLab(colour)
  const step = luminance(background) < 0.18 ? 0.025 : -0.025
  let out = colour
  for (let i = 0; i < 30 && contrast(out, background) < 2.6; i++) {
    lab[0] = clamp(lab[0] + step, 0, 1)
    out = toHex(lab)
  }
  return out
}

/** The colour blends offered for a background. The last one is a single ink. */
export function blendsFor(c: Colours, background: string): string[][] {
  const ink = inkOn(c, background)
  const candidates = [[c.depth, c.ground, c.lead], [c.lead, c.ground, c.support], [c.depth, c.lead, c.support], [c.lead, c.depth], [c.ground, c.support], [ink]]
  return candidates.map((stops) => {
    const usable = luminance(background) < 0.05 ? stops : stops.filter((x) => contrast(x, background) > 1.12)
    return usable.length ? usable.map((x) => visibleOn(x, background)) : [ink]
  })
}

/** Re-seat the palette on another background, swapping out any colour that would vanish there. */
export function reground(c: Colours, background: string): Colours {
  if (background === c.ground) return c
  const keep = (x: string) => (contrast(x, background) < 1.3 ? c.ground : x)
  return { ground: background, text: inkOn(c, background), lead: keep(c.lead), support: keep(c.support), depth: keep(c.depth) }
}
