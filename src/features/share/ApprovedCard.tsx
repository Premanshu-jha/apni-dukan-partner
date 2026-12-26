import { useNavigate } from 'react-router'
import { useShop } from '../../api/shop'
import { LineIcon } from '../../components/LineIcon'
import { Button, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { MY_QR } from './link'
import { StepButtons } from '../guide/StepButtons'
import { useSeen } from '../guide/storage'
import { useSetupState } from '../guide/useSetupState'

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
 */
export function ApprovedCard({ onDone, onLater = onDone }: { onDone: () => void; /** "Later": the card goes and she stays here */ onLater?: () => void }) {
  const t = useT()
  const shop = useShop()
  const navigate = useNavigate()
  const setup = useSetupState()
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
      {setup.waiting ? (
        // Which button it is depends on her setup: nothing that changes under the finger
        <span className="h-24 animate-pulse rounded-xl bg-white/10 motion-reduce:animate-none">
          <span role="status" className="sr-only">
            {t('common.loading')}
          </span>
        </span>
      ) : (
        <>
          <p className="text-lg leading-snug">{left.length > 0 ? t('sign.stepsLeft', { count: left.length }) : t('sign.qrReady')}</p>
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
        </>
      )}
      <TextButton className="-my-2 self-center" onClick={onLater}>
        {t('sign.laterButton')}
      </TextButton>
    </section>
  )
}
