/**
 * Writes captions/<lang>.json from the picture plan in docs/play/store-listing.md (Lakshmi's final words), so no caption
 * is ever retyped. Usage: node captions-from-listing.mjs <store-listing.md>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const text = readFileSync(process.argv[2], 'utf8')
const plan = text.slice(text.indexOf('# 3. Picture plan'), text.indexOf('# 4. '))
const LANGS = ['en', 'hi', 'te']

/** The picture for each screen in the plan's table, by the screen's address */
const SCREENS = {
  partner: { '/salon/day': 'today', '/salon/walk-in': 'walk-in', '/salon/offers/new': 'offer', '/salon/share': 'share', '/salon/dashboard': 'busy-hours', '/salon/week': 'staff-week' },
  customer: { '/': 'home', '/salons/:id/book': 'time', '/salons/:id': 'services', '/bookings/:id': 'code', '/language': 'language' },
}
const out = Object.fromEntries(LANGS.map((l) => [l, {}]))
for (const app of ['partner', 'customer']) {
  const from = plan.indexOf(app === 'partner' ? '## Partner app' : '## Customer app')
  const to = app === 'partner' ? plan.indexOf('## Customer app') : plan.length
  const part = plan.slice(from, to)
  const put = (id, words) => {
    if (words.length !== 3 || words.some((w) => !w)) throw new Error(`${app} ${id}: expected 3 languages, got ${words.length}`)
    LANGS.forEach((l, i) => ((out[l][app] ??= {})[id] = words[i]))
  }
  for (const row of part.split('\n').filter((l) => /^\| \d/.test(l))) {
    const cells = row.split('|').map((c) => c.trim())
    const address = /^`([^`]+)`/.exec(cells[4])?.[1]
    const id = SCREENS[app][address]
    if (!id) throw new Error(`${app}: no picture for ${address}`)
    put(id, cells[3].split(' / '))
  }
  for (const id of Object.values(SCREENS[app])) if (!out.en[app][id]) throw new Error(`${app} ${id}: no caption in the plan`)
  put('feature', [.../Feature graphic line: (.*)/.exec(part)[1].matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]))
}
for (const l of LANGS) writeFileSync(resolve(here, '../captions', `${l}.json`), `${JSON.stringify(out[l], null, 2)}\n`)
