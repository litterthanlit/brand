# Brand Playground

Tiny generative tools for making brand assets: patterns, badges, gradients, dithers and kinetic type.
Paste a GitHub repo to get a whole moving brand kit, or open a single generator.
Everything runs in the browser. There are no accounts and nothing is uploaded.

## Brand kits

`#/kit` opens an example made from this repo. `#/kit/owner/name` reads any public repo and draws a kit from it: a logo, a palette, a typeface, animated motifs and six posts.

- **What it reads.** The description, topics, README, file tree and a few source files, straight from the GitHub API to your browser. The wording picks the subject, which picks the palette, typeface and motifs. A colour defined in the repo's own CSS wins over the palette. No AI model is involved, so the same repo always gives the same kit.
- **Motifs.** 12 abstract ones (Signal, Contours, Current, Planet, Voiceprint, Silk, Knot, Dust, Bloom, Interference, Needles, Swell) and 12 graphic ones. Each is a pure function of the loop position, so every loop closes without a jump.
- **Editing.** Sliders, drag, zoom and variations for motifs. Words, size, layout and background for posts. Changing a colour, typeface or logo changes the whole kit.
- **Export.** PNG at 2×, SVG with fonts embedded, and MP4 of the full loop.
- **Shortcuts.** `1` to `6` switch pages, `Space` plays, `V` shows more variations, `⌘Z` and `⇧⌘Z` undo and redo.

Limits: GitHub allows about 60 reads an hour without signing in, and one kit takes around 16. The address updates as you edit, so copying it shares the exact kit. MP4 needs a browser with WebCodecs H.264 encoding.

### Use it from an AI

The app is also an MCP server at `/api/mcp`, so Claude, ChatGPT, Claude Code, Codex and other MCP clients can make and edit kits on the subscription you already have. Press **Use with AI** in the app for the steps. In Claude Code:

```bash
claude mcp add --scope user --transport http brand-playground https://brand-five-gules.vercel.app/api/mcp
```

- **Tools.** `make_brand_kit`, `edit_brand_kit`, `read_brand_kit` and `brand_options`.
- **No storage.** A kit lives in its link. Each tool takes a link or returns one, so there is no account, key or database.
- **Private repos and ideas.** The agent can describe a project instead of naming a public repo. That description is stored in the link, so anyone with the link can read it.
- **Preview in the chat.** Clients that support MCP Apps show the kit moving inside the conversation.

`npm run build` makes the site, the chat preview (`dist/embed`) and the server (`dist-server/mcp.js`, served by `api/mcp.js`). `npm run dev` serves only the site.

## Generators

### Raw collection
Abstract, grainy, editorial generators, each with one-click **moods**.

| # | Tool | What it makes | Output | Motion |
|---|------|---------------|--------|--------|
| 01 | Stipple Cloud | A galaxy of stippled dots condensing around an ember core: galaxy, spray or crossing-cone fields, soft blur, and a capture → retain → resume accumulation | PNG | ✓ |
| 02 | Glitch Field | Pixel blocks, pixel-sorted streaks and radial bursts gathered around a reversed-out mark (hypher H or your own text) | SVG / PNG | ✓ |
| 03 | Ink Bleed | Saturated ink blooming into paper: fibrous feathered edges, hot/deep thermal cores, blots, splats and brush sweeps | PNG | ✓ |
| 04 | Long Exposure | Silky, motion-blurred water (or any photo) via a slow-shutter flow smear | PNG | ✓ |
| 05 | Line Sweep | String-art envelopes between two rails, stepped connectors, a marker track | SVG / PNG | ✓ |
| 06 | Particle Stream | Stippled particles swept along vortices and currents | SVG / PNG | ✓ |
| 07 | Blur Echo | Forms softening row by row, sliced into refracting strips | SVG / PNG | ✓ |
| 08 | Screen Orb | Gradient spheres and horizons printed through a fine halftone screen | PNG | ✓ |
| 09 | Photogram | Darkroom treatments (glow, negative, threshold, posterise, duotone) for your image or a generated botanical | PNG | |
| 10 | Bar Type | Letterforms rebuilt from horizontal bars, and redaction-style text blocks | SVG / PNG | ✓ |

### Classics
| # | Tool | Category | Output | Motion |
|---|------|----------|--------|--------|
| 11 | Halftone | Pattern | SVG / PNG | ✓ |
| 12 | Mesh Gradient | Texture | PNG | ✓ |
| 13 | Dither (upload your own image) | Image | PNG | |
| 14 | Stamp | Type | SVG / PNG | ✓ |
| 15 | Bauhaus Grid | Shape | SVG / PNG | |
| 16 | Flow Field | Texture | SVG / PNG | ✓ |
| 17 | Truchet | Pattern | SVG / PNG | |
| 18 | Blob | Shape | SVG / PNG | ✓ |
| 19 | Topography | Texture | SVG / PNG | ✓ |
| 20 | Type Repeat | Type | SVG / PNG | ✓ |
| 21 | Sunburst | Pattern | SVG / PNG | ✓ |
| 22 | Wave Lines | Pattern | SVG / PNG | ✓ |
| 23 | Op-Art Rings | Pattern | SVG / PNG | ✓ |

Every tool supports:

- **Randomize** (`R`), with per-parameter **locks** so you can keep what you like.
- **History**: step back and forward through results (`←` `→`, `⌘Z`).
- **Formats**: 1:1, 4:5, 16:9, 9:16, 3:1.
- **Type layer**: title, body, a highlighted label and a mono caption in three weights and five editorial layouts (bottom right, bottom left, top left, centred, stacked words), with an optional **ink bleed** that rags and swells the letter edges. Randomize never changes it.
- **Finish layer**: soft grain, print speckle or dust, plus vignette.
- **Export**: SVG, copy SVG code, PNG at 1×/2×/4×, and seamless **video loops** (WebM) for animated tools. Type and grain are baked in, and the artwork fonts (Inter Tight, JetBrains Mono, self-hosted) are embedded, so exports match the preview exactly.
- **Share links**: the full state, including type and finish, is encoded in the URL.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build → dist/
```

Stack: Vite, React 19, TypeScript, Tailwind CSS v4. Runtime dependencies are React and self-hosted font packages.
The noise, RNG, marching squares, dithering and exporters are all in `src/lib`.

Deploy: the output is static (`dist/`), so it works on Vercel, Netlify, GitHub Pages or any CDN.

## Adding a tool

A tool is one file in `src/tools/` that exports a `ToolDef`:

```ts
export const myTool: SvgTool = {
  id: 'my-tool',
  name: 'My Tool',
  category: 'Pattern',
  description: 'One line for the gallery card.',
  kind: 'svg',            // or 'canvas' with draw({ g, ... })
  animated: true,         // optional; use `t` (0→1) for a seamless loop
  params: [
    { type: 'palette', key: 'palette', label: 'Palette', default: ['#fff', '#111'] },
    { type: 'number', key: 'count', label: 'Count', min: 1, max: 50, step: 1, default: 10 },
  ],
  render({ w, h, p, rng, noise, t }) {
    return `<rect width="${w}" height="${h}" fill="${pal(p, 'palette')[0]}"/>`
  },
}
```

Then add it to `TOOLS` in `src/tools/index.ts`. The controls panel, randomizer, type and finish layers, URL sharing and all exports come for free.
Optional: `raw: true` puts it in the Raw collection, `defaults` sets its starting format/finish/type, and `presets` adds mood chips.
Rules: use the seeded `rng`/`noise` (never `Math.random`) so results are reproducible, and escape user text with `escapeXml`.

## Project layout

```
src/
  embed.tsx     the kit preview shown inside a chat
  kit/          brand kits: reading a repo, choosing a look, motifs, posts, the clock, MP4 writer
  tools/        one file per generator + registry and types
  lib/          engine (state, randomize, render), type + finish layers, fonts, export, noise, rng, palettes, url state
  components/   Gallery (home), Studio (generator editor), kit/ (kit editor), Controls, Preview, ExportMenu
  hooks/        hash router, undo history, reduced-motion
```
