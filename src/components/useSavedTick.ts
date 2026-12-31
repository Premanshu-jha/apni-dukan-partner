import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import type { Progress } from './motion/ButtonFace'
import { SAVE } from './movements'

/**
 * A save that stays on its screen: its button becomes a loader, then "Saved." where the thumb is, then itself again. The banner still
 * says it for a screen reader, and nobody waits for the tick.
 *
 *   const saved = useSavedTick(form, changed)
 *   saved.over()              // a save starts
 *   saved.show(form)          // the server said yes to this form
 *   <Button progress={saved.progress} …>   // stays while `saved.done`, also where it is otherwise only there for a change
 *
 * @param form    what is typed and chosen now, as one text
 * @param changed it differs from what is saved: any change by the person ends the tick at once, and Save is there again (what the
 *                server tidied up in it isn't one)
 * @param goes    the button is only there for a change, and goes with the tick: no tap on it counts until then
 */
export function useSavedTick(form: string, changed: boolean, goes = false): { done: boolean; progress: Progress; show: (saved: string) => void; over: () => void } {
  const t = useT()
  const [saved, setSaved] = useState<string | null>(null)
  if (saved !== null && saved !== form && changed) setSaved(null)
  const done = saved !== null
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setSaved(null), SAVE.tickMs)
    return () => clearTimeout(timer)
  }, [done])
  return { done, progress: { ...SAVE, ...(goes && { lockMs: SAVE.tickMs }), savedWord: t('setup.saved'), done }, show: setSaved, over: () => setSaved(null) }
}

/** One save at a time, from the tap itself: a second tap can come before the first is drawn as busy. Answers false for that one. */
export function useOneAtATime(): { start: () => boolean; end: () => void } {
  const going = useRef(false)
  const [lock] = useState(() => ({
    start: () => !going.current && (going.current = true),
    end: () => void (going.current = false),
  }))
  return lock
}
