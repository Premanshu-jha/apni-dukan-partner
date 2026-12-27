import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { messageOf } from '../../api/errors'
import { useServices } from '../../api/salon'
import { useSalonPage, useWorkPhotos } from '../../api/salonPage'
import { useMyPhotos, useShop } from '../../api/shop'
import { LineIcon, type LineIconName } from '../../components/LineIcon'
import { ServiceCircle } from '../../components/ServiceRow'
import { Chevron, ErrorState, Note, Page, RowIcon } from '../../components/ui'
import { useT } from '../../i18n'
import { useOnline } from '../../lib/useOnline'
import { serviceName } from '../../lib/serviceName'
import { cameFrom } from '../shop/Register'
import { HUB, savedKey } from './parts'
import { goodText, saysText, wordsRefused } from './words'

/** One row of the page: what it is, and what customers see there now. Nothing there: only "Add"; never a count of what is missing. */
function Row({ to, icon, title, children, start = false, warn = false }: { to: string; icon: LineIconName; title: string; children?: ReactNode; start?: boolean; warn?: boolean }) {
  const t = useT()
  return (
    <Link to={`${HUB}/${to}`} className={`flex min-h-[4.75rem] w-full items-center gap-3.5 rounded-2xl border bg-surface p-3 active:bg-raised ${warn ? 'border-warn' : 'border-edge'}`}>
      <RowIcon name={icon} />
      <span className="min-w-0 flex-1">
        <span className="block text-[1.0625rem] leading-snug font-semibold">{title}</span>
        {children && <span className={`mt-1 block text-[0.9375rem] leading-snug break-words ${warn ? 'text-warn' : 'text-muted'}`}>{children}</span>}
      </span>
      {children ? <Chevron size={22} /> : <span className={`shrink-0 rounded-xl px-4 py-2.5 font-semibold ${start ? 'bg-action text-action-ink' : 'text-link'}`}>{t('common.add')}</span>}
    </Link>
  )
}

const Grey = ({ className }: { className: string }) => <span aria-hidden className={`block animate-pulse bg-raised motion-reduce:animate-none ${className}`} />

/**
 * "Your salon's page" (P6): on top what a customer reads first, with "See it as a customer"; under it the five things to add, in
 * any order, any time. No score, and it says that it never changes the salon's place in the list.
 */
export function PageHub() {
  const t = useT()
  const qc = useQueryClient()
  const shop = useShop()
  const location = useLocation()
  const online = useOnline()
  const live = shop.status === 'APPROVED'
  const page = useSalonPage(true, true)
  const work = useWorkPhotos(true, live)
  const services = useServices()
  const photos = useMyPhotos()
  // Said once, on the way back from a part that was saved
  const [saved] = useState(() => qc.getQueryData(savedKey) === true || (location.state as { saved?: boolean } | null)?.saved === true)
  const note = useRef<HTMLDivElement>(null)
  useEffect(() => {
    qc.removeQueries({ queryKey: savedKey })
    if (saved) {
      window.scrollTo(0, 0)
      note.current?.focus({ preventScroll: true })
    }
  }, [qc, saved])

  const back = cameFrom(location, '/setup')
  if (page.isPending) {
    return (
      <Page back={back} title={t('page.title')}>
        <span role="status" className="sr-only">
          {t('common.loading')}
        </span>
        <Grey className="h-60 rounded-3xl" />
        {[1, 2, 3, 4, 5].map((i) => (
          <Grey key={i} className="h-[4.75rem] rounded-2xl" />
        ))}
      </Page>
    )
  }
  if (!page.data) {
    // Not read, or a backend from before the page
    return (
      <Page back={back} title={t('page.title')}>
        <ErrorState message={page.isError ? messageOf(page.error) : t('page.loadFailed')} onRetry={() => void page.refetch()} />
      </Page>
    )
  }
  const p = page.data
  const line = saysText(p)
  const known = p.knownFor.flatMap((id) => services.data?.find((s) => s.id === id) ?? [])
  const good = goodText(p)
  const women = p.womenStaff
  const shown = work.data?.photos ?? []
  const hidden = shown.filter((x) => x.state === 'HIDDEN').length
  const refused = shown.filter((x) => x.state === 'REFUSED').length
  const waits = p.newWords
  const womenTrouble = women.state === 'HIDDEN' && !women.reply
  const nothing = !line && !waits && !p.knownFor.length && !good && !p.landmark && !shown.length && women.state === 'OFF'
  const front = photos.data?.photos.find((x) => x.kind === 'FRONT')?.url
  return (
    <Page back={back} title={t('page.title')}>
      {saved && (
        <div ref={note} tabIndex={-1} className="rounded-xl outline-none">
          <Note tone="good" icon="check">
            {t(live ? 'page.savedNow' : 'page.savedLater')}
          </Note>
        </div>
      )}
      {(!online || page.isError) && (
        <Note tone="warn" icon="wifi">
          {t('page.offline')}
        </Note>
      )}
      <section aria-label={t('sign.customersSee')} className="ticket overflow-hidden rounded-3xl border border-edge/60">
        {front ? (
          <img src={front} alt="" className="h-[7.5rem] w-full object-cover object-[50%_24%]" />
        ) : (
          <span aria-hidden className="flex h-24 items-center justify-center font-display text-5xl font-bold">
            {[...shop.name][0]}
          </span>
        )}
        <div className="flex flex-col gap-3 p-4">
          <p className="-mb-2 font-semibold break-words text-white">{shop.name}</p>
          {line ? (
            <p className="font-display text-[1.375rem] leading-snug font-bold break-words text-white">{line}</p>
          ) : (
            <p className="font-display text-lg leading-snug font-semibold text-balance text-white">{t('page.intro')}</p>
          )}
          <Link to={`${HUB}/as-customer`} className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl border-2 border-white/80 px-4 py-1.5 text-center leading-tight font-semibold text-white active:bg-white/10">
            <LineIcon name="people" />
            {t('sign.seeAsCustomer')}
          </Link>
        </div>
      </section>
      <ul className="flex flex-col gap-2.5">
        <li>
          <Row to="known-for" icon="best" title={t('page.knownFor')} start={nothing}>
            {/* Not read is not "none": never "Add" over what she has */}
            {services.data === undefined && p.knownFor.length > 0
              ? '…'
              : known.length > 0 && (
              <span className="flex flex-col gap-1.5">
                <span className="flex gap-1.5">
                  {known.map((s) => (
                    <ServiceCircle key={s.id} service={s} small />
                  ))}
                </span>
                <span>{known.map((s) => serviceName(s.name)).join(' · ')}</span>
              </span>
            )}
          </Row>
        </li>
        <li>
          <Row to="stand-for" icon="chat" title={t('page.standFor')} warn={waits?.state === 'REFUSED'}>
            {waits?.state === 'REFUSED' ? wordsRefused(waits.reason, line !== null) : waits ? (waits.waitsForApproval ? waits.words : t('page.checking')) : line}
          </Row>
        </li>
        <li>
          <Row to="good-to-know" icon="check" title={t('page.goodToKnow')} warn={womenTrouble || women.state === 'STOPPED' || (women.state === 'OFF' && women.offBecause !== null)}>
            {women.state === 'HIDDEN'
              ? `${t('page.womenStaff')}: ${t('page.womenHidden')}`
              : women.state === 'STOPPED'
                ? t('page.womenStopped')
                : women.state === 'OFF' && women.offBecause !== null
                  ? t('page.offShort', { name: women.offBecause })
                  : good}
          </Row>
        </li>
        <li>
          <Row to="work" icon="image" title={t('page.ourWork')} warn={hidden + refused > 0}>
            {work.data === undefined || (work.isError && !work.data)
              ? '…'
              : shown.length > 0 && (
                  <span className="flex flex-col gap-1.5">
                    <span className="flex gap-1.5">
                      {shown
                        .filter((x) => x.url && x.state !== 'REFUSED')
                        .slice(0, 4)
                        .map((x) => (
                          <img key={x.id} src={x.smallUrl ?? x.url!} alt="" className={`h-12 w-12 rounded-lg object-cover ${x.state === 'ON' ? '' : 'opacity-55'}`} />
                        ))}
                    </span>
                    <span>{hidden ? t('page.photosHidden', { count: hidden }) : refused ? t('page.photosRefused', { count: refused }) : t('page.photos', { count: shown.length })}</span>
                  </span>
                )}
          </Row>
        </li>
        <li>
          <Row to="find-us" icon="pin" title={t('page.findUs')}>
            {p.landmark}
          </Row>
        </li>
      </ul>
      <p className="text-center text-sm text-muted">{t('page.noOrder')}</p>
    </Page>
  )
}
