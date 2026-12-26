/**
 * The salon's poster: the same picture shown on screen, saved or downloaded as a PNG, and printed. Navy on white, with the
 * logo on a navy band at the top of a rounded frame: a black-and-white printer or a photocopy makes the navy near-black, and
 * the band is the only large dark area (9% of the sheet). The code is as large as the sheet allows, so it can be scanned from
 * the waiting chairs (on A5 about 79 mm wide). 1748 × 2480 pixels: A5 at 300 dpi, A4 at about 210 dpi, both the same shape
 * (1 : √2), so it fills either sheet without cropping.
 */

export const POSTER_WIDTH = 1748
export const POSTER_HEIGHT = 2480

/** The poster's words, in the language chosen in the app. */
export interface PosterTexts {
  salon: string
  /** The area or branch, under the name, so two branches' posters can't be mixed up */
  area: string
  scan: string
  /** Under "Not for payment": where to book; null while the customer app can't be had yet (lib/business.ts) */
  book: string | null
  pay: string
  /** The link written out under everything, for someone whose camera can't read the code */
  link: string
}

/** How wide a text is at a font size (the canvas's measureText in the app; a fake in tests). */
export type Measure = (text: string, size: number) => number

/** The characters as a reader sees them: an Indian script's letter with its vowel sign is never cut in two. */
function graphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment)
  }
  return Array.from(text)
}

/** Greedy word wrap; a single word wider than the line is broken between characters. */
function wrap(text: string, size: number, maxWidth: number, measure: Measure): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.trim().split(/\s+/)) {
    const tried = line ? `${line} ${word}` : word
    if (measure(tried, size) <= maxWidth) {
      line = tried
      continue
    }
    if (line) lines.push(line)
    line = ''
    if (measure(word, size) <= maxWidth) {
      line = word
      continue
    }
    for (const ch of graphemes(word)) {
      if (line && measure(line + ch, size) > maxWidth) {
        lines.push(line)
        line = ch
      } else line += ch
    }
  }
  if (line) lines.push(line)
  return lines
}

/**
 * The biggest of {@code sizes} (largest first) at which the text fits in {@code maxLines} lines of {@code maxWidth};
 * at the smallest it still doesn't, the last line ends in "…" (a very long name stays on the poster, shortened).
 */
export function fitLines(text: string, maxWidth: number, sizes: number[], maxLines: number, measure: Measure): { size: number; lines: string[] } {
  for (const size of sizes) {
    const lines = wrap(text, size, maxWidth, measure)
    if (lines.length <= maxLines) return { size, lines }
  }
  const size = sizes[sizes.length - 1]
  const lines = wrap(text, size, maxWidth, measure).slice(0, maxLines)
  let last = lines[maxLines - 1]
  while (last && measure(`${last}…`, size) > maxWidth) last = graphemes(last).slice(0, -1).join('')
  lines[maxLines - 1] = `${last.trimEnd()}…`
  return { size, lines }
}

/** Lines of about the same length ("Scan to see our / prices and free times", never one word alone below): the narrowest width that still needs no more lines. */
function balanced(text: string, size: number, maxWidth: number, measure: Measure): string[] {
  const best = wrap(text, size, maxWidth, measure)
  if (best.length < 2) return best
  let lines = best
  for (let width = maxWidth - 20; width > maxWidth / 2; width -= 20) {
    const tried = wrap(text, size, width, measure)
    if (tried.length > best.length || tried.some((l) => measure(l, size) > width)) break
    lines = tried
  }
  return lines
}

const FONT = "Poppins, system-ui, 'Noto Sans', sans-serif"
const font = (weight: number, size: number) => `${weight} ${size}px ${FONT}`
const INK = '#0a1f44'
const PAPER = '#ffffff'

/** The quiet zone around the code, in modules: the 4 the QR standard asks for, so any phone camera finds it. */
export const QUIET_MODULES = 4

/** The frame: 10 px, corners 72, 60 px from the paper's edge; the logo's band is its top. */
const FRAME = { x: 60, y: 60, line: 10, radius: 72 }
const BAND = 232
/**
 * The poster's logo, 140 px high on the band: the same logo in all white, in its own file (public/brand/poster-logo.svg,
 * 5566 × 1434), because a black-and-white printer or a photocopier loses its blue and orange on the navy. Only the poster uses
 * it: everywhere else the logo keeps its colours.
 */
export const POSTER_LOGO = '/brand/poster-logo.svg'
const LOGO = { src: POSTER_LOGO, height: 140, ratio: 5566 / 1434 }
/** Where the link line's baseline sits: near the bottom of the frame, the same on every poster. */
export const LINK_BASELINE = POSTER_HEIGHT - 124
/** The room kept between "Book in the Clozest app" and the link line under it. */
const GAP_ABOVE_LINK = 16

/** One block of centred lines: its font size, its lines and each line's baseline. */
export interface PosterLines {
  size: number
  lines: string[]
  baselines: number[]
}

/** Where everything goes on the poster, worked out before anything is drawn (layoutPoster). */
export interface PosterLayout {
  name: PosterLines
  area: PosterLines
  scan: PosterLines
  qr: { x: number; y: number; cell: number; side: number }
  pay: PosterLines
  book: PosterLines | null
  link: PosterLines
  /** The pill behind "Not for payment" */
  pill: { y: number; height: number }
  /** The lowest point "Book in the Clozest app" can reach, and the highest the link line can (Indian scripts' marks too) */
  bottomOfPay: number
  topOfLink: number
}

/**
 * From roomy to tight: the first that ends above the link line, with the name and the scan line whole, is used: a line cut with
 * "…" is never printed while a smaller size can hold it. A long salon name (two lines) or a long scan
 * line (Tamil, Telugu, Kannada) takes height; the letters give it back first, then the code, never below 900 px with its
 * margin (59 mm of code on A5: today's best).
 */
const LEVELS = [
  { name: [148, 132, 118], scan: [88], qr: 1180 },
  { name: [118, 104, 92], scan: [88, 76, 66], qr: 1100 },
  { name: [104, 92, 80], scan: [76, 66], qr: 1000 },
  { name: [92, 80, 70], scan: [66, 58, 50], qr: 900 },
] as const

/** A line that had to be shortened (fitLines). */
const isCut = (block: PosterLines) => block.lines[block.lines.length - 1].endsWith('…')

/** A letter's reach above its baseline and below it, as a share of the font size (generous for Indian scripts). */
const ASCENT = 1.0
const DESCENT = 0.4

/**
 * Lays the poster out for this text and a code of {@code modules} × {@code modules}: the salon's name (up to two
 * lines), its area, "Scan to see our prices and free times" (up to two), the code, "Not for payment", where to book, and
 * the link written out at the bottom. The heights are added up first; what is left over is shared between the parts, so
 * a short name doesn't leave a hole at the bottom.
 */
export function layoutPoster(texts: PosterTexts, modules: number, measure: Measure): PosterLayout {
  const W = POSTER_WIDTH
  const inner = W - 2 * 130
  const link: PosterLines = { ...fitLines(texts.link, inner, [54, 48, 42, 36, 30], 1, measure), baselines: [LINK_BASELINE] }
  const topOfLink = LINK_BASELINE - Math.round(link.size * 0.85)
  let layout: PosterLayout | null = null
  for (const level of LEVELS) {
    // First with no spare room, then with what is left shared out over the four gaps
    for (const spare of [0, 1]) {
      const extra: number = spare && layout ? Math.min(36, Math.floor((topOfLink - GAP_ABOVE_LINK - layout.bottomOfPay - 4) / 4)) : 0
      let y = FRAME.y + BAND + 26 + extra
      const block = (text: string, sizes: readonly number[], lines: number, gap: number, width = inner): PosterLines => {
        const fit = fitLines(text, width, [...sizes], lines, measure)
        if (fit.lines.length > 1 && !fit.lines[fit.lines.length - 1].endsWith('…')) fit.lines = balanced(text, fit.size, width, measure)
        const baselines = fit.lines.map((_, i) => y + gap + Math.round(fit.size * (ASCENT + i * 1.22)))
        y = baselines[baselines.length - 1] + Math.round(fit.size * 0.28)
        return { ...fit, baselines }
      }
      const name = block(texts.salon, level.name, 2, 0)
      const area = block(texts.area, [68, 60, 52, 44], 1, 14)
      const scan = block(texts.scan, level.scan, 2, 26 + extra, inner - 240)
      // The code: whole pixels per module (sharp in print), its white margin inside it
      const cell = Math.round(level.qr / (modules + 2 * QUIET_MODULES))
      const side = cell * (modules + 2 * QUIET_MODULES)
      // Its white margin may lie under the line above and over the pill below: that air is part of the 4 modules
      const qr = { x: Math.round((W - side) / 2), y: y - cell + Math.round(extra / 2), cell, side }
      y = qr.y + side - cell + Math.round(extra / 2)
      const pill = { y, height: 0 }
      const pay = block(texts.pay, [72, 64, 56], 1, 14)
      pill.height = Math.round(pay.size * 1.25) + 48
      y = pill.y + pill.height
      const book = texts.book ? block(texts.book, [64, 58, 52, 46, 40], 1, 14 + extra) : null
      const bottomOfPay = book ? book.baselines[0] + Math.ceil(book.size * DESCENT) : y
      layout = { name, area, scan, qr, pay, pill, book, link, bottomOfPay, topOfLink }
      if (!spare && (isCut(name) || isCut(scan) || bottomOfPay + GAP_ABOVE_LINK > topOfLink)) break
    }
    if (!isCut(layout!.name) && !isCut(layout!.scan) && layout!.bottomOfPay + GAP_ABOVE_LINK <= topOfLink) break
  }
  return layout!
}

/** The logo as a picture, or null (offline before it was ever loaded): the band then says "Clozest" in words. */
function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => resolve(null)
    i.src = LOGO.src
  })
}

/**
 * Draws the poster onto the canvas (resized to the poster's size). The QR is the link with error correction Q (a
 * quarter of it can be dirty, folded or taped over and it still scans), drawn in whole pixels per module (sharp edges
 * at any print size), with a 4-module white margin. Where each part goes: layoutPoster.
 */
export async function drawPoster(canvas: HTMLCanvasElement, link: string, texts: PosterTexts): Promise<void> {
  const qrcode = await import('qrcode')
  const qr = qrcode.create(link, { errorCorrectionLevel: 'Q' })
  // Latin names in the app's own Poppins; the font must be in before drawing (a canvas doesn't wait for it)
  try {
    await Promise.all([document.fonts?.load(font(700, 100)), document.fonts?.load(font(600, 100))])
  } catch {
    // The phone's own font then: still readable
  }
  const logo = await loadLogo()
  canvas.width = POSTER_WIDTH
  canvas.height = POSTER_HEIGHT
  const g = canvas.getContext('2d')
  if (!g) throw new Error('No canvas')
  const W = POSTER_WIDTH
  // Measured at the bold weight for every line: a semi-bold line is never wider
  const measure: Measure = (text, size) => {
    g.font = font(700, size)
    return g.measureText(text).width
  }
  const n = qr.modules.size
  const at = layoutPoster(texts, n, measure)
  const write = (block: PosterLines, weight: number, colour = INK) => {
    g.font = font(weight, block.size)
    g.fillStyle = colour
    block.lines.forEach((line, i) => g.fillText(line, W / 2, block.baselines[i]))
  }

  g.fillStyle = PAPER
  g.fillRect(0, 0, W, POSTER_HEIGHT)
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'

  // The frame (the cutting line, and what makes it look like a sign) and, inside its rounded top, the logo's band
  const half = FRAME.line / 2
  g.save()
  g.beginPath()
  g.roundRect(FRAME.x + half, FRAME.y + half, W - 2 * FRAME.x - FRAME.line, POSTER_HEIGHT - 2 * FRAME.y - FRAME.line, FRAME.radius)
  g.clip()
  g.fillStyle = INK
  g.fillRect(FRAME.x, FRAME.y, W - 2 * FRAME.x, BAND)
  g.restore()
  g.beginPath()
  g.roundRect(FRAME.x + half, FRAME.y + half, W - 2 * FRAME.x - FRAME.line, POSTER_HEIGHT - 2 * FRAME.y - FRAME.line, FRAME.radius)
  g.strokeStyle = INK
  g.lineWidth = FRAME.line
  g.stroke()
  const wide = LOGO.height * LOGO.ratio
  if (logo) g.drawImage(logo, (W - wide) / 2, FRAME.y + (BAND - LOGO.height) / 2, wide, LOGO.height)
  else write({ size: 110, lines: ['Clozest'], baselines: [FRAME.y + BAND / 2 + 38] }, 700, PAPER)

  write(at.name, 700)
  write(at.area, 600)
  write(at.scan, 700)

  // The code, on the white that is there already (its margin holds nothing)
  g.fillStyle = INK
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) g.fillRect(at.qr.x + (c + QUIET_MODULES) * at.qr.cell, at.qr.y + (r + QUIET_MODULES) * at.qr.cell, at.qr.cell, at.qr.cell)
    }
  }

  // "Not for payment", white in a navy pill, so nobody opens a payment app for it
  g.font = font(700, at.pay.size)
  const pill = g.measureText(at.pay.lines[0]).width + 140
  g.beginPath()
  g.roundRect((W - pill) / 2, at.pill.y, pill, at.pill.height, at.pill.height / 2)
  g.fill()
  g.fillStyle = PAPER
  // Centred by the words' real ink: Telugu and Hindi letters reach higher and lower than Latin ones
  const ink = g.measureText(at.pay.lines[0])
  g.fillText(at.pay.lines[0], W / 2, at.pill.y + at.pill.height / 2 + (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2)

  if (at.book) write(at.book, 600)
  // The link in words, last, for typing it in
  write(at.link, 600)
}

/** The drawn poster as a PNG file. */
export function posterBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No picture'))), 'image/png'))
}
