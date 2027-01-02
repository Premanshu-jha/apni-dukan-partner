import { useNavigate } from 'react-router'
import { LineIcon } from '../../components/LineIcon'
import { STEP_BACK } from '../../components/movements'
import { Button, Sheet } from '../../components/ui'
import { useT } from '../../i18n'

/** Our service list's "Bridal trial" (its exact name there, capitals aside). */
export const isBridalTrial = (name: string) => name.trim().toLowerCase() === 'bridal trial'

/** Just added: what a trial is for, and that the wedding day itself is kept free with a break. */
export function BridalTrialSheet({ onClose }: { onClose: () => void }) {
  const t = useT()
  const navigate = useNavigate()
  return (
    <Sheet stepBack={STEP_BACK} open title={t('service.bridalTrial')} onClose={onClose} help={false}>
      <div className="flex flex-col gap-3">
        <p className="leading-snug">{t('group.trialTip')}</p>
        <Button onClick={() => navigate('/salon/time-off')}>
          <LineIcon name="plus" />
          {t('group.addBreak')}
        </Button>
        <Button variant="secondary" className="font-semibold" onClick={onClose}>
          {t('common.close')}
        </Button>
      </div>
    </Sheet>
  )
}
