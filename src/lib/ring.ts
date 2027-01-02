/**
 * A message that can't wait, arriving while the Play Store app is open: Android shows and plays nothing then, and the salon's phone often
 * stands open on the counter. So the app rings itself, and where its card on Today isn't in sight a bar says what it is (app/RingBar.tsx). On the website the
 * browser's own notification does both.
 * Only while somebody is signed in: it names a customer, and a shared phone may stand at the sign-in screen.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { useSession } from '../store/session'
import { isApp } from './platform'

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
  stopBuzz()
  if (playing && playing.state !== 'closed') void playing.close()
  playing = null
  endsAt = 0
}

let playing: AudioContext | null = null

/** The tones below take 1.8 s and the buzz 1.2 s; the rest is for a slow phone's late start. */
const SOUNDS_MS = 2_000
/** When the last ring has ended (performance.now(): a changed phone clock doesn't matter). */
let endsAt = 0
/** Whether a ring still sounds or buzzes: a new vibration would cut it off, so lib/tick.ts waits. The bar stays longer. */
export const ringSounds = (): boolean => performance.now() < endsAt

/** The app's own plugin (android/.../RingPlugin.java, native level 7): the same buzz, always. */
const Native = registerPlugin<{ ring(): Promise<void>; stop(): Promise<void> }>('Ring')
const nativeBuzz = () => isApp() && Capacitor.isPluginAvailable('Ring')

function webBuzz(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* none here */
  }
}

/**
 * By Android itself where the app has the plugin: a web page's own vibration may be ignored until somebody has touched the screen, and
 * the salon's phone stands on the counter. Without it, or when Android refuses: the web page's way.
 */
function buzz(): void {
  const mine = endsAt
  // (not once this ring was silenced, or another one has begun)
  const asWeb = () => mine === endsAt && webBuzz([300, 150, 300, 150, 300])
  try {
    if (!nativeBuzz()) return void asWeb()
    void Native.ring().catch(asWeb)
  } catch {
    asWeb()
  }
}

function stopBuzz(): void {
  webBuzz(0)
  try {
    if (nativeBuzz()) void Native.stop().catch(() => {})
  } catch {
    /* nothing buzzes */
  }
}

/** Three times two tones, and a buzz. A phone that allows neither stays quiet: the bar and the card are there. */
function sound(): void {
  endsAt = performance.now() + SOUNDS_MS
  buzz()
  try {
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
