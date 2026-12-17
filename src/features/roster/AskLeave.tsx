import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { explain, isApiError, messageOf } from '../../api/errors'
import { refreshLeave, rosterApi, rosterKeys, useMyLeaveRequest, type LeaveRequest } from '../../api/roster'
import { subscriptionKeys } from '../../api/subscription'
import { Banner, Button, Card, ErrorBanner, ErrorState, Field, Loading, Page } from '../../components/ui'
import { hasText, t, useT } from '../../i18n'
import { addDays, isDate } from '../../lib/ist'
import { unsavedWarning } from '../../lib/unsaved'
import { useTodayIst } from '../../lib/useNow'
import { AHEAD_DAYS } from '../day/Today'
import { MAX_LEAVE_DAYS } from '../day/TimeOff'
import { LeaveWaitingCard } from './AskLeaveParts'
import { shortDay } from './week'

/** The form's own checks, before anything is sent (the backend checks the same: api.md 3.2). */
export function checkAsk(from: string, to: string, today: string): { field: 'from' | 'to'; error: string } | null {
  if (!isDate(from)) return { field: 'from', error: t('day.pickFirstLast') }
  if (!isDate(to)) return { field: 'to', error: t('day.pickFirstLast') }
  if (from < today) return { field: 'from', error: t('day.pickFirstLast') }
  if (to < from) return { field: 'to', error: t('day.lastAfterFirst') }
  if (to > addDays(from, MAX_LEAVE_DAYS - 1)) return { field: 'to', error: t('day.leaveTooLong', { days: MAX_LEAVE_DAYS }) }
  return null
}

/** How the barber's last request ended, said on this screen for a week after its last day (null: nothing to say). */
export function lastOutcome(r: LeaveRequest | null, today: string): { tone: 'good' | 'info' | 'warn'; text: string } | null {
  if (!r || r.to < addDays(today, -7)) return null
  if (r.status === 'APPROVED') return { tone: 'good', text: t('notifications.typeSALON_LEAVE_APPROVED') }
  if (r.status === 'DECLINED') return { tone: 'info', text: t('notifications.typeSALON_LEAVE_DECLINED') }
  // The salon dropped to Start while it waited
  if (r.status === 'CLOSED') return { tone: 'warn', text: t('notifications.typeSALON_LEAVE_CLOSED') }
  // Its days passed while waiting (SALON_LEAVE_LAPSED, backend #114): its own words once the type's key is in
  if (r.status === 'LAPSED') {
    const key = hasText('notifications.typeSALON_LEAVE_LAPSED') ? 'notifications.typeSALON_LEAVE_LAPSED' : 'notifications.typeSALON_LEAVE_CLOSED'
    return { tone: 'warn', text: t(key) }
  }
  return null
}

/**
 * Ask for leave (L02, L03): the barber's own screen, from "Ask for leave" beside Add break on Today. Two dates (whole
 * days, at most 30, up to 90 days ahead, as today's leave), no reason, one request at a time; customers can still book
 * him until the owner says yes (said plainly). Grow and Pro (the route's PlanOnly). With a request waiting, its card
 * shows instead of the form.
 */
export function AskLeave() {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const today = useTodayIst()
  const mine = useMyLeaveRequest()
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [busy, setBusy] = useState(false)
  const [fieldError, setFieldError] = useState<{ field: 'from' | 'to'; error: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (mine.isPending) return <Page title={t('day.askLeaveTitle')} back="/salon/day"><Loading /></Page>
  if (mine.isError) {
    return (
      <Page title={t('day.askLeaveTitle')} back="/salon/day">
        <ErrorState message={messageOf(mine.error)} onRetry={() => mine.refetch()} />
      </Page>
    )
  }
  const r = mine.data ?? null
  const outcome = lastOutcome(r, today)
  const outcomeBanner = outcome && r && (
    <Banner tone={outcome.tone}>
      <p>{outcome.text}</p>
      <p className="mt-1">{t('roster.requestDays', { count: r.days, from: shortDay(r.from), to: shortDay(r.to) })}</p>
    </Banner>
  )

  if (r && r.status === 'WAITING') {
    return (
      <Page title={t('day.askLeaveTitle')} back="/salon/day">
        <Banner tone="info">{t('day.askLeaveOne')}</Banner>
        <LeaveWaitingCard r={r} />
      </Page>
    )
  }

  const unsaved = from !== today || to !== today

  async function send() {
    if (busy) return
    const bad = checkAsk(from, to, today)
    setFieldError(bad)
    setError(null)
    if (bad) return
    setBusy(true)
    try {
      const made = await rosterApi.ask(from, to)
      qc.setQueryData(rosterKeys.mine, made)
      refreshLeave(qc)
      navigate('/salon/day', { replace: true, state: { leaveSent: true } })
    } catch (e) {
      if (isApiError(e, 'LEAVE_TOO_LONG')) setFieldError({ field: 'to', error: t('day.leaveTooLong', { days: MAX_LEAVE_DAYS }) })
      else if (isApiError(e, 'LEAVE_REQUEST_WAITING')) {
        // Sent from another phone (or a lost answer): its card shows once read again
        setError(t('day.askLeaveOne'))
        refreshLeave(qc)
      } else {
        if (isApiError(e, 'PLAN_FEATURE')) void qc.invalidateQueries({ queryKey: subscriptionKeys.mine })
        setError(explain(e))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page
      title={t('day.askLeaveTitle')}
      back="/salon/day"
      leaveWarning={unsavedWarning(unsaved && !busy)}
      footer={
        <Button className="w-full" busy={busy} onClick={send}>
          {t('day.askLeaveSend')}
        </Button>
      }
    >
      {outcomeBanner}
      <Card className="flex flex-col gap-4">
        <Field
          id="leave-from"
          label={t('day.firstDay')}
          type="date"
          min={today}
          max={addDays(today, AHEAD_DAYS)}
          value={from}
          error={fieldError?.field === 'from' ? fieldError.error : undefined}
          onChange={(e) => {
            setFrom(e.target.value)
            // The last day follows a first day moved past it
            if (isDate(e.target.value) && to < e.target.value) setTo(e.target.value)
            setFieldError(null)
          }}
        />
        <Field
          id="leave-to"
          label={t('day.lastDay')}
          type="date"
          min={isDate(from) ? from : today}
          max={addDays(today, AHEAD_DAYS)}
          value={to}
          error={fieldError?.field === 'to' ? fieldError.error : undefined}
          onChange={(e) => {
            setTo(e.target.value)
            setFieldError(null)
          }}
        />
        <p className="text-sm text-muted">{t('day.askLeaveNote')}</p>
      </Card>
      {error && <ErrorBanner message={error} />}
    </Page>
  )
}
