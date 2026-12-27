import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { messageOf } from '../../api/errors'
import { addOwnerAsBarber, ownProfile } from '../../api/salon'
import { LineIcon } from '../../components/LineIcon'
import { Banner, Button } from '../../components/ui'
import { useT } from '../../i18n'
import type { Step } from './setupSteps'
import { stepLink } from './stepLinks'
import { useSetupState } from './useSetupState'

/** A needed setup step as the screen's one orange button; for "Add staff" also "Add me too", one tap for a one-chair barber. */
export function StepButtons({ step }: { step: Step }) {
  const t = useT()
  const qc = useQueryClient()
  const location = useLocation()
  const { myPhone, staff } = useSetupState()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const words = {
    services: t('day.setupGoServices'),
    barbers: t('day.setupGoBarbers'),
    barberSetup: step.barber ? t('day.setupOpenBarber', { name: step.barber.name }) : t('day.setupGoBarbers'),
    hours: t('day.setupGoHours'),
  }[step.id as 'services' | 'barbers' | 'barberSetup' | 'hours']
  async function addMe() {
    setBusy(true)
    setError(null)
    try {
      await addOwnerAsBarber(qc)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Link
        to={stepLink(step) ?? '/setup'}
        state={{ from: location.pathname + location.search }}
        className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-action px-5 py-1.5 text-center text-lg leading-tight font-semibold text-action-ink active:bg-action-deep"
      >
        {step.id !== 'barberSetup' && <LineIcon name="plus" />}
        {words}
      </Link>
      {step.id === 'barbers' && !ownProfile(staff, myPhone) && (
        <Button variant="secondary" className="font-semibold" busy={busy} keepFocus onClick={() => void addMe()}>
          {t('setup.addMe')}
        </Button>
      )}
      {error && <Banner tone="bad">{error}</Banner>}
    </>
  )
}
