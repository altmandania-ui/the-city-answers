import { copyFileSync, writeFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Edit mode (?edit=1) saves the dragged board path into src/board/paths.json.
// Only while running `npm run dev` on your own computer; the published site cannot write files.
const PATH_FILE = 'src/board/paths.json'
const savePath = (): Plugin => ({
  name: 'save-board-path',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__save-board-path', (req, res) => {
      if (req.method !== 'POST') return void res.writeHead(405).end()
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        try {
          const data = JSON.parse(body) as Record<string, unknown>
          const ok = Object.entries(data).every(
            ([k, v]) => (k === 'wide' || k === 'narrow') && (v === null || (typeof v === 'string' && /^[MLC0-9 ,.\-]+$/.test(v))),
          )
          if (!ok) return void res.writeHead(400).end('bad path')
          writeFileSync(PATH_FILE, JSON.stringify(data, null, 2) + '\n')
          res.writeHead(200).end('saved')
        } catch {
          res.writeHead(400).end('bad json')
        }
      })
    })
  },
})

// GitHub Pages and our own server both answer an address that is not there with 404.html: it is the site itself, which then shows its page for that
const lostPage = (): Plugin => ({
  name: 'lost-page',
  apply: 'build',
  writeBundle: ({ dir }) => copyFileSync(`${dir}/index.html`, `${dir}/404.html`),
})

// https://vite.dev/config/
// On GitHub Pages the site lives at https://altmandania-ui.github.io/the-city-answers/
// On Render the page and its server share one address, at its root: the Dockerfile builds with SITE_BASE=/
// (`npm run dev` stays at the plain address; the build and `npm run preview` use the Pages one)
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? (process.env.SITE_BASE ?? '/the-city-answers/') : '/',
  plugins: [react(), savePath(), lostPage()],
}))
