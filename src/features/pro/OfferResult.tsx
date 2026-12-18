import { messageOf } from '../../api/errors'
import { useOffers } from '../../api/offers'
import { OFFER_RESULTS_MAX, useOfferResults } from '../../api/pro'
import { useT } from '../../i18n'
import { usePlanFeatures } from '../subscription/features'

/**
 * The batch an ended offer's result is read in: the ended offers of the list as shown, 30 ids a batch (api.md §5,
 * GET /salon/offers/results). Every card of a batch asks with the same ids, so the list of up to 100 offers makes at
 * most 4 reads, whichever card asks first.
 */
export function batchOf(endedIds: string[], offerId: string): string[] {
  const at = endedIds.indexOf(offerId)
  if (at < 0) return []
  const from = Math.floor(at / OFFER_RESULTS_MAX) * OFFER_RESULTS_MAX
  return endedIds.slice(from, from + OFFER_RESULTS_MAX)
}

/**
 * "Did my offer work?" (O01, O02): on an ended offer, one line: the visits in its hours, and the usual for the same
 * days and hours in the same number of days just before it. When the salon wasn't on Clozest for all of those days
 * (`usual` null), only the count, never a made-up comparison. Pro, owner and helpers (`sees('OFFER_RESULT')`); a
 * lower plan shows nothing. An offer the backend leaves out (still running for it) shows nothing. A failed read says so
 * in one line with Try again; the offer card is otherwise unchanged.
 */
export function OfferResultLine({ offerId }: { offerId: string }) {
  const t = useT()
  const features = usePlanFeatures()
  const shown = features.sees('OFFER_RESULT')
  // The list the card is in (the same cache: no extra read)
  const offers = useOffers()
  const ended = (offers.data ?? []).filter((o) => o.state === 'ENDED').map((o) => o.offer.id)
  const q = useOfferResults(batchOf(ended, offerId), shown)
  if (!shown) return null
  const r = q.data?.results.find((x) => x.offerId === offerId)
  if (q.isError) {
    return (
      <p className="text-sm text-muted">
        {messageOf(q.error)}{' '}
        <button type="button" className="inline-flex min-h-12 items-center font-medium text-link underline" onClick={() => void q.refetch()}>
          {t('common.retry')}
        </button>
      </p>
    )
  }
  if (!r) return null
  return r.usual != null ? (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">{t('offers.resultCount', { count: r.visits, usual: r.usual })}</p>
      <p className="text-sm text-muted">{t('offers.resultWhat')}</p>
    </div>
  ) : (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">{t('offers.resultOnly', { count: r.visits })}</p>
      <p className="text-sm text-muted">{t('offers.resultTooNew')}</p>
    </div>
  )
}
