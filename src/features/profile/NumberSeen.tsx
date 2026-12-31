import { useNavigate } from 'react-router'
import { LineIcon } from '../../components/LineIcon'
import { Button, Sheet } from '../../components/ui'
import { useStepBack } from '../../components/useStepBack'
import { useT } from '../../i18n'
import { useNumberSeen, useStillSeen } from '../../lib/numberSeen'
import { formatPhone } from '../../lib/phone'
import { useSession } from '../../store/session'

/**
 * After "lost phone": customers see his new number on his salon's page, and the way to show another one. Over whatever screen comes
 * next, and only its two buttons end it: a tap beside it, Back or closing the app doesn't. Shown again later, it goes by itself when
 * customers no longer see this number.
 */
export function NumberSeen() {
  const t = useT()
  const stepBack = useStepBack()
  const navigate = useNavigate()
  const user = useSession((s) => s.user)
  const { userId, done } = useNumberSeen()
  const mine = user !== null && userId === user.id
  useStillSeen(mine)
  if (!mine) return null
  return (
    <Sheet stepBack={stepBack} open title={t('notifications.typeSALON_NUMBER_CHANGED')} onClose={() => {}} help={false}>
      <div className="flex flex-col gap-3">
        <p className="flex items-center gap-2 font-display text-xl font-semibold">
          <LineIcon name="phone" />
          +91 {formatPhone(user.phone)}
        </p>
        <p>{t('profile.numberSeenBody')}</p>
        <Button onClick={done}>{t('guide.gotIt')}</Button>
        <Button
          variant="secondary"
          onClick={() => {
            done()
            navigate('/setup/number')
          }}
        >
          {t('number.choose')}
        </Button>
      </div>
    </Sheet>
  )
}
