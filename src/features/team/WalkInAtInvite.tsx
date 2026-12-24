import { Switch } from '../../components/ui'
import { useT } from '../../i18n'

/**
 * "Can add walk-ins" at an invitation: off unless the owner turns it on. The backend keeps it with the invitation and
 * gives it the moment they accept.
 */
export function WalkInAtInvite({ checked, onChange, name, disabled }: { checked: boolean; onChange: (on: boolean) => void; name?: string; disabled?: boolean }) {
  const t = useT()
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm">{t('team.canAddWalkIns')}</span>
      <Switch label={name ? t('team.memberCanAddWalkIns', { name }) : t('team.canAddWalkIns')} checked={checked} disabled={disabled} onChange={onChange} />
    </div>
  )
}
