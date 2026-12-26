/** The posters at full size (1748 x 2480), as the app would save them: node poster-files.mjs <folder>. DESIGN_OUT: the built page. Then: python3 poster-check.py <folder> */
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from '@playwright/test'
import { noUnifont } from './fonts.mjs'
const dir = process.env.DESIGN_OUT ?? '/tmp/clozest-partner-design', out = process.argv[2] ?? '/tmp/clozest-partner-posters'
const type = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' }
const server = createServer((q, r) => { const p = join(dir, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (!existsSync(p)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': type[extname(p)] ?? 'application/octet-stream' }); r.end(readFileSync(p)) }).listen(0)
await new Promise((ok) => server.once('listening', ok))
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.CHROMIUM }), p = await b.newPage()
try {
  for (const [id, lang] of [['p11-03-poster', 'en'], ['p11-03-poster', 'te'], ['p11-03-poster', 'hi'], ['p11-04-poster-long-name', 'en'], ['p11-09-poster-long-telugu-name', 'te']]) {
    await p.goto(`http://localhost:${server.address().port}/?s=${id}&lang=${lang}`)
    const src = await p.locator('[data-poster]').getAttribute('src')
    await noUnifont(await p.context().newCDPSession(p), id)
    writeFileSync(`${out}/${id}.${lang}.png`, Buffer.from(src.split(',')[1], 'base64'))
  }
} finally { await b.close(); server.close() }
