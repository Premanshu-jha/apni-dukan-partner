import { Capacitor, registerPlugin } from '@capacitor/core'
import { isApp } from './platform'
import { ringSounds } from './ring'

/** The app's own plugin (android/.../TickPlugin.java, native level 7): Android's touch feedback. */
const Native = registerPlugin<{ tick(): Promise<void> }>('Tick')

/**
 * One light tick under the finger, in the Play Store app. The phone's own touch vibration setting decides whether it is
 * felt. Nothing on the website, in an app without the plugin, or with "Remove animations" on (read at every tick, so a
 * changed setting counts at once), nor while the app rings for a customer who can't find the salon (a new vibration would
 * cut that one off). Never fails and is never waited for: the screen must say the same without it.
 */
export function tick(): void {
  try {
    if (!isApp() || !Capacitor.isPluginAvailable('Tick')) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    if (ringSounds()) return
    void Native.tick().catch(() => {})
  } catch {
    /* no tick here */
  }
}
