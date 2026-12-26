/** Checks the finished set against Google Play's rules: files present, PNG, exact size, no alpha, file size, no banned words. */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const sharp = createRequire(`${process.cwd()}/`)('sharp')
const out = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MB = 1024 * 1024
const bad = []
let n = 0
async function check(file, w, h, alpha, max) {
  if (!existsSync(`${out}/${file}`)) return bad.push(`${file}: missing`)
  const m = await sharp(`${out}/${file}`).metadata()
  const size = statSync(`${out}/${file}`).size
  n++
  if (m.format !== 'png' || m.width !== w || m.height !== h) bad.push(`${file}: ${m.format} ${m.width}x${m.height}`)
  if (m.hasAlpha !== alpha) bad.push(`${file}: alpha ${m.hasAlpha}`)
  if (size > max) bad.push(`${file}: ${(size / MB).toFixed(1)} MB`)
}
const SETS = {
  partner: ['1-today', '2-walk-in', '3-offer', '4-share', '5-busy-hours', '6-staff-week'],
  customer: ['2-time', '3-services', '4-code', '5-language'],   // 1-home: on hold
}
const BANNED = /\bfree\b|\bbest\b|#1|₹|%|download|मुफ़्त|फ़्री|फ्री|ఉచిత|ఫ్రీ|డౌన్‌లోడ్|डाउनलोड/i
for (const [app, files] of Object.entries(SETS)) {
  await check(`${app}/icon-512.png`, 512, 512, true, MB)
  for (const lang of ['en', 'hi', 'te']) {
    for (const f of files) await check(`${app}/${lang}/${f}.png`, 1080, 1920, false, 8 * MB)
    await check(`${app}/${lang}/feature-1024x500.png`, 1024, 500, false, 15 * MB)
    for (const [id, words] of Object.entries(JSON.parse(readFileSync(`${out}/captions/${lang}.json`, 'utf8'))[app])) if (BANNED.test(words)) bad.push(`${app} ${lang} ${id}: "${words}"`)
  }
}
console.log(bad.length ? bad.join('\n') : `${n} files pass: PNG, exact size, alpha as Google asks, under the size limit, no banned words`)
process.exit(bad.length ? 1 : 0)
