import { useId } from 'react'
import { Link, useNavigate } from 'react-router'
import { proKeys, useLoyalty } from '../../api/pro'
import { useShop } from '../../api/shop'
import { LineIcon } from '../../components/LineIcon'
import { Button, TextButton } from '../../components/ui'
import { useLanguage, useT } from '../../i18n'
import { CUSTOMER_APP_ON_PLAY } from '../../lib/config'
import { useNotKnown } from '../../lib/useReadAgain'
import { MY_QR } from './link'
import { StepButtons } from '../guide/StepButtons'
import { useSeen } from '../guide/storage'
import { useSetupState } from '../guide/useSetupState'
import { markLoyaltySeen } from '../loyalty/LoyaltyOnCard'
import { ordinal } from '../loyalty/ordinal'
import { usePlanFeatures } from '../subscription/features'

/** Set on this phone while the salon waits for our team (shop/Home.tsx): only then is its approval news. */
export const waitedKey = (shopId: string) => `waited.${shopId}`

/** Whether the owner still has to be told that the salon was approved (the phone that saw it waiting, once). */
export function useApprovedNews(): [boolean, () => void] {
  const shop = useShop()
  const [waited] = useSeen(waitedKey(shop.id))
  const [told, markTold] = useSeen(`approved.${shop.id}`)
  return [shop.type === 'SALON' && shop.myRole === 'OWNER' && shop.status === 'APPROVED' && waited && !told, markTold]
}

/**
 * The day it is approved: a moment, then one tap to the code. Gone after either tap; the code stays in "Share your salon".
 * While nobody can book yet (no services, nobody to do them, no hours), the missing step is the button instead: a customer who
 * scans the code now could book nothing. That button doesn't close the card: once the step is done, the code is next.
 * What loyalty gives stands here too, before the first customer comes: it is on from the start. The rule is the server's.
 */
export function ApprovedCard({ onDone, onLater = onDone }: { onDone: () => void; /** "Later": the card goes and she stays here */ onLater?: () => void }) {
  const t = useT()
  const shop = useShop()
  const navigate = useNavigate()
  const setup = useSetupState()
  const lang = useLanguage()
  const ruleId = useId()
  const features = usePlanFeatures()
  const loyalty = useLoyalty(features.sees('LOYALTY'))
  const rule = useNotKnown(proKeys.loyalty) ? undefined : loyalty.data?.pages[0]
  // Waited for once, so that nothing moves under the finger; a read that fails never holds the QR code back
  const loyaltyComes = (features.pending || loyalty.isLoading) && loyalty.failureCount === 0
  const left = setup.steps.filter((s) => s.needed && !s.done)
  return (
    <section aria-labelledby="approved" className="ticket flex flex-col gap-4 rounded-3xl p-4">
      <div className="flex items-center gap-4">
        <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-good text-brand-ink">
          <LineIcon name="check" size={34} />
        </span>
        <h2 id="approved" className="min-w-0 font-display text-2xl leading-tight font-bold break-words">
          {t('sign.nowOn', { salon: shop.name })}
        </h2>
      </div>
      {setup.waiting || loyaltyComes ? (
        // Which button it is depends on her setup: nothing that changes under the finger
        <span className="h-24 animate-pulse rounded-xl bg-white/10 motion-reduce:animate-none">
          <span role="status" className="sr-only">
            {t('common.loading')}
          </span>
        </span>
      ) : (
        <>
          <p className="text-lg leading-snug">{left.length > 0 ? t(CUSTOMER_APP_ON_PLAY ? 'sign.stepsLeft' : 'sign.stepsLeftSoon', { count: left.length }) : t('sign.qrReady')}</p>
          {left.length > 0 && <StepButtons step={left[0]} />}
          <Button
            variant={left.length > 0 ? 'secondary' : 'primary'}
            className={left.length > 0 ? 'font-semibold' : 'min-h-14 text-lg!'}
            onClick={() => {
              onDone()
              navigate(MY_QR, { state: { from: '/salon/day' } })
            }}
          >
            <LineIcon name="qr" />
            {t('share.showQr')}
          </Button>
          {rule?.available && rule.every != null && rule.percent != null && (
            <div className="flex items-center gap-x-3 border-t border-white/35 pt-2">
              <p id={ruleId} className="min-w-0 flex-1 leading-snug break-words">
                {t('loyalty.approved', { nth: ordinal(rule.every, lang), percent: rule.percent })}
              </p>
              <Link
                to="/salon/loyalty"
                state={{ from: '/salon/day' }}
                aria-describedby={ruleId}
                onClick={() => markLoyaltySeen(shop.id)}
                className="inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center font-semibold text-link underline underline-offset-4"
              >
                {t('loyalty.onCardChange')}
              </Link>
            </div>
          )}
        </>
      )}
      <TextButton className="-my-2 self-center" onClick={onLater}>
        {t('sign.laterButton')}
      </TextButton>
    </section>
  )
}
