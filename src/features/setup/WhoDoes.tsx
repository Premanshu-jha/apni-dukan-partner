import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { explain, isApiError, messageOf } from '../../api/errors'
import { refreshSalonWork, SETUP_KEYS, setupApi, useStaff } from '../../api/salon'
import type { ServiceItem } from '../../api/types'
import { STEP_BACK } from '../../components/movements'
import { Button, ErrorBanner, ErrorState, Loading, Sheet } from '../../components/ui'
import { useT } from '../../i18n'
import { serviceName } from '../../lib/serviceName'

/**
 * "Who does this?" for one service, right after it is added and from its line "Nobody does this yet": the staff to
 * tick, saved on each one's list of services. "Later" leaves it as it is; its line in the list keeps saying so.
 */
export function WhoDoes({ service, onClose, onSaved }: { service: ServiceItem; onClose: () => void; onSaved: (names: string) => void }) {
  const t = useT()
  const qc = useQueryClient()
  const staff = useStaff()
  const people = staff.data?.filter((s) => s.active) ?? []
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (busy || picked.length === 0) return
    setBusy(true)
    setError(null)
    const chosen = people.filter((p) => picked.includes(p.id))
    try {
      for (const p of chosen) {
        // One saved before a later one failed has it already: nothing to send again
        if (!p.serviceIds.includes(service.id)) await setupApi.setServices(p.id, p.version, [...p.serviceIds, service.id])
      }
      refreshSalonWork(qc, SETUP_KEYS)
      onSaved(chosen.map((p) => p.name).join(', '))
    } catch (e) {
      // The ticks stay; the staff are read again, so the next Save sends their newest version
      setError(isApiError(e, 'STAFF_CHANGED') ? t('setup.barberChanged') : explain(e))
      refreshSalonWork(qc, SETUP_KEYS)
      await staff.refetch()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet stepBack={STEP_BACK} open busy={busy} title={t('setup.whoDoes')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="font-semibold break-words">{serviceName(service.name)}</p>
        <p className="text-sm text-muted">{t('setup.whoDoesWhy')}</p>
        {staff.isPending ? (
          <Loading />
        ) : staff.isError && !staff.data ? (
          <ErrorState message={messageOf(staff.error)} onRetry={() => staff.refetch()} />
        ) : people.length === 0 ? (
          <Link to="/setup/staff" state={{ from: '/setup/services' }} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-action px-5 font-semibold text-action-ink active:bg-action-deep">
            {t('share.fixBarbers')}
          </Link>
        ) : (
          <>
            <ul id="who-does" className="flex max-h-[45dvh] flex-col overflow-y-auto">
              {people.map((p) => (
                <li key={p.id}>
                  <label className="flex min-h-12 items-center gap-3">
                    <input
                      type="checkbox"
                      className="tick"
                      checked={picked.includes(p.id)}
                      onChange={() => setPicked((x) => (x.includes(p.id) ? x.filter((i) => i !== p.id) : [...x, p.id]))}
                    />
                    <span className="min-w-0 break-words">{p.name}</span>
                  </label>
                </li>
              ))}
            </ul>
            {error && <ErrorBanner message={error} />}
            <Button busy={busy} missing={picked.length ? null : 'who-does'} onClick={() => void save()}>
              {t('common.save')}
            </Button>
          </>
        )}
        <Button variant="ghost" onClick={onClose}>
          {t('setup.whoDoesLater')}
        </Button>
      </div>
    </Sheet>
  )
}
