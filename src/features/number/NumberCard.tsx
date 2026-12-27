import { useNavigate } from 'react-router'
import type { PublicNumber } from '../../api/publicNumber'
import { useShop } from '../../api/shop'
import { LineIcon } from '../../components/LineIcon'
import { Button } from '../../components/ui'
import { useT } from '../../i18n'
import { Lead } from '../page/parts'
import { bookingsText } from './words'

/** Whether Today has something to say of the number. `off`: new online bookings are off because of it. */
export function numberNews(n: PublicNumber | null | undefined, live: boolean): 'off' | 'ask' | null {
  if (!n) return null
  if (live && n.bookings === 'STOPPED') return 'off'
  // She wanted none: not asked for one
  if (n.takenBack) return null
  // A landline waits for our call: nothing for her to do
  return n.needsAnswer && !n.waiting?.landline ? 'ask' : null
}

/**
 * On Today until it is answered: which number customers can call, what comes of not answering and from which day, and the one tap
 * that puts it right. `quiet`: another card asks first, so its button isn't orange.
 */
export function NumberCard({ view, quiet = false }: { view: PublicNumber; quiet?: boolean }) {
  const t = useT()
  const navigate = useNavigate()
  const live = useShop().status === 'APPROVED'
  const what = live ? bookingsText(view) : t('number.beforeLive')
  const off = live && view.bookings === 'STOPPED'
  return (
    <section aria-label={t('number.title')} className={`flex flex-col gap-3 rounded-3xl border border-l-4 bg-surface p-4 ${off ? 'border-warn/60 border-l-warn' : 'border-accent/45 border-l-accent'}`}>
      {/* What comes of it instead of what it is: the next screen explains it, and the day below stays in sight */}
      <Lead sub={what ? undefined : t('number.explain')}>{t(off ? 'number.offTitle' : 'number.question')}</Lead>
      {what && <p className="leading-snug font-semibold [overflow-wrap:anywhere] text-warn">{what}</p>}
      <Button variant={quiet ? 'secondary' : 'primary'} className="font-semibold" onClick={() => navigate('/setup/number', { state: { from: '/salon/day' } })}>
        <LineIcon name="phone" />
        {t('number.choose')}
      </Button>
    </section>
  )
}
