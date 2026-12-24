import { useT } from '../../i18n'
import { rupees } from '../../lib/money'
import type { totalPaise } from './status'

/**
 * The price of an appointment ("₹240 · offer price"), so whoever takes the money charges it. A full price is crossed
 * out only for a loyalty reward.
 */
export function PriceLine({ total, className = '' }: { total: ReturnType<typeof totalPaise>; className?: string }) {
  const t = useT()
  return (
    <span className={className}>
      {total.listPaise != null && (
        <>
          <s className="text-muted">
            <span className="sr-only">{t('day.srWas')} </span>
            {rupees(total.listPaise, total.from)}
          </s>{' '}
          <span className="sr-only">{t('day.srNow')} </span>
        </>
      )}
      <span className={total.listPaise != null || total.offer ? 'font-semibold text-accent' : 'text-muted'}>{rupees(total.paise, total.from)}</span>
      {total.offer && <span className="text-accent"> · {t('day.offerPrice')}</span>}
      {total.booked && <span className="text-muted"> · {t('day.bookedPrice')}</span>}
    </span>
  )
}
