import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { offerKeys, offersApi, refreshOffers, type NewOffer as NewOfferBody, type OfferPreview, type OfferView } from '../../api/offers'
import { useSalonHours, useServices, useSettings } from '../../api/salon'
import { fieldError, isApiError, messageOf } from '../../api/errors'
import { Banner, Button, Card, Chip, ErrorState, Field, Loading, Page, Switch } from '../../components/ui'
import { useT } from '../../i18n'
import { CUSTOMER_APP_ON_PLAY } from '../../lib/config'
import { addDays, hhmmIst, todayIst } from '../../lib/ist'
import { rupees } from '../../lib/money'
import { checkOffer, endTime, MAX_DAYS_AHEAD, offerPrice, offerWhen } from './offerText'
import { serviceName } from '../../lib/serviceName'
import { unsavedWarning } from '../../lib/unsaved'
import { PreviewPrices } from './PreviewPrices'
import { messageWhen, previewMessageText } from './messageText'
import { groupedHours } from './groupedHours'
import { cameFrom } from '../shop/Register'
import { longDate, shortClock } from '../dashboard/dashText'
import { LineIcon } from '../../components/LineIcon'

/** The offer in the list is this very one (a lost answer, then a second tap). */
function sameOffer(o: OfferView, b: NewOfferBody): boolean {
  return (
    o.percentOff === b.percentOff &&
    o.startsOn === b.startsOn &&
    o.endsOn === b.endsOn &&
    (o.from ?? undefined) === b.from &&
    (o.until ?? undefined) === b.until &&
    [...o.serviceIds].sort().join() === [...b.serviceIds].sort().join()
  )
}

const PERCENTS = [10, 15, 20, 25, 30]

/** The fields whose errors show under them; any other error shows above the button. */
const FIELDS = ['percentOff', 'serviceIds', 'startsOn', 'endsOn', 'from', 'until']

/**
 * A new offer (owner only): the discount, its services, its days and (if he likes) its hours, which must lie inside
 * the opening hours. "See preview" shows both prices and how many past customers will be told; "Publish and send"
 * publishes it and the message goes at once. Changing anything after the preview asks for a new one.
 */
export function NewOffer() {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const services = useServices()
  const hours = useSalonHours()
  const settings = useSettings()
  const today = todayIst()
  const location = useLocation()
  // From the Dashboard's quiet time: that day and those hours, at 10%, on every service
  const [prefill] = useState(() => (location.state as { prefill?: { date: string; from: string; until: string } } | null)?.prefill ?? null)
  const opened = {
    percent: prefill ? '10' : '20',
    startsOn: prefill?.date ?? today,
    endsOn: prefill?.date ?? addDays(today, 2),
    from: prefill?.from ?? '',
    until: prefill?.until === '24:00' ? '00:00' : (prefill?.until ?? ''),
  }
  // The field as typed (empty while being changed); the number from it
  const [percentText, setPercentText] = useState(opened.percent)
  const percentOff = percentText.trim() === '' ? Number.NaN : Number(percentText)
  const [allServices, setAll] = useState(true)
  const [serviceIds, setServiceIds] = useState<string[]>([])
  const [startsOn, setStartsOn] = useState(opened.startsOn)
  const [endsOn, setEndsOn] = useState(opened.endsOn)
  const [someHours, setSomeHours] = useState(prefill !== null)
  const [from, setFrom] = useState(opened.from)
  const [until, setUntil] = useState(opened.until)
  const [preview, setPreview] = useState<OfferPreview | null>(null)
  const [busy, setBusy] = useState(false)
  // It passed 8:35 PM while he was reading: the message now waits till morning, said before he publishes
  const [late, setLate] = useState(false)
  // When the preview on screen was read: one older than 10 minutes is read again before publishing
  const [readAt, setReadAt] = useState(0)
  const [error, setError] = useState<unknown>(null)
  // Back where it was opened from (Today's setup card), else the offers
  const back = cameFrom(location, '/salon/offers')
  // Anything changed from how the form opened, not published yet: Back and Help ask first
  const unsaved =
    percentText !== opened.percent || !allServices || serviceIds.length > 0 || startsOn !== opened.startsOn || endsOn !== opened.endsOn ||
    someHours !== (prefill !== null) || from !== opened.from || until !== opened.until

  const active = (services.data ?? []).filter((s) => s.active)
  const lastEnd = addDays(today, MAX_DAYS_AHEAD)
  // Customers can book this many days ahead (the salon's booking rule): an offer must start inside that. Not read
  // (yet): no guess here, the backend checks it (409 OFFER_TOO_FAR)
  const lastStart = settings.data ? addDays(today, settings.data.maxDaysAhead) : lastEnd
  const problem = checkOffer({ percentOff, startsOn, endsOn, someHours, from, until, allServices, serviceIds, today, lastEnd, lastStart })
  const body: NewOfferBody = {
    percentOff,
    serviceIds: allServices ? [] : serviceIds,
    startsOn,
    endsOn,
    ...(someHours ? { from, until: endTime(until) } : {}),
  }
  /** Every change: the preview no longer matches, and an old error no longer applies. */
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPreview(null)
    setLate(false)
    setError(null)
  }

  const when = offerWhen({ startsOn, endsOn, from: someHours ? from : null, until: someHours ? endTime(until) : null })

  async function run(publish: boolean) {
    setBusy(true)
    setError(null)
    try {
      if (publish) {
        const m = preview?.message
        const nightNow = hhmmIst(new Date().toISOString()) >= '20:35'
        if (m && (Date.now() - readAt > 10 * 60_000 || (m.goes && m.now && nightNow))) {
          const again = await offersApi.preview(body)
          const n = again.message
          // Anything other than what he read: show it, and let him tap again. A time "now" moves by itself
          if (n && (n.goes !== m.goes || n.now !== m.now || (!m.now && n.at !== m.at) || n.afterAnother !== m.afterAnother)) {
            setPreview(again)
            setReadAt(Date.now())
            setLate(n.goes && !n.now && !n.afterAnother && nightNow)
            return
          }
        }
        const done = await offersApi.publish(body)
        await refreshOffers(qc)
        navigate('/salon/offers', { replace: true, state: { published: done.notified, message: done.message } })
        return
      }
      setLate(false)
      setPreview(await offersApi.preview(body))
      setReadAt(Date.now())
    } catch (e) {
      // Published already (the first tap's answer was lost, then this one overlapped it): go to the list as published
      if (publish && isApiError(e, 'OFFER_OVERLAPS')) {
        const list = await qc.fetchQuery({ queryKey: offerKeys.list, queryFn: offersApi.list, staleTime: 0 }).catch(() => [])
        // Only one made in the last two minutes (a forgotten old one isn't "just published")
        const same = list.find(
          (o) => o.offer.id === e.details.offerId && sameOffer(o.offer, body) && Date.now() - Date.parse(o.createdAt) < 120_000,
        )
        if (same) {
          navigate('/salon/offers', { replace: true, state: { published: same.notified, message: same.message } })
          return
        }
      }
      setError(e)
      setPreview(null)
    } finally {
      setBusy(false)
    }
  }

  if (services.isPending || hours.isPending) return <Page back={back} title={t('offers.newOffer')}><Loading /></Page>
  if (services.isError || hours.isError) {
    return (
      <Page back={back} title={t('offers.newOffer')}>
        <ErrorState message={messageOf(services.error ?? hours.error)} onRetry={() => { void services.refetch(); void hours.refetch() }} />
      </Page>
    )
  }

  // An older backend sends no `message`: the preview then says what it always did
  const message = preview?.message
  const sendsNow = message ? message.goes && message.now && !message.afterAnother : preview?.lowerServices !== 0 && preview?.customers !== 0
  const closedToday = isApiError(error, 'NO_OPEN_TIME') && endsOn === today

  const toggle = (id: string) => change(setServiceIds)(serviceIds.includes(id) ? serviceIds.filter((x) => x !== id) : [...serviceIds, id])
  return (
    <Page back={back} title={t('offers.newOffer')} leaveWarning={unsavedWarning(unsaved)}>
      {prefill && (
        <Banner tone="info" live={false}>
          {t('offers.filledIn', { date: longDate(prefill.date), from: shortClock(prefill.from), to: shortClock(prefill.until) })}
        </Banner>
      )}
      <Card className="flex flex-col gap-3">
        <p className="font-medium" id="percent-label">{t('offers.discount')}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="percent-label">
          {PERCENTS.map((p) => (
            <Chip key={p} selected={percentOff === p} onClick={() => change(setPercentText)(String(p))}>
              {p}%
            </Chip>
          ))}
        </div>
        <Field
          id="offer-percent"
          label={t('offers.otherDiscount')}
          type="number"
          inputMode="numeric"
          min={5}
          max={50}
          value={percentText}
          onChange={(e) => change(setPercentText)(e.target.value)}
          error={fieldError(error, 'percentOff')}
        />
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="font-medium">{t('offers.allServices')}</p>
          <Switch label={t('offers.allServices')} checked={allServices} onChange={change(setAll)} />
        </div>
        {!allServices && (
          <ul className="flex flex-col gap-2" aria-label={t('offers.servicesInOffer')}>
            {active.map((s) => (
              <li key={s.id}>
                <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-3">
                  <input type="checkbox" className="tick" checked={serviceIds.includes(s.id)} onChange={() => toggle(s.id)} />
                  <span className="flex-1">{serviceName(s.name)}</span>
                  <span className="text-sm text-muted">
                    {rupees(s.pricePaise, s.priceIsFrom)}{' '}
                    <span className="inline-block align-middle">
                      <LineIcon name="arrow" size={14} />
                    </span>{' '}
                    <span className="text-accent">{rupees(offerPrice(s.pricePaise, percentOff), s.priceIsFrom)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {fieldError(error, 'serviceIds') && <p className="text-sm text-bad">{fieldError(error, 'serviceIds')}</p>}
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="grid gap-2 grid-cols-[repeat(auto-fit,minmax(min(10.5rem,100%),1fr))]">
          <Field id="offer-starts" label={t('offers.firstDay')} type="date" min={today} max={lastStart} value={startsOn} onChange={(e) => change(setStartsOn)(e.target.value)} error={fieldError(error, 'startsOn')} />
          <Field id="offer-ends" label={t('offers.lastDay')} type="date" min={startsOn || today} max={lastEnd} value={endsOn} onChange={(e) => change(setEndsOn)(e.target.value)} error={fieldError(error, 'endsOn')} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-medium">{t('offers.someHours')}</p>
            <p className="text-sm text-muted">{t('offers.someHoursHint')}</p>
          </div>
          <Switch label={t('offers.someHours')} checked={someHours} onChange={change(setSomeHours)} />
        </div>
        {someHours && (
          <>
            <div className="grid gap-2 grid-cols-[repeat(auto-fit,minmax(min(8.5rem,100%),1fr))]">
              <Field id="offer-from" label={t('offers.from')} type="time" step={900} value={from} onChange={(e) => change(setFrom)(e.target.value)} error={fieldError(error, 'from')} />
              <Field id="offer-until" label={t('offers.until')} type="time" step={900} value={until} onChange={(e) => change(setUntil)(e.target.value)} error={fieldError(error, 'until')} />
            </div>
            <p className="text-sm text-muted">
              {hours.data.days.length
                ? t('offers.insideHours', { hours: groupedHours(t, hours.data.days) })
                : t('offers.insideHoursNotSet')}
            </p>
          </>
        )}
      </Card>

      {closedToday && (
        <Card className="flex flex-col gap-3">
          <p className="font-semibold" role="alert">{t('offers.msgTooLateToday')}</p>
          <Button onClick={() => change(setEndsOn)(addDays(today, 1))}>{t('offers.msgMakeTomorrow')}</Button>
        </Card>
      )}

      {error !== null && !closedToday && !FIELDS.some((f) => fieldError(error, f)) && (
        <Banner tone="bad">
          {messageOf(error)}
          {isApiError(error, 'NO_SALON_HOURS') && (
            <>
              {' '}
              <Link to="/setup/hours" className="underline">
                {t('offers.setOpeningHours')}
              </Link>
            </>
          )}
        </Banner>
      )}

      {preview ? (
        <Card className="flex flex-col gap-3">
          <p className="font-semibold">
            {preview.percentShown === null ? (
              t('offers.yourPrices', { when })
            ) : (
              <>
                <span className="text-accent">{t('offers.percentOff', { percent: preview.percentShown ?? percentOff })}</span> · {when}
              </>
            )}
          </p>
          <PreviewPrices preview={preview} percentOff={percentOff} />
          {!message ? (
            preview.lowerServices !== 0 && (
              <p className="text-sm" role="status">
                {preview.customers === 0 ? t('offers.previewNoCustomers') : t('offers.previewCustomers', { count: preview.customers })}
              </p>
            )
          ) : (
            <div className="flex flex-col gap-1 text-sm" role="status">
              {late && message.at ? (
                <>
                  <p className="font-semibold">{t('offers.msgLate', { when: messageWhen(t, message.at) })}</p>
                  {message.customers && (
                    <p>
                      {message.customers.fewerThan5 || message.customers.count === null
                        ? t('offers.msgLateToFew')
                        : t('offers.msgLateTo', { count: message.customers.count })}{' '}
                      {CUSTOMER_APP_ON_PLAY && t('offers.msgBookNow')}
                    </p>
                  )}
                </>
              ) : (
                <>
                  {CUSTOMER_APP_ON_PLAY && message.goes && !message.now && <p className="font-semibold">{t('offers.msgBookNow')}</p>}
                  {previewMessageText(t, message) && <p>{previewMessageText(t, message)}</p>}
                </>
              )}
              <p className="text-muted">{t('offers.msgOneAWeek')}</p>
            </div>
          )}
          <Button busy={busy} onClick={() => run(true)}>
            {sendsNow ? t('offers.publishAndSend') : t('offers.publish')}
          </Button>
          {message && preview.lowerServices === 0 && (
            <Button
              variant="secondary"
              onClick={() => {
                // The form is lost on leaving: asked first, as Back does
                const warning = unsavedWarning(unsaved)
                if (!warning || window.confirm(warning)) navigate('/salon/free-times')
              }}
            >
              {t('offers.msgShareInstead')}
            </Button>
          )}
        </Card>
      ) : (
        <>
          {problem && (
            <p id="offer-problem" tabIndex={-1} className="rounded-lg text-sm text-muted">
              {problem}
            </p>
          )}
          <Button variant={closedToday ? 'secondary' : undefined} busy={busy} missing={problem === null ? null : 'offer-problem'} onClick={() => run(false)}>
            {t('offers.seePreview')}
          </Button>
        </>
      )}
    </Page>
  )
}
