import type { ReactNode, Ref } from 'react'
import { Banner } from './ui'

/**
 * "Saved." in green, in the place of its button. `quiet`: while the button itself says it (useSavedTick), or stands there for the next
 * change, it is here for a screen reader only: seen once, said once. As tall as a button, so nothing under them moves when they change.
 */
export function SavedLine({ quiet, ref, children }: { quiet: boolean; ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={ref} tabIndex={-1} data-saved-line className={quiet ? 'sr-only' : 'grid min-h-12 rounded-xl outline-none'}>
      <Banner tone="good">{children}</Banner>
    </div>
  )
}
