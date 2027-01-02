import { useNavigate } from 'react-router'
import { LineIcon } from '../../components/LineIcon'
import { useT } from '../../i18n'
import { dateOfIst, dateTimeIst, timeIst, todayIst } from '../../lib/ist'
import { sheetError } from './AppointmentSheet'
import { forgetFailed, useFailed } from './cancels'
import { useLostWaits } from './lostKeys'
import { toPause } from './Pause'
import { whoText } from './status'
import { dayLink } from './Today'

/**
 * A cancel, or a pause, that failed after its sheet was closed: said over whatever screen he is on now, above the tabs and under an open sheet,
 * until he opens the booking (with his reason, to try again; a pause: its button on Today) or puts it away. Else he would believe
 * that it is done. While Today has the card of a customer who can't find the salon, it waits: nothing lies over the ways to help.
 */
export function CancelFailed() {
  const t = useT()
  const navigate = useNavigate()
  const [first] = useFailed()
  const lostWaits = useLostWaits((s) => s.waits)
  if (!first || lostWaits) return null
  const { a, error } = first
  // Another day's says which
  const when = a && (dateOfIst(a.startsAt) === todayIst() ? timeIst(a.startsAt) : dateTimeIst(a.startsAt))
  const what = a === null ? t('day.pauseFailed') : t('day.cancelFailed', { customer: whoText(a), time: when! })
  const open = () => {
    if (a) return navigate(dayLink(a))
    forgetFailed(null)
    navigate('/salon/day', toPause())
  }
  return (
    // Just above the tabs, and no taller than its words
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-2">
      <div role="alert" key={a?.id} data-cancel-failed className="pointer-events-auto flex w-full max-w-lg items-center rounded-2xl border border-bad bg-surface shadow-lg">
        <button type="button" className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left leading-snug" onClick={open}>
          <span className="shrink-0 text-bad">
            <LineIcon name="warn" />
          </span>
          <span className="min-w-0 flex-1 text-sm break-words">
            <span className="block font-semibold">{what}</span>
            <span className="block text-bad">{sheetError(error)}</span>
          </span>
          <span className="shrink-0 text-link">
            <LineIcon name="chevron" />
          </span>
        </button>
        <button type="button" aria-label={t('common.close')} className="flex h-14 w-12 shrink-0 items-center justify-center" onClick={() => forgetFailed(a?.id ?? null)}>
          <LineIcon name="x" />
        </button>
      </div>
    </div>
  )
}
