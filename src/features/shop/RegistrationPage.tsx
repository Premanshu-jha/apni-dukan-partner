import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { explain, isApiError } from '../../api/errors'
import { useRegistration, useSaveRegistration } from '../../api/salon'
import type { Registration } from '../../api/types'
import { Banner, Button, ErrorState, Field, Loading, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { registrationLine } from '../../lib/registrationLine'
import { cameFrom } from './Register'

const NAMES: Record<string, string> = {
  GST: 'setup.regGstName',
  UDYAM: 'setup.regUdyamName',
  COMPANY: 'setup.regCompanyName',
  TRADE_LICENCE: 'setup.regTradeName',
  SHOP_REGISTRATION: 'setup.regShopName',
  NONE: 'setup.regNoneName',
  NOT_SURE: 'setup.regNotSureName',
}
const NUMBER_LABEL: Record<string, string> = { GST: 'setup.regGstNumber', UDYAM: 'setup.regUdyamNumber', COMPANY: 'setup.regCompanyNumber' }
/** The line each answer gives customers. */
const PAPER: Record<string, string> = { NONE: 'NONE_GIVEN', NOT_SURE: 'NOT_TOLD' }

/** "Do you have any of these?": asked once the salon is live, changeable any time. */
export function RegistrationPage() {
  const t = useT()
  const registration = useRegistration(true)
  const location = useLocation()
  return (
    <Page back={cameFrom(location, '/setup')} title={t('setup.regRow')}>
      {registration.data ? (
        <Choices now={registration.data} back={cameFrom(location, '/setup')} />
      ) : registration.isError ? (
        <ErrorState message={explain(registration.error)} onRetry={() => void registration.refetch()} />
      ) : (
        <Loading />
      )}
    </Page>
  )
}

function Choices({ now, back }: { now: Registration; back: string }) {
  const t = useT()
  const navigate = useNavigate()
  const save = useSaveRegistration()
  // Nothing is chosen beforehand: only an answer already given shows as chosen
  const [kind, setKind] = useState<string | null>(now.waiting ? null : now.kind)
  const [number, setNumber] = useState(now.number ?? '')
  const chosen = now.choices.find((c) => c.kind === kind)
  const problem = isApiError(save.error, 'VALIDATION_FAILED') ? (save.error.details as { number?: string } | undefined)?.number : undefined

  function pick(next: string) {
    // A number typed for one paper isn't another's
    if (next !== kind) setNumber(next === now.kind ? (now.number ?? '') : '')
    setKind(next)
    save.reset()
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!chosen || save.isPending) return
        save.mutate(chosen.numberShown ? { kind: chosen.kind, number: number.trim() } : { kind: chosen.kind }, {
          onSuccess: () => navigate(back),
        })
      }}
    >
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-1 font-display text-lg font-semibold">{t('setup.regQuestion')}</legend>
        <p className="text-sm text-muted">{t('setup.regWhy')}</p>
        {now.choices.filter((c) => NAMES[c.kind]).map((c) => {
          const on = c.kind === kind
          return (
            <div key={c.kind} className={`flex flex-col gap-2 rounded-2xl border p-4 ${on ? 'border-link bg-raised' : 'border-line bg-surface'}`}>
              <label className="flex min-h-12 items-center gap-3">
                <input type="radio" name="registration" className="h-6 w-6 shrink-0 accent-link" checked={on} onChange={() => pick(c.kind)} />
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{t(NAMES[c.kind])}</span>
                  <span className="block text-sm text-muted break-words">
                    {t('setup.regSee', { line: registrationLine({ paper: PAPER[c.kind] ?? c.kind, number: t('setup.regTheNumber') }) })}
                  </span>
                </span>
              </label>
              {on && c.numberShown && (
                <>
                  <p className="text-sm font-semibold">
                    {t('setup.regWillSee')}
                    {c.holdsPan && ` ${t('setup.regPan')}`}
                  </p>
                  <Field
                    id="registration-number"
                    label={t(NUMBER_LABEL[c.kind] ?? 'setup.regGstNumber')}
                    value={number}
                    autoCapitalize="characters"
                    autoComplete="off"
                    onChange={(e) => {
                      setNumber(e.target.value)
                      save.reset()
                    }}
                    error={problem ? t(problem === 'is needed' ? 'setup.regNeeded' : 'setup.regInvalid') : undefined}
                  />
                </>
              )}
              {on && c.kind === 'NOT_SURE' && <p className="text-sm">{t('setup.regAgain')}</p>}
            </div>
          )
        })}
      </fieldset>
      {save.isError && !problem && <Banner tone="bad">{explain(save.error)}</Banner>}
      <Button type="submit" className="w-full" disabled={!chosen} busy={save.isPending}>
        {t('setup.regSave')}
      </Button>
    </form>
  )
}
