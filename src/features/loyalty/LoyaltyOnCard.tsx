import { useState } from 'react'
import { Link } from 'react-router'
import { proKeys, useLoyalty } from '../../api/pro'
import { useShop } from '../../api/shop'
import { Card } from '../../components/ui'
import { useLanguage, useT } from '../../i18n'
import { useNotKnown } from '../../lib/useReadAgain'
import { ordinal } from './ordinal'
import { usePlanFeatures } from '../subscription/features'

const KEY = (shopId: string) => `loyaltyOnCardSeen:${shopId}`

/** The owner has read the rule and gone to change it: Today's small card has nothing left to say. */
export function markLoyaltySeen(shopId: string) {
  try {
    localStorage.setItem(KEY(shopId), '1')
  } catch {
    // Private mode: it may show again next time
  }
}

function dismissed(shopId: string): boolean {
  try {
    return localStorage.getItem(KEY(shopId)) === '1'
  } catch {
    return false
  }
}

/**
 * Loyalty is on by default (the owner's own rule: every 6th visit 50% off, which the owner can change, or
 * switch off), so Today says it once, to the owner (Ananya's review): "Loyalty is on: every 6th visit 50% off · Change", the
 * Change opening Loyalty. Closed (or Change tapped), it never comes back for this salon on this phone.
 */
export function LoyaltyOnCard() {
  const t = useT()
  const lang = useLanguage()
  const shop = useShop()
  const features = usePlanFeatures()
  const owner = shop.myRole === 'OWNER'
  const [gone, setGone] = useState(() => dismissed(shop.id))
  const wanted = owner && !gone && features.sees('LOYALTY')
  const loyalty = useLoyalty(wanted)
  const notKnown = useNotKnown(proKeys.loyalty)
  const rule = loyalty.data?.pages[0]
  if (!wanted || notKnown || !rule?.available || rule.every == null || rule.percent == null) return null
  const close = () => {
    markLoyaltySeen(shop.id)
    setGone(true)
  }
  return (
    <Card className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="min-w-0 flex-1 text-sm">{t('loyalty.onCard', { nth: ordinal(rule.every, lang), percent: rule.percent })}</p>
      <Link to="/salon/loyalty" onClick={close} className="inline-flex min-h-12 items-center font-medium text-link underline">
        {t('loyalty.onCardChange')}
      </Link>
      <button type="button" onClick={close} className="inline-flex min-h-12 min-w-12 items-center justify-center text-link underline">
        {t('loyalty.onCardOk')}
      </button>
    </Card>
  )
}
