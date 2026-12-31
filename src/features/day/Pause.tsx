import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { messageOf, noAnswer } from '../../api/errors'
import { refreshOffers } from '../../api/offers'
import { dayApi, salonKeys, usePause } from '../../api/salon'
import type { PauseView } from '../../api/types'
import { STEP_BACK } from '../../components/movements'
import { Banner, Button, Chip, Sheet } from '../../components/ui'
import { useT } from '../../i18n'
import { addDays, dateTimeIst, istInstant, todayIst } from '../../lib/ist'
import { useNow } from '../../lib/useNow'
import { useReadAgain } from '../../lib/useReadAgain'
import { forgetFailed, lookAtCancel, pauseSent, useFailed } from './cancels'

/** "Add break" and this one: two on the line; or narrow, both beside + Walk-in, and under it where the text is large. */
export const besideWalkIn = (three: boolean) =>
  three ? 'min-h-14 min-w-[5.5rem] flex-1 px-1.5! py-2 text-sm leading-tight' : 'min-h-14 min-w-[7rem] flex-1 px-3 py-2 leading-tight'

type Choice = 'today' | 'hour' | 'tomorrow'

/** When each choice ends: the end of today (the backend's default), an hour from now, or the end of tomorrow. */
export function pauseEnd(choice: Choice, now = new Date()): string | null {
  if (choice === 'today') return null
  if (choice === 'hour') return new Date(now.getTime() + 3600_000).toISOString()
  return istInstant(addDays(todayIst(now), 2), '00:00')
}

/**
 * Until when, as people say it: a pause to the end of a day ends at midnight, and "Thu 24 Dec, 12:00 AM" reads as the wrong night. So
 * that day's last minute is said: "Wed 23 Dec, 11:59 PM".
 */
export function untilText(until: string): string {
  const at = new Date(until)
  const midnight = istInstant(todayIst(at), '00:00')
  return dateTimeIst(Date.parse(midnight) === at.getTime() ? new Date(at.getTime() - 60_000).toISOString() : until)
}

/** Whether online bookings are paused now, and until when. Ticks, so what is said goes away by itself when the pause ends. */
export function usePausedUntil(): string | null {
  const until = usePause().data?.pausedUntil
  const now = useNow()
  return until && new Date(until).getTime() > now ? until : null
}

/**
 * One change to the pause at a time, and what went wrong with it. The answer lost on the way: read again (`notKnown` until then, also when he
 * goes to another day or screen and comes back), and when it was done after all (`paused` as wanted) that is what counts, not the error.
 */
function usePauseChange(wants: 'paused' | 'open', onDone?: () => void) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isPaused = (p: PauseView | null | undefined) => Boolean(p?.pausedUntil) && new Date(p!.pausedUntil!).getTime() > Date.now()
  // (a waiting offer message moves with the pause)
  const always = () => {
    void refreshOffers(qc)
    if (isPaused(qc.getQueryData<PauseView>(salonKeys.pause))) forgetFailed(null)
  }
  const truth = useReadAgain(salonKeys.pause, always, () => {
    if (isPaused(qc.getQueryData<PauseView>(salonKeys.pause)) !== (wants === 'paused')) return
    setError(null)
    onDone?.()
  })
  async function act(call: () => Promise<PauseView>) {
    setBusy(true)
    setError(null)
    const sent = pauseSent()
    try {
      const answer = await call()
      // Signed out meanwhile: nothing is kept for whoever is here now
      if (sent.gone()) return
      await truth.answered()
      qc.setQueryData(salonKeys.pause, answer)
      // A waiting offer message moves with the pause
      void refreshOffers(qc)
      onDone?.()
    } catch (e) {
      if (sent.gone()) return
      // Its question is closed ("can't find you" came over it): told above the tabs, after a look whether it was done all the same
      if (wants === 'paused' && sent.closed()) {
        const now = noAnswer(e) ? await dayApi.pause().catch(() => null) : null
        if (sent.gone()) return
        if (isPaused(now)) {
          qc.setQueryData(salonKeys.pause, now)
          return void refreshOffers(qc)
        }
        sent.keep(e)
        if (noAnswer(e) && !now) truth.lost(e)
        return
      }
      setError(messageOf(e))
      if (noAnswer(e)) truth.lost(e)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, act, notKnown: truth.notKnown, clear: () => setError(null) }
}

/** A pause that is on: said at the top of Today, with the one button that ends it. Owner or helper. */
export function PausedBanner() {
  const t = useT()
  const until = usePausedUntil()
  const { busy, error, act, notKnown } = usePauseChange('open')
  if (!until) return null
  return (
    <>
      <Banner tone="warn">
        <span data-paused className="flex items-center justify-between gap-3">
          {/* Not known whether it still is: then it isn't said */}
          <span role={notKnown ? 'alert' : undefined}>{notKnown ? messageOf(notKnown.error) : t('day.pausedUntil', { time: untilText(until) })}</span>
          <Button variant="secondary" busy={busy} onClick={() => void act(dayApi.resume)} className="min-h-12 px-3 text-sm">
            {t('day.resume')}
          </Button>
        </span>
      </Banner>
      {error && !notKnown && <Banner tone="bad">{error}</Banner>}
    </>
  )
}

/** Where a tap on "Bookings not paused" leads: this button, in sight and with the focus, once for each tap. */
export const toPause = () => ({ state: { toPause: Date.now() } })
let lastShown = 0

/**
 * "Pause bookings" (short: three buttons on one line of a small phone), beside "Add break": a full Saturday, a power cut. No new online bookings for a while; those made and
 * walk-ins carry on. Until when stands there before it is confirmed. Gone while a pause is on: PausedBanner says it, and ends it.
 */
export function PauseButton({ three }: { three: boolean }) {
  const t = useT()
  const until = usePausedUntil()
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState<Choice>('today')
  const { busy, error, act, notKnown, clear } = usePauseChange('paused', () => setOpen(false))
  useEffect(() => (open ? lookAtCancel(null) : undefined), [open])
  const toldAbove = useFailed().some((f) => f.a === null)
  const asked = (useLocation().state as { toPause?: number } | null)?.toPause ?? 0
  const there = until === null
  useEffect(() => {
    const button = document.getElementById('pause-bookings')
    if (!asked || asked === lastShown || !there || !button) return
    lastShown = asked
    // Not again after a reload
    window.history.replaceState({ ...window.history.state, usr: undefined }, '')
    button.scrollIntoView?.({ block: 'center' })
    button.focus({ preventScroll: true })
  }, [asked, there])
  // The hour ends an hour from now: it moves while the question is open
  const now = new Date(useNow())
  if (until && !open) return null
  const ends = pauseEnd(choice, now) ?? istInstant(addDays(todayIst(now), 1), '00:00')
  return (
    <>
      <Button
        id="pause-bookings"
        variant="secondary"
        className={besideWalkIn(three)}
        onClick={() => {
          clear()
          forgetFailed(null)
          setChoice('today')
          setOpen(true)
        }}
      >
        {t('day.pauseShort')}
      </Button>
      {/* He closed the question and it still isn't known whether bookings are paused */}
      {notKnown && !open && !toldAbove && (
        <div className="w-full">
          <Banner tone="bad">{messageOf(notKnown.error)}</Banner>
        </div>
      )}
      <Sheet stepBack={STEP_BACK} open={open} title={t('day.pauseTitle')} onClose={() => setOpen(false)} busy={busy}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Chip selected={choice === 'hour'} onClick={() => setChoice('hour')}>
              {t('day.pauseHour')}
            </Chip>
            <Chip selected={choice === 'today'} onClick={() => setChoice('today')}>
              {t('day.pauseToday')}
            </Chip>
            <Chip selected={choice === 'tomorrow'} onClick={() => setChoice('tomorrow')}>
              {t('day.pauseTomorrow')}
            </Chip>
          </div>
          <p role="status" className="text-lg leading-snug font-semibold">
            {t('day.pauseEndsAt', { time: untilText(ends) })}
          </p>
          <p className="text-sm text-muted">{t('day.pauseExplain')}</p>
          {error && <Banner tone="bad">{error}</Banner>}
          <Button busy={busy} onClick={() => void act(() => dayApi.pauseUntil(pauseEnd(choice)))}>
            {t('day.pause')}
          </Button>
          {/* "Back", not "Cancel": next to Pause, "Cancel" reads as cancelling the day's bookings */}
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t('common.back')}
          </Button>
        </div>
      </Sheet>
    </>
  )
}
