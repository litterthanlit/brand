/** Settings for small previews, and random variations of a motif that stay close to the current one. */
import type { NumberParam } from '../tools/types'
import { createRng } from '../lib/random'
import { isAbstract, valuesOf, type Kit, type MotifId } from './doc'
import { DUST_SHAPES, MOTIFS, type AbstractId, type Values } from './motifs'
import { clamp, hash } from './shapes'

/** Thumbnails are about 90 pixels wide, so they use fewer and heavier marks. */
const SMALL: Record<AbstractId, Values> = {
  signal: { lines: 170, wide: 1.6 },
  contours: { levels: 9, dot: 4 },
  current: { lines: 170, dot: 3 },
  planet: { dots: 1100, dot: 3 },
  voice: { rows: 18, wide: 3 },
  silk: { threads: 44, wide: 1.8 },
  knot: { strands: 11, wide: 2 },
  dust: { dots: 5000, dot: 2 },
  bloom: { dots: 420, dot: 4 },
  interference: { rings: 15, wide: 6 },
  needles: { grid: 13, wide: 6 },
  swell: { rows: 26, dot: 5 },
}

export const smallValues = (kit: Kit, id: AbstractId): Values => ({ ...valuesOf(kit, id), ...SMALL[id] })

/** Amounts, where doubling feels like the same size of step at any value. */
const AMOUNTS = new Set(['dot', 'wide', 'dots', 'lines', 'threads', 'rows'])
/** Motifs made of long bright lines, which turn into a solid blob when thickened. */
const DENSE: MotifId[] = ['signal', 'silk']

interface Variation {
  seed: number
  /** Only abstract motifs have these. */
  values?: Values
  blend?: number
}

const toStep = (v: number, p: NumberParam) => Number((Math.round((clamp(v, p.min, p.max) - p.min) / p.step) * p.step + p.min).toFixed(4))

/** The same batch and index always give the same variation. Locked settings are left alone. */
export function variationOf(kit: Kit, id: MotifId, batch: number, index: number, locked: ReadonlySet<string>): Variation {
  const rng = createRng(batch * 1013 + index * 97 + hash(id))
  const seed = rng.int(2, 999)
  if (!isAbstract(id)) return { seed }
  const values = valuesOf(kit, id)
  // Random numbers collapse the Dust formula, so half the time it starts from a shape known to work and stays near it.
  if (id === 'dust' && index % 2) Object.assign(values, Object.fromEntries(Object.entries(rng.pick(DUST_SHAPES)).filter(([key]) => !locked.has(key))))
  for (const p of MOTIFS[id].params) {
    if (locked.has(p.key) || !rng.chance(0.6)) continue
    const range = p.max - p.min
    let next = values[p.key]
    if (id === 'dust' && p.key in DUST_SHAPES[0]) next += rng.range(-0.25, 0.25)
    else if (AMOUNTS.has(p.key)) next *= rng.range(0.75, 1.6)
    else next += rng.range(-0.25, 0.25) * range
    values[p.key] = toStep(Math.max(next, p.min + range * 0.06), p)
  }
  return { seed, values, blend: (kit.doc.blend + index) % 5 }
}

/** The same variation, drawn heavy enough to read as a small preview. */
export function previewOf(id: MotifId, { values, ...rest }: Variation): Variation {
  if (!values) return rest
  const more = DENSE.includes(id) ? 1.1 : 1.6
  const heavier = Object.fromEntries(['dot', 'wide'].filter((key) => key in values).map((key) => [key, values[key] * more]))
  return { ...rest, values: { ...values, ...heavier } }
}
