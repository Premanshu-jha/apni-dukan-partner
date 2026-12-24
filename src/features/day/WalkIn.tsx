import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiError, explain, isApiError, messageOf } from '../../api/errors'
import { dayApi, salonKeys, useServices, refreshSalonWork } from '../../api/salon'
import { useShop } from '../../api/shop'
import { Banner, Button, Card, EmptyState, ErrorBanner, ErrorState, Field, Loading, Page } from '../../components/ui'
import { language, useT } from '../../i18n'
import { clock12 } from '../../lib/ist'
import { duration, rupees } from '../../lib/money'
import { ServiceCircle, ServicePrice, ServiceText } from '../../components/ServiceRow'
import { priceNow, walkInTotal } from '../../lib/walkIn'
import { newIdempotencyKey } from './status'
import { addWalkInFor, readWalkInFrom } from './walkInFrom'
import { serviceName } from '../../lib/serviceName'
import { serviceRowLook } from '../../lib/serviceRowLook'
import { FirstTimeHint } from '../guide/FirstTimeHint'
import { unsavedWarning } from '../../lib/unsaved'
import { can } from '../../lib/roles'
import { normalizePhone } from '../../lib/phone'
import { useNumberState, whatsAppKeys } from '../../api/whatsapp'
import { WalkInWhatsApp, walkInWaFields } from './WalkInWhatsApp'
import { walkInPricing, type WalkInPricing } from '../../api/pro'
import { BUSINESS } from '../../lib/business'
import { byReward, CounterLoyaltyLine, useCounterLoyalty } from '../loyalty/counter'

/** The last prices read, for which number and which time. */
export interface LastPrices {
  mobile: string | null
  at: string | null
  pricing: WalkInPricing
}

/**
 * The prices the form shows. Read: as read. A refresh refused (429 TOO_MANY_REQUESTS, 503 SERVICE_BUSY): the last prices
 * only when they were read for this same number and time (`stale`: "Prices may be a minute old"); for another number
 * (its reward may differ) nothing, so the form says the offer wasn't checked and Start goes through the backend's price
 * check (409 PRICE_CHANGED says the total now). Any other failure: nothing, as before.
 */
export function pricesShown(
  q: { data?: WalkInPricing; isError: boolean; error: unknown },
  last: LastPrices | null,
  mobile: string | null,
  at: string | null,
): { pricing: WalkInPricing | undefined; stale: boolean } {
  if (!q.isError) return { pricing: q.data, stale: false }
  const refused = isApiError(q.error, 'TOO_MANY_REQUESTS') || isApiError(q.error, 'SERVICE_BUSY')
  if (refused && last && last.at === at && last.mobile === mobile) return { pricing: last.pricing, stale: true }
  return { pricing: undefined, stale: false }
}

/**
 * How the walk-in prices are read again: every minute, and only while the form is on screen (not while the app is in
 * the background or the tab hidden), never more than once a minute (coming back to the app reads only prices older
 * than that). With a number typed each read counts on the person's 120 number reads an hour (backend f91e838, 21R.23).
 */
export const WALK_IN_PRICES_REFRESH = {
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
  staleTime: 60_000,
} as const

/**
 * A customer at the door without a booking: pick the services, then a barber who is free now, and start (it is in
 * the chair at once). Everyone busy: pick a barber's next free time today and keep it for the customer, who comes back
 * then (the salon tells them the time); the time is taken for online bookings at once.
 * Owner, or someone the owner gave walk-in access. Each service shows its price now (the salon's offer price, with its
 * own crossed out, while an offer applies), and the total at the bottom follows every tick.
 */
/** The most services one walk-in can have (as the backend allows). */
const MAX_SERVICES = 10

export function WalkIn() {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const shop = useShop()
  const services = useServices()
  // From a booking whose 10 minutes are over: its services and person are filled in
  const location = useLocation()
  const [from] = useState(() => readWalkInFrom(location.state))
  const [chosenIds, setPicked] = useState<string[]>(() => from?.services ?? [])
  const [staffId, setStaffId] = useState<string | null>(() => from?.staffId ?? null)
  const [name, setName] = useState('')
  // The customer's number, if they give it, and their own yes to WhatsApp reminders (asked at the counter)
  const [phone, setPhone] = useState('')
  const [whatsappOk, setWhatsappOk] = useState(false)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // After no answer (or a server error) it may have been added: the choice is held as it was, so trying again with
  // the same key gives back that walk-in instead of adding a second one.
  const [held, setHeld] = useState(false)
  // The total the backend said after PRICE_CHANGED (shown to the owner): sent with the next tap, so a price read late
  // or not at all can't refuse the walk-in again. Ticking again forgets it.
  const [toldPrice, setToldPrice] = useState<number | null>(null)
  // One key per walk-in being added: a retry after a lost answer can't add it twice.
  const key = useRef(newIdempotencyKey())
  // Something ticked, typed or picked and not added yet: Back and Help ask first
  const unsaved = chosenIds.join() !== (from?.services ?? []).join() || name.trim() !== '' || phone.trim() !== '' || staffId !== (from?.staffId ?? null)
  // The number as it is stored (10 digits), or null while it isn't a mobile number yet
  const mobile = normalizePhone(phone)
  // The WhatsApp thank-you is on every plan (Premanshu, 21 Dec): the typed number's state is read on every plan, and
  // the backend says whether WhatsApp is set up (`available`)
  const number = useNumberState(mobile, true)

  const active = services.data?.filter((s) => s.active) ?? []
  // A service the owner switched off meanwhile drops out of the choice (it can't be booked any more).
  const picked = chosenIds.filter((id) => active.some((s) => s.id === id))

  const options = useQuery({
    queryKey: ['salon', 'walk-in-options', ...picked],
    queryFn: () => dayApi.walkInOptions(picked),
    enabled: picked.length > 0,
    retry: false,
  })
  // (one filled in from a booking may have no time left today: then nobody is chosen yet)
  const option = options.data?.find((o) => o.staffId === staffId && (o.freeNow || o.startAt))
  // A barber busy now with a free time later today: that time is kept for the customer
  const later = option && !option.freeNow && option.startAt ? option.startAt : null
  // Prices now (or at the kept time), with the salon's offer: read again every minute (an offer's hours start or end
  // while the screen is open), only while the form is on screen
  // With a typed number: priced for that number (Pro's loyalty reward included, worked out by the backend)
  const prices = useQuery({
    queryKey: [...salonKeys.walkInPrices, later ?? 'now', mobile ?? ''],
    queryFn: () => walkInPricing(mobile, later ?? undefined),
    ...WALK_IN_PRICES_REFRESH,
    // A number typed (or a later time picked): the last prices stay on screen while that number's come, so the total
    // doesn't jump; Start waits for them (it would send the other total and get 409 PRICE_CHANGED)
    placeholderData: keepPreviousData,
    enabled: active.length > 0,
    retry: false,
  })
  // The last prices read (and for which number), kept for when a refresh is refused for the lookups' count (429) or
  // busy (503): the number's reads share one count of 120 an hour (backend f91e838), so a refresh may be turned away
  const lastPrices = useRef<LastPrices | null>(null)
  if (prices.data && !prices.isError && !prices.isPlaceholderData) lastPrices.current = { mobile, at: later, pricing: prices.data }
  const { pricing, stale } = pricesShown(prices, lastPrices.current, mobile, later)
  const notAllowed = isApiError(options.error, 'WALK_INS_NOT_ALLOWED') || isApiError(prices.error, 'WALK_INS_NOT_ALLOWED')
  const nobody = isApiError(options.error, 'NO_BARBER_FOR_SERVICES')
  // Prices that couldn't be read again aren't shown as "now": the own prices, with a note saying the offer wasn't checked
  const pricesNow = pricing?.prices
  const pricesUnknown = !notAllowed && !stale && (prices.isError || prices.isPlaceholderData || (prices.isPending && prices.fetchStatus !== 'idle'))
  const chosen = active.filter((s) => picked.includes(s.id))
  const total = walkInTotal(chosen, pricesNow)
  const full = picked.length >= MAX_SERVICES
  // Pro: loyalty at the counter (W08–W11)
  const loyalty = useCounterLoyalty(mobile, pricing?.reward ?? null, pricesNow, picked)
  // Its "4:15 PM" (the option's India time "16:15")
  const laterTime = later && option?.time ? clock12(option.time) : ''

  function toggle(id: string) {
    setPicked((p) => {
      const now = p.filter((x) => active.some((s) => s.id === x))
      return now.includes(id) ? now.filter((x) => x !== id) : now.length >= MAX_SERVICES ? now : [...now, id]
    })
    setStaffId(null)
    setError(null)
    setToldPrice(null)
    // A different walk-in now: a key sent before can't be reused for it.
    key.current = newIdempotencyKey()
  }

  async function add() {
    if (!staffId || busy) return
    if (name.trim().length === 1) {
      setError(t('day.walkInNameTooShort'))
      return
    }
    if (phone.trim() !== '' && !mobile) {
      setPhoneError(t('auth.phoneInvalid'))
      document.getElementById('guest-phone')?.focus()
      return
    }
    setBusy(true)
    setError(null)
    try {
      // The total shown goes with it (the usual prices when the offer couldn't be checked): if the price now differs,
      // nothing is added (409 PRICE_CHANGED) and the screen says the new total
      await addWalkInFor(from?.lateBookingId, key.current, {
        serviceIds: picked,
        staffId,
        name: name.trim() || null,
        expectedPricePaise: toldPrice ?? total.pricePaise,
        ...(later ? { startAt: later } : {}),
        // Sent only when typed (an older backend refuses fields it doesn't know); the WhatsApp fields only as the tick
        // shown asks (none on Start or before the number's state is known: the number keeps what it had)
        ...(mobile ? { phone: mobile, ...walkInWaFields(number.data, whatsappOk) } : {}),
      })
      refreshSalonWork(qc, [salonKeys.customers])
      void qc.invalidateQueries({ queryKey: whatsAppKeys.numbers })
      // Kept for later: Today says once what to tell the customer (the time and with whom; no WhatsApp reminder any more)
      navigate('/salon/day', {
        replace: true,
        ...(later && option ? { state: { walkInKept: { time: laterTime, name: option.name } } } : {}),
      })
    } catch (e) {
      if (isApiError(e, 'PRICE_CHANGED')) {
        const now = (e as ApiError).details?.pricePaise
        setToldPrice(typeof now === 'number' ? now : null)
        setError(
          typeof now === 'number'
            ? t('day.walkInPriceChanged', { price: rupees(now, total.priceIsFrom) })
            : explain(e),
        )
        void prices.refetch()
      } else if (later && isApiError(e, 'BARBER_BUSY')) {
        // The kept time was taken by someone else meanwhile (the backend's English names the barber and the time)
        setError(language() === 'en' ? explain(e) : t('day.walkInKeptTaken'))
      } else {
        setError(explain(e))
      }
      if (isApiError(e, 'BARBER_BUSY') || isApiError(e, 'WALK_IN_TIME_PASSED')) {
        setStaffId(null)
        void options.refetch()
      }
      // A clear refusal (4xx) means nothing was added: the next try is a new walk-in. With no answer, or a server
      // error, it may have been added: keep the key, so trying again gives back that same walk-in.
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        key.current = newIdempotencyKey()
        setHeld(false)
      } else {
        setHeld(true)
      }
    } finally {
      setBusy(false)
    }
  }

  if (shop.status === 'SUSPENDED') return <Page back="/salon/day" title={t('day.walkInTitle')}><Banner tone="bad">{t('day.walkInSuspended')}</Banner></Page>

  return (
    <Page
      back="/salon/day"
      title={t('day.walkInTitle')}
      leaveWarning={unsavedWarning(unsaved)}
      footer={
        active.length > 0 && !notAllowed ? (
          <div className="flex flex-col gap-2">
            <div role="status" aria-label={t('day.walkInTotalLabel')} className="flex flex-col">
              {total.count ? (
                <>
                  <p className="font-semibold">
                    {t('day.walkInTotal', { count: total.count })} ·{' '}
                    {total.listPricePaise != null && (
                      <>
                        <s className="font-normal text-muted">
                          <span className="sr-only">{t('day.srWas')} </span>
                          {rupees(total.listPricePaise, total.priceIsFrom)}
                        </s>{' '}
                        <span className="sr-only">{t('day.srNow')} </span>
                      </>
                    )}
                    <span className={total.listPricePaise != null ? 'text-accent' : ''}>{rupees(total.pricePaise, total.priceIsFrom)}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {total.listPricePaise == null && !total.offer
                      ? t('day.walkInAbout', { duration: duration(total.minutes) })
                      : loyalty.used
                        ? t('day.walkInAboutReward', { duration: duration(total.minutes) })
                      : total.offerUntil
                        ? t('day.walkInAboutOfferTill', { duration: duration(total.minutes), time: clock12(total.offerUntil) })
                        : t('day.walkInAboutOfferToday', { duration: duration(total.minutes) })}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted">{t('day.walkInTickHint')}</p>
              )}
              {stale && <p className="text-sm text-muted">{t('day.pricesMayBeOld')}</p>}
              {pricesUnknown &&
                (prices.isError ? (
                  <p className="text-sm text-warn">
                    {t('day.walkInOfferUnchecked')}{' '}
                    <button type="button" className="font-medium text-link underline" onClick={() => void prices.refetch()}>
                      {t('day.walkInCheckAgain')}
                    </button>
                  </p>
                ) : (
                  <p className="text-sm text-muted">{t('day.walkInCheckingOffer')}</p>
                ))}
            </div>
            {option && (
              <Button busy={busy} disabled={prices.isPlaceholderData} onClick={add}>
                {later ? t('day.walkInKeepWith', { time: laterTime, name: option.name }) : t('day.walkInStartWith', { name: option.name })}
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {/* What this is, always said in one line: a customer at the door, without a booking; or the one who came late */}
      <p className="text-sm text-muted">{t(from?.lateBookingId ? 'day.walkInCameLate' : 'day.walkInIntro')}</p>
      {/* Only where a walk-in can be added (not to a barber the owner hasn't allowed) */}
      <FirstTimeHint screen="walkIn" text={t('guide.hintWalkIn', { free: t('guide.quoted', { text: t('day.freeNow') }) })} show={!services.isPending && active.length > 0 && !notAllowed} />
      {services.isPending ? (
        <Loading />
      ) : services.isError ? (
        <ErrorState message={messageOf(services.error)} onRetry={() => services.refetch()} />
      ) : active.length === 0 ? (
        shop.myRole === 'OWNER' ? (
          // The owner is the one who adds them: one tap there, and back here after
          <EmptyState
            title={t('day.walkInNoServicesTitle')}
            body={t('day.walkInNoServicesBodyOwner')}
            action={
              <Link
                to="/setup/services"
                state={{ from: '/salon/walk-in' }}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-action active:bg-action-deep px-5 font-semibold text-action-ink"
              >
                {t('day.walkInAddServices')}
              </Link>
            }
          />
        ) : (
          <EmptyState title={t('day.walkInNoServicesTitle')} body={t('day.walkInNoServicesBody')} />
        )
      ) : notAllowed ? (
        <EmptyState title={t('day.walkInNotAllowedTitle')} body={t('day.walkInNotAllowedBody')} />
      ) : (
        <>
          <section className="flex flex-col gap-2" aria-label={t('day.services')}>
            <p className="text-sm font-medium text-muted">{t('day.walkInWhat')}</p>
            {full && <p className="text-sm text-muted">{t('day.walkInMaxServices', { max: MAX_SERVICES })}</p>}
            {active.map((s) => {
              const p = priceNow(s, pricesNow)
              const on = picked.includes(s.id)
              // At most this many at once: the rest are quiet until one is ticked off
              const off = full && !on
              return (
                <label key={s.id} className={`flex min-h-14 items-center gap-2.5 rounded-xl ${serviceRowLook(on, off)}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={held || off}
                    onChange={() => toggle(s.id)}
                    className="tick"
                  />
                  <ServiceCircle service={s} quiet={off} />
                  <ServiceText name={serviceName(s.name)} quiet={off}>{duration(s.durationMinutes)}</ServiceText>
                  {p.listPricePaise != null ? (
                    <span className="text-right">
                      <s className="block text-sm text-muted">
                        <span className="sr-only">{t('day.srWas')} </span>
                        {rupees(p.listPricePaise, s.priceIsFrom)}
                      </s>
                      <span className={`font-bold ${off ? 'text-muted' : 'text-accent'}`}>
                        <span className="sr-only">{t('day.srNow')} </span>
                        {rupees(p.pricePaise, s.priceIsFrom)}
                      </span>
                      <span className="block text-xs text-muted">{byReward(pricesNow, s.id) ? t('day.rewardPrice') : p.offerUntil ? t('day.offerTill', { time: clock12(p.offerUntil) }) : t('day.offerToday')}</span>
                    </span>
                  ) : p.offer ? (
                    <span className="text-right">
                      <ServicePrice quiet={off}>{rupees(p.pricePaise, s.priceIsFrom)}</ServicePrice>
                      <span className="block text-xs text-muted">{p.offerUntil ? t('day.offerTill', { time: clock12(p.offerUntil) }) : t('day.offerToday')}</span>
                    </span>
                  ) : (
                    <ServicePrice quiet={off}>{rupees(p.pricePaise, s.priceIsFrom)}</ServicePrice>
                  )}
                </label>
              )
            })}
          </section>

          {picked.length > 0 && (
            <section className="flex flex-col gap-2" aria-label={t('day.barber')}>
              {/* Nobody free now: what to do (keep a later time) said before the list, not under it */}
              {options.data && options.data.length > 0 && !options.data.some((o) => o.freeNow) ? (
                <Banner tone="info">
                  {options.data.some((o) => o.startAt) ? t('day.walkInNobodyFreeNow') : t('day.walkInNoTimeToday')}
                </Banner>
              ) : (
                <p className="text-sm font-medium text-muted">{t('day.walkInWho')}</p>
              )}
              {options.isPending ? (
                <Loading />
              ) : nobody ? (
                <Banner tone="warn">
                  {t('day.walkInNoBarberTogether')}
                  {/* Who does which service is set on each barber's page (the owner changes it; a helper can look) */}
                  {can(shop.myRole).seeSetup && (
                    <Link to="/setup/staff" state={{ from: '/salon/walk-in' }} className="mt-1 flex min-h-11 items-center text-link underline">
                      {t('day.walkInSetWhoDoes')}
                    </Link>
                  )}
                </Banner>
              ) : options.isError ? (
                <ErrorState message={explain(options.error)} onRetry={() => options.refetch()} />
              ) : options.data.length === 0 ? (
                <Banner tone="warn">{t('day.walkInNoBarber')}</Banner>
              ) : (
                options.data.map((o) => (
                  <button
                    key={o.staffId}
                    type="button"
                    aria-pressed={staffId === o.staffId}
                    // Free now: starts now. Busy with a free time later today: that time can be kept for the customer
                    disabled={(!o.freeNow && !o.startAt) || held}
                    onClick={() => {
                      setStaffId(o.staffId)
                      key.current = newIdempotencyKey()
                    }}
                    className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4 py-2 text-left disabled:opacity-50 ${staffId === o.staffId ? 'border-brand bg-brand/10' : 'border-line bg-surface'}`}
                  >
                    <span className="min-w-0 font-medium break-words">{o.name}</span>
                    <span className="flex shrink-0 flex-col items-end text-right text-sm">
                      <span className={o.freeNow ? 'font-semibold text-good' : 'text-muted'}>
                        {o.freeNow ? t('day.freeNow') : o.time ? t('day.busyFreeAt', { time: clock12(o.time) }) : t('day.noTimeLeftToday')}
                      </span>
                      {!o.freeNow && o.startAt && <span className="text-link">{t('day.keepThisTime')}</span>}
                    </span>
                  </button>
                ))
              )}
            </section>
          )}

          {option && (
            <Card className="flex flex-col gap-3">
              {later && <Banner tone="info">{t('day.walkInKeepExplain', { time: laterTime, name: option.name })}</Banner>}
              <Field id="guest-name" label={t('day.walkInNameLabel')} value={name} maxLength={60} disabled={held} onChange={(e) => setName(e.target.value)} />
              <Field
                id="guest-phone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                label={t('day.walkInPhoneLabel')}
                // Pooja's M5: ask first, and how long Clozest keeps it (the privacy policy's walk-in section)
                hint={<PrivacyHint />}
                placeholder={t('auth.phonePlaceholder')}
                value={phone}
                maxLength={16}
                disabled={held}
                error={phoneError ?? undefined}
                onChange={(e) => {
                  // The yes was for the number they gave: a changed number unticks it (Pooja's rule)
                  if (normalizePhone(e.target.value) !== mobile) setWhatsappOk(false)
                  setPhone(e.target.value)
                  setPhoneError(null)
                }}
              />
              {/* Busy lookups (one count for both): one line, under the WhatsApp part when it shows; its Try again asks both */}
              <CounterLoyaltyLine {...loyalty} busy={loyalty.busy && !(mobile && isApiError(number.error, 'SERVICE_BUSY'))} />
              {/* Only with a number, on every plan: the customer's own yes to the one thank-you, asked first */}
              {mobile && (
                <WalkInWhatsApp
                  number={{ data: number.data, isPending: number.isPending, isError: number.isError, error: number.error, refetch: () => { void number.refetch(); if (loyalty.busy) loyalty.retry() } }}
                  ticked={whatsappOk}
                  onTick={setWhatsappOk}
                  disabled={held}
                />
              )}
              {held && <Banner tone="warn">{t('day.walkInHeld')}</Banner>}
              {error && <ErrorBanner message={error} />}
              <p className="text-sm text-muted">{t('day.walkInCheckTotal')}</p>
            </Card>
          )}
          {error && !option && <ErrorBanner message={error} />}
        </>
      )}
    </Page>
  )
}

/**
 * Pooja's M5 hint, its address a real link (Ananya's review): the customers' privacy policy's walk-in section is on
 * the customer site (clozest.in), not this app's own privacy page. The words stay exactly as written.
 */
function PrivacyHint() {
  const t = useT()
  const text = t('day.walkInPhoneHint')
  // Each language's own address (Lakshmi's: clozest.in/privacy?lang=hi#walk-in), linked as written
  const found = /clozest\.in\/privacy(\?lang=[a-z]{2})?#walk-in/.exec(text)
  if (!found) return <>{text}</>
  const shown = found[0]
  // py-5 on the inline link: a tap area of at least 48 px, with no line moved (padding on inline text takes no room)
  return (
    <>
      {text.slice(0, found.index)}
      <a href={`${BUSINESS.customerSite}${shown.slice('clozest.in'.length)}`} target="_blank" rel="noopener noreferrer" className="py-5 text-link underline">
        {shown}
      </a>
      {text.slice(found.index + shown.length)}
    </>
  )
}
