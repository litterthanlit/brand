/**
 * Lets people use the AI they already pay for to make and edit kits.
 * It keeps nothing: a kit lives entirely in its link, so every tool takes a link or gives one back.
 */
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { decodeKit, encodeLink, type KitLink } from '../src/kit/link'
import { parseHash, kitHref } from '../src/hooks/useHashRoute'
import { parseRepo, type RepoRef } from '../src/lib/repo'
import { adviceOn, applyDesign, design, firstPosts, options } from './design'

const CARD = 'ui://brand-playground/kit.html'

interface OpenKit extends KitLink {
  repo: RepoRef | null
}

function openLink(link: string): OpenKit {
  const route = parseHash(link.includes('#') ? link.slice(link.indexOf('#')) : '')
  if (route.name !== 'kit') throw new Error('That is not a kit link. It should look like https://…/#/kit/owner/name.')
  const kit = route.data ? decodeKit(route.data) : { doc: {} }
  if (!kit) throw new Error('That kit link is damaged. Ask for it to be copied again.')
  return { ...kit, repo: route.repo }
}

const card = (origin: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Brand kit</title>
<link rel="stylesheet" href="${origin}/embed/embed.css"></head>
<body><div id="root"></div><script type="module" crossorigin src="${origin}/embed/embed.js"></script></body></html>`

function createServer(origin: string) {
  const server = new McpServer(
    { name: 'brand-playground', title: 'Brand Playground', version: '1.0.0' },
    {
      instructions:
        'Makes animated brand kits (logo, palette, typeface, moving motifs, social posts). make_brand_kit starts one, edit_brand_kit changes one. ' +
        'A kit is stored in its link, so always pass the newest link and always show it to the person. ' +
        'Leave out anything you have no reason to choose: it is then picked from the project.',
    },
  )

  const answer = ({ repo, doc, sketch }: OpenKit) => {
    const url = `${origin}/${kitHref(repo, encodeLink({ doc, sketch }))}`
    const advice = adviceOn(doc as Record<string, unknown>)
    return {
      content: [{ type: 'text' as const, text: [`Kit: ${url}`, ...advice, 'Show this link to the person. Pass it to edit_brand_kit to change the kit.'].join('\n') }],
      structuredContent: { url },
    }
  }
  const output = z.object({ url: z.string() })
  const ui = { ui: { resourceUri: CARD } }
  // Nothing outside the reply changes, and the same request always gives the same link.
  const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }

  server.registerTool(
    'make_brand_kit',
    {
      title: 'Make a brand kit',
      description:
        'Start an animated brand kit for a project and get a link to it. For a public GitHub repo pass `repo`. For a private repo or an idea without code pass `project`, whose contents are stored in the link.',
      inputSchema: z.object({
        repo: z.string().max(200).optional().describe('A public GitHub repo: owner/name or its URL'),
        project: z
          .object({
            name: z.string().trim().min(1).max(60),
            about: z.string().max(400).describe('One or two sentences on what it does. The first one becomes a headline.'),
            topics: z.array(z.string().max(40)).max(20).default([]),
            files: z.array(z.string().max(160)).max(200).default([]).describe('File paths. Motifs are drawn from them, so include some when there is code. Leave out anything secret.'),
          })
          .strict()
          .optional(),
        ...design,
      }),
      outputSchema: output,
      annotations,
      _meta: ui,
    },
    async ({ repo, project, ...wanted }) => {
      if (!repo === !project) throw new Error('Pass either `repo` or `project`.')
      const ref = repo ? parseRepo(repo) : null
      if (repo && !ref) throw new Error(`"${repo}" is not a GitHub repo. Use owner/name.`)
      return answer({ repo: ref, doc: applyDesign({}, wanted), sketch: project })
    },
  )

  server.registerTool(
    'edit_brand_kit',
    {
      title: 'Edit a brand kit',
      description: 'Change a kit and get a new link. Everything not mentioned stays as it is, including edits the person made in the app.',
      inputSchema: z.object({ link: z.string().max(60_000).describe('The newest kit link'), ...design }),
      outputSchema: output,
      annotations,
      _meta: ui,
    },
    async ({ link, ...wanted }) => {
      const kit = openLink(link)
      return answer({ ...kit, doc: applyDesign(kit.doc, wanted) })
    },
  )

  server.registerTool(
    'read_brand_kit',
    {
      title: 'Read a brand kit',
      description: 'List what was changed in a kit. Settings that are missing follow the project.',
      inputSchema: z.object({ link: z.string().max(60_000) }),
      annotations,
    },
    async ({ link }) => {
      const { repo, sketch, doc } = openLink(link)
      const { posts = firstPosts(), ...rest } = doc as { posts?: object[] }
      const kit = { project: sketch ?? (repo ? `${repo.owner}/${repo.name}` : 'the example kit'), ...rest, posts: posts.map((p, i) => ({ post: i + 1, ...p })) }
      return { content: [{ type: 'text', text: JSON.stringify(kit) }] }
    },
  )

  server.registerTool(
    'brand_options',
    {
      title: 'List design options',
      description: 'Palettes with their colours, typefaces, logos, post sizes, and every motif with its sliders and ranges.',
      inputSchema: z.object({}),
      annotations,
    },
    async () => ({ content: [{ type: 'text', text: JSON.stringify(options()) }] }),
  )

  const mimeType = 'text/html;profile=mcp-app'
  server.registerResource('kit-card', CARD, { title: 'Brand kit preview', mimeType }, async () => ({
    contents: [
      {
        uri: CARD,
        mimeType,
        text: card(origin),
        _meta: {
          ui: {
            csp: { resourceDomains: [origin], connectDomains: [origin, 'https://api.github.com', 'https://raw.githubusercontent.com'] },
            prefersBorder: false,
          },
        },
      },
    ],
  }))
  return server
}

export default createMcpHandler(({ requestInfo }) => createServer(new URL(requestInfo!.url).origin))
