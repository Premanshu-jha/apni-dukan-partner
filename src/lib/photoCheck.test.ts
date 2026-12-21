import { describe, expect, it } from 'vitest'
import { brightness, DARK_BELOW, greys, judge, sharpness, SHAKY_BELOW } from './photoCheck'

/** A width x height RGBA picture whose grey at (x, y) is f(x, y). */
function picture(width: number, height: number, f: (x: number, y: number) => number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      px[i] = px[i + 1] = px[i + 2] = f(x, y)
      px[i + 3] = 255
    }
  }
  return px
}

/** A bright board with sharp letters: black and white stripes 2 pixels wide. */
const sharpBoard = (w: number, h: number) => picture(w, h, (x) => (Math.floor(x / 2) % 2 ? 230 : 40))
/** The same board, shaken: a smooth slope with no edges. */
const shakenBoard = (w: number, h: number) => picture(w, h, (x) => 120 + Math.round(20 * Math.sin(x / 12)))

describe('the phone checks a photo just taken', () => {
  it('a bright, sharp picture is good', () => {
    expect(judge(sharpBoard(64, 48), 64, 48)).toBe('good')
  })

  it('a dark one says so, even when sharp (light is the fix)', () => {
    const dark = picture(64, 48, (x) => (Math.floor(x / 2) % 2 ? 60 : 10))
    expect(brightness(greys(dark))).toBeLessThan(DARK_BELOW)
    expect(judge(dark, 64, 48)).toBe('dark')
  })

  it('a bright picture with no edges is shaky', () => {
    const soft = shakenBoard(64, 48)
    expect(sharpness(greys(soft), 64, 48)).toBeLessThan(SHAKY_BELOW)
    expect(judge(soft, 64, 48)).toBe('shaky')
  })

  it('a plain wall in good light is not taken for shaky only because it is plain: the line is low', () => {
    // A real photo has some texture; a few noisy pixels are enough to pass
    const wall = picture(64, 48, (x, y) => 180 + ((x * 7 + y * 13) % 5 === 0 ? 40 : 0))
    expect(judge(wall, 64, 48)).toBe('good')
  })

  it('a tiny picture never throws', () => {
    expect(sharpness(greys(picture(2, 2, () => 100)), 2, 2)).toBe(0)
    expect(brightness(new Float32Array())).toBe(0)
  })
})
