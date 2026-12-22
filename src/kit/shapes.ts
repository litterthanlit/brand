/** Flat SVG drawing. Everything returns markup in the small vocabulary that `paintSvg` can also put on a canvas. */
import { contrast } from '../lib/color'

export const TAU = Math.PI * 2
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Positive remainder, so loops can count backwards. */
export const wrap = (v: number, n: number) => ((v % n) + n) % n
/** One full sine wave per unit of `turns`. */
export const wave = (turns: number) => Math.sin(TAU * turns)

/** One decimal keeps exported files small. */
export const r1 = (n: number) => Math.round(n * 10) / 10

/** Stable 32-bit hash (FNV-1a), so a name always draws the same shape. */
export function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

export type Point = readonly [number, number]

// crispEdges stops hairline gaps between neighbouring tiles
export const box = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect shape-rendering="crispEdges" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${fill}"/>`
export const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}"/>`
export const ellipse = (x: number, y: number, rx: number, ry: number, fill: string) =>
  `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${fill}"/>`
export const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`
export const polygon = (points: readonly Point[], fill: string) => path(`M${points.map((p) => `${r1(p[0])},${r1(p[1])}`).join('L')}Z`, fill)

let clipCount = 0
export function clip(x: number, y: number, w: number, h: number, inner: string) {
  const id = `clip${++clipCount}`
  return `<clipPath id="${id}"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`
}

/** Colours other than the background, strongest contrast first. */
export const against = (background: string, colours: string[]) =>
  colours.filter((c) => c !== background).sort((a, b) => contrast(b, background) - contrast(a, background))
