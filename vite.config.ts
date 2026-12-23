import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * `vite build` makes the site. Two more modes make what agents use:
 * `embed`, the preview shown inside a chat, with fixed file names and links relative to itself because it runs on another site,
 * and `server`, the MCP endpoint in one file for api/mcp.js.
 */
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  ...(mode === 'embed' && {
    base: './',
    publicDir: false as const,
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      outDir: 'dist/embed',
      rollupOptions: { input: 'src/embed.tsx', output: { entryFileNames: 'embed.js', assetFileNames: (a: { names: string[] }) => (a.names[0]?.endsWith('.css') ? 'embed.css' : '[name]-[hash][extname]') } },
    },
  }),
  ...(mode === 'server' && {
    publicDir: false as const,
    ssr: { noExternal: true as const },
    build: { ssr: 'server/mcp.ts', outDir: 'dist-server', rollupOptions: { output: { entryFileNames: 'mcp.js' } } },
  }),
}))
