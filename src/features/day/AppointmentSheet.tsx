import { useQueryClient } from '@tanstack/react-query'
import { useContext, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { explain, isApiError } from '../../api/errors'
import { dayApi, useStaff, refreshSalonWork } from '../../api/salon'
import { useShop } from '../../api/shop'
import { useSubscription } from '../../api/subscription'
import type { Appointment, BarberColumn } from '../../api/types'
import { CodeInput } from '../../components/CodeInput'
import { STEP_BACK } from '../../components/movements'
import { Banner, Button, Chip, Sheet, TextArea } from '../../components/ui'
import { dateOfIst, dateTimeIst, timeIst, todayIst } from '../../lib/ist'
import { PriceLine } from './PriceLine'
import { formatPhone } from '../../lib/phone'
import { can } from '../../lib/roles'
import { t, useT } from '../../i18n'
import { useNow } from '../../lib/useNow'
import { AskedHere } from '../help/HowTo'
import { helpHref } from '../help/links'
import { HelpIcon } from '../help/HelpButton'
import { SheetContext } from '../../components/sheetState'
import type { WalkInFrom } from './walkInFrom'
import { GiveChosenWoman, type Giving } from './GiveChosenWoman'
import { askedHere, cameLate, kindText, servicesText, statusText, statusTextOr, TAKEN_OFF, totalPaise, whoText } from './status'

type Mode = 'menu' | 'start' | 'finish' | 'noShow' | 'reassign' | 'cancel' | 'removeBlock'

/** The backend's late allowance (SalonDayService.LATE_ALLOWANCE), used only if an answer has no noShowFrom. */
const LATE_ALLOWANCE_MS = 10 * 60_000

/** A walk-in already in the chair can be cancelled as a mistake only this soon after it started (the backend's rule). */
export const MISTAKE_MINUTES = 15

/**
 * Everything staff can do to one appointment. Each action locks its buttons while it runs (a double tap sends
 * one request). Any refusal reloads the day: usually the customer or someone else changed it first.
 */
export function AppointmentSheet({
  a,
  barbers,
  readOnly,
  gone = false,
  myStaffId = null,
  mayAddWalkIns = true,
  unanswered = false,
  onClose,
  onGiven,
}: {
  a: Appointment
  barbers: BarberColumn[]
  readOnly: boolean
  /** The barber's own profile (from the day), so a barber who sees every column acts only on his own. */
  myStaffId?: string | null
  /** This person may add walk-ins (from the day): else a late booking isn't offered as one. */
  mayAddWalkIns?: boolean
  /** No longer on this day's board (moved by the customer, or given to a barber this person can't see). */
  gone?: boolean
  /** The customer couldn't find the salon and nobody answered: a miss doesn't count for them. */
  unanswered?: boolean
  onClose: () => void
  /** One whose customer chose a woman was given to somebody else: the board says so, and this sheet closes */
  onGiven?: (words: string) => void
}) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const shop = useShop()
  const rights = can(shop.myRole)
  const [mode, setMode] = useState<Mode>('menu')
  const [code, setCode] = useState('')
  const [reason, setReason] = useState('')
  const [target, setTarget] = useState<string | null>(null)
  /** The customer chose a woman: who it is being given to, and whether they have to be asked. null: the list */
  const [giving, setGiving] = useState<Giving | null>(null)
  const [chose, setChose] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  async function run(action: () => Promise<unknown>, message: string) {
    if (busy) return
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await action()
      setDone(message)
      setMode('menu')
    } catch (e) {
      setError(sheetError(e))
      if (isApiError(e, 'WRONG_START_CODE') || isApiError(e, 'START_CODE_LOCKED') || isApiError(e, 'VALIDATION_FAILED')) setCode('')
    } finally {
      setBusy(false)
      // Whatever happened, show the day as the backend has it now.
      refreshSalonWork(qc)
    }
  }

  /**
   * To somebody else. The customer chose a woman and this person isn't shown as one (perhaps since a moment ago): nothing changed, and
   * the step that asks opens. Busy meanwhile: back to who is free. No answer: the step and its tick stay, and a second try is safe.
   */
  async function give(to: BarberColumn, saidYes: boolean) {
    if (busy) return
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await dayApi.reassign(a.id, to.staffId, saidYes)
      const words = woman ? t('lost.givenTold', { name: to.name, customer: whoText(a) }) : t('day.doneReassigned')
      if (woman && onGiven) return onGiven(words)
      setDone(words)
      setMode('menu')
      setGiving(null)
    } catch (e) {
      if (isApiError(e, 'ASK_CUSTOMER_FIRST')) {
        setChose(true)
        setGiving({ to, ask: true, since: true, startsAt: a.startsAt })
      } else {
        setError(sheetError(e))
        if (isApiError(e, 'BARBER_BUSY') || isApiError(e, 'STAFF_NOT_FOUND')) setGiving(null)
      }
    } finally {
      setBusy(false)
      refreshSalonWork(qc)
    }
  }

  /**
   * A late customer is here after all: the booking is marked missed first, so it no longer holds the person's time, then
   * New walk-in opens with its services and person. Marked already (by the backend, someone else, or a try whose answer
   * was lost): straight on. No answer: said here, and the next tap goes on from where it stopped.
   */
  const adding = useRef(false)
  async function addAsWalkIn() {
    // A double tap comes twice before "busy" is drawn: it would open the screen twice, and Back would meet it again
    if (busy || adding.current) return
    adding.current = true
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      if (a.status !== 'NO_SHOW') {
        await dayApi.noShow(a.id).catch((e: unknown) => {
          if (!(isApiError(e, 'WRONG_STATUS') && e.details.reason === 'CHANGED' && e.details.status === 'NO_SHOW')) throw e
        })
      }
      // Who is free was asked while the booking still held the time
      qc.removeQueries({ queryKey: ['salon', 'walk-in-options'] })
      navigate('/salon/walk-in', {
        state: { walkInFrom: { services: a.services.map((s) => s.serviceId), staffId: a.staffId, ...(a.byPhone && a.guestName ? { name: a.guestName } : {}), ...(a.byPhone && a.customerPhone ? { phone: a.customerPhone } : {}), ...(booking ? { lateBookingId: a.id } : {}) } satisfies WalkInFrom },
      })
    } catch (e) {
      adding.current = false
      setError(sheetError(e))
    } finally {
      setBusy(false)
      refreshSalonWork(qc)
    }
  }

  // Each step of the sheet replaces the button that had focus: put focus on the new step's first control. Not when it opens: the
  // customer's name has it then (as in every sheet), so a stray Enter neither calls nor starts anything.
  const body = useRef<HTMLDivElement>(null)
  const at = `${mode} ${giving?.to.staffId ?? ''} ${giving?.ask ?? ''}`
  const stepBefore = useRef(at)
  useEffect(() => {
    if (stepBefore.current === at) return
    stepBefore.current = at
    const step = body.current
    ;(step?.querySelector<HTMLElement>('[data-first]') ?? step?.querySelector<HTMLElement>('input, textarea, button:not([disabled]), a[href]'))?.focus()
  }, [at])

  const total = totalPaise(a)
  const booking = a.kind === 'BOOKING'
  const trial = useSubscription().data?.state === 'TRIAL'
  const block = a.kind === 'BLOCK'
  const confirmed = a.status === 'CONFIRMED'
  const woman = booking && (a.choseWoman === true || chose)
  // Given, but the answer never came (no internet): the board has it now
  const given = woman && mode === 'reassign' && giving !== null && !busy && a.staffId === giving.to.staffId
  const givingNow = woman && mode === 'reassign' && !given && !readOnly
  // One tap of these can't be taken back, or tells the customer, and their button comes where the one before was
  const acts = mode === 'menu' && a.byPhone && confirmed ? 'menu' : mode === 'finish' || mode === 'noShow' || mode === 'removeBlock' ? mode : givingNow && giving && !giving.ask ? `give ${giving.to.staffId}` : undefined
  // Ticks, so "No-show from 4:45 PM" turns on by itself while the sheet is open.
  const now = useNow(15_000)
  const noShowOpen = a.noShowFrom ? now >= new Date(a.noShowFrom).getTime() : false
  // The backend's windows: Start from 15 minutes before until the customer is no longer held (noShowFrom: the start
  // plus the backend's late allowance, 10 minutes); undo a no-show within 24 hours
  const startMs = new Date(a.startsAt).getTime()
  const startFrom = startMs - 15 * 60_000
  const heldUntil = a.noShowFrom ? new Date(a.noShowFrom).getTime() : startMs + LATE_ALLOWANCE_MS
  const startOpen = now >= startFrom && now < heldUntil
  // Past the 10 minutes it is kept: it can't be started any more (the backend refuses it). A customer who comes now is
  // a walk-in: the same services and person, in one tap, on its own day for those who may add one
  const holdOver = a.status === 'CONFIRMED' && a.kind !== 'BLOCK' && now >= heldUntil
  // Also once it is marked missed (the backend does so by itself about a minute later), for the rest of the day
  const asWalkIn = (holdOver || (a.status === 'NO_SHOW' && !block)) && mayAddWalkIns && dateOfIst(a.startsAt) === todayIst()
  const undoOpen = now <= startMs + 24 * 3600_000
  const beforeEnd = now < new Date(a.endsAt).getTime()
  // Only barbers who can take it: working here and doing every one of its services
  const staffList = useStaff().data
  const needs = a.services.map((s) => s.serviceId)
  const others = barbers.filter(
    (b) =>
      b.staffId !== a.staffId &&
      (staffList === undefined ||
        staffList.some((s) => s.id === b.staffId && s.active && needs.every((n) => s.serviceIds.includes(n)))),
  )
  const barberName = barbers.find((b) => b.staffId === a.staffId)?.name

  // Who may do what here (the backend checks the same): a barber works his own column only; a walk-in still in the
  // chair can be fixed (moved, or cancelled in its first 15 minutes) by the owner, a helper or whoever added it.
  const ownerOrHelper = shop.myRole !== 'BARBER'
  const mine = ownerOrHelper || a.staffId === myStaffId
  const inChair = a.status === 'IN_SERVICE'
  const walkInInChair = a.kind === 'WALK_IN' && inChair
  const addedInChair = walkInInChair && a.addedByMe
  const mayFix = rights.cancel || addedInChair
  const mayFinish = mine || addedInChair
  // Counted from when it was put in a chair; moving it to another barber doesn't restart it
  const mistakeUntil = new Date(a.startedAt ?? a.startsAt).getTime() + MISTAKE_MINUTES * 60_000
  const canReassign = mayFix && (confirmed || walkInInChair) && others.length > 0
  const canCancel = mayFix && (confirmed || (walkInInChair && now < mistakeUntil))
  // Booked by phone and not come yet: one tap gives the time back, by whoever may fix it, or wrote it down. Nobody is told
  const canTakeOff = a.byPhone === true && confirmed && (rights.cancel || a.addedByMe)
  const canRemoveBlock =
    block &&
    a.status === 'BLOCKED' &&
    a.blockType !== 'CLOSED' &&
    (a.blockType === 'LEAVE' ? rights.leave : ownerOrHelper || (a.addedByMe && now < startMs))   // a barber: before it starts

  // Help from the booking itself, at the top in every step (the sheet covers the screen's Help, and the code step is
  // where a refusal shows): its number, time and the words the app showed go with it
  const bookingHelp = (
    <SheetButton
      onClick={() =>
        navigate(
          helpHref({
            // Back to this booking's day after sending (not today's)
            from: `/salon/day?date=${dateOfIst(a.startsAt)}`,
            about: a.bookingNo ? t('help.topicBooking', { number: a.bookingNo }) : t('help.topicWalkIn'),
            text:
              `${a.bookingNo ? `${a.bookingNo} · ` : ''}${dateTimeIst(a.startsAt)} · ${servicesText(a)}${barberName ? ` · ${barberName}` : ''}\n` +
              (error ? t('help.errorText', { message: error }) : ''),
            write: true,
          }),
        )
      }
    >
      <HelpIcon />
      {/* The two steps of a chosen woman have a long title: the picture alone, with its name read out */}
      <span className={givingNow ? 'sr-only' : undefined}>{t('help.sheetHelp')}</span>
    </SheetButton>
  )
  return (
    <Sheet stepBack={STEP_BACK}
      open
      busy={busy}
      step={acts}
      title={block ? kindText(a) : givingNow ? (giving?.ask ? t('lost.askFirst', { customer: whoText(a) }) : giving ? t('day.giveTo', { name: giving.to.name }) : t('day.giveToAnother')) : whoText(a)}
      onClose={onClose} help={block ? undefined : bookingHelp}
    >
      <div ref={body} className="flex max-h-[75dvh] flex-col gap-3 overflow-y-auto">
        {givingNow && (
          <p className="text-sm text-muted">{[`${dateTimeIst(a.startsAt)} – ${timeIst(a.endsAt)}`, servicesText(a), barberName, a.bookingNo].filter(Boolean).join(' · ')}</p>
        )}
        <div className="flex flex-col gap-1 text-sm" hidden={givingNow}>
          <p>
            {dateTimeIst(a.startsAt)} – {dateOfIst(a.endsAt) === dateOfIst(a.startsAt) ? timeIst(a.endsAt) : dateTimeIst(a.endsAt)}
            {barberName && ` · ${barberName}`}
          </p>
          {!block && (
            <>
              <p className="text-muted">
                {kindText(a)}
                {a.bookingNo && ` · ${a.bookingNo}`} · {cameLate(a) ? t('day.cameLate') : statusText(a.status)}
              </p>
              <p>{servicesText(a)}</p>
              <p className="font-semibold">
                <PriceLine total={total} />
              </p>
            </>
          )}
          {/* A reward took part of the price off: why, and where the rule is */}
          {!block && total.listPaise != null && <AskedHere ids={['whyHalf']} />}
          {/* The customer chose the barber (design 2.13); kept when the salon gave it to someone else */}
          {!block && a.requestedStaffName && (
            <p className="my-2 rounded-2xl border border-l-4 border-accent/45 border-l-accent bg-bg p-3 font-semibold break-words">
              {t('barber.askedLong', { name: a.requestedStaffName })}
            </p>
          )}
          {a.cancelReason && !cameLate(a) && !(a.byPhone && a.cancelReason === TAKEN_OFF) && <p className="text-muted">{t('day.cancelReasonShown', { reason: a.cancelReason })}</p>}
          {a.status === 'IN_SERVICE' && a.startedWithCode === false && <p className="text-muted">{t('day.startedWithoutCode')}</p>}
          {holdOver ? <Banner tone="warn">{t('day.holdOver')}</Banner> : a.notStarted && confirmed && <Banner tone="warn">{t('day.timeHasStarted')}</Banner>}
        </div>

        {gone && <Banner tone="warn">{t('day.sheetGone')}</Banner>}
        {given ? <Banner tone="good">{t('lost.givenTold', { name: giving.to.name, customer: whoText(a) })}</Banner> : done && <Banner tone="good">{done}</Banner>}
        {error && !given && <Banner tone="bad">{error}</Banner>}

        {readOnly ? null : mode === 'menu' || given ? (
          <div className="flex flex-col gap-2">
            {confirmed && !block && mine && startOpen && (
              <Button onClick={() => (booking ? setMode('start') : run(() => dayApi.start(a.id, {}), t('day.doneStarted')))} busy={busy && !booking}>
                {t('day.start')}
              </Button>
            )}
            {asWalkIn && mine && (
              <Button busy={busy} onClick={() => void addAsWalkIn()}>
                {t('day.addAsWalkIn')}
              </Button>
            )}
            {confirmed && !block && mine && now < startFrom && (
              <p className="text-sm text-muted">{t('day.startOpensAt', { time: timeIst(new Date(startFrom).toISOString()) })}</p>
            )}
            {inChair && mayFinish && beforeEnd && (
              <Button variant="secondary" onClick={() => setMode('finish')}>
                {t('day.doneEarly')}
              </Button>
            )}
            {confirmed && !block && rights.callCustomer && a.customerPhone && (
              <a
                href={`tel:+91${a.customerPhone}`}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-5"
              >
                {t('day.callPhone', { phone: formatPhone(a.customerPhone) })}
              </a>
            )}
            {confirmed && !block && mine && (
              <Button variant="secondary" disabled={!noShowOpen} onClick={() => setMode('noShow')}>
                {noShowOpen ? t('day.markNoShow') : t('day.noShowFrom', { time: timeIst(a.noShowFrom ?? a.startsAt) })}
              </Button>
            )}
            {canReassign && (
              <Button variant="secondary" onClick={() => { setGiving(null); setError(null); setDone(null); setMode('reassign') }}>
                {t('day.giveToAnother')}
              </Button>
            )}
            {walkInInChair && mayFix && !canCancel && (
              <p className="text-sm text-muted">{t('day.inChairTooLong', { minutes: MISTAKE_MINUTES })}</p>
            )}
            {canTakeOff && (
              <Button variant="danger" busy={busy} onClick={() => run(() => dayApi.cancel(a.id, TAKEN_OFF), t('day.doneTakenOff'))}>
                {t('day.takeOff')}
              </Button>
            )}
            {canCancel && !canTakeOff && (
              <Button variant="danger" onClick={() => setMode('cancel')}>
                {booking ? t('day.cancelBooking') : t('day.cancelWalkIn')}
              </Button>
            )}
            {a.status === 'NO_SHOW' && rights.undoNoShow && undoOpen && (
              <Button variant="secondary" busy={busy} onClick={() => run(() => dayApi.undoNoShow(a.id), t('day.doneNoShowUndone'))}>
                {t('day.undoNoShow')}
              </Button>
            )}
            {canRemoveBlock && (
              <Button variant="secondary" onClick={() => setMode('removeBlock')}>
                {a.blockType === 'LEAVE' ? t('day.removeLeave') : t('day.removeBreak')}
              </Button>
            )}
            {block && a.blockType === 'CLOSED' && rights.closures && (
              <Button variant="secondary" onClick={() => navigate('/salon/closures')}>
                {t('day.closedDays')}
              </Button>
            )}
            <Button variant="ghost" onClick={onClose}>
              {t('common.close')}
            </Button>
            {/* His first bookings, in the free trial */}
            {booking && trial && <AskedHere ids={['whoPaysMe']} />}
          </div>
        ) : mode === 'start' ? (
          <div className="flex flex-col gap-3">
            <CodeInput id="start-code" label={t('day.startCodeLabel')} length={4} value={code} onChange={setCode} />
            <p className="text-sm text-muted">{t('day.startCodeHint')}</p>
            {!startOpen && <Banner tone="warn">{now < startFrom ? t('day.startClosedOpensAt', { time: timeIst(new Date(startFrom).toISOString()) }) : t('day.startClosedHoldOver', { time: timeIst(new Date(heldUntil).toISOString()) })}</Banner>}
            <Button busy={busy} missing={!startOpen || code.length === 4 ? null : 'start-code'} disabled={!startOpen} onClick={() => run(() => dayApi.start(a.id, { code }), t('day.doneStarted'))}>
              {t('day.start')}
            </Button>
            {rights.startWithoutCode ? (
              <Button variant="ghost" disabled={busy || !startOpen} onClick={() => run(() => dayApi.start(a.id, { withoutCode: true }), t('day.doneStartedNoCode'))}>
                {t('day.startAnyway')}
              </Button>
            ) : (
              // A barber can't start without the code: who can, said right here (not only in the first-time tips)
              <p className="text-sm text-muted">{t('day.startCodeAskOwner')}</p>
            )}
            <Button variant="ghost" onClick={() => setMode('menu')}>
              {t('common.back')}
            </Button>
          </div>
        ) : mode === 'finish' ? (
          <Confirm
            text={t('day.confirmFinish')}
            action={t('day.doneEarly')}
            busy={busy}
            onYes={() => run(() => dayApi.finish(a.id), t('day.doneFinished'))}
            onNo={() => setMode('menu')}
          />
        ) : mode === 'noShow' ? (
          <Confirm
            text={
              booking
                ? t(unanswered ? 'lost.noShowFree' : 'day.confirmNoShowBooking')
                : t(a.byPhone ? 'day.confirmNoShowPhone' : 'day.confirmNoShowWalkIn')
            }
            action={t('day.markNoShow')}
            busy={busy}
            onYes={() => run(() => dayApi.noShow(a.id), t('day.doneNoShow'))}
            onNo={() => setMode('menu')}
          />
        ) : givingNow ? (
          <GiveChosenWoman
            a={a}
            able={others}
            giving={giving}
            onGiving={(g) => {
              setError(null)
              setGiving(g)
            }}
            busy={busy}
            onGive={(to, saidYes) => void give(to, saidYes)}
            onBack={() => setMode('menu')}
            onCancel={canCancel ? () => setMode('cancel') : undefined}
          />
        ) : mode === 'reassign' ? (
          <div className="flex flex-col gap-3">
            {/* Giving away the barber the customer asked for: we tell the customer, who can keep, move or cancel (2.14) */}
            {askedHere(a) && (
              <p className="rounded-2xl border border-l-4 border-accent/45 border-l-accent bg-bg p-3 text-sm break-words">
                {t('barber.giveWarn', { customer: whoText(a), name: a.requestedStaffName! })}
              </p>
            )}
            <p className="text-sm text-muted">
              {walkInInChair
                ? t('day.reassignInChair')
                : t('day.reassignBooked')}
            </p>
            <div id="give-to" className="flex flex-wrap gap-2 rounded-xl">
              {others.map((b) => (
                <Chip key={b.staffId} selected={target === b.staffId} onClick={() => setTarget(b.staffId)}>
                  {b.name}
                </Chip>
              ))}
            </div>
            <Button busy={busy} missing={target ? null : 'give-to'} onClick={() => void give(others.find((b) => b.staffId === target)!, false)}>
              {t('day.giveTo', { name: others.find((b) => b.staffId === target)?.name ?? '…' })}
            </Button>
            <Button variant="ghost" onClick={() => setMode('menu')}>
              {t('common.back')}
            </Button>
          </div>
        ) : mode === 'cancel' ? (
          <div className="flex flex-col gap-3">
            <TextArea
              id="cancel-reason"
              label={booking ? t('day.cancelReasonSent') : t('day.cancelReason')}
              value={reason}
              maxLength={200}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('day.cancelReasonExample')}
              hint={`${reason.trim().length}/200`}
            />
            <Button
              variant="danger"
              busy={busy}
              disabled={reason.trim().length < 2}
              onClick={() => run(() => dayApi.cancel(a.id, reason.trim()), booking ? t('day.doneCancelledBooking') : t('day.doneCancelled'))}
            >
              {booking ? t('day.cancelBooking') : t('day.cancelWalkIn')}
            </Button>
            <Button variant="ghost" onClick={() => setMode('menu')}>
              {t('common.back')}
            </Button>
          </div>
        ) : (
          <Confirm
            text={t('day.confirmRemoveBlock')}
            action={a.blockType === 'LEAVE' ? t('day.removeLeave') : t('day.removeBreak')}
            busy={busy}
            onYes={() =>
              run(async () => {
                await dayApi.removeBlock(a.staffId, a.id)
                onClose()
              }, t('day.doneRemoved'))
            }
            onNo={() => setMode('menu')}
          />
        )}
      </div>
    </Sheet>
  )
}

/** The words for a refusal here, using the backend's details where they say more than its message. */
export function sheetError(e: unknown): string {
  if (isApiError(e, 'WRONG_START_CODE') && typeof e.details.triesLeft === 'number') {
    const left = e.details.triesLeft
    return t('day.triesLeft', { message: explain(e), count: left })
  }
  if (isApiError(e, 'WRONG_STATUS') && e.details.reason === 'CHANGED' && typeof e.details.status === 'string') {
    return t('day.statusChanged', { status: statusTextOr(e.details.status) })
  }
  return explain(e)
}

function Confirm({ text, action, busy, onYes, onNo }: { text: string; action: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted">{text}</p>
      <Button variant="danger" busy={busy} onClick={onYes}>
        {action}
      </Button>
      <Button variant="ghost" onClick={onNo}>
        {t('common.back')}
      </Button>
    </div>
  )
}

/**
 * The booking's help button in the sheet's header: never while something is on its way, and asking first when a
 * reason or a code was typed (the sheet goes when Help opens).
 */
function SheetButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  const t = useT()
  const sheet = useContext(SheetContext)
  return (
    <button
      type="button"
      className="inline-flex min-h-12 min-w-12 items-center justify-end gap-1.5 px-1 text-right text-sm text-link underline"
      onClick={() => {
        if (sheet?.busy()) return
        if (sheet?.typed() && !window.confirm(t('help.leaveUnsaved'))) return
        onClick()
      }}
    >
      {children}
    </button>
  )
}
