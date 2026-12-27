import { Link, useLocation } from 'react-router'
import { usePublicNumber } from '../../api/publicNumber'
import { salonKeys, usePause } from '../../api/salon'
import { useShop } from '../../api/shop'
import { Note } from '../../components/ui'
import { useT } from '../../i18n'
import { CUSTOMER_APP_ON_PLAY } from '../../lib/config'
import { dateTimeIst } from '../../lib/ist'
import { useNow } from '../../lib/useNow'
import { useNotKnown } from '../../lib/useReadAgain'

/** Why nobody can book the salon online, whatever is paid; null: they can, or it isn't known (not read: nothing is claimed). */
export function useNotBookable(): 'approved' | 'landline' | 'number' | 'app' | 'paused' | null {
  const shop = useShop()
  const live = shop.status === 'APPROVED'
  const asks = live && shop.type === 'SALON' && shop.myRole === 'OWNER'
  const number = usePublicNumber(asks)
  const pause = usePause()
  const notKnown = useNotKnown(salonKeys.pause)
  const now = useNow()
  // Suspended has its own words on this screen
  if (shop.status === 'SUSPENDED') return null
  if (!live) return 'approved'
  if (asks && number.data?.bookings === 'STOPPED') return number.data.waiting?.landline ? 'landline' : 'number'
  if (!notKnown && pause.data?.pausedUntil && Date.parse(pause.data.pausedUntil) > now) return 'paused'
  // Last, as it isn't his to change: nobody anywhere can book before our customers' app is out
  if (!CUSTOMER_APP_ON_PLAY) return 'app'
  return null
}

/** On the plan's screens, before the owner pays: that customers can't book yet all the same, and the way to change it. He can pay. */
export function NotBookableYet() {
  const t = useT()
  const why = useNotBookable()
  const { pathname } = useLocation()
  const until = usePause().data?.pausedUntil
  if (!why) return null
  if (why === 'app')
    return (
      <Note icon="clock">
        <p>{t('plans.notYetApp')}</p>
      </Note>
    )
  const [words, link, to] =
    why === 'approved'
      ? [t('plans.notYetApproved'), t('plans.notYetWhatLeft'), '/']
      : why === 'paused'
        ? [t('plans.notYetPaused', { time: dateTimeIst(until!) }), t('share.resumeLink'), '/salon/day']
        : [t(why === 'landline' ? 'plans.notYetLandline' : 'plans.notYetNumber'), t('number.choose'), '/setup/number']
  return (
    <Note tone="warn" icon="warn">
      <p>{words}</p>
      <Link to={to} state={{ from: pathname }} className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
        {link}
      </Link>
    </Note>
  )
}
