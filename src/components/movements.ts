import type { Progress } from './motion/ButtonFace'
import type { StepBack } from './motion/stepBack'

/** This app's numbers for the shared movements (components/motion), calmer than the customer app's: owners work in it all day. A part
 * without one of these stays as it was; no kirana screen has any. */

/** The screen behind a panel. On a screen that a kirana's people see too: useStepBack. */
export const STEP_BACK: StepBack = { scale: 0.96, radius: 16, inMs: 200, outMs: 150, enter: 'rise', dim: 0.7 }
/** Over a large photo: it only gets dark. */
export const DIM_ONLY: StepBack = { ...STEP_BACK, scale: 1 }

/** Grey shapes that cross into the content; data that comes this soon is simply there. */
export const SHAPES = { ms: 200, instantWithin: 150 }

export const MARKER = { ms: 250, stretch: false, width: 28 }
export const ROLL_MS = 250
export const HOLD = { ms: 1000, slop: 16 }

/** A save that stays on its screen: the loader, then "Saved." (useSavedTick). */
export const SAVE: Progress = { wordsBackAfter: 1000, tickMs: 1500, lockMs: 600 }

/** An "Our work" photo: to its large place, back to its tile, and away when it can't go back. */
export const PHOTO = { ms: 220, backMs: 180, awayMs: 100 }
