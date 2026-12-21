/**
 * The phone's own checks of a photo just taken (sign-up 4.07–4.09): too dark, or shaky. They run at once, without
 * internet, on a small copy of the picture. They can be wrong, so the owner can always "Use it anyway"; a person at
 * Clozest looks at every photo in the end.
 */

/** The side the picture is shrunk to before checking: enough to see a board's letters, quick on a cheap phone. */
export const CHECK_SIDE = 256
/** Below this average brightness (0–255) the picture is too dark to see the salon or a face. */
export const DARK_BELOW = 55
/** Below this sharpness (the spread of the Laplacian) the picture is shaky or out of focus. */
export const SHAKY_BELOW = 35

export type PhotoVerdict = 'dark' | 'shaky' | 'good'

/** Grey values (0–255) of RGBA pixels, by the eye's weights. */
export function greys(rgba: ArrayLike<number>): Float32Array {
  const out = new Float32Array(rgba.length / 4)
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
  return out
}

export function brightness(grey: Float32Array): number {
  let sum = 0
  for (const g of grey) sum += g
  return grey.length ? sum / grey.length : 0
}

/** How sharp the picture is: the variance of the 4-neighbour Laplacian (edges in a sharp picture make it large). */
export function sharpness(grey: Float32Array, width: number, height: number): number {
  let n = 0
  let sum = 0
  let squares = 0
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const l = grey[i - width] + grey[i + width] + grey[i - 1] + grey[i + 1] - 4 * grey[i]
      sum += l
      squares += l * l
      n++
    }
  }
  if (!n) return 0
  const mean = sum / n
  return squares / n - mean * mean
}

/** Dark first (a dark picture also looks soft, and light is the fix), then shaky. */
export function judge(rgba: ArrayLike<number>, width: number, height: number): PhotoVerdict {
  const grey = greys(rgba)
  if (brightness(grey) < DARK_BELOW) return 'dark'
  if (sharpness(grey, width, height) < SHAKY_BELOW) return 'shaky'
  return 'good'
}

/** Checks a picture drawn on a canvas (or a frame of the camera); 'good' when the phone can't read its pixels. */
export function judgeImage(source: CanvasImageSource, width: number, height: number): PhotoVerdict {
  const scale = Math.min(1, CHECK_SIDE / Math.max(width, height))
  const w = Math.max(3, Math.round(width * scale))
  const h = Math.max(3, Math.round(height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return 'good'
  try {
    ctx.drawImage(source, 0, 0, w, h)
    return judge(ctx.getImageData(0, 0, w, h).data, w, h)
  } catch {
    return 'good'
  }
}
