import { useEffect, useState } from 'react'
import { messageOf } from '../../api/errors'
import { useOfferResult } from '../../api/pro'
import { useT } from '../../i18n'
import { usePlanFeatures } from '../subscription/features'

/**
 * Whether the element has come near the screen (once true, it stays). Without IntersectionObserver (old browsers,
 * tests): at once. So a list of 100 ended offers asks only for the ones scrolled to.
 */
export function useSeen<T extends Element>(): [(el: T | null) => void, boolean] {
  // A callback ref: the element can come later than the first render (the plan is read first)
  const [el, setEl] = useState<T | null>(null)
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (seen || !el) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setSeen(true)
    }, { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [seen, el])
  return [setEl, seen]
}

/**
 * "Did my offer work?" (O01, O02): on an ended offer, one line: the visits in its hours, and the usual for the same
 * days and hours in the same number of days just before it. When the salon wasn't on Clozest for all of those days
 * (`usual` null), only the count, never a made-up comparison. Pro, owner and helpers (`sees('OFFER_RESULT')`); a
 * lower plan shows nothing. A failed read says so in one line with Try again; the offer card is otherwise unchanged.
 */
export function OfferResultLine({ offerId }: { offerId: string }) {
  const t = useT()
  const features = usePlanFeatures()
  const shown = features.sees('OFFER_RESULT')
  const [ref, seen] = useSeen<HTMLDivElement>()
  const q = useOfferResult(offerId, shown && seen)
  if (!shown) return null
  return (
    <div ref={ref} className="flex min-h-5 flex-col gap-1">
      {q.data ? (
        q.data.usual != null ? (
          <>
            <p className="text-sm font-medium">{t('offers.resultCount', { count: q.data.visits, usual: q.data.usual })}</p>
            <p className="text-sm text-muted">{t('offers.resultWhat')}</p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium">{t('offers.resultOnly', { count: q.data.visits })}</p>
            <p className="text-sm text-muted">{t('offers.resultTooNew')}</p>
          </>
        )
      ) : q.isError ? (
        <p className="text-sm text-muted">
          {messageOf(q.error)}{' '}
          <button type="button" className="inline-flex min-h-12 items-center font-medium text-link underline" onClick={() => void q.refetch()}>
            {t('common.retry')}
          </button>
        </p>
      ) : null}
    </div>
  )
}
