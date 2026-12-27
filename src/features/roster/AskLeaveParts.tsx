import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { explain, isApiError } from '../../api/errors'
import { refreshLeave, rosterApi, rosterKeys, useMyLeaveRequest, type LeaveRequest } from '../../api/roster'
import { useShop } from '../../api/shop'
import { Banner, Button, Card, ErrorBanner } from '../../components/ui'
import { useT } from '../../i18n'
import { usePlanFeatures } from '../subscription/features'
import { shortDay } from './week'

/**
 * The barber's leave request on Today (L01, L04): "Ask for leave" beside Add break, and the waiting card under the
 * action row while the owner hasn't answered (one at a time: the button is gone meanwhile). Barbers with their own
 * sign-in on Grow and Pro (`sees('ASK_LEAVE')`); anyone else gets nothing, without asking the backend.
 */
export function AskLeaveButton() {
  const shop = useShop()
  if (shop.myRole !== 'BARBER') return null
  return <AskLeaveButtonInner />
}

function AskLeaveButtonInner() {
  const t = useT()
  const navigate = useNavigate()
  const mine = useAskLeave()
  // Until his request is read, no button: it would only be taken away again if one is waiting
  if (!mine.shown || mine.isPending || mine.waiting) return null
  return (
    <Button variant="secondary" className="min-h-14 min-w-[7rem] flex-1 px-3 py-2 leading-tight" onClick={() => navigate('/salon/leave')}>
      {t('day.askLeave')}
    </Button>
  )
}

/** The waiting card (L04), under Today's action row. */
export function LeaveWaitingOnToday() {
  const shop = useShop()
  if (shop.myRole !== 'BARBER') return null
  return <LeaveWaitingInner />
}

function LeaveWaitingInner() {
  const mine = useAskLeave()
  const [takenBack, setTakenBack] = useState(false)
  if (takenBack) return <TakenBack />
  if (!mine.shown || !mine.waiting) return null
  return <LeaveWaitingCard r={mine.waiting} onTakenBack={() => setTakenBack(true)} />
}

/** "Request taken back.", where the waiting card was; focus lands on it (the card and its button are gone). */
export function TakenBack() {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      <Banner tone="good">{t('roster.requestTakenBack')}</Banner>
    </div>
  )
}

/** Whether the barber sees Ask for leave, and his waiting request if any. */
function useAskLeave() {
  const features = usePlanFeatures()
  const shown = features.sees('ASK_LEAVE')
  const mine = useMyLeaveRequest(shown)
  const r = mine.data ?? null
  return { shown, isPending: mine.isPending, waiting: r && r.status === 'WAITING' ? r : null }
}

/** "You asked for leave … Waiting for the owner." and Take back request. */
export function LeaveWaitingCard({ r, onTakenBack }: { r: LeaveRequest; onTakenBack?: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function takeBack() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await rosterApi.takeBack(r.id)
      qc.setQueryData(rosterKeys.mine, { ...r, status: 'TAKEN_BACK' })
      refreshLeave(qc)
      onTakenBack?.()
    } catch (e) {
      // Answered meanwhile (approved or a no): read it again, the card then says what happened
      if (isApiError(e, 'WRONG_STATUS')) refreshLeave(qc)
      else setError(explain(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-2">
      <p className="text-sm">{t('day.askLeaveWaiting', { from: shortDay(r.from), to: shortDay(r.to) })}</p>
      {error && <ErrorBanner message={error} />}
      <Button variant="secondary" busy={busy} onClick={takeBack}>
        {t('day.askLeaveTakeBack')}
      </Button>
    </Card>
  )
}

/** "Sent to the owner…" at the top of Today, just after sending (L04), until Today is left. */
export function LeaveSentBanner() {
  const t = useT()
  const location = useLocation()
  // Gone once the request isn't waiting any more (taken back, or answered)
  const mine = useMyLeaveRequest(useShop().myRole === 'BARBER')
  const [sent] = useState(() => Boolean((location.state as { leaveSent?: boolean } | null)?.leaveSent))
  useEffect(() => {
    // Said once: a reload or coming back doesn't say it again
    if (sent) window.history.replaceState({ ...window.history.state, usr: undefined }, '')
  }, [sent])
  const waiting = !mine.data || mine.data.status === 'WAITING'
  return sent && waiting ? <Banner tone="good">{t('day.askLeaveSent')}</Banner> : null
}
