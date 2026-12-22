/** Decides what a project is about, and picks its colours, typeface and motifs from that. */
import { hexToRgb } from '../lib/color'
import type { Typeface } from './fonts'
import type { GraphicId } from './graphics'
import type { AbstractId } from './motifs'
import { hash } from './shapes'
import type { Colours, Project } from './types'

const set = (ground: string, text: string, lead: string, support: string, depth: string): Colours => ({ ground, text, lead, support, depth })

export const KIT_PALETTES = {
  Lilac: set('#c4b5fd', '#17122b', '#ff5429', '#fbf7ff', '#3d2c8f'),
  Pool: set('#1a45f5', '#f5f8ff', '#bfe0ff', '#ff6240', '#0a1a5c'),
  Orchard: set('#0f4d35', '#f2f6e4', '#c9eb5f', '#ff8db0', '#08291d'),
  Signal: set('#ffd21f', '#17140c', '#f2421b', '#ffffff', '#1f4dd8'),
  Brick: set('#c9341c', '#fff3ea', '#a7d6ea', '#f6be4a', '#5c120a'),
  Moss: set('#dadda9', '#1d2413', '#3f5a2a', '#f0682f', '#f9f9ea'),
  Rose: set('#f9b9c9', '#221029', '#e0263c', '#fff4f1', '#4b1d5e'),
  Tram: set('#00626b', '#edf8f3', '#f8c84a', '#f58a78', '#00343b'),
  Slate: set('#1f2a2e', '#f0f4ee', '#d4ff3a', '#7faaa9', '#ff6b4a'),
  Night: set('#17174a', '#f3f0ff', '#f7c948', '#8089ff', '#ff7a66'),
  Primary: set('#f4f4f1', '#141414', '#ff3d1f', '#1d4ed8', '#f5c400'),
  Mint: set('#bdebd3', '#0d2a24', '#0c6b58', '#ff6a4d', '#ffffff'),
  Ember: set('#17100f', '#fcede4', '#ff4a26', '#ffb59b', '#8c2019'),
}
export type PaletteName = keyof typeof KIT_PALETTES

export interface Subject {
  label: string
  /** Words in the name, description and README that point to this subject. */
  words: RegExp
  typeface: Typeface
  palettes: PaletteName[]
  graphic: GraphicId
  /** Main motif, then two that sit well beside it. */
  motifs: [AbstractId, AbstractId, AbstractId]
}

const GENERAL: Subject = {
  label: 'building blocks',
  words: /\b(components?|ui|kit|library|librar\w*|toolkit|modules?|react|vue|svelte|widgets?|elements?|utilit\w*|helpers?)\b/g,
  typeface: 'Gabarito',
  palettes: ['Primary', 'Pool', 'Signal', 'Mint', 'Tram'],
  graphic: 'tiles',
  motifs: ['interference', 'bloom', 'knot'],
}

const SUBJECTS: Subject[] = [
  {
    label: 'making things',
    words: /\b(generat\w*|creat(?:e|ive|or)\w*|design\w*|brand\w*|pattern\w*|playground|canvas|illustrat\w*|poster\w*|palette\w*|gradient\w*|artwork|draw\w*|visuals?)\b/g,
    typeface: 'Familjen Grotesk',
    palettes: ['Lilac', 'Rose', 'Signal', 'Pool', 'Orchard'],
    graphic: 'forms',
    motifs: ['bloom', 'silk', 'knot'],
  },
  {
    label: 'handling requests',
    words: /\b(server\w*|http\w*|request\w*|rout(?:e|er|es|ing)|api|middleware|backend|web framework|websocket\w*|proxy|endpoint\w*|handler\w*)\b/g,
    typeface: 'Archivo Black',
    palettes: ['Pool', 'Brick', 'Tram', 'Signal', 'Ember'],
    graphic: 'routes',
    motifs: ['signal', 'current', 'needles'],
  },
  {
    label: 'dates and time',
    words: /\b(dates?|time\w*|calendar\w*|schedul\w*|timezone\w*|hours?|days?|weeks?|months?|clock|duration|cron)\b/g,
    typeface: 'Instrument Serif',
    palettes: ['Night', 'Moss', 'Lilac', 'Rose', 'Mint'],
    graphic: 'moons',
    motifs: ['planet', 'swell', 'interference'],
  },
  {
    label: 'keeping data',
    words: /\b(databases?|sql\w*|storage|cache\w*|stor(?:e|es|ing)|quer(?:y|ies)|transactions?|tables?|index(?:es)?|orm|key-value|persist\w*)\b/g,
    typeface: 'Hanken Grotesk',
    palettes: ['Tram', 'Moss', 'Brick', 'Slate', 'Pool'],
    graphic: 'stacks',
    motifs: ['contours', 'voice', 'signal'],
  },
  {
    label: 'space and physics',
    words: /\b(3d|webgl|webgpu|physics|games?|rigid|collision\w*|mesh\w*|scene\w*|shader\w*|engine|voxel\w*|render\w*|gravity)\b/g,
    typeface: 'Big Shoulders Display',
    palettes: ['Signal', 'Ember', 'Slate', 'Primary', 'Pool'],
    graphic: 'blocks',
    motifs: ['knot', 'planet', 'dust'],
  },
  {
    label: 'sound and music',
    words: /\b(audio|music\w*|sounds?|synth\w*|midi|instruments?|melod\w*|notes?|oscillat\w*|playback|podcast\w*|song\w*)\b/g,
    typeface: 'Syne',
    palettes: ['Rose', 'Orchard', 'Night', 'Signal', 'Mint'],
    graphic: 'strings',
    motifs: ['silk', 'voice', 'interference'],
  },
  {
    label: 'writing',
    words: /\b(markdown|markup|docs?|documentation|writ(?:e|ing|er)|text|editor\w*|blog\w*|content|notes?|pars(?:er|ing)|html|articles?|prose)\b/g,
    typeface: 'Young Serif',
    palettes: ['Primary', 'Mint', 'Brick', 'Lilac', 'Moss'],
    graphic: 'glyphs',
    motifs: ['voice', 'needles', 'contours'],
  },
  {
    label: 'the command line',
    words: /\b(cli|command\w*|terminal|shell|flags?|arguments?|bash|prompt|console|subcommand\w*|options?|build tool|bundler)\b/g,
    typeface: 'Martian Mono',
    palettes: ['Slate', 'Orchard', 'Ember', 'Primary', 'Signal'],
    graphic: 'arrows',
    motifs: ['needles', 'current', 'signal'],
  },
  {
    label: 'AI and language',
    words: /\b(ai|llms?|agents?|models?|gpt\w*|neural|machine learning|embedding\w*|prompts?|inference|langchain\w*|chat\w*|rag|transformer\w*)\b/g,
    typeface: 'Fraunces',
    palettes: ['Mint', 'Rose', 'Tram', 'Lilac', 'Brick'],
    graphic: 'arcs',
    motifs: ['signal', 'dust', 'planet'],
  },
  GENERAL,
]

export interface Brief {
  subject: Subject
  colours: Colours
  /** Plain sentences that say what was found and what was chosen because of it. */
  why: string[]
}

function hueAndChroma(hex: string) {
  const [r, g, b] = hexToRgb(hex)
  const max = Math.max(r, g, b)
  const chroma = max - Math.min(r, g, b)
  let hue = 0
  if (chroma && max === r) hue = ((g - b) / chroma + 6) % 6
  else if (chroma && max === g) hue = (b - r) / chroma + 2
  else if (chroma) hue = (r - g) / chroma + 4
  return { hue: hue * 60, chroma: chroma / 255 }
}

function hueDistance(a: string, b: string) {
  const d = Math.abs(hueAndChroma(a).hue - hueAndChroma(b).hue)
  return Math.min(d, 360 - d)
}

/** Count matching words. Each repeat of the same word counts for less, so one favourite word cannot decide it. */
function readSubject(subject: Subject, project: Project) {
  const sources: [text: string, weight: number][] = [
    [project.name.replace(/[-_]/g, ' '), 6],
    [project.about, 6],
    [project.topics.join(' ').replace(/-/g, ' '), 4],
    [project.readme.slice(0, 5000), 1],
  ]
  const hits = new Map<string, number>()
  let score = 0
  for (const [text, weight] of sources) {
    for (const [word] of text.toLowerCase().matchAll(subject.words)) {
      const n = (hits.get(word) ?? 0) + 1
      hits.set(word, n)
      score += weight / Math.sqrt(n)
    }
  }
  // Words like "library" fit almost any project, so they need more support.
  if (subject === GENERAL) score *= 0.45
  return { subject, score, words: [...hits].sort((a, b) => b[1] - a[1]).slice(0, 3) }
}

export function briefOf(project: Project): Brief {
  const [best] = SUBJECTS.map((s) => readSubject(s, project)).sort((a, b) => b.score - a.score)
  const clear = best.score > 3
  const subject = clear ? best.subject : GENERAL
  const found = best.words.map(([word, n]) => `"${word}"${n > 1 ? ` ${n} times` : ''}`).join(', ')
  const reading = clear ? `I read this as a project about ${subject.label}. It says ${found}.` : 'The README gives few clues, so I started from general building blocks.'

  const own = project.colours.filter((x) => hueAndChroma(x.hex).chroma > 0.12).sort((a, b) => Number(b.key) - Number(a.key))[0]
  if (!own) {
    const palette = subject.palettes[hash(project.name) % subject.palettes.length]
    return { subject, colours: KIT_PALETTES[palette], why: [reading, `The colours suit ${subject.label}. I found no brand colours in the project.`] }
  }
  // Compare with the ground first. A match with the lead colour is worth 25 degrees less.
  const distance = (c: Colours) => Math.min(hueDistance(own.hex, c.ground), hueDistance(own.hex, c.lead) + 25)
  const [nearest] = Object.values(KIT_PALETTES).sort((a, b) => distance(a) - distance(b))
  const colours = hueDistance(own.hex, nearest.ground) < 18 ? { ...nearest, ground: own.hex } : nearest
  return { subject, colours, why: [reading, `The colours are built around ${own.hex}, your own ${own.name.replace(/^--(color-)?/, '')} colour.`] }
}
