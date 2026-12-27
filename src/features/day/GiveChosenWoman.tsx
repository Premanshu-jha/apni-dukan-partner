import { useEffect, useRef, useState } from 'react'
import { useStaff } from '../../api/salon'
import { useShop } from '../../api/shop'
import type { Appointment, BarberColumn } from '../../api/types'
import { Face } from '../../components/Face'
import { LineIcon } from '../../components/LineIcon'
import { Button, Chevron, Note, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { can } from '../../lib/roles'
import { Tick } from '../page/parts'
import { whoCanTake } from './giveAway'
import { askedHere, statusText, whoText } from './status'

export interface Giving {
  to: BarberColumn
  /** The customer has to say yes first */
  ask: boolean
  /** The server says so since a moment ago: nothing was changed */
  since?: boolean
  /** The booking's time when this step opened: moved meanwhile, it starts again */
  startsAt: string
}

/**
 * "Give to someone else" for a booking whose customer chose a woman (P8): the women who are free then first; anybody else only after
 * asking the customer: call, tick that the answer was yes, give. No, or no answer: what else she can do is said, and cancelling is here.
 * Only who is free is offered, so no customer is asked about somebody who can't.
 */
export function GiveChosenWoman({
  a,
  able,
  giving,
  onGiving,
  busy,
  onGive,
  onBack,
  onCancel,
}: {
  a: Appointment
  /** Who does all of its services, except the one it is with */
  able: BarberColumn[]
  giving: Giving | null
  onGiving: (g: Giving | null) => void
  busy: boolean
  onGive: (to: BarberColumn, saidYes: boolean) => void
  onBack: () => void
  onCancel?: () => void
}) {
  const t = useT()
  const customer = whoText(a)
  const { women, askFirst } = whoCanTake(a, able)
  const cancel = onCancel && (
    <TextButton className="-my-1 self-center" onClick={onCancel}>
      {t('day.cancelBooking')}
    </TextButton>
  )

  // Somebody else changed it while this was open
  if (a.status !== 'CONFIRMED') {
    return (
      <>
        <Note tone="warn" icon="warn">{t('day.statusChanged', { status: statusText(a.status) })}</Note>
        <Button variant="secondary" className="font-semibold" onClick={onBack}>{t('common.back')}</Button>
      </>
    )
  }
  const moved = giving !== null && giving.startsAt !== a.startsAt
  const taken = giving !== null && !busy && ![...women, ...askFirst].some((b) => b.staffId === giving.to.staffId)
  if (giving && !moved && !taken) {
    return giving.ask ? (
      <Ask key={giving.to.staffId} a={a} giving={giving} busy={busy} onGive={() => onGive(giving.to, true)} onBack={() => onGiving(null)} cancel={cancel} />
    ) : (
      <>
        <p data-first tabIndex={-1} className="leading-snug outline-none">
          {askedHere(a) ? t('barber.giveWarn', { customer, name: a.requestedStaffName! }) : t('day.reassignBooked')}
        </p>
        <Button busy={busy} onClick={() => onGive(giving.to, false)}>{t('day.giveTo', { name: giving.to.name })}</Button>
        <Button variant="secondary" className="font-semibold" disabled={busy} onClick={() => onGiving(null)}>{t('common.back')}</Button>
      </>
    )
  }
  const pick = (ask: boolean) => (b: BarberColumn) => onGiving({ to: b, ask, startsAt: a.startsAt })
  return (
    <>
      {moved ? <Note tone="warn" icon="clock">{t('lost.timeChanged', { customer })}</Note> : taken && <Note tone="warn" icon="clock">{t('lost.notFreeNow', { name: giving.to.name })}</Note>}
      <p data-first tabIndex={-1} className="rounded-2xl border border-l-4 border-accent/45 border-l-accent bg-bg p-3.5 font-semibold break-words outline-none">
        {t('lost.choseWoman', { customer })}
      </p>
      {women.length + askFirst.length === 0 ? (
        <>
          <p className="leading-snug">{t('lost.nobodyFree', { customer })}</p>
          {cancel}
        </>
      ) : (
        <>
          <h3 className="mt-1 text-sm font-semibold text-link">{t('lost.womenFirst')}</h3>
          {women.length ? <People list={women} label={t('lost.womenFirst')} onPick={pick(false)} /> : <p className="-mt-1 text-muted">{t('lost.noWoman')}</p>}
          {askFirst.length > 0 && (
            <>
              <h3 className="mt-1 text-sm font-semibold break-words text-link">{t('lost.askFirst', { customer })}</h3>
              <People list={askFirst} label={t('lost.askFirst', { customer })} onPick={pick(true)} />
            </>
          )}
        </>
      )}
      <TextButton className="self-center" onClick={onBack}>{t('common.back')}</TextButton>
    </>
  )
}

function People({ list, label, onPick }: { list: BarberColumn[]; label: string; onPick: (b: BarberColumn) => void }) {
  const staff = useStaff().data
  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {list.map((b) => (
        <li key={b.staffId}>
          <button type="button" onClick={() => onPick(b)} className="flex min-h-16 w-full items-center gap-3.5 rounded-2xl border border-edge bg-raised py-2 pr-3 pl-2 text-left">
            <Face name={b.name} fileId={staff?.find((s) => s.id === b.staffId)?.photoFileId ?? null} className="h-12 w-12 rounded-xl text-xl" />
            <span className="min-w-0 flex-1 text-lg leading-snug font-semibold break-words">{b.name}</span>
            <Chevron />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** The customer's yes, for this person at this time: it is asked again for anybody else. */
function Ask({ a, giving, busy, onGive, onBack, cancel }: { a: Appointment; giving: Giving; busy: boolean; onGive: () => void; onBack: () => void; cancel: React.ReactNode }) {
  const t = useT()
  const shop = useShop()
  const [yes, setYes] = useState(false)
  const customer = whoText(a)
  const { name } = giving.to
  // Ticked: what comes next is under it, so it comes into sight on a small phone
  const giveButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (yes) giveButton.current?.scrollIntoView?.({ block: 'nearest' })
  }, [yes])
  const phone = can(shop.myRole).callCustomer ? a.customerPhone : null
  return (
    <>
      {giving.since && <Note tone="warn" icon="warn">{t('lost.needsYes', { name, customer })}</Note>}
      <p data-first tabIndex={-1} className="leading-snug break-words outline-none">{t('lost.askBefore', { customer })}</p>
      {phone && (
        <a
          href={`tel:+91${phone}`}
          className={`inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl px-4 py-1.5 text-center font-semibold break-words ${yes ? 'border border-edge bg-raised text-ink' : 'bg-action text-action-ink active:bg-action-deep'}`}
        >
          <LineIcon name="phone" />
          <span className="min-w-0">{t('lost.call', { name: customer })}</span>
        </a>
      )}
      <Tick id="said-yes" on={yes} onChange={(on) => !busy && setYes(on)}>{t('lost.askedYes')}</Tick>
      {yes ? (
        <>
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-semibold break-words text-link">{t('lost.sheGets', { customer })}</p>
            <p className="rounded-2xl rounded-bl-md bg-raised px-4 py-3 text-[0.9375rem] leading-snug break-words">{t('lost.told', { salon: shop.name, name })}</p>
          </div>
          <Button ref={giveButton} busy={busy} onClick={onGive}>{t('day.giveTo', { name })}</Button>
          <TextButton className="-my-1 self-center" disabled={busy} onClick={onBack}>{t('common.back')}</TextButton>
        </>
      ) : (
        <>
          <p className="text-[0.9375rem] leading-snug break-words text-muted">{t('lost.ifNo', { customer })}</p>
          <Button variant="secondary" className="font-semibold" onClick={onBack}>{t('common.back')}</Button>
          {cancel}
        </>
      )}
    </>
  )
}
