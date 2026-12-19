// Round 2026-12 (Riya, product designer): builds one HTML page per area, all.html and the screenshots.
// Words: today's come from the apps' own src/i18n files, new ones from strings/*.json. An unknown key, a clash, a
// placeholder left unfilled or an untranslated new word stops the build. Classes are the apps' own, with their theme.
//   TOOLS=/home/claude/riya-tools node design/round-2026-12/build.mjs [--shots] [--area 1]
// TOOLS: a folder outside the repo with tailwindcss, @tailwindcss/cli, playwright-core and @fontsource/{poppins,roboto,
// google-sans,noto-sans-{telugu,devanagari,tamil,kannada}}.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, REPO, LANGS, MORE, screens, words, used, fresh, changed, esc } from './lib/kit.mjs'

const TOOLS = process.env.TOOLS || '/home/claude/riya-tools'
const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : null)
const AREAS = {
  1: ['chat', 'Chat with support'], 2: ['barber', 'Choose a barber'], 3: ['whatsapp', 'Walk-ins and WhatsApp'],
  4: ['signup', 'Salon sign-up and photos'], 5: ['google', 'Continue with Google'], 6: ['search-income', 'Search the city, yearly income'],
}
for (const f of fs.readdirSync(path.join(ROOT, 'areas')).sort()) await import(`./areas/${f}`)
screens.sort((a, b) => a.area - b.area || parseInt(a.id.split('.')[1]) - parseInt(b.id.split('.')[1]) || a.id.localeCompare(b.id))
const APP = { c: 'Customer app', p: 'Partner app', a: 'Admin website' }
const LANG = { en: 'English', te: 'Telugu', hi: 'Hindi' }

const fig = (s, lang) => `<figure class="shot ${s.frame}" id="${lang}-${s.id}" data-lang="${lang}"><figcaption><b>${s.id}</b> <span class="app app-${s.app}">${APP[s.app]}</span><strong>${s.later ? '<i class="later">LATER, not at launch</i> ' : ''}${esc(s.name)}</strong><span>${esc(s.why)}</span></figcaption><div class="frame ${s.frame}" lang="${lang}">${s.draw(words(s.app === 'a' ? 'p' : s.app, lang), lang)}</div></figure>`
function body(list, langs) {
  return langs.map((lang) => {
    let area = null
    const figs = list.filter((s) => s.langs.includes(MORE.includes(lang) ? 'te' : lang)).map((s) => {
      const h = s.area !== area ? `<h2 class="area">${s.area}. ${esc(AREAS[s.area][1])}</h2>` : ''
      area = s.area
      return h + fig(s, lang)
    })
    return `<section data-lang-set="${lang}" ${lang === 'en' ? '' : 'hidden'}>${figs.join('\n')}</section>`
  }).join('\n')
}
const SCRIPT = `function big(on){var all=[].slice.call(document.querySelectorAll('section:not([hidden]) .frame:not(.wide) *'));all.forEach(function(e){if(e.dataset.fs===undefined)e.dataset.fs=getComputedStyle(e).fontSize});all.forEach(function(e){if(e.namespaceURI.indexOf('svg')<0)e.style.fontSize=on?(parseFloat(e.dataset.fs)*1.3)+'px':''})}
function pick(g,v){document.querySelectorAll('[data-'+g+']').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-'+g)===v)})}
function setLang(l){document.querySelectorAll('[data-lang-set]').forEach(function(s){s.hidden=s.dataset.langSet!==l});pick('l',l);big(document.body.dataset.big==='1')}
function setW(w){big(false);document.body.dataset.w=w==='130'?'360':w;document.body.dataset.big=w==='130'?'1':'0';big(w==='130');pick('w',w)}
document.querySelectorAll('[data-l]').forEach(function(b){b.onclick=function(){setLang(b.dataset.l)}});document.querySelectorAll('[data-w].ctl').forEach(function(b){b.onclick=function(){setW(b.dataset.w)}});`
function html(title, list, head, langs = LANGS) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>${head}</head><body data-w="390"><header class="doc"><h1>${title}</h1><nav>${Object.entries(AREAS).map(([n, [f, name]]) => `<a href="${n}-${f}.html">${n}. ${name}</a>`).join('')}<a href="all.html">All</a></nav><div class="ctls"><span>${LANGS.map((l) => `<button class="ctl" data-l="${l}" aria-pressed="${l === 'en'}">${LANG[l]}</button>`).join('')}</span><span>${[360, 390, 412].map((w) => `<button class="ctl" data-w="${w}" aria-pressed="${w === 390}">${w}</button>`).join('')}<button class="ctl" data-w="130" aria-pressed="false">360, big text</button></span></div></header>${body(list, langs)}<script>${SCRIPT}</script></body></html>`
}
const font = (pkg, file, family, weight, range = '') => `@font-face{font-family:'${family}';font-weight:${weight};font-display:block;${range ? `unicode-range:${range};` : ''}src:url(data:font/woff2;base64,${fs.readFileSync(path.join(TOOLS, 'node_modules/@fontsource', pkg, 'files', file + '.woff2')).toString('base64')}) format('woff2')}`
const TE = 'U+0C00-0C7F,U+200C-200D,U+25CC', DE = 'U+0900-097F,U+200C-200D,U+20B9,U+25CC', TA = 'U+0B80-0BFF,U+200C-200D,U+25CC', KN = 'U+0C80-0CFF,U+200C-200D,U+25CC'
const fonts = [
  ...[500, 600, 700].map((w) => font('poppins', `poppins-latin-${w}-normal`, 'Poppins', w)),
  ...[400, 500, 600, 700].flatMap((w) => [font('roboto', `roboto-latin-${w}-normal`, 'Roboto', w)]),
  font('google-sans', 'google-sans-latin-500-normal', 'Google Sans', 500), font('google-sans', 'google-sans-telugu-500-normal', 'Google Sans', 500, TE), font('google-sans', 'google-sans-devanagari-500-normal', 'Google Sans', 500, DE),
  ...[400, 500, 600, 700].flatMap((w) => [font('noto-sans-telugu', `noto-sans-telugu-telugu-${w}-normal`, 'Noto Sans Telugu', w, TE), font('noto-sans-devanagari', `noto-sans-devanagari-devanagari-${w}-normal`, 'Noto Sans Devanagari', w, DE)]),
].join('\n')
// Tamil and Kannada: for the checks only, not in round.css
const moreFonts = [font('google-sans', 'google-sans-tamil-500-normal', 'Google Sans', 500, TA), font('google-sans', 'google-sans-kannada-500-normal', 'Google Sans', 500, KN),
  ...[400, 500, 600, 700].flatMap((w) => [font('noto-sans-tamil', `noto-sans-tamil-tamil-${w}-normal`, 'Noto Sans Tamil', w, TA), font('noto-sans-kannada', `noto-sans-kannada-kannada-${w}-normal`, 'Noto Sans Kannada', w, KN)])].join('\n')
const FB = "'Noto Sans Telugu','Noto Sans Devanagari','Noto Sans Tamil','Noto Sans Kannada',sans-serif"
const DOC = `
body{background:#e9edf5;color:#17233f;font:14px/1.45 Roboto,${FB};height:auto}html{height:auto;color-scheme:light}
.frame{font-family:Roboto,${FB};font-size:16px;line-height:1.5;color-scheme:dark}.font-display{font-family:Poppins,${FB}}.font-google{font-family:'Google Sans',${FB};font-weight:500}
header.doc{position:sticky;top:0;z-index:99;background:#fff;border-bottom:1px solid #c9d2e3;padding:12px 24px;display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center}header.doc h1{font:600 18px Poppins,sans-serif}
header.doc nav{display:flex;flex-wrap:wrap;gap:4px 14px}header.doc nav a{color:#1c63c4;text-decoration:underline}.ctls{display:flex;gap:14px;flex-wrap:wrap;margin-left:auto}.ctl{border:1px solid #b7c3da;padding:6px 10px;border-radius:8px;margin-right:4px;background:#fff}.ctl[aria-pressed=true]{background:#1c63c4;color:#fff;border-color:#1c63c4}
section[data-lang-set]{display:flex;flex-wrap:wrap;gap:32px 28px;padding:24px;align-items:flex-start}section[hidden]{display:none}
h2.area{flex-basis:100%;font:600 24px Poppins,sans-serif;margin-top:12px}
.shot{width:var(--w)}.shot.wide{width:1180px;max-width:none}.shot figcaption{display:flex;flex-direction:column;gap:3px;min-height:112px;padding:0 4px 10px;position:relative}.shot figcaption strong{font-size:16px}.shot figcaption .app{position:absolute;right:4px;top:0;font-size:12px;border-radius:20px;padding:1px 10px;background:#dbe5f8}.later{font-style:normal;background:#7a2f34;color:#fff;border-radius:6px;padding:1px 7px;font-size:13px}.app-p{background:#fbe3c6!important}.app-a{background:#d8efe3!important}
body{--w:390px}body[data-w="360"]{--w:360px}body[data-w="412"]{--w:412px}
.frame{background:var(--color-bg);color:var(--color-ink);overflow:hidden;display:flex;flex-direction:column;position:relative;isolation:isolate;border-radius:26px;box-shadow:0 10px 34px rgb(10 31 68/.28)}.frame.phone{width:var(--w);min-height:780px}.shot.land{width:760px}.frame.land{width:760px;height:360px;border-radius:26px}.frame.wide{width:1180px;min-height:760px;border-radius:14px}
.help-word{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}body[data-w="390"] .help-word,body[data-w="412"] .help-word{position:static;width:auto;height:auto;clip:auto}body[data-w="390"] .help-pill,body[data-w="412"] .help-pill{border:1px solid var(--color-line);padding:0 12px;gap:6px}
body[data-big="1"] .small-big,body[data-big="1"] .small-big *{font-size:15.6px!important}body[data-big="1"] .bphoto{height:56px}body[data-big="1"] .bcard-long{width:164px}body[data-big="1"] .frame:has(.bphoto) [data-foot]{padding-block:8px}
.sx{overflow-x:auto;scrollbar-width:none}.sx::-webkit-scrollbar{display:none}
.shade{background:linear-gradient(180deg,rgb(4 16 42/0) 35%,rgb(4 16 42/.9) 88%)}
`
const all = html('Clozest, December 2026 round', screens, '')
const work = fs.mkdtempSync(path.join(TOOLS, 'b-'))
fs.writeFileSync(path.join(work, 'all.html'), all)
fs.writeFileSync(path.join(work, 'in.css'), `${fs.readFileSync(path.join(REPO, 'src/index.css'), 'utf8')}\n@source "./all.html";\n`)
execFileSync(path.join(TOOLS, 'node_modules/.bin/tailwindcss'), ['-i', 'in.css', '-o', 'out.css', '--minify'], { cwd: work, stdio: 'pipe' })
const css = fs.readFileSync(path.join(work, 'out.css'), 'utf8') + DOC
fs.rmSync(work, { recursive: true })
fs.writeFileSync(path.join(ROOT, 'round.css'), fonts + '\n' + css)
fs.mkdirSync(path.join(ROOT, 'brand'), { recursive: true })
fs.copyFileSync(path.join(REPO, 'public/brand/logo-on-dark.svg'), path.join(ROOT, 'brand/logo-on-dark.svg'))
for (const [n, [f, name]] of Object.entries(AREAS)) {
  const list = screens.filter((s) => String(s.area) === n)
  if (list.length) fs.writeFileSync(path.join(ROOT, `${n}-${f}.html`), html(`${n}. ${name}`, list, '<link rel="stylesheet" href="round.css">'))
}
fs.writeFileSync(path.join(ROOT, 'all.html'), html('Clozest, December 2026 round', screens, '<link rel="stylesheet" href="round.css">'))
// The new words, per language, as the developers need them
const out = {}
// Kannada, Marathi and Tamil: strings/<lang>.json. A new word without one yet says TO TRANSLATE; strings/check.py lists it.
const others = Object.fromEntries(['kn', 'mr', 'ta'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(ROOT, 'strings', l + '.json'), 'utf8'))]))
for (const [app, keys] of Object.entries(fresh)) for (const [k, v] of Object.entries(keys)) {
  const id = `${app === 'c' ? 'customer' : app === 'p' ? 'partner' : 'both'}/${k}`
  out[id] = { ...(changed.has(`${app}/${k}`) ? { changes: 'words of a key the app has' } : {}), ...v }
  for (const l of ['kn', 'mr', 'ta']) out[id][l] = others[l][id] ?? 'TO TRANSLATE'
}
fs.writeFileSync(path.join(ROOT, 'strings.json'), JSON.stringify(out, null, 1) + '\n')
const idle = Object.entries(fresh).flatMap(([a, ks]) => Object.keys(ks).map((k) => `${a}/${k}`)).filter((k) => !used.has(k))
console.log(`${screens.length} screens, ${Object.keys(out).length} new or changed keys${idle.length ? `; not drawn: ${idle.join(', ')}` : ''}`)
if (!process.argv.includes('--shots')) process.exit(0)

// ---------- screenshots and checks ----------
const { chromium } = createRequire(path.join(TOOLS, 'package.json'))('playwright-core')
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const only = arg('--area')
const list = screens.filter((s) => !only || String(s.area) === only)
const SETS = [['en-360', 'en', '360'], ['en-390', 'en', '390'], ['en-412', 'en', '412'], ['hi-360', 'hi', '360'], ['te-360', 'te', '360'], ['te-360-130', 'te', '130'],
  ['hi-360-130', 'hi', '130'], ['ta-360', 'ta', '360'], ['ta-360-130', 'ta', '130'], ['kn-360', 'kn', '360'], ['kn-360-130', 'kn', '130'], ['mr-360', 'mr', '360'], ['mr-360-130', 'mr', '130']]
const PICS = ['en-360', 'en-390', 'en-412', 'hi-360', 'te-360', 'te-360-130', 'ta-360-130'] // the other sets are checked without pictures
const CHECK = path.join(ROOT, 'check.tmp.html')
fs.writeFileSync(CHECK, html('check', screens, `<link rel="stylesheet" href="round.css"><style>${moreFonts}</style>`, MORE))
const bad = []
for (const [label, lang, w] of SETS) {
  const tab = await browser.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 })
  await tab.goto('file://' + (MORE.includes(lang) ? CHECK : path.join(ROOT, 'all.html')))
  await tab.evaluate(([l, w]) => { setLang(l); setW(w); document.querySelector('header.doc').style.position = 'static' }, [lang, w])
  await tab.evaluate(() => document.fonts.ready)
  const dir = path.join(ROOT, 'screenshots', label)
  const pics = PICS.includes(label)
  if (pics) fs.mkdirSync(dir, { recursive: true })
  const ids = list.filter((s) => s.langs.includes(MORE.includes(lang) ? 'te' : lang)).map((s) => s.id)
  if (pics) for (const f of fs.readdirSync(dir)) if (!screens.some((s) => f === s.id + '.jpg')) fs.rmSync(path.join(dir, f))
  const problems = await tab.evaluate(([lang, ids]) => {
    const rgb = (c) => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
    const cache = {}; const col = (c) => (cache[c] ??= rgb(c))
    const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]))
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
    const out = []
    for (const id of ids) {
      const frame = document.querySelector(`#${lang}-${CSS.escape(id)} .frame`)
      const R = frame.getBoundingClientRect()
      for (const e of frame.querySelectorAll('*')) {
        if (e.closest('[data-under]') || e.closest('svg') && e.tagName !== 'svg') continue
        const r = e.getBoundingClientRect(), cs = getComputedStyle(e)
        if (r.width < 2 || cs.clip !== 'auto') continue
        const say = (what) => out.push(`${id} ${what}: <${e.tagName.toLowerCase()}> ${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 44)}`)
        if ((r.right > R.right + .6 || r.left < R.left - .6) && !e.closest('.sx') && !e.closest('[data-bleed]')) say('past the edge')
        if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX === 'hidden' && !e.closest('[data-bleed]') && e !== frame) say('cut')
        if (e.matches('button,a,[role=button],[role=textbox]') && !e.closest('[data-today]') && !e.matches('[role=switch]') && (r.height < 47.5 || r.width < 47.5)) say(`target ${Math.round(r.width)}x${Math.round(r.height)}`)
        const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
        if (own && !e.closest('[data-photo]') && !e.closest('[disabled]')) {
          let stack = [], p = e, op = 1
          while (p && p !== frame.parentElement) { const c = col(getComputedStyle(p).backgroundColor); if (c[3]) stack.push(c); if (c[3] === 1) break; p = p.parentElement }
          let bg = [10, 31, 68]; for (const c of stack.reverse()) bg = over(c, bg)
          const fg = over(col(cs.color), bg), a = lum(fg), b = lum(bg), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
          const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.600 && +cs.fontWeight >= 700)
          if (k < (big ? 3 : 4.5)) say(`contrast ${k.toFixed(2)}`)
        }
      }
    }
    for (const id of ids) for (const e of document.querySelectorAll(`#${lang}-${CSS.escape(id)} [data-fold]`)) {
      if (e.closest('main').querySelector('[role=status]')) continue // a message on top pushes the times down
      const f = e.closest('.frame'), foot = f.querySelector('[data-foot]')
      const need = e.getBoundingClientRect().bottom - f.getBoundingClientRect().top + (foot ? foot.getBoundingClientRect().height : 0)
      if (need > 640.5 && document.body.dataset.w === '360') out.push(`${id} fold: needs ${Math.round(need)} px of 640`)
    }
    return out
  }, [lang, ids])
  bad.push(...problems.map((p) => `${label} ${p}`))
  if (pics) for (const id of ids) await tab.locator(`[id="${lang}-${id}"] .frame`).screenshot({ path: path.join(dir, `${id}.jpg`), type: 'jpeg', quality: 82 })
  await tab.close()
}
await browser.close()
if (!process.env.KEEP) fs.rmSync(CHECK)
console.log(bad.length ? `PROBLEMS ${bad.length}\n${[...new Set(bad)].join('\n')}` : 'checks: no overflow, cut text, small target or low contrast')
