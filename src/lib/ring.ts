/**
 * A message that can't wait, arriving while the Play Store app is open: Android shows and plays nothing then, and the salon's phone often
 * stands open on the counter. So the app rings itself, and where its card on Today isn't in sight a bar says what it is (app/RingBar.tsx). On the website the
 * browser's own notification does both.
 * Only while somebody is signed in: it names a customer, and a shared phone may stand at the sign-in screen.
 */
import { useSession } from '../store/session'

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
  if (useSession.getState().user === null) return
  now = r
  tell()
  sound()
}
export function stopRinging(): void {
  if (!now) return
  now = null
  tell()
}

/** Signed out: the bar goes, and what still sounds stops too. */
export function silence(): void {
  stopRinging()
  try {
    navigator.vibrate?.(0)
  } catch {
    /* none here */
  }
  if (playing && playing.state !== 'closed') void playing.close()
  playing = null
}

let playing: AudioContext | null = null
/** Three times two tones, and a buzz. A phone that allows neither stays quiet: the bar and the card are there. */
function sound(): void {
  try {
    navigator.vibrate?.([300, 150, 300, 150, 300])
    const audio = new AudioContext()
    playing = audio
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
      if (i === 5) tone.onended = () => audio.state !== 'closed' && void audio.close()
    }
  } catch {
    /* no sound here */
  }
}
