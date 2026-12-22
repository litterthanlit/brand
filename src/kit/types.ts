import type { Rng } from '../lib/random'

/** One line of source reduced to its shape: indent level, length (max 100) and kind (see `lineKind` in project.ts). */
export type CodeLine = [indent: number, length: number, kind: number]

export interface RepoFile {
  path: string
  size: number
}

/** Everything a kit is drawn from. Read once per repo, then never changed. */
export interface Project {
  owner: string
  name: string
  about: string
  topics: string[]
  readme: string
  /** How many files the repo has. `files` holds at most 1,200 of them. */
  fileCount: number
  files: RepoFile[]
  /** The folder with the most source files, and those files. */
  units: { dir: string; list: { name: string; size: number }[] }
  /** The largest source files, as line shapes. */
  code: { path: string; lines: CodeLine[] }[]
  /** Hex custom properties found in the project's CSS. `key` marks accent, primary and brand colours. */
  colours: { name: string; hex: string; key: boolean }[]
}

export interface Colours {
  ground: string
  text: string
  lead: string
  support: string
  depth: string
}

export type Ground = 'dark' | 'brand' | 'light'

/** Zoom and offset of a motif. Offsets are fractions of the frame. */
export interface View {
  zoom: number
  x: number
  y: number
}

export const HOME_VIEW: View = { zoom: 1, x: 0, y: 0 }

export interface Pointer {
  x: number
  y: number
  force: number
}

/** What a graphic motif is given to draw one frame. `t` is the loop position, 0 to 1. */
export interface Picture {
  w: number
  h: number
  project: Project
  c: Colours
  rng: Rng
  t: number
}
