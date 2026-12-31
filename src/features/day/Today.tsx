import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { messageOf } from '../../api/errors'
import { useDay, usePause } from '../../api/salon'
import { useShop } from '../../api/shop'
import type { Appointment, BarberColumn } from '../../api/types'
import { OFFSCREEN_CHEAP } from '../../components/ShowMore'
import { ShapesSwap } from '../../components/motion/ShapesSwap'
import { SHAPES } from '../../components/movements'
import { AboveShape, ButtonShape, DayShapes } from '../../components/Shapes'
import { Banner, Button, Chip, EmptyState, ErrorState, Note, Page, Pill } from '../../components/ui'
import { useMessageNews } from '../../lib/useMessageNews'
import { addDays, clock12, compareTimes, dateOfIst, dayLabel, isDate, timeIst, todayIst } from '../../lib/ist'
import { useTodayIst } from '../../lib/useNow'
import { mayLeave } from '../../lib/leaveGuard'
import { leftAlready } from '../../lib/nav'
import { can } from '../../lib/roles'
import { language, useT } from '../../i18n'
import { AskedHere } from '../help/HowTo'
import { helpHref } from '../help/links'
import { ArrivedNote } from '../../components/ArrivedNote'
import { LoyaltyOnCard } from '../loyalty/LoyaltyOnCard'
import { AlertsLine, DaySummary, isEvening, GoogleListingCard, SlowDayShare, useGoogleCard } from './DayGlance'
import { HandoverOffers } from '../shop/HandoverOffers'
import { InviteOffers } from '../shop/InviteOffers'
import { WaitingFoot, WaitingForVisit } from '../shop/Home'
import { ApprovedCard, useApprovedNews } from '../share/ApprovedCard'
import { LevelsGone, PriceQuestions } from '../setup/PriceGroup'
import { usePriceGroup } from '../../api/priceGroup'
import { usePublicNumber } from '../../api/publicNumber'
import { NumberCard, numberNews } from '../number/NumberCard'
import { CompleteSalonRow } from '../shop/SalonComplete'
import { useSubscriptionNews } from '../subscription/SubscriptionBanner'
import { shopAsk } from '../shop/TeamReasons'
import { RecheckWaiting } from '../shop/RecheckWaiting'
import { AppointmentSheet } from './AppointmentSheet'
import { settleFailed } from './cancels'
import { cardHeight, useCardHeights } from './cardHeights'
import { aboveLook, dayLook, noteAbove, noteDay } from './lastDay'
import { LostCards } from './LostCards'
import { useFocusNext } from '../../lib/focus'
import { useLostWaits, usePutAway, lostKey, wantsAnswer } from './lostKeys'
import { newsNow, stopsBookings } from './news'
import { useSubscription } from '../../api/subscription'
import { besideWalkIn, PauseButton, PausedBanner, usePausedUntil } from './Pause'
import { usePhoneBookable } from './phoneTimes'
import { askedHere, isLive, pillText, servicesText, statusTone, totalPaise, whoText } from './status'
import { NO_ICONS, useServiceIcons, type ServiceIconMap } from './serviceIconMap'
import { ServiceIcon } from '../../components/ServiceIcon'
import { iconOf } from '../../lib/serviceIcons'
import { SetupChecklist, type ChecklistState } from '../guide/SetupChecklist'
import { Tips, tipsKey } from '../guide/Tips'
import { useSeen } from '../guide/storage'
import { useLanguageOffer } from '../guide/languageOffer'
import { PriceLine } from './PriceLine'
import { AskLeaveButton, LeaveSentBanner, LeaveWaitingOnToday } from '../roster/AskLeaveParts'
import { LeaveRequestsCard, useLeaveWaiting } from '../roster/LeaveRequestsCard'
import { LineIcon } from '../../components/LineIcon'
import { useSession } from '../../store/session'

/**
 * How far the board goes back and ahead (customers book up to 30 days ahead; closed days up to 90). Back as far as
 * History reaches (3 years), so a booking opened from History or an old message is shown on its own day, read-only.
 */
export const PAST_DAYS = 3 * 366
export const AHEAD_DAYS = 90
/**
 * With more barbers than this the board opens on the first barber's column with bookings ("Everyone" is a tap away): a big salon's
 * whole day is up to 2,000 cards, too many to draw at once on a cheap phone, while one barber's day is a few dozen.
 */
export const MANY_BARBERS = 6

/**
 * The column the board opens on: everyone, or with more than MANY_BARBERS barbers the first barber with a booking or
 * walk-in that day (breaks and leave don't count), so it never opens on an empty column; everyone if nobody has one.
 */
export function openingColumn(columns: BarberColumn[]): string | 'all' {
  if (columns.length <= MANY_BARBERS) return 'all'
  return columns.find((c) => c.appointments.some((a) => a.kind !== 'BLOCK'))?.staffId ?? 'all'
}

/** The day board with one appointment opened (from the bookings list, a conflict list or a message). */
export function dayLink(a: { id: string; startsAt: string }): string {
  return `/salon/day?date=${dateOfIst(a.startsAt)}&open=${encodeURIComponent(a.id)}`
}

/**
 * The day board: every barber's day (or, for a barber, his own), refreshed every 30 seconds. Tap an appointment
 * to act on it. The date is in the address (?date=), which is also where the backend's messages point; `&open=<id>`
 * opens that appointment once the day is read (or says it isn't on this day).
 *
 * Drawn for big salons (50 barbers, 2,000 cards): nothing here ticks (the date changes by a midnight timer), cards
 * are memoised with a stable handler and their times worked out once per appointment object (a refresh keeps the
 * objects of unchanged appointments, so only changed cards draw again), off-screen cards skip layout and paint, and
 * with many barbers the board opens on one barber's column.
 */
export function Today() {
  const t = useT()
  const shop = useShop()
  const icons = useServiceIcons()
  const rights = can(shop.myRole)
  const [params, setParams] = useSearchParams()
  // Moves on by itself: a board left open overnight shows the new day.
  const today = useTodayIst()
  const asked = params.get('date')
  const date =
    isDate(asked) && asked >= addDays(today, -PAST_DAYS) && asked <= addDays(today, AHEAD_DAYS)
      ? asked
      : today
  const day = useDay(date)
  // null: not chosen yet (everyone, or the first barber when there are many)
  const [chosenBarber, setBarber] = useState<string | 'all' | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const location = useLocation()
  const from: unknown = location.state
  // ?open=<id>: open it once this day is read (`linked`), then take it out of the address so a reload doesn't
  // open it again
  const openParam = params.get('open')
  const [seenParam, setSeenParam] = useState<string | null>(null)
  const [linked, setLinked] = useState<string | null>(null)
  const [notHere, setNotHere] = useState(false)
  /** A booking was just given to somebody else, and its customer told */
  const [given, setGiven] = useState<string | null>(null)
  const givenLine = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!given) return
    window.scrollTo(0, 0)
    givenLine.current?.focus({ preventScroll: true })
  }, [given])
  if (openParam !== seenParam) {
    setSeenParam(openParam)
    if (openParam) {
      setOpenId(openParam)
      setLinked(openParam)
      setNotHere(false)
    }
  }
  useEffect(() => {
    if (!openParam || leftAlready(location)) return
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.delete('open')
        return next
      },
      { replace: true, state: from },
    )
  }, [openParam, setParams, from, location])
  const suspended = shop.status === 'SUSPENDED'
  const waiting = shop.status === 'PENDING_VISIT'
  // Just kept a walk-in for later: what to tell the customer, until they leave Today
  const [phoneKept] = useState(() => (location.state as { phoneKept?: { time: string; name: string } } | null)?.phoneKept)
  const [kept] = useState(() => (location.state as { walkInKept?: { time: string; name: string } } | null)?.walkInKept)
  // Said once: not again on Back or a reload (the page's history entry forgets it)
  useEffect(() => {
    if (kept || phoneKept) window.history.replaceState({ ...window.history.state, usr: undefined }, '')
  }, [kept, phoneKept])
  // What to say to the customer, who is still there or on the phone: in sight, however long the day under it is
  const keptLine = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!kept && !phoneKept) return
    window.scrollTo(0, 0)
    keptLine.current?.focus({ preventScroll: true })
    keptLine.current?.scrollIntoView({ block: 'center' })
  }, [kept, phoneKept])

  // The first-time tips: once per account and role, or again from Help (?tips=1, then out of the address so a
  // reload doesn't open them again)
  const [tipsSeen, markTipsSeen] = useSeen(tipsKey(shop.myRole))
  const [tipsAsked, setTipsAsked] = useState(false)
  const tipsParam = params.get('tips') === '1'
  if (tipsParam && !tipsAsked) setTipsAsked(true)
  useEffect(() => {
    if (!tipsParam || leftAlready(location)) return
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.delete('tips')
        return next
      },
      { replace: true },
    )
  }, [tipsParam, setParams, location])
  // From "Kiran can't find your salon" (messageLinks.ts): its card first. Read afresh, and when there is none any more, that is said
  const lostParam = params.get('lost') === '1'
  const [lostAsked, setLostAsked] = useState<number | null>(null)
  const readAgain = day.refetch
  useEffect(() => {
    if (!lostParam || leftAlready(location)) return
    // A customer stands outside: whatever sheet is open here closes, as with Back, so the card is in front. Something typed in it is
    // asked about first (the bar has asked already); kept, the sheet stays
    if (mayLeave()) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      setLostAsked(Date.now())
    }
    void readAgain()
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.delete('lost')
        return next
      },
      { replace: true },
    )
  }, [lostParam, setParams, readAgain, location])
  const [putAway, onPutAway] = usePutAway()
  const lost = (day.data?.date === date ? (day.data.cantFind ?? []) : []).filter((c) => !putAway.includes(lostKey(c)))
  const lostOver = lostAsked !== null && lost.length === 0 && day.data !== undefined && !day.isFetching && day.dataUpdatedAt > lostAsked
  const lostWaits = lost.some(wantsAnswer)
  useLayoutEffect(() => {
    useLostWaits.setState({ waits: lostWaits })
    return () => useLostWaits.setState({ waits: false })
  }, [lostWaits])
  const lostHere = lost.length > 0
  // Opened for it: in sight, and read out from there, wherever the board was
  useEffect(() => {
    if (lostAsked === null || !lostHere) return
    setLostAsked(null)
    window.scrollTo(0, 0)
    document.getElementById('lost')?.focus({ preventScroll: true })
  }, [lostAsked, lostHere])

  // One piece of news at a time above the bookings (news.ts says which first), so a first open is calm and the day is what
  // shows. The language offer at the top (someone who never chose one) comes first: nothing else until it is answered. A needed
  // setup step waits for no tip (the board is empty until it is done); the tips wait for a day without news (not while waiting
  // for our team or off the app: no booking can arrive yet), then the setup card's good-to-do steps. Helpers and barbers:
  // the tips first (using the board is their job). Tips asked for from Help come at once.
  const languageOffer = useLanguageOffer((s) => s.open)
  const owner = shop.myRole === 'OWNER'
  const group = usePriceGroup(owner && shop.status === 'APPROVED')
  const [approvedNews, approvedTold] = useApprovedNews()
  const focusNext = useFocusNext()
  const subscription = useSubscriptionNews()
  const leaveWaiting = useLeaveWaiting()
  const number = usePublicNumber(owner && shop.type === 'SALON' && !suspended)
  const numberSays = numberNews(number.data, shop.status === 'APPROVED')
  const [alertsOff, setAlertsOff] = useState(false)
  const [checklist, setChecklist] = useState<ChecklistState>('loading')
  const setupCard = shop.myRole !== 'BARBER'
  const live = !suspended && !waiting
  const recheck = live && Boolean(shop.recheckSince)
  const fixAsked = recheck && shopAsk(shop) !== null
  const tipsWait = owner ? checklist === 'loading' || checklist === 'needed' : false
  // The language offer open: the guide's cards and what isn't pressing wait for its answer
  const guide = !languageOffer
  // From "Is this price right?": the question before other news, or that it is over
  const priceNews = useMessageNews('price', group.refetch)
  // Nothing comes above the day before its first answer: the shapes, and then the bookings, stand where they are
  const [read, setRead] = useState(false)
  if (!read && !day.isPending) setRead(true)
  const pressing = newsNow({
    lost: lost.length > 0,
    numberOff: live && numberSays === 'off',
    subscription: live && subscription !== null,
    price: Boolean(group.data?.suggestions.length),
    approved: guide && approvedNews,
    setup: guide && setupCard && owner && !waiting && checklist === 'needed',
    fix: fixAsked,
    leave: leaveWaiting > 0,
    number: live && numberSays === 'ask',
    levels: guide && Boolean(group.data?.levelsGone),
    recheck: recheck && !fixAsked,
    tips: guide && !tipsAsked && !tipsSeen && live && !tipsWait,
    steps: guide && setupCard && !waiting && (checklist === 'good' || checklist === 'needed'),
  })
  const news = !read ? null : priceNews.asked && pressing !== 'lost' && group.data?.suggestions.length ? 'price' : pressing
  // Whether something will stand above the day then: decided once, so that the grey row doesn't change its place while it waits
  const me = useSession((s) => s.user?.id ?? null)
  // This person's last day on this phone: what stood above it has its room from the first frame on, until the day, and what the setup
  // card says, are read
  const [before] = useState(() => (date === today && guide && live && !tipsAsked ? aboveLook(me) : null))
  const [expected] = useState(() => tipsAsked || (before ? before.walkInFirst : guide && !tipsSeen && live))
  const holds = before !== null && (!read || (setupCard && checklist === 'loading'))
  const [priceHere, setPriceHere] = useState(false)
  if (priceNews.asked && group.data?.suggestions.length && !priceHere) setPriceHere(true)
  const priceOver = priceNews.asked && priceNews.read && group.isSuccess && !priceHere
  const priceAsked = news === 'price'
  // Opened from that message: the focus on what it was about, once
  useEffect(() => {
    if (priceNews.asked && priceHere) focusNext('price-question')
    else if (priceOver) focusNext('price-over')
  }, [priceNews.asked, priceHere, priceOver, focusNext])
  // The number and the subscription, both: neither is hidden behind the other
  const plan = useSubscription().data
  const both =
    live && plan && subscription !== null && numberSays !== null && (news === 'numberOff' || news === 'subscription')
      ? stopsBookings({ off: numberSays === 'off', stopsOn: number.data?.stopsOn ?? null }, plan)
      : null
  // What asks something has the screen's one orange button, so "+ Walk-in" is outlined meanwhile
  const asks = lostWaits || priceAsked || news === 'approved' || news === 'numberOff' || news === 'number' || both !== null || (waiting && (alertsOff || numberSays === 'ask'))
  const showTips = read && (tipsAsked || news === 'tips')
  // The salon can take bookings (no needed setup step left): only then is pausing them worth offering. Barbers
  // have no setup card (and can't pause).
  const bookable = !setupCard || checklist === 'good' || checklist === 'none'
  // Not yet known counts as yes: the buttons don't move under the finger once it is
  const offerPause = bookable || checklist === 'loading'
  // Nothing else asking first: room for one growth card
  const calm = live && news === null && !showTips && !languageOffer && (!setupCard || checklist === 'none')
  const google = useGoogleCard(calm && shop.myRole === 'OWNER')
  const googleShows = calm && shop.myRole === 'OWNER' && Boolean(google.data?.show)
  const closeTips = useCallback(() => {
    setTipsAsked(false)
    markTipsSeen()
  }, [markTipsSeen])

  // Not said by an older backend: offered as before, and New walk-in says whether they may
  const mayAddWalkIns = day.data?.mayAddWalkIns ?? true
  const columns = useMemo(() => day.data?.barbers ?? [], [day.data])
  const barber =
    chosenBarber === 'all' || (chosenBarber !== null && columns.some((c) => c.staffId === chosenBarber))
      ? chosenBarber
      : openingColumn(columns)
  const shown = useMemo(() => (barber === 'all' ? columns : columns.filter((c) => c.staffId === barber)), [columns, barber])
  const { ahead, closed } = useMemo(() => {
    const all = shown
      .flatMap((c) => c.appointments.map((a) => ({ a, barber: c.name })))
      .sort((x, y) => compareTimes(x.a.startsAt, y.a.startsAt))
    return { ahead: all.filter((x) => isLive(x.a)), closed: all.filter((x) => !isLive(x.a)) }
  }, [shown])
  const found = useMemo(() => {
    if (!openId) return null
    for (const c of columns) for (const a of c.appointments) if (a.id === openId) return a
    return null
  }, [columns, openId])
  // The linked appointment, once its day is read: open it (in its barber's column when one column is shown), or say
  // it isn't here (moved to another day, cancelled and gone, or given to a barber this person can't see)
  if (linked && day.data && day.data.date === date) {
    setLinked(null)
    if (!found) {
      setOpenId(null)
      setNotHere(true)
    } else if (barber !== 'all' && found.staffId !== barber) {
      setBarber(found.staffId)
    }
  }
  const openCard = useCallback((a: Appointment) => {
    setNotHere(false)
    setGiven(null)
    setOpenId(a.id)
  }, [])
  // The open appointment as last seen: if a refresh no longer has it on this day (the customer moved it, or it was
  // given to a barber this person can't see), the sheet stays with a note instead of vanishing mid-action.
  const [lastOpen, setLastOpen] = useState<Appointment | null>(null)
  if (found && found !== lastOpen) setLastOpen(found)
  const open = found ?? (openId && lastOpen?.id === openId ? lastOpen : null)
  const gone = Boolean(openId && !found && open)

  // Opened from the Dashboard (a day of Visits): a way back to it, kept while the date changes here
  const fromState = (location.state as { from?: unknown } | null)?.from
  const dashboardFrom = typeof fromState === 'string' && fromState.startsWith('/salon/dashboard') ? fromState : null
  // From the bookings in the way of a break, a leave, a closed day or of removing somebody: back to it, with what was chosen there
  const blockFrom = typeof fromState === 'string' && /^\/salon\/(time-off|closures|bookings)\?/.test(fromState) ? fromState : null
  const go = (d: string) => {
    setParams(d === today ? {} : { date: d }, { replace: true, state: location.state })
    setOpenId(null)
    setNotHere(false)
    setGiven(null)
  }

  const actions = columns.length > 0 && !suspended && date >= today && (
    <DayActions columns={shown} date={date} myStaffId={day.data?.myStaffId ?? null} walkIn={mayAddWalkIns} pause={rights.pause && live && offerPause} quiet={asks} />
  )
  useEffect(() => {
    if (!day.data) return
    noteDay(me, day.data)
    settleFailed(day.data)
  }, [me, day.data])
  // The first read of a day: grey in the place of that row and of the names, as far as this person has them
  const look = day.isPending ? dayLook(me) : null
  const names = day.isPending && (look?.names ?? shop.myRole !== 'BARBER')
  const walkInShape = look?.walkIn ?? shop.myRole === 'OWNER'
  const actionShapes = day.isPending && !suspended && date >= today && (
    <ActionShapes date={date} barber={shop.myRole === 'BARBER'} walkIn={walkInShape} pause={rights.pause && live && offerPause} />
  )
  // Under a card, + Walk-in (on a later day + Phone booking) comes before the day and the barbers: in a long language it would else go
  // under the bottom bar
  const actionsFirst = (read && !holds ? news !== null : expected) && date >= today
  // How much stands above an ordinary day is kept for the next first read. Not what is only there this once, nor tomorrow's line in the
  // evening: the next first read is in the morning
  const above = useRef<HTMLDivElement>(null)
  const list = useCardHeights()
  const paused = Boolean(usePause().data?.pausedUntil)
  const ordinary = read && !holds && live && guide && date === today && day.data !== undefined && !lostHere && !lostOver && !tipsAsked && !kept && !phoneKept && !paused
  useEffect(() => {
    const el = above.current
    if (!ordinary || !el || typeof ResizeObserver !== 'function') return
    const look = new ResizeObserver(() => isEvening() || noteAbove(me, { height: el.offsetHeight, walkInFirst: actionsFirst }))
    look.observe(el)
    return () => look.disconnect()
  }, [ordinary, me, actionsFirst])

  return (
    <Page ownHelp>
      {/* The language, Help and the bell are in the top bar (AppHeader) */}
      {dashboardFrom && (
        <Link to={dashboardFrom} className="inline-flex min-h-12 items-center gap-1 self-start text-sm text-link underline">
          <LineIcon name="before" size={18} /> {t('dash.title')}
        </Link>
      )}
      {blockFrom && (
        <Link to={blockFrom} className="inline-flex min-h-12 items-center gap-1 self-start text-sm text-link underline">
          <LineIcon name="before" size={18} /> {t(blockFrom.startsWith('/salon/bookings') ? 'day.bookingsTitle' : blockFrom.startsWith('/salon/closures') ? 'day.closedDays' : blockFrom.includes('kind=LEAVE') ? 'day.addLeaveTitle' : 'day.addBreakTitle')}
        </Link>
      )}
      {/* While our team checks the salon, the blue card says it: the day's name is only read out */}
      <div className={waiting && date === today ? 'sr-only' : 'min-w-0'}>
        <p className="truncate text-sm text-muted">{shop.name}</p>
        <h1 id="the-day" tabIndex={-1} className="font-display text-xl font-bold outline-none">{dayLabel(date)}</h1>
      </div>

      {given && (
        <div ref={givenLine} tabIndex={-1} className="rounded-xl outline-none">
          <Banner tone="good">{given}</Banner>
        </div>
      )}
      <div ref={above} className="flex flex-col gap-4 empty:hidden" style={holds ? { minHeight: before.height } : undefined}>
      <LostCards
        cards={lost}
        date={date}
        barberOf={(id) => columns.find((c) => c.appointments.some((a) => a.id === id))?.name ?? null}
        onOpen={(id) => {
          setNotHere(!columns.some((c) => c.appointments.some((a) => a.id === id)))
          setOpenId(id)
        }}
        onPutAway={onPutAway}
      />
      {lostOver && (
        <Note icon="clock">{t('lost.over')}</Note>
      )}
      <ArrivedNote helpFrom="/salon/day" />
      {suspended && (
        <div className="flex flex-col gap-3">
          <Banner tone="bad">
            {shop.statusReason
              ? t('day.suspendedReason', { name: shop.name, reason: shop.statusReason })
              : t('day.suspended', { name: shop.name })}
          </Banner>
          {/* "Write to us to sort it out": the button right here, the salon and its code already in the message */}
          <Link
            to={helpHref({
              from: '/salon/day',
              write: true,
              about: t('help.topicSuspended'),
              text: t('help.suspendedText', { name: shop.name, code: String(shop.shopCode) }),
            })}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-action active:bg-action-deep px-5 font-semibold text-action-ink"
          >
            {t('help.writeToUs')}
          </Link>
        </div>
      )}
      {waiting && (
        <WaitingForVisit
          onAlertsOff={setAlertsOff}
          steps={
            <>
              {/* Sent before the question was there: without it nobody could book once the salon is live */}
              {numberSays === 'ask' && <NumberCard view={number.data!} quiet={alertsOff} />}
              {setupCard && !languageOffer && <SetupChecklist brief onState={setChecklist} />}
            </>
          }
        />
      )}
      {priceOver && (
        <div id="price-over" tabIndex={-1} className="scroll-mt-20 rounded-xl outline-none">
          <Note icon="check">{t('group.questionOver')}</Note>
        </div>
      )}
      {/* The one piece of news */}
      {(news === 'price' || group.data) && <PriceQuestions view={group.data} hidden={news !== 'price'} />}
      {both?.map((what) => (what === 'number' ? <NumberCard key={what} view={number.data!} /> : <Fragment key={what}>{subscription}</Fragment>))}
      {!both && (news === 'numberOff' || news === 'number') && <NumberCard view={number.data!} />}
      {news === 'approved' && <ApprovedCard onDone={approvedTold} onLater={() => { approvedTold(); focusNext('the-day') }} />}
      {news === 'levels' && group.data && <LevelsGone view={group.data} />}
      {!both && news === 'subscription' && subscription}
      {(news === 'fix' || news === 'recheck') && <RecheckWaiting />}
      {news === 'leave' && <LeaveRequestsCard />}
      {/* A request to take over a shop (this one, as its helper or barber, or another) */}
      {shop.myRole !== 'OWNER' && <HandoverOffers quiet />}
      {/* An invitation to another shop (accepting says to leave this one first) */}
      {shop.myRole !== 'OWNER' && <InviteOffers />}
      {(phoneKept || kept) && (
        <div ref={keptLine} tabIndex={-1} className="rounded-xl outline-none">
          <Banner tone="good">
            <p>{phoneKept ? t('day.phoneKept', { time: phoneKept.time, name: phoneKept.name }) : t('day.walkInKeptDone', { time: kept!.time, name: kept!.name })}</p>
          </Banner>
        </div>
      )}
      {/* Grow: a barber's leave request just sent (L04) */}
      <LeaveSentBanner />
      {showTips && <Tips role={shop.myRole} onClose={closeTips} startOpen={tipsAsked} />}
      {setupCard && !waiting && <SetupChecklist hidden={!read || languageOffer || showTips || (news !== null && news !== 'setup' && news !== 'steps')} onState={setChecklist} />}
      {/* Whether a booking will ring this phone: beside the news, never in its place */}
      {live && !languageOffer && <AlertsLine hidden={!read} oneLine={both !== null} />}
      {/* The owner's: his salon isn't on Google Maps yet (people searching Google can't find it). One growth card at a
          time, after the setup card's steps: Google's, else the slow-day share */}
      {googleShows && <GoogleListingCard name={shop.name} address={`${shop.addressLine}, ${shop.area}`} city={shop.city} pincode={shop.pincode} />}
      {/* Paused: always said here, with Resume ("Pause bookings" is beside "Add break") */}
      {!suspended && !waiting && rights.pause && <PausedBanner />}
      {/* The day at a glance (and tomorrow's from 6 pm), on today's board; news takes its place, so never three boxes above the day */}
      {!suspended && !waiting && news === null && date === today && day.data && columns.length > 0 && (
        <DaySummary
          columns={columns}
          own={day.data.myStaffId !== null && columns.length === 1}
          onTomorrow={() => go(addDays(today, 1))}
        />
      )}
      {holds && <AboveShape />}
      </div>
      {/* Nothing more booked today: one tap to bring customers in */}
      {calm && !googleShows && bookable && rights.seeSetup && date === today && day.data && columns.length > 0 && (
        <SlowDayShare columns={columns} />
      )}

      {actionsFirst && (actions || (actionShapes && <span aria-hidden>{actionShapes}</span>))}
      <div className="flex items-center gap-2">
        <Button variant="secondary" aria-label={t('day.previousDay')} onClick={() => go(addDays(date, -1))} disabled={date <= addDays(today, -PAST_DAYS)}>
          <LineIcon name="before" size={20} />
        </Button>
        <Button variant="secondary" className="flex-1" aria-current={date === today ? 'date' : undefined} onClick={() => go(today)}>
          {date === today ? t('day.todayButton') : t('day.backToToday')}
        </Button>
        <Button variant="secondary" aria-label={t('day.nextDay')} onClick={() => go(addDays(date, 1))} disabled={date >= addDays(today, AHEAD_DAYS)}>
          <LineIcon name="chevron" size={20} />
        </Button>
      </div>

      {notHere && (
        <Banner tone="warn">{t('day.notOnBoard')}</Banner>
      )}
      {day.isError && day.data !== undefined && (
        <Banner tone="warn">{t('day.refreshFailed', { message: messageOf(day.error) })}</Banner>
      )}
      {day.isError && day.data === undefined ? (
        <ErrorState message={messageOf(day.error)} onRetry={() => day.refetch()} />
      ) : !day.isPending && columns.length === 0 && waiting ? null : (
      // The first read of a day only: a refresh keeps what stands there
      <ShapesSwap loading={day.isPending} shapes={<DayShapes names={names} actions={!actionsFirst && actionShapes} />} {...SHAPES} className="flex flex-col gap-4">
      {day.isPending ? null : columns.length === 0 ? (
        <EmptyState
          title={t('day.noBarbersTitle')}
          body={rights.editSetup ? t('day.noBarbersOwner') : t('day.noBarbersOther')}
          action={
            // While the setup card has a needed step, it is the one next step: no second "Add barbers" here
            rights.editSetup && checklist !== 'needed' ? (
              <Link to="/setup/staff" className="text-link underline">
                {t('day.addBarbers')}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          {columns.length > 1 && (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-scroll-x role="group" aria-label={t('day.showBarber')}>
              <Chip selected={barber === 'all'} onClick={() => setBarber('all')}>
                {t('day.everyone')}
              </Chip>
              {columns.map((c) => (
                <Chip key={c.staffId} selected={barber === c.staffId} onClick={() => setBarber(c.staffId)}>
                  {c.name}
                </Chip>
              ))}
            </div>
          )}
          {!actionsFirst && actions}
          {/* Grow: the barber's leave request waiting for the owner (L04), under the action row */}
          {!suspended && date >= today && day.data?.myStaffId != null && <LeaveWaitingOnToday />}
          {ahead.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-full bg-raised">
                <LineIcon name="bookings" size={28} />
              </span>
              <p className="font-semibold">{date === today ? t('day.nothingToday') : t('day.nothingThisDay')}</p>
            </div>
          ) : (
            <ul ref={list} className="flex flex-col gap-2">
              {ahead.map(({ a, barber: name }) => (
                <li key={a.id} className={OFFSCREEN_CHEAP} {...cardHeight(a.id)}>
                  <AppointmentCard a={a} barber={columns.length > 1 && barber === 'all' ? name : null} onOpen={openCard} icons={icons} />
                </li>
              ))}
            </ul>
          )}
          {/* A new salon's empty day, in its free trial: is something wrong? */}
          {ahead.length === 0 && closed.length === 0 && live && bookable && news !== 'approved' && date === today && plan?.state === 'TRIAL' && <AskedHere ids={['noBookings']} />}
          {/* The barbers' hours under the bookings: + Walk-in and the day's first bookings come first on a small phone */}
          <Hours columns={shown} />
          {closed.length > 0 && (
            <details className="rounded-2xl border border-line bg-surface p-3">
              <summary className="cursor-pointer text-sm text-muted">{t('day.closedSummary', { count: closed.length })}</summary>
              <ul className="mt-3 flex flex-col gap-2">
                {closed.map(({ a, barber: name }) => (
                  <li key={a.id} className={OFFSCREEN_CHEAP}>
                    <AppointmentCard a={a} barber={columns.length > 1 && barber === 'all' ? name : null} onOpen={openCard} icons={icons} />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      </ShapesSwap>
      )}

      {/* A salon from before this round: its kind, level and inside photos, once, for the owner (4.22) */}
      {!suspended && !waiting && checklist !== 'needed' && checklist !== 'loading' && <CompleteSalonRow />}
      {/* Loyalty is on (once, the owner): under the day, so + Walk-in and the first bookings stay on the first screen */}
      {!suspended && news !== 'approved' && <LoyaltyOnCard />}
      {waiting && <WaitingFoot />}

      {open && (
        <AppointmentSheet
          key={open.id}
          a={open}
          barbers={columns}
          readOnly={suspended || gone}
          gone={gone}
          myStaffId={day.data?.myStaffId ?? null}
          mayAddWalkIns={mayAddWalkIns}
          unanswered={day.data?.cantFind?.some((c) => c.appointmentId === open.id && c.state === 'NOBODY_ANSWERED' && !c.countsAsMissed)}
          onClose={() => setOpenId(null)}
          onGiven={(words) => {
            setOpenId(null)
            setGiven(words)
          }}
        />
      )}
    </Page>
  )
}

function Hours({ columns }: { columns: BarberColumn[] }) {
  const t = useT()
  return (
    <ul className="flex flex-col gap-1 text-sm text-muted">
      {columns.map((c) => (
        <li key={c.staffId}>
          <span className="text-ink">{c.name}</span> ·{' '}
          {c.hours.length ? c.hours.map((h) => `${clock12(h.start)}–${clock12(h.end)}`).join(', ') : t('day.offThisDay')}
        </li>
      ))}
    </ul>
  )
}

/**
 * Walk-in (today only, and only for those who may add one; on a later day that can be booked, "+ Phone booking" for that day) and a break for the barber shown, or for himself. `pause`: today, beside
 * the break, whoever may pause online bookings (owner, helper), once customers can book. `quiet`: a card above asks for something,
 * with the one orange button.
 */
function DayActions({ columns, date, myStaffId, walkIn, pause, quiet }: { columns: BarberColumn[]; date: string; myStaffId: string | null; walkIn: boolean; pause: boolean; quiet: boolean }) {
  const t = useT()
  const navigate = useNavigate()
  // A barber adds breaks for himself only (the backend tells the app which profile is his), today or tomorrow; the
  // owner and helpers for the barber on screen, or pick one on the next screen.
  const todayDate = todayIst()
  const today = date === todayDate
  const phone = usePhoneBookable(date, todayDate, walkIn)
  const barber = myStaffId !== null
  const offersPause = today && pause
  // On, the pause is said above with its own button, and there are two again; two also for a helper who may not add walk-ins
  const three = usePausedUntil() === null && offersPause && walkIn
  const showBreak = barber ? date <= addDays(todayDate, 1) : columns.length > 0
  const breakFor = myStaffId ?? (columns.length === 1 ? columns[0].staffId : null)
  return (
    // Walk-in takes the room (its name on one line, what it is for under it); Add break is narrower, and drops under it
    // when both don't fit. With "Pause bookings" there are three, narrower, on one line (a small phone's first screen has the first booking too)
    <div className="flex flex-wrap gap-2">
      {today && walkIn && (
        // Says what it is for under its name: a customer at the door, without a booking
        <Button
          data-walk-in
          variant={quiet ? 'secondary' : 'primary'}
          className={`${WALK_IN_LOOK} ${walkInRoom(three)}`}
          aria-label={`${t('day.addWalkIn')}, ${t('day.addWalkInSub')}`}
          onClick={() => navigate('/salon/walk-in')}
        >
          <span className="whitespace-nowrap">{t('day.addWalkIn')}</span>
          <span className="text-xs font-normal opacity-90">{t('day.addWalkInSub')}</span>
        </Button>
      )}
      {phone && (
        <Button data-phone-booking variant={quiet ? 'secondary' : 'primary'} className={PHONE_LOOK} onClick={() => navigate('/salon/walk-in', { state: { phoneDay: date } })}>
          {t('day.addPhone')}
        </Button>
      )}
      {showBreak && (
        <Button
          variant="secondary"
          className={besideWalkIn(three)}
          onClick={() => navigate(`/salon/time-off?${breakFor ? `staff=${breakFor}&` : ''}date=${date}`)}
        >
          {t('day.addBreak')}
        </Button>
      )}
      {offersPause && <PauseButton three={three} />}
      {/* Grow: a barber asks the owner for leave, its own button beside Add break (L01); gone while one waits */}
      {barber && <AskLeaveButton />}
    </div>
  )
}

/** Where DayActions will stand, piece by piece as it decides them, before the day is read (Shapes.tsx). */
function ActionShapes({ date, barber, walkIn, pause }: { date: string; barber: boolean; walkIn: boolean; pause: boolean }) {
  const t = useT()
  const todayDate = todayIst()
  const today = date === todayDate
  const phone = usePhoneBookable(date, todayDate, walkIn)
  const offersPause = today && pause
  const paused = usePausedUntil() !== null
  const three = !paused && offersPause && walkIn
  return (
    <span data-action-shapes className="flex flex-wrap gap-2">
      {today && walkIn && <ButtonShape words={t('day.addWalkIn')} small={t('day.addWalkInSub')} className={`${WALK_IN_LOOK} px-5 ${walkInRoom(three)}`} />}
      {phone && <ButtonShape words={t('day.addPhone')} className={`${PHONE_LOOK} px-5 py-2`} />}
      {(!barber || date <= addDays(todayDate, 1)) && <ButtonShape words={t('day.addBreak')} className={besideWalkIn(three)} />}
      {offersPause && !paused && <ButtonShape words={t('day.pauseShort')} className={besideWalkIn(three)} />}
    </span>
  )
}

/** The two main buttons' room in the row, for them and for their shapes. */
const WALK_IN_LOOK = 'min-h-14 min-w-[11rem] flex-col gap-0! py-2 text-center leading-tight'
const PHONE_LOOK = 'min-h-14 min-w-[11rem] flex-[2] leading-tight'
const walkInRoom = (three: boolean) => (three ? 'min-w-[7.5rem]! flex-[1.4] px-2!' : 'flex-[2]')

interface CardTimes {
  start: string
  end: string
  /** Leave or a closed day over several days: its first and last date instead of two midnights */
  firstDay: string | null
  lastDay: string | null
}

/** Each appointment's times, worked out once per appointment object (date formatting is the costly part of a card). */
const cardTimesCache = new WeakMap<Appointment, CardTimes & { lang: string }>()

export function cardTimes(a: Appointment): CardTimes {
  const held = cardTimesCache.get(a)
  if (held && held.lang === language()) return held
  const firstDay = dateOfIst(a.startsAt)
  const t: CardTimes =
    firstDay === dateOfIst(a.endsAt)
      ? { start: timeIst(a.startsAt), end: timeIst(a.endsAt), firstDay: null, lastDay: null }
      : { start: '', end: '', firstDay, lastDay: dateOfIst(new Date(new Date(a.endsAt).getTime() - 1).toISOString()) }
  const held2 = { ...t, lang: language() }
  cardTimesCache.set(a, held2)
  return held2
}

/**
 * One appointment on the board or in the bookings list. Memoised: `onOpen` must be the same function from one draw
 * to the next (it gets the appointment), so a refresh draws only the cards whose appointment changed.
 */
export const AppointmentCard = memo(function AppointmentCard({
  a,
  barber,
  onOpen,
  icons = NO_ICONS,
}: {
  a: Appointment
  barber: string | null
  onOpen: (a: Appointment) => void
  /** The salon's own picture for each service id (useServiceIcons); without one, the picture its name fits. */
  icons?: ServiceIconMap
}) {
  const total = totalPaise(a)
  const block = a.kind === 'BLOCK'
  const times = cardTimes(a)
  const t = useT()
  return (
    <button
      type="button"
      onClick={() => onOpen(a)}
      className={`flex w-full gap-3 rounded-2xl border p-3 text-left transition hover:bg-raised ${a.notStarted ? 'border-warn/60' : 'border-line'} ${block ? 'bg-raised/60' : 'bg-surface'} ${isLive(a) ? '' : 'opacity-70'}`}
    >
      {/* As wide as its times: neither ever breaks. Several days are words, which may */}
      <span className={`flex shrink-0 flex-col text-sm ${times.firstDay === null || times.lastDay === null ? 'min-w-[4.5rem] whitespace-nowrap' : 'w-[4.5rem]'}`}>
        {times.firstDay === null || times.lastDay === null ? (
          <>
            <span className="font-semibold">{times.start}</span>
            <span className="text-muted">{times.end}</span>
          </>
        ) : (
          // Leave or a closed day over several days: its days, not two midnights
          <>
            <span className="font-semibold">{dayLabel(times.firstDay)}</span>
            <span className="text-muted">{t('day.toDay', { day: dayLabel(times.lastDay) })}</span>
          </>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          {/* The status stands beside the name, or under it when both don't fit on one line: a name breaks between its
              words only (inside one only when that word alone is wider than the card) */}
          <span className="max-w-full min-w-0 font-semibold break-words">{whoText(a)}</span>
          {!block && <Pill tone={statusTone(a)}>{pillText(a)}</Pill>}
        </span>
        {/* The pictures inline before the services (not alone on their own line); the services at most two lines;
            the price on its own line, so it always shows (several services in a long language would push it out of a
            clamped line). The sheet lists every service in full */}
        {!block && (
          <>
            <span className="flex items-start gap-2">
              {a.services.length > 0 && <CardServiceIcons a={a} icons={icons} />}
              <span className="line-clamp-2 min-w-0 text-sm break-words text-muted">
                {a.byPhone ? (
                  <>
                    <span className="mr-1 inline-block align-[-0.15em] text-link">
                      <LineIcon name="phone" size={15} />
                    </span>
                    <span className="font-semibold text-ink">{t('day.kindPhone')}</span> · {servicesText(a)}
                  </>
                ) : a.kind === 'WALK_IN' ? t('day.cardWalkInServices', { services: servicesText(a) }) : servicesText(a)}
              </span>
            </span>
            <PriceLine total={total} className="text-sm" />
          </>
        )}
        {/* The customer asked for this barber (and it is still with him): said in the light orange, also in one barber's
            own column. Given to someone else since: his name as usual */}
        {askedHere(a) ? (
          <span className="text-xs font-semibold break-words text-accent">{t('barber.asked', { name: a.requestedStaffName! })}</span>
        ) : (
          barber && <span className="text-xs text-muted">{barber}</span>
        )}
      </span>
    </button>
  )
})

/**
 * The services' pictures on a card (at most 3, one per kind), so whoever can't read the names still sees what the
 * customer is in for. Hidden from screen readers: the services line says it.
 */
function CardServiceIcons({ a, icons }: { a: Appointment; icons: ServiceIconMap }) {
  const kinds = [...new Set(a.services.map((s) => iconOf({ name: s.name, icon: icons.get(s.serviceId) })))].slice(0, 3)
  return (
    <span className="flex h-5 shrink-0 items-center gap-1.5 text-muted" data-testid="card-service-icons">
      {kinds.map((icon) => (
        <ServiceIcon key={icon} icon={icon} size={18} />
      ))}
    </span>
  )
}
