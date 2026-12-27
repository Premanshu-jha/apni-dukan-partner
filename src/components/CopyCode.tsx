import { useState } from 'react'
import { useT } from '../i18n'

/**
 * A small "Copy" next to a code (the shop code, to quote to support) or any short text, saying "Copied" for a moment.
 * label: what a screen reader says it copies (default: the code). big: an outlined button with a full tap target, for
 * a card whose main action is copying. end: at the right edge of its row.
 */
export function CopyCode({ code, label, big = false, end = false }: { code: string; label?: string; big?: boolean; end?: boolean }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard (an old browser, or not allowed): the code is right there to read
    }
  }
  return (
    <button
      type="button"
      className={big ? 'min-h-12 min-w-20 shrink-0 whitespace-nowrap rounded-lg border border-line px-3 font-semibold text-link' : end ? 'inline-flex min-h-12 min-w-12 shrink-0 items-center justify-end text-base font-medium text-link' : '-my-3 inline-flex min-h-12 min-w-12 items-center justify-center text-link underline'}
      aria-label={label ?? t('ui.copyCodeAria', { code })} onClick={() => void copy()}>
      <span aria-live="polite">{copied ? t('ui.copyCopied') : t('ui.copyCopy')}</span>
    </button>
  )
}
