import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { messageOf, retryBusy, retryDelay } from '../../api/errors'
import { asCustomerKey, pageApi, type SalonAsCustomer } from '../../api/salonPage'
import type { RatingTag } from '../../api/types'
import { FaceOf } from '../../components/Face'
import { LineIcon, type LineIconName } from '../../components/LineIcon'
import { ServiceCircle, ServicePrice, ServiceText } from '../../components/ServiceRow'
import { ErrorState, Loading } from '../../components/ui'
import { useT } from '../../i18n'
import { clock12, hhmmIst, todayIst, weekdayName } from '../../lib/ist'
import { duration, rupees } from '../../lib/money'
import { serviceName } from '../../lib/serviceName'
import { numberText } from '../number/words'
import { TAG_LABELS } from '../ratings/Ratings'
import { groupText } from '../setup/priceGroupWords'
import { CATEGORY_WORD } from '../shop/SalonKind'
import { useToHub } from './parts'
import { saysText, TICK_WORD } from './words'

/** As in the customer app: this many services and work photos, then "See all". */
const FIRST_SERVICES = 6
const FIRST_WORK = 6

/**
 * "See it as a customer": the salon's page with exactly what the customer app gets of it, in the customer app's order and words,
 * inside a blue frame of ours, so nobody takes it for the real one. A part with nothing in it isn't shown, as there. Its buttons do
 * nothing here, and say so.
 */
export function AsCustomerPage() {
  const t = useT()
  const navigate = useNavigate()
  const toHub = useToHub()
  const page = useQuery({ queryKey: asCustomerKey, queryFn: pageApi.asCustomer, retry: retryBusy, retryDelay, staleTime: 0, gcTime: 0 })
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  const [tapped, setTapped] = useState(0)
  useEffect(() => {
    if (!tapped) return
    const wait = window.setTimeout(() => setTapped(0), 3000)
    return () => window.clearTimeout(wait)
  }, [tapped])
  return (
    <div className="flex min-h-dvh flex-col bg-brand">
      <header className="sticky top-0 z-10 flex min-h-16 items-center gap-3 bg-brand pr-2 pl-4 text-brand-ink">
        <h1 ref={heading} tabIndex={-1} className="min-w-0 flex-1 leading-tight font-bold outline-none">
          {t('page.seeBar')}
        </h1>
        <button type="button" onClick={() => (window.history.state?.idx > 0 ? toHub() : navigate('/setup/page', { replace: true }))} className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-brand-ink px-4 font-semibold text-ink">
          <LineIcon name="x" size={20} />
          {t('common.close')}
        </button>
      </header>
      <main className="mx-1.5 flex flex-1 flex-col gap-4 overflow-hidden rounded-t-2xl bg-bg px-4 pb-6">
        {page.data ? <Salon page={page.data} onTap={() => setTapped((n) => n + 1)} /> : page.isError ? <ErrorState message={messageOf(page.error)} onRetry={() => void page.refetch()} /> : <Loading />}
      </main>
      <div role="status">
        {tapped > 0 && (
          <p key={tapped} className="fixed inset-x-4 bottom-6 z-20 mx-auto flex min-h-14 max-w-lg items-center gap-3 rounded-2xl border border-edge bg-raised px-4 py-3 font-semibold shadow-bar">
            <span className="shrink-0 text-link">
              <LineIcon name="help" />
            </span>
            {t('page.lookOnly')}
          </p>
        )}
      </div>
    </div>
  )
}

const Title = ({ children }: { children: ReactNode }) => <h2 className="font-display text-lg leading-snug font-semibold">{children}</h2>

function Salon({ page: { salon: s, services }, onTap }: { page: SalonAsCustomer; onTap: () => void }) {
  const t = useT()
  const photos = [s.photoUrl, ...s.insidePhotoUrls].filter((x): x is string => Boolean(x))
  const known = s.knownFor
  // What it is known for first, then its own order (as the customer app sorts them)
  const place = (id: string) => (known.some((k) => k.serviceId === id) ? known.findIndex((k) => k.serviceId === id) : known.length)
  const sorted = [...services].sort((a, b) => place(a.id) - place(b.id))
  const today = s.hours.find((h) => h.weekday === (new Date(`${todayIst()}T00:00:00Z`).getUTCDay() || 7))
  const now = hhmmIst(new Date().toISOString())
  const open = today && today.open <= now && now < today.close
  const line = saysText(s.says)
  const good = s.goodToKnow.filter((g) => g !== 'WOMEN_STAFF')
  const tags = s.rating?.tags ?? []
  const [before, after = ''] = t('customer.customersLine').split('{tags}')
  const link = (text: ReactNode) => (
    <button type="button" onClick={onTap} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-edge bg-raised px-4 font-semibold">
      {text}
    </button>
  )
  return (
    <>
      <div className="relative -mx-4 h-52">
        {photos[0] ? (
          <button type="button" aria-label={s.name} onClick={onTap} className="block h-full w-full">
            <img src={photos[0]} alt="" className="h-full w-full object-cover object-[50%_30%]" />
          </button>
        ) : (
          <FaceOf name={s.name} url={null} className="h-full w-full text-5xl" />
        )}
        {photos.length > 1 && <span className="absolute right-3 bottom-3 rounded-full bg-scrim/80 px-2.5 py-1 text-sm font-semibold text-white">1 / {photos.length}</span>}
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-[1.375rem] leading-tight font-bold break-words">{s.name}</h2>
        <p className="flex flex-wrap items-center gap-x-1.5 text-[0.9375rem] leading-snug text-muted">
          {[
            s.rating?.average != null ? `★ ${s.rating.average} (${s.rating.count})` : null,
            s.priceGroup ? groupText(s.priceGroup) : null,
            s.category ? t(CATEGORY_WORD[s.category]) : null,
          ]
            .filter(Boolean)
            .map((x, i) => (
              <span key={x}>
                {i > 0 && '· '}
                <span className={i === 0 ? 'text-ink' : ''}>{x}</span>
              </span>
            ))}
        </p>
        {s.brand && <p className="text-sm break-words text-muted">{[s.brand.name, s.brand.branchName, s.brand.branches > 1 ? t('customer.branchOf', { count: s.brand.branches }) : null].filter(Boolean).join(' · ')}</p>}
        {tags.length > 0 && (
          <p className="text-sm leading-snug">
            <span className="text-muted">{before}</span>
            {tags.map((x) => `${TAG_LABELS[x.tag as RatingTag] ? t(TAG_LABELS[x.tag as RatingTag]) : x.label} (${x.count})`).join(' · ')}
            {after}
          </p>
        )}
        {open && <p className="text-sm font-semibold text-good">{t('customer.openTill', { time: clock12(today.close) })}</p>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ['pin', 'customer.directions'],
            ['share', 'customer.share'],
            ['heart', 'customer.save'],
          ] as [LineIconName, string][]
        ).map(([icon, key]) => (
          <button key={key} type="button" onClick={onTap} className="flex min-h-12 min-w-0 flex-wrap content-center items-center justify-center gap-x-1 rounded-xl border border-edge bg-raised px-0.5 py-1.5 text-center text-[0.9375rem] font-semibold">
            <span className="text-link">
              <LineIcon name={icon} size={20} />
            </span>
            {t(key)}
          </button>
        ))}
      </div>
      {s.goodToKnow.includes('WOMEN_STAFF') && (
        <button type="button" onClick={onTap} className="-my-2 inline-flex min-h-11 items-center gap-1.5 self-start text-[0.9375rem] font-semibold text-link">
          <LineIcon name="check" size={18} />
          {t('page.womenStaff')}
          <LineIcon name="chevron" size={16} />
        </button>
      )}
      {services.length > 0 && (
        <section className="flex flex-col gap-2">
          <Title>{t('customer.services')}</Title>
          <ul className="flex flex-col gap-2">
            {sorted.slice(0, FIRST_SERVICES).map((x) => (
              <li key={x.id}>
                <button type="button" onClick={onTap} className="flex min-h-14 w-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl border border-edge bg-surface px-3 py-2 text-left">
                  <span aria-hidden className="h-6 w-6 shrink-0 rounded-md border-2 border-muted" />
                  <ServiceCircle service={x} />
                  <ServiceText name={serviceName(x.name)}>{duration(x.durationMinutes)}</ServiceText>
                  <span className="ml-auto">
                    <ServicePrice>{rupees(x.pricePaise, x.priceIsFrom)}</ServicePrice>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {sorted.length > FIRST_SERVICES && link(t('customer.seeAllServices', { count: sorted.length }))}
        </section>
      )}
      {(line || known.length > 0 || good.length > 0) && (
        <section className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-3.5">
          <h2 className="flex items-center gap-2.5 font-semibold">
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised text-link">
              <LineIcon name="salon" size={18} />
            </span>
            {t('customer.salonSays')}
          </h2>
          {line && <p className="font-display text-lg leading-snug font-semibold break-words">{line}</p>}
          {known.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm text-muted">{t('page.knownFor')}</h3>
              <ul className="flex flex-wrap gap-2">
                {known.map((k) => (
                  <li key={k.serviceId} className="min-w-min flex-[1_1_5.25rem]">
                    <button type="button" onClick={onTap} className="flex h-full min-h-[5.5rem] w-full flex-col items-center gap-1 rounded-xl border border-edge bg-raised px-1.5 py-2 text-center text-sm leading-tight font-semibold">
                      <ServiceCircle service={k} />
                      <span className="my-auto max-w-full break-words">{serviceName(k.name)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {good.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm text-muted">{t('page.goodToKnow')}</h3>
              <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {good.map((g) => (
                  <li key={g} className="inline-flex min-h-7 items-center gap-1.5 text-sm">
                    <span className="text-link">
                      <LineIcon name="check" size={18} />
                    </span>
                    {t(TICK_WORD[g])}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
      {s.people.length > 0 && (
        <section className="flex flex-col gap-2">
          <Title>{t('customer.whoWorks')}</Title>
          <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 py-1" data-scroll-x>
            {s.people.map((p) => (
              <button key={p.id} type="button" onClick={onTap} className="flex w-[7.375rem] shrink-0 flex-col overflow-hidden rounded-2xl bg-surface text-left ring-1 ring-edge">
                <FaceOf name={p.name} url={p.photoUrl} className="h-[104px] w-full text-3xl" />
                <span className="flex w-full min-w-0 flex-1 flex-col gap-0.5 px-2.5 py-2">
                  <span className="text-sm leading-snug font-semibold break-words">{p.name}</span>
                  {p.woman && <span className="text-sm text-link">{t('customer.woman')}</span>}
                  {p.bestAt.length > 0 && <span className="text-[0.8125rem] leading-snug text-muted">{`${t('barber.bestAt')}: ${p.bestAt.map((b) => serviceName(b.name)).join(', ')}`}</span>}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      {s.workPhotos.length > 0 && (
        <section className="flex flex-col gap-3">
          <Title>{t('page.ourWork')}</Title>
          <ul className="grid grid-cols-3 gap-2">
            {s.workPhotos.slice(0, FIRST_WORK).map((w) => (
              <li key={w.id}>
                <button type="button" onClick={onTap} aria-label={w.serviceName ? serviceName(w.serviceName) : t('sign.managePhoto')} className="relative block aspect-square w-full overflow-hidden rounded-xl bg-raised">
                  <img src={w.smallUrl ?? w.url} alt="" className="h-full w-full object-cover" />
                  {w.serviceName && <span aria-hidden className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-scrim/95 to-transparent px-1.5 pt-6 pb-1.5 text-left text-[0.8125rem] leading-tight font-semibold break-words text-white">{serviceName(w.serviceName)}</span>}
                </button>
              </li>
            ))}
          </ul>
          {s.workPhotos.length > FIRST_WORK && link(t('customer.seeWork', { count: s.workPhotos.length }))}
        </section>
      )}
      {s.hours.length > 0 && (
        <section className="flex flex-col gap-2">
          <Title>{t('customer.openingHours')}</Title>
          <dl className="grid grid-cols-[4rem_1fr] gap-y-1 text-sm">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => {
              const h = s.hours.find((x) => x.weekday === d)
              return (
                <div key={d} className="contents">
                  <dt className="text-muted">{weekdayName(d)}</dt>
                  <dd>{h ? `${clock12(h.open)} – ${clock12(h.close)}` : t('customer.closed')}</dd>
                </div>
              )
            })}
          </dl>
        </section>
      )}
      <section className="flex flex-col gap-3">
        <Title>{t('customer.addressPhone')}</Title>
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <p className="break-words">{[s.addressLine, s.area, `${s.city} ${s.pincode}`].filter(Boolean).join(', ')}</p>
          {s.landmark && (
            <p className="flex items-start gap-2 leading-snug font-semibold">
              <span className="shrink-0 text-link">
                <LineIcon name="pin" size={20} />
              </span>
              <span className="min-w-0 break-words">{s.landmark}</span>
            </p>
          )}
          {s.publicPhone && (
            <div>
              <p className="text-sm text-muted">{t('customer.phone')}</p>
              <p className="text-lg font-semibold tracking-wide whitespace-nowrap">{numberText(s.publicPhone)}</p>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
