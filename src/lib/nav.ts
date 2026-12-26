import type { NavigateFunction } from 'react-router'

/** How many app screens are behind this one in the tab's history (react-router keeps the index). */
export function screensBehind(): number {
  const idx = (window.history.state as { idx?: number } | null)?.idx
  return typeof idx === 'number' ? idx : 0
}

/**
 * Back to the screen that opened this one (so the phone's Back doesn't loop through the screens again), or, opened
 * straight from a link, on to `fallback` in its place.
 */
export function goBack(navigate: NavigateFunction, fallback: string, steps = 1): void {
  if (screensBehind() >= steps) void navigate(-steps)
  else void navigate(fallback, { replace: true })
}

/** The path of each screen in the tab's history, as far as this visit knows it. */
const trail: string[] = []
export function noteScreen(path: string): void {
  trail[screensBehind()] = path
}

/**
 * Done here, on to `to` (Check and send, after a "Change" there): back to it when it is the very screen before, so that Back doesn't
 * meet it twice; else in this one's place.
 */
export function backTo(navigate: NavigateFunction, to: string): void {
  if (screensBehind() > 0 && trail[screensBehind() - 1] === to) void navigate(-1)
  else void navigate(to, { replace: true })
}
