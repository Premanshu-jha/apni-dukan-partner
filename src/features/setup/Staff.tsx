import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { fieldError, messageOf } from '../../api/errors'
import { addOwnerAsBarber, ownProfile, setupApi, useStaff, refreshSalonWork, SETUP_KEYS } from '../../api/salon'
import { useShop } from '../../api/shop'
import { STEP_BACK } from '../../components/movements'
import { Banner, Button, EmptyState, ErrorBanner, ErrorState, Field, Loading, Page, Pill, Sheet } from '../../components/ui'
import { t, useT } from '../../i18n'
import { weekdayName } from '../../lib/ist'
import { formatPhone } from '../../lib/phone'
import { can } from '../../lib/roles'
import { useSession } from '../../store/session'
import type { Shift } from '../../api/types'
import { FirstTimeHint } from '../guide/FirstTimeHint'
import { SheetHelpLink } from '../help/HelpButton'
import { AskedHere } from '../help/HowTo'
import { cameFrom } from '../shop/Register'

/** The owner who serves customers too: one tap adds them (once they are added, nothing shows). */
function AddMe() {
  const t = useT()
  const qc = useQueryClient()
  const staff = useStaff()
  const phone = useSession((s) => s.user?.phone ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!staff.data || ownProfile(staff.data, phone)) return null
  return (
    <>
      <Button
        variant="secondary"
        busy={busy}
        onClick={async () => {
          setBusy(true)
          setError(null)
          try {
            await addOwnerAsBarber(qc)
          } catch (e) {
            setError(messageOf(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        {t('setup.addMe')}
      </Button>
      {error && <ErrorBanner message={error} />}
    </>
  )
}

/** "Mon–Sat 10:00 AM–8:00 PM" style summary of a week, or "No hours yet". */
export function weekText(hours: Shift[]): string {
  if (!hours.length) return t('setup.noHoursYet')
  const days = [...new Set(hours.map((h) => h.weekday))].sort()
  return t('setup.daysAWeek', { count: days.length, days: days.map(weekdayName).join(', ') })
}

/** The salon's staff. Tap a name to set services, hours, photo and sign-in. */
export function StaffList() {
  const t = useT()
  const shop = useShop()
  const edit = can(shop.myRole).editSetup
  const staff = useStaff()
  const [adding, setAdding] = useState(false)
  const location = useLocation()
  const phone = useSession((s) => s.user?.phone ?? null)
  // Who the list is for; the owner not in it yet is told to add themselves (the button is below the list)
  const intro = !edit
    ? 'setup.staffIntroHelper'
    : shop.myRole === 'OWNER' && staff.data && !ownProfile(staff.data, phone)
      ? 'setup.staffIntroOwner'
      : 'setup.staffIntro'
  return (
    // Back where it was opened from (Today's setup card, More), else the Salon tab
    <Page back={cameFrom(location, '/setup')} title={t('setup.barbersTitle')}>
      {/* The tip says what to tap; who the list is for is the line below, so a helper needs no tip */}
      {edit && <FirstTimeHint screen="barbers" text={t('guide.hintBarbers', { add: t('guide.quoted', { text: t('setup.addBarber') }) })} />}
      {staff.isPending ? (
        <Loading />
      ) : staff.isError ? (
        <ErrorState message={messageOf(staff.error)} onRetry={() => staff.refetch()} />
      ) : (
        <>
          <p className="text-sm text-muted">{t(intro)}</p>
          {staff.data.length === 0 ? (
            <EmptyState title={t('setup.noBarbers')} body={edit ? t('setup.noBarbersBody') : undefined} />
          ) : (
            <ul className="flex flex-col gap-2">
              {staff.data.map((s) => (
                <li key={s.id}>
                  <Link to={`/setup/staff/${s.id}`} className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-3 hover:bg-raised">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{s.name}</span>
                      {!s.active && <Pill tone="muted">{t('setup.off')}</Pill>}
                      {s.loginPhone && <Pill tone="brand">{t('setup.hasSignIn')}</Pill>}
                      {!s.loginPhone && s.invitedPhone && <Pill tone="warn" wrap>{t('setup.invited', { phone: formatPhone(s.invitedPhone) })}</Pill>}
                    </span>
                    <span className="text-sm text-muted">
                      {t('setup.serviceCount', { count: s.serviceIds.length })} · {weekText(s.hours)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {edit && <Button onClick={() => setAdding(true)}>{t('setup.addBarber')}</Button>}
          {shop.myRole === 'OWNER' && <AddMe />}
          {staff.data.length > 0 && <AskedHere ids={['replaceStaff']} />}
        </>
      )}
      {adding && <AddStaff onClose={() => setAdding(false)} />}
    </Page>
  )
}

function AddStaff({ onClose }: { onClose: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const ok = name.trim().length >= 2 && name.trim().length <= 60
  async function add() {
    setBusy(true)
    setError(null)
    try {
      const s = await setupApi.addStaff(name.trim())
      refreshSalonWork(qc, SETUP_KEYS)
      navigate(`/setup/staff/${s.id}`)
    } catch (e) {
      setError(e)
      setBusy(false)
    }
  }
  return (
    // The sheet covers the screen's Help: its own, in its header (it asks first when a name is typed)
    <Sheet stepBack={STEP_BACK} open title={t('setup.newBarber')} onClose={onClose} help={<SheetHelpLink dirty={name.trim() !== ''} />}>
      <div className="flex flex-col gap-3">
        <Field id="staff-name" label={t('setup.barberName')} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} error={fieldError(error, 'name')} />
        {error != null && !fieldError(error, 'name') && <Banner tone="bad">{messageOf(error)}</Banner>}
        <Button busy={busy} missing={ok ? null : 'staff-name'} onClick={add}>
          {t('common.add')}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          {t('common.cancel')}
        </Button>
      </div>
    </Sheet>
  )
}

/** Shown on a staff member's page: "+91 98480 12345" or nothing. */
export function loginText(phone: string | null): string {
  return phone ? `+91 ${formatPhone(phone)}` : t('setup.noSignIn')
}
