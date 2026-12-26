/**
 * A message that can't wait, arriving while the Play Store app is open: Android shows and plays nothing then, and the salon's phone often
 * stands open on the counter. So the app rings itself, and off Today a bar says what it is (app/RingBar.tsx). On the website the
 * browser's own notification does both.
 */
export interface Ringing {
  title: string
  /** The screen it opens */
  path: string
}

let now: Ringing | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())

export const ringingNow = (): Ringing | null => now
export function onRinging(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
export function ring(r: Ringing): void {
  now = r
  tell()
  sound()
}
export function stopRinging(): void {
  if (!now) return
  now = null
  tell()
}

/** Three times two tones, and a buzz. A phone that allows neither stays quiet: the bar and the card are there. */
function sound(): void {
  try {
    navigator.vibrate?.([300, 150, 300, 150, 300])
    const audio = new AudioContext()
    const from = audio.currentTime
    for (let i = 0; i < 6; i++) {
      const tone = audio.createOscillator()
      const volume = audio.createGain()
      const at = from + Math.floor(i / 2) * 0.7 + (i % 2) * 0.2
      tone.frequency.value = i % 2 ? 1175 : 880
      volume.gain.setValueAtTime(0.0001, at)
      volume.gain.exponentialRampToValueAtTime(0.5, at + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.19)
      tone.connect(volume).connect(audio.destination)
      tone.start(at)
      tone.stop(at + 0.2)
      if (i === 5) tone.onended = () => void audio.close()
    }
  } catch {
    /* no sound here */
  }
}
