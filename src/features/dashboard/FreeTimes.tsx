import { useState } from 'react'
import { useFreeDays } from '../../api/salon'
import { messageOf } from '../../api/errors'
import { useShop } from '../../api/shop'
import type { FreeDay } from '../../api/types'
import { Button, Card, Chip, ErrorState, Loading, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { shareTextInApp } from '../../lib/appShare'
import { BUSINESS } from '../../lib/business'
import { isApp } from '../../lib/platform'
import { useOnline } from '../../lib/useOnline'
import { salonLink } from '../share/link'
import { shareWords } from '../share/words'
import { dayMonth, dayMonthLong, partOfDay } from './dashText'

const PARTS = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' } as const

/**
 * Share free times: today, tomorrow or the next quiet time. No discount and never a typed list: the message carries
 * the salon's link for that day, which shows what is free when it is opened.
 */
export function FreeTimes() {
  const t = useT()
  const shop = useShop()
  const days = useFreeDays()
  const online = useOnline()
  const [kind, setKind] = useState<FreeDay['kind'] | null>(null)
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const data = days.data
  // The quiet time and "Tomorrow" can be one date with one link: then the quiet time's chip alone, unless those quiet
  // hours are full (the rest of that day may not be)
  const sent = data?.days ?? []
  const emptiest = sent.find((d) => d.kind === 'EMPTIEST')
  const all = sent.filter((d) => d === emptiest || !emptiest?.free || d.date !== emptiest.date)
  const day = all.find((d) => d.kind === kind) ?? all.find((d) => d.kind === 'EMPTIEST') ?? all[0]
  const canShare = isApp() || (typeof navigator !== 'undefined' && typeof navigator.share === 'function')

  /** "Tuesday morning, 29 Dec": the part of the day of the quiet hours. */
  const quiet = (d: FreeDay, date: (s: string) => string) => {
    const hour = (s: string) => Number(s.slice(0, 2)) + Number(s.slice(3)) / 60
    const part = partOfDay({ weekday: 1, from: hour(d.from ?? '10:00'), to: hour(d.until ?? '12:00'), visits: 0 })
    const found = (Object.keys(PARTS) as (keyof typeof PARTS)[]).find((p) => t(`dash.part${PARTS[p]}`) === part) ?? 'morning'
    const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d.date}T06:00:00Z`))
    return t(`dash.free${PARTS[found]}`, { day: t(`dash.dayFull${weekday}`), date: date(d.date) })
  }
  const chip = (d: FreeDay) =>
    d.kind === 'TODAY' ? t('dash.freeToday') : d.kind === 'TOMORROW' ? t('dash.freeTomorrow') : quiet(d, dayMonth)
  // The link shows the whole day's free times, so the message names the day alone, not the quiet hours
  const wholeDay = (d: FreeDay) => {
    const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d.date}T06:00:00Z`))
    return t('dash.freeWholeDay', { day: t(`dash.dayFull${weekday}`), date: dayMonthLong(d.date) })
  }
  const words = (d: FreeDay) =>
    d.kind === 'TODAY' ? t('dash.freeMsgToday') : d.kind === 'TOMORROW' ? t('dash.freeMsgTomorrow') : t('dash.freeMsg', { day: wholeDay(d) })
  const full = (d: FreeDay) =>
    d.kind === 'TODAY' ? t('dash.freeFullToday') : d.kind === 'TOMORROW' ? t('dash.freeFullTomorrow') : t('dash.freeFull', { day: quiet(d, dayMonthLong) })

  // The short link when the salon has a code; an older backend's own path otherwise
  const link = !day ? '' : shop.linkCode ? salonLink(shop, day.date) : `${BUSINESS.customerSite}${day.link}`
  // Nobody can book from the link yet: how to get one of the times (words.ts)
  const ask = shareWords().freeAsk()
  const message = day ? `${words(day)} ${link}\n${ask ? `${ask}\n` : ''}${shop.name}, ${shop.area}` : ''
  // The next day that still has something free, for the button under a full one
  const other = day && !day.free ? all.find((d) => d.free) : undefined

  async function copy() {
    setCopyFailed(false)
    try {
      await navigator.clipboard.writeText(message)
      setCopied(true)
    } catch {
      setCopyFailed(true)
    }
  }
  async function share() {
    if (isApp()) return shareTextInApp(shop.name, message)
    try {
      await navigator.share({ title: shop.name, text: message })
    } catch {
      // Closed without sending: the buttons are still here
    }
  }
  const pick = (k: FreeDay['kind']) => {
    setKind(k)
    setCopied(false)
    setCopyFailed(false)
  }

  const footer = !day ? undefined : !day.free ? (
    other && (
      <Button className="w-full" onClick={() => pick(other.kind)}>
        {other.kind === 'EMPTIEST'
          ? t('dash.freeShareOn', { day: quiet(other, dayMonth) })
          : t(other.kind === 'TODAY' ? 'dash.freeShareToday' : 'dash.freeShareTomorrow')}
      </Button>
    )
  ) : canShare ? (
    <div className="flex flex-col gap-1">
      <Button className="w-full" onClick={share}>{t('dash.freeShare')}</Button>
      <p className="text-center text-sm text-muted">{t('dash.freeShareSub')}</p>
    </div>
  ) : undefined

  return (
    <Page back="/salon/dashboard" title={t('dash.shareFree')} footer={footer}>
      {days.isPending ? (
        <Loading />
      ) : !data ? (
        <ErrorState message={messageOf(days.error)} onRetry={() => void days.refetch()} />
      ) : !day ? (
        <p className="font-medium">{t(data.takingBookings ? 'dash.freeNoDay' : 'dash.freePaused')}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('dash.freeWhich')}>
            {all.map((d) => (
              <Chip key={d.kind} selected={d.kind === day.kind} onClick={() => pick(d.kind)}>{chip(d)}</Chip>
            ))}
          </div>
          {!day.free ? (
            <Card><p className="break-words" role="status">{full(day)}</p></Card>
          ) : (
            <>
              <h2 className="font-semibold">{t('dash.freeGet')}</h2>
              <div className="flex flex-col gap-2 rounded-2xl bg-raised p-4 break-words">
                <p>{words(day)} <span className="text-link [overflow-wrap:anywhere]">{link}</span></p>
                {ask && <p>{ask}</p>}
                <p className="font-semibold">{shop.name}, {shop.area}</p>
              </div>
              <p className="text-sm text-muted">{t('dash.freeNote')}</p>
              <Button variant="ghost" onClick={copy}>{t('dash.freeCopy')}</Button>
              <p role="status" className="text-center text-sm text-ok empty:hidden">{copied ? t('dash.freeCopied') : ''}</p>
              {copyFailed && <p role="alert" className="text-center text-sm text-bad">{t('dash.freeCopyFailed')}</p>}
              {!online && <p className="text-center text-sm text-warn">{t('dash.freeOffline')}</p>}
            </>
          )}
        </>
      )}
    </Page>
  )
}
