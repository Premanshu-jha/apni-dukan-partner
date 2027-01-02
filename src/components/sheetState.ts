import { createContext } from 'react'

/** What a sheet tells its Help: whether a field was changed since it opened, and whether something is on its way. */
export interface SheetState {
  typed: () => boolean
  busy: () => boolean
}
export const SheetContext = createContext<SheetState | null>(null)

/** True in a screen kept out of sight while the privacy policy is asked (app/App.tsx): its sheet, drawn outside it, goes with it. */
export const OutOfSight = createContext(false)
