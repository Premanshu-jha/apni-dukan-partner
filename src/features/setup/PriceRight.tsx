import { useEffect, useRef } from 'react'
import { Button } from '../../components/ui'
import { isApiError } from '../../api/errors'
import { useT } from '../../i18n'
import { rupees } from '../../lib/money'
import { serviceName } from '../../lib/serviceName'

/** What 409 PRICE_UNDER_HALF said: nothing was saved. */
export type UnderHalf = { oldPricePaise: number; newPricePaise: number; name: string; index: number }

export function underHalfOf(e: unknown, name: string): UnderHalf | null {
  if (!isApiError(e, 'PRICE_UNDER_HALF')) return null
  const d = e.details as Partial<UnderHalf>
  return { oldPricePaise: d.oldPricePaise ?? 0, newPricePaise: d.newPricePaise ?? 0, name: d.name ?? name, index: d.index ?? 0 }
}

/**
 * "Is this price right?": asked before a price under half the earlier one is saved, as it would count for 30 days.
 * @param weAsked our team asked about this very price: he is putting it right, so he is only asked to look once more
 */
export function PriceRight({ ask, weAsked = false, busy, onYes, onChange }: { ask: UnderHalf; weAsked?: boolean; busy: boolean; onYes: () => void; onChange: () => void }) {
  const t = useT()
  const box = useRef<HTMLDivElement>(null)
  // Also after a "Yes" that failed: its button was busy, and focus must not fall to the page behind
  useEffect(() => {
    if (!busy) box.current?.focus()
  }, [ask, busy])
  const price = rupees(ask.newPricePaise, false)
  return (
    <div ref={box} tabIndex={-1} role="group" aria-label={t('setup.priceRightTitle')} className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-3 outline-none">
      <p className="font-semibold">{t('setup.priceRightTitle')}</p>
      <p className="text-sm">{t(weAsked ? 'setup.priceRightAsked' : 'setup.priceRightBody', { name: serviceName(ask.name), old: rupees(ask.oldPricePaise, false), price })}</p>
      <Button busy={busy} onClick={onYes}>
        {t('setup.priceRightYes', { price })}
      </Button>
      <Button variant="secondary" disabled={busy} onClick={onChange}>
        {t('setup.priceRightNo')}
      </Button>
    </div>
  )
}
