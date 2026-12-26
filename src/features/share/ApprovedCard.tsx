import { useNavigate } from 'react-router'
import { useShop } from '../../api/shop'
import { LineIcon } from '../../components/LineIcon'
import { Button, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { useSeen } from '../guide/storage'

/** Set on this phone while the salon waits for our team (shop/Home.tsx): only then is its approval news. */
export const waitedKey = (shopId: string) => `waited.${shopId}`
/** The share screen with the code open, as large as the phone. */
export const MY_QR = '/salon/share?qr=1'

/** Whether the owner still has to be told that the salon was approved (the phone that saw it waiting, once). */
export function useApprovedNews(): [boolean, () => void] {
  const shop = useShop()
  const [waited] = useSeen(waitedKey(shop.id))
  const [told, markTold] = useSeen(`approved.${shop.id}`)
  return [shop.type === 'SALON' && shop.myRole === 'OWNER' && shop.status === 'APPROVED' && waited && !told, markTold]
}

/** The day it is approved: a moment, then one tap to the code. Gone after either tap; the code stays in "Share your salon". */
export function ApprovedCard({ onDone }: { onDone: () => void }) {
  const t = useT()
  const shop = useShop()
  const navigate = useNavigate()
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
      <p className="text-lg">{t('sign.qrReady')}</p>
      <Button
        className="min-h-14 text-lg!"
        onClick={() => {
          onDone()
          navigate(MY_QR, { state: { from: '/salon/day' } })
        }}
      >
        <LineIcon name="qr" />
        {t('share.showQr')}
      </Button>
      <TextButton className="-my-2 self-center" onClick={onDone}>
        {t('sign.laterButton')}
      </TextButton>
    </section>
  )
}
