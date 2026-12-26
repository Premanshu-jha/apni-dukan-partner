/**
 * Builds the store pictures from the photographed screens (WORK/raw) and the captions (captions/<lang>.json):
 * 1080 x 1920 phone pictures, 1024 x 500 feature graphics, and a contact sheet per app and language. run.sh runs it.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const need = createRequire(`${process.cwd()}/`)   // the partner checkout: playwright, sharp
const { chromium } = need('@playwright/test')
const sharp = need('sharp')
const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '..')
const RAW = `${process.env.WORK}/raw`
const LANGS = (process.env.LANGS ?? 'en,hi,te').split(',')
const W = 1080
const H = 1920

/**
 * The pictures, in store order. `lift`: how much larger the screen's key part stands out, and how far it moves (px)
 * from its own place; `up`: how much of the growth goes upwards. `width`: the phone screen's width. Customer 1 (Home) waits for its new list.
 */
const PICTURES = {
  partner: [
    { id: 'today', lift: { grow: 1.08, up: 0.35 } },
    { id: 'walk-in', lift: { grow: 1.15, up: 0.95 } },
    { id: 'offer', lift: { grow: 1.12, dy: -16 } },
    { id: 'share', lift: { grow: 1.1 } },
    { id: 'busy-hours', lift: { grow: 1.12 } },
    { id: 'staff-week', lift: { grow: 1.17 } },
  ],
  customer: [
    { id: 'home', hold: true },
    { id: 'time', lift: { grow: 1.14, up: 0.4 } },
    { id: 'services', lift: { grow: 1.15, up: 0.95 } },
    { id: 'code', lift: { grow: 1.17, up: 0.35 }, width: 800 },
    { id: 'language', lift: { grow: 1.17 } },
  ],
}

/** Each word whole: "walk-in" never breaks at its hyphen */
const words = (s) => s.split(' ').map((w) => `<b>${w}</b>`).join(' ')
const uri = (file, type = 'image/png') => `data:${type};base64,${readFileSync(file).toString('base64')}`
const logo = uri(resolve(process.cwd(), 'public/brand/logo-on-dark.svg'), 'image/svg+xml')
const font = (n) => uri(resolve(process.cwd(), `node_modules/@fontsource/poppins/files/poppins-latin-${n}-normal.woff2`), 'font/woff2')
const css = `
  @font-face { font-family: Poppins; font-weight: 700; src: url(${font(700)}) }
  * { margin: 0; box-sizing: border-box }
  body { width: ${W}px; height: ${H}px; overflow: hidden; position: relative; background: #0a1f44; color: #fff; font-family: Poppins, 'Noto Sans Devanagari', 'Noto Sans Telugu', Roboto; -webkit-font-smoothing: antialiased }
  .bg { position: absolute; inset: 0; width: 100%; height: 100% }
  h1 { position: absolute; left: 50px; right: 50px; top: 56px; height: 268px; display: grid; place-content: center; text-align: center; font-weight: 700; line-height: 1.16; text-wrap: balance; letter-spacing: -0.01em }
  :lang(hi) h1, :lang(te) h1 { font-weight: 800; line-height: 1.32; letter-spacing: 0 }
  h1 b { font-weight: inherit; white-space: nowrap }
  .phone { position: absolute; background: #0f2752; border-radius: 74px 74px 0 0; box-shadow: 0 0 0 12px #050d20, 0 0 0 15px #5a7bb5, 0 40px 90px 10px rgb(2 8 24 / .65); overflow: hidden }
  .phone img { position: absolute; left: 0; bottom: 0; width: 100%; display: block }
  .lift { position: absolute; overflow: hidden; box-shadow: 0 0 0 4px #6fb2ff, 0 30px 70px 12px rgb(2 8 24 / .75) }
  .lift img { display: block; width: 100% }
`

/** One long band of light behind an app's pictures: each shows its own stretch, so they belong together side by side. */
function band(i, n) {
  const all = n * W
  return `<svg class="bg" viewBox="${i * W} 0 ${W} ${H}" preserveAspectRatio="none">
    <defs>
      <radialGradient id="g"><stop offset="0" stop-color="#2b7be0"/><stop offset=".55" stop-color="#1c63c4" stop-opacity=".75"/><stop offset="1" stop-color="#1c63c4" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${all}" height="${H}" fill="#0d2856"/>
    ${Array.from({ length: Math.ceil(n / 2) + 1 }, (_, k) => `<ellipse cx="${k * 2 * W + W}" cy="${k % 2 ? 1500 : 700}" rx="1050" ry="1150" fill="url(#g)"/>`).join('')}
    ${Array.from({ length: n }, (_, k) => `<circle cx="${k * 2 * W + W}" cy="${k % 2 ? 1500 : 1250}" r="${k % 2 ? 900 : 780}" fill="none" stroke="#6fb2ff" stroke-opacity=".22" stroke-width="70"/>`).join('')}
    <path d="M ${W * 0.55} 1640 C ${W * 0.9} 1180, ${W * 1.15} 560, ${W * 1.75} 410" fill="none" stroke="#f58a07" stroke-width="26" stroke-linecap="round"/>
  </svg>`
}

function picture(lang, app, p, i, n, caption, size) {
  const dir = `${RAW}/${app}/${lang}`
  const { height, lift, coverFrom } = JSON.parse(readFileSync(`${dir}/${p.id}.json`, 'utf8'))
  const w = p.width ?? 866
  const k = w / 360
  const h = Math.round(height * k)
  const top = H - h
  const left = (W - w) / 2
  // The key part, larger around its own middle, kept inside the picture
  const g = p.lift.grow
  const lw = Math.min(lift.width * k * g, W - 48)
  const lh = (lw * lift.height) / lift.width
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi)
  const lx = clamp(left + (lift.x + lift.width / 2) * k - lw / 2 + (p.lift.dx ?? 0), 24, W - 24 - lw)
  const ly = coverFrom ? top + coverFrom * k - 12 : clamp(top + lift.y * k - (lh - lift.height * k) * (p.lift.up ?? 0.5) + (p.lift.dy ?? 0), top, H - 26 - lh)
  return `<!doctype html><html lang="${lang}"><style>${css}</style><body>${band(i, n)}
    <h1 style="font-size:${size}px"><span>${words(caption)}</span></h1>
    <div class="phone" style="left:${left}px;top:${top - 14}px;width:${w}px;height:${h + 14}px"><img src="${uri(`${dir}/${p.id}.png`)}"></div>
    <div class="lift" style="left:${lx}px;top:${ly}px;width:${lw}px;height:${lh}px;border-radius:${(lift.radius * lw) / lift.width}px"><img src="${uri(`${dir}/${p.id}.lift.png`)}"></div>
  </body></html>`
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
const page = await browser.newPage({ viewport: { width: W, height: H } })
const save = async (file) => {
  mkdirSync(dirname(file), { recursive: true })
  // No alpha: Google wants 24-bit PNGs
  await sharp(await page.screenshot()).flatten({ background: '#0a1f44' }).removeAlpha().png({ compressionLevel: 9 }).toFile(file)
}

for (const lang of LANGS) {
  const captions = JSON.parse(readFileSync(`${out}/captions/${lang}.json`, 'utf8'))
  for (const [app, list] of Object.entries(PICTURES)) {
    // Each caption as large as two lines allow, at most 104 px
    await page.setContent(`<html lang="${lang}"><style>${css}</style><body><h1><span>Aa अ అ</span></h1>`)
    const sizes = await page.evaluate(async (texts) => {
      await document.fonts.load('700 100px Poppins')
      await document.fonts.ready
      const h1 = document.querySelector('h1'), span = h1.firstChild
      return texts.map((x) => {
        span.innerHTML = x
        for (let s = 104; ; s -= 2) {
          h1.style.fontSize = `${s}px`
          const r = span.getBoundingClientRect()
          if (r.height < parseFloat(getComputedStyle(h1).lineHeight) * 2.2 && r.height <= 268 && span.scrollWidth <= 980) return s
        }
      })
    }, list.map((p) => words(captions[app][p.id])))
    const dir = `${out}/${app}/${lang}`
    for (const [i, p] of list.entries()) {
      if (p.hold || !existsSync(`${RAW}/${app}/${lang}/${p.id}.png`)) continue
      await page.setContent(picture(lang, app, p, i, list.length, captions[app][p.id], sizes[i]))
      await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((im) => im.decode())]))
      await save(`${dir}/${i + 1}-${p.id}.png`)
    }
    console.log(app, lang, `captions ${sizes.join(' ')} px`)
  }
}

/** The feature graphic: the logo, one line and two real pieces of the app. No phone frame (Google's advice). */
const FEATURE = { partner: ['today', 'staff-week'], customer: ['services', 'time'] }
await page.setViewportSize({ width: 1024, height: 500 })
for (const lang of LANGS) {
  const captions = JSON.parse(readFileSync(`${out}/captions/${lang}.json`, 'utf8'))
  for (const [app, [back, front]] of Object.entries(FEATURE)) {
    const img = (id) => uri(`${RAW}/${app}/${lang}/${id}.lift.png`)
    await page.setContent(`<!doctype html><html lang="${lang}"><style>${css}
      body { width: 1024px; height: 500px; background: #0a1f44 }
      .logo { position: absolute; left: 56px; top: 92px; height: 92px }
      .line { position: absolute; left: 56px; top: 216px; width: 460px; height: 210px; font-weight: 700; line-height: 1.18; text-wrap: balance }
      :lang(hi) .line, :lang(te) .line { font-weight: 800; line-height: 1.34 }
      .line b { font-weight: inherit; white-space: nowrap }
      .card { position: absolute; border-radius: 20px; overflow: hidden; box-shadow: 0 0 0 3px #6fb2ff, 0 18px 40px 6px rgb(2 8 24 / .7) }
      .card img { display: block; width: 100% }
    </style><body>
      <svg class="bg" viewBox="0 0 1024 500"><defs><radialGradient id="g"><stop offset="0" stop-color="#3d9bff"/><stop offset=".5" stop-color="#1c63c4" stop-opacity=".85"/><stop offset="1" stop-color="#1c63c4" stop-opacity="0"/></radialGradient></defs>
        <rect width="1024" height="500" fill="#0f2f66"/><ellipse cx="850" cy="230" rx="560" ry="480" fill="url(#g)"/>
        <circle cx="830" cy="250" r="300" fill="none" stroke="#9fcbff" stroke-opacity=".25" stroke-width="34"/>
        <path d="M 470 520 C 560 400, 630 170, 760 90" fill="none" stroke="#f58a07" stroke-width="12" stroke-linecap="round"/></svg>
      <img class="logo" src="${logo}">
      <div class="line"><span>${words(captions[app].feature)}</span></div>
      <div class="card" style="right:44px;top:34px;width:${app === 'partner' ? 384 : 370}px"><img src="${img(back)}"></div>
      <div class="card" style="right:92px;bottom:32px;width:${app === 'partner' ? 384 : 400}px"><img src="${img(front)}"></div>
    </body></html>`)
    await page.evaluate(async () => {
      await document.fonts.load('700 50px Poppins')
      await Promise.all([document.fonts.ready, ...[...document.images].map((im) => im.decode())])
      const el = document.querySelector('.line'), span = el.firstChild
      for (let s = 60; ; s--) {
        el.style.fontSize = `${s}px`
        if (span.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) * 3.1 && el.scrollWidth <= 462 && el.scrollHeight <= 212) break
      }
    })
    await save(`${out}/${app}/${lang}/feature-1024x500.png`)
  }
}

/** The store icon: the app's own launcher icon artwork, as a full square (Google rounds it) in a 32-bit PNG. */
for (const app of Object.keys(PICTURES)) {
  await sharp(resolve(process.cwd(), 'scripts/brand/icon-square.svg'), { density: 288 }).resize(512, 512).ensureAlpha().png({ compressionLevel: 9 }).toFile(`${out}/${app}/icon-512.png`)
}

/** Contact sheets: the row as Google Play shows it, then the same at a phone's thumbnail size (108 px wide). */
for (const lang of LANGS) {
  for (const [app, list] of Object.entries(PICTURES)) {
    const src = (f) => uri(`${out}/${app}/${lang}/${f}`)
    const shots = list.flatMap((p, i) => (existsSync(`${out}/${app}/${lang}/${i + 1}-${p.id}.png`) ? [`${i + 1}-${p.id}.png`] : []))
    const width = Math.max(shots.length * 396 + 60, 1700)
    await page.setViewportSize({ width, height: 400 })
    await page.setContent(`<style>body{margin:0;background:#1f2430;color:#dfe6f5;font:22px Roboto;padding:30px;width:${width}px;box-sizing:border-box}.r{display:flex;gap:20px;align-items:flex-start;margin-bottom:28px}img{display:block;border-radius:12px}</style>
      <div class="r"><img src="${uri(`${out}/${app}/icon-512.png`)}" width="180" style="border-radius:40px"><img src="${src('feature-1024x500.png')}" width="717"><div>${app === 'partner' ? 'Clozest Partner' : 'Clozest'} · ${lang}${list.some((p) => p.hold) ? '<br>Picture 1 (Home) is on hold' : ''}</div></div>
      <div class="r">${shots.map((f) => `<img src="${src(f)}" width="376">`).join('')}</div>
      <div class="r">${shots.map((f) => `<img src="${src(f)}" width="108" style="border-radius:6px">`).join('')}</div>`)
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((im) => im.decode())]))
    await sharp(await page.screenshot({ fullPage: true })).removeAlpha().png().toFile(`${out}/contact-${app}-${lang}.png`)
  }
}
await browser.close()
