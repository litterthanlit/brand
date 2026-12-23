/** Typefaces for kits. They load only when the studio opens, so the rest of the app stays light. */
import archivoBlack from '@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2?url'
import bigShoulders from '@fontsource/big-shoulders-display/files/big-shoulders-display-latin-800-normal.woff2?url'
import familjen from '@fontsource/familjen-grotesk/files/familjen-grotesk-latin-600-normal.woff2?url'
import fraunces from '@fontsource/fraunces/files/fraunces-latin-600-normal.woff2?url'
import gabarito from '@fontsource/gabarito/files/gabarito-latin-700-normal.woff2?url'
import geist from '@fontsource/geist-sans/files/geist-sans-latin-400-normal.woff2?url'
import hanken from '@fontsource/hanken-grotesk/files/hanken-grotesk-latin-700-normal.woff2?url'
import instrument from '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2?url'
import martian from '@fontsource/martian-mono/files/martian-mono-latin-500-normal.woff2?url'
import syne from '@fontsource/syne/files/syne-latin-700-normal.woff2?url'
import youngSerif from '@fontsource/young-serif/files/young-serif-latin-400-normal.woff2?url'
import type { FontFiles } from '../lib/fonts'

/** One weight each. The kit never uses another, so nothing else is downloaded or embedded. */
export const TYPEFACES = {
  'Familjen Grotesk': 600,
  'Hanken Grotesk': 700,
  Gabarito: 700,
  'Archivo Black': 400,
  Syne: 700,
  'Big Shoulders Display': 800,
  'Martian Mono': 500,
  'Instrument Serif': 400,
  'Young Serif': 400,
  Fraunces: 600,
}
export type Typeface = keyof typeof TYPEFACES

/** Every headline face is paired with this one for reading text. */
export const BODY_FACE = 'Geist'
export const weightOf = (face: Typeface | typeof BODY_FACE) => (face === BODY_FACE ? 400 : TYPEFACES[face])

export const KIT_FONTS: FontFiles = {
  [BODY_FACE]: { 400: geist },
  'Familjen Grotesk': { 600: familjen },
  'Hanken Grotesk': { 700: hanken },
  Gabarito: { 700: gabarito },
  'Archivo Black': { 400: archivoBlack },
  Syne: { 700: syne },
  'Big Shoulders Display': { 800: bigShoulders },
  'Martian Mono': { 500: martian },
  'Instrument Serif': { 400: instrument },
  'Young Serif': { 400: youngSerif },
  Fraunces: { 600: fraunces },
}
