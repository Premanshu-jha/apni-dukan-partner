import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { fieldError, isApiError, messageOf } from '../../api/errors'
import { salonKeys, setupApi, useServices, useStaff, type ServiceIn, refreshSalonWork, SETUP_KEYS } from '../../api/salon'
import { useShop } from '../../api/shop'
import type { ServiceItem, Staff } from '../../api/types'
import { STEP_BACK } from '../../components/movements'
import { Banner, Button, EmptyState, ErrorBanner, ErrorState, Field, Loading, Note, Page, Pill, Sheet, Switch } from '../../components/ui'
import { t, useT } from '../../i18n'
import { leftAlready } from '../../lib/nav'
import { duration, rupees } from '../../lib/money'
import { can } from '../../lib/roles'
import { loadTyped, useKeepTyped } from '../../lib/drafts'
import { ServiceIcon } from '../../components/ServiceIcon'
import { ServiceCircle } from '../../components/ServiceRow'
import { useGroupAfterSave, usePriceGroup } from '../../api/priceGroup'
import { workKey } from '../../api/salonPage'
import { ICON_LABELS, iconsFor, SERVICE_ICONS, type ServiceIconName } from '../../lib/serviceIcons'
import { serviceName } from '../../lib/serviceName'
import { FirstTimeHint } from '../guide/FirstTimeHint'
import { SheetHelpLink } from '../help/HelpButton'
import { cameFrom } from '../shop/Register'
import { useMessageNews } from '../../lib/useMessageNews'
import { usePlanFeatures } from '../subscription/features'
import { PriceRight, underHalfOf, type UnderHalf } from './PriceRight'
import { WhoDoes } from './WhoDoes'
import { BridalTrialSheet, isBridalTrial } from './BridalTrial'
import { GroupOnServices, GroupPending, PriceQuestions } from './PriceGroup'

export interface ServiceForm {
  name: string
  minutes: string
  rupees: string
  from: boolean
  /** Days after a visit to remind the customer to come back; "0": never. */
  returnDays: string
  /** The picture picked; null: the one the name fits best (the first offered). */
  icon?: ServiceIconName | null
  /** The name as saved (editing): while it is unchanged, the saved picture stays even if it isn't offered for it. */
  savedName?: string
}

type Form = ServiceForm

/** "250" or "250.50" rupees → paise; null if it isn't a price. */
export function toPaise(text: string): number | null {
  const t = text.trim()
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return null
  const [r, p = ''] = t.split('.')
  return Number(r) * 100 + Number(p.padEnd(2, '0'))
}

export function checkService(f: Form): { name?: string; minutes?: string; rupees?: string; returnDays?: string } {
  const e: { name?: string; minutes?: string; rupees?: string; returnDays?: string } = {}
  if (f.name.trim().length < 2 || f.name.trim().length > 60) e.name = t('setup.svcNameLength')
  // The backend's text rule (TextCleaner): at least 2 letters or digits ("--" or "A." isn't a name)
  else if ((f.name.match(/[\p{L}\p{N}]/gu) ?? []).length < 2) e.name = t('setup.svcNameLetters')
  const m = Number(f.minutes)
  if (!Number.isInteger(m) || m < 5 || m > 480 || m % 5 !== 0) e.minutes = t('setup.svcMinutesError')
  const p = toPaise(f.rupees)
  if (p === null || p > 10_000_000) e.rupees = t('setup.svcPriceError')
  const r = Number(f.returnDays)
  if (f.returnDays.trim() === '' || !Number.isInteger(r) || r < 0 || r > 180) e.returnDays = t('setup.svcReturnError')
  return e
}

/** The form's service as the backend wants it (after checkService found nothing). */
export function serviceIn(f: Form): ServiceIn {
  return {
    name: f.name.trim().replace(/\s+/g, ' '),
    durationMinutes: Number(f.minutes),
    pricePaise: toPaise(f.rupees)!,
    priceIsFrom: f.from,
    returnAfterDays: Number(f.returnDays),
    icon: pickedIcon(f),
  }
}

/**
 * The icon to save: the one picked if it fits the name (or the name is still the saved one, so editing only the price
 * never changes the picture), else the one the name fits best.
 */
export function pickedIcon(f: Pick<Form, 'name' | 'icon' | 'savedName'>): ServiceIconName {
  const fits = iconsFor(f.name)
  const unchanged = f.savedName != null && f.name.trim() === f.savedName.trim()
  // A saved name this app doesn't know (a newer backend's, or one retired) can't be drawn or sent back: the best fit
  const known = f.icon != null && SERVICE_ICONS.includes(f.icon)
  return f.icon && known && (fits.includes(f.icon) || unchanged) ? f.icon : fits[0]
}

/** "Reminds after 3 weeks" for a list line; null when it never reminds. */
export function comeBackText(days: number): string | null {
  if (days === 0) return null
  if (days % 7 === 0) return t('setup.backInWeeks', { count: days / 7 })
  return t('setup.backInDays', { count: days })
}

/** The salon's services: what customers can book, how long each takes and its price. */
export function Services() {
  const t = useT()
  const qc = useQueryClient()
  const shop = useShop()
  const edit = can(shop.myRole).editSetup
  const services = useServices()
  const [editing, setEditing] = useState<ServiceItem | 'new' | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Who does each service: one nobody does can't be booked, so customers never see it
  const staff = useStaff()
  const nobody = (s: ServiceItem) => s.active && staff.data !== undefined && !staff.data.some((x) => x.active && x.serviceIds.includes(s.id))
  const [asking, setAsking] = useState<ServiceItem | null>(null)
  const [note, setNote] = useState<string | null>(null)
  /** Renamed to one for children: how many work photos left the page */
  const [left, setLeft] = useState(0)
  // The price group these prices give (the owner only): read again after each save, and what that did is said
  const group = usePriceGroup(edit)
  const { change, saved: groupAfterSave } = useGroupAfterSave(edit)
  // From a message: our team answered, or the group moved; read afresh, and said here
  const settled = useMessageNews('settled', group.refetch)
  const moved = useMessageNews('moved', group.refetch)
  const teamAsks = Boolean(group.data?.suggestions.length)
  const [trial, setTrial] = useState(false)
  // Opened from the price group or our team's question, whose button goes with the save: what they say now has the focus then
  const viaGroup = useRef(false)
  const [goTo, setGoTo] = useState<string | null>(null)
  useEffect(() => {
    if (!goTo || editing) return
    document.getElementById(goTo)?.focus()
    setGoTo(null)
  }, [goTo, editing])
  const open = (s: ServiceItem | 'new' | null, fromGroup = false) => {
    viaGroup.current = fromGroup
    setLeft(0)
    setEditing(s)
  }
  const location = useLocation()

  // ?edit=<service>: opened from our team's question about its price ("It's another price"); once, then out of the address
  const [params, setParams] = useSearchParams()
  const asked = params.get('edit')
  useEffect(() => {
    if (!asked || !services.data || leftAlready(location)) return
    viaGroup.current = true
    setEditing(services.data.find((x) => x.id === asked) ?? null)
    setParams((p) => { p.delete('edit'); return p }, { replace: true, state: location.state })
  }, [asked, services.data, setParams, location])

  /** A new service: who does it. One person here: they do, and it is said. Otherwise it is asked at once. */
  async function added(s: ServiceItem) {
    try {
      const all: Staff[] = staff.data ?? (await qc.fetchQuery<Staff[]>({ queryKey: salonKeys.staff, queryFn: () => setupApi.staff() }))
      const people = all.filter((x) => x.active)
      if (people.length === 1) {
        const only = people[0]
        await setupApi.setServices(only.id, only.version, [...only.serviceIds.filter((x) => x !== s.id), s.id])
        refreshSalonWork(qc, SETUP_KEYS)
        setNote(t('setup.onlyOneDoes', { name: only.name, service: serviceName(s.name) }))
        setTrial(isBridalTrial(s.name))
        return
      }
    } catch {
      // Not read, or not saved (the person changed meanwhile): asked instead, with the staff as they are now
      refreshSalonWork(qc, SETUP_KEYS)
    }
    setAsking(s)
    // Shown once who does it is answered: one sheet at a time
    setTrial(isBridalTrial(s.name))
  }

  async function toggle(s: ServiceItem, active: boolean) {
    setBusyId(s.id)
    setError(null)
    try {
      await setupApi.updateService(s.id, s.version, { active })
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusyId(null)
      refreshSalonWork(qc, SETUP_KEYS)
      void groupAfterSave()
    }
  }

  return (
    // Back where it was opened from (Today's setup card, More), else the Salon tab
    <Page back={cameFrom(location, '/setup')} title={t('setup.servicesTitle')}>
      <FirstTimeHint
        screen="services"
        text={edit ? t('guide.hintServices', { add: t('guide.quoted', { text: t('setup.addService') }) }) : t('guide.hintServicesHelper')}
      />
      {services.isPending ? (
        <Loading />
      ) : services.isError ? (
        <ErrorState message={messageOf(services.error)} onRetry={() => services.refetch()} />
      ) : (
        <>
          {error && <ErrorBanner message={error} />}
          {note && <Banner tone="good">{note}</Banner>}
          {left > 0 && (
            <div id="photos-left" tabIndex={-1} className="scroll-mt-20 rounded-xl outline-none">
              <Note tone="warn" icon="image">
                {t('work.leftPage', { count: left })}
              </Note>
            </div>
          )}
          {edit && services.data.length > 0 && group.data !== null && (
            <div id="group-here" tabIndex={-1} className="flex scroll-mt-20 flex-col gap-4 outline-none">
              <PriceQuestions view={group.data} onAnother={(id) => open(services.data.find((x) => x.id === id) ?? null, true)} />
              {group.data ? <GroupOnServices view={group.data} change={change} onService={(id) => open(services.data.find((x) => x.id === id) ?? null, true)} news={settled.asked && settled.read ? 'settled' : moved.asked && moved.read ? 'moved' : null} /> : group.data === undefined && <GroupPending failed={group.isError} onRetry={() => void group.refetch()} />}
            </div>
          )}
          {services.data.length === 0 ? (
            <EmptyState title={t('setup.noServices')} body={edit ? t('setup.noServicesBody') : undefined} />
          ) : (
            <ul className="flex flex-col gap-2">
              {services.data.map((s) => (
                <li key={s.id} className={`flex flex-col rounded-2xl border bg-surface p-3 ${edit ? 'border-edge' : 'border-line'}`}>
                  <div className="flex items-center gap-3">
                  {/* The picture is part of the button: it looks like one, so it opens the service too */}
                  <button
                    type="button"
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
                    disabled={!edit}
                    onClick={() => open(s)}
                  >
                    <ServiceCircle service={s} quiet={!s.active} />
                    <span className="min-w-0 flex-1">
                      {/* The price at the right of the name; under it when both don't fit (a long word stays whole) */}
                      <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                        <span className={`flex-[1_1_0%] leading-tight font-semibold break-words ${/\S{17}/.test(serviceName(s.name)) ? 'min-w-0' : 'min-w-min'} ${s.active ? '' : 'text-muted'}`}>{serviceName(s.name)}</span>
                        <RowPrice service={s} />
                      </span>
                      <span className="mt-0.5 block text-sm leading-snug text-muted">
                        {duration(s.durationMinutes)}
                        {comeBackText(s.returnAfterDays ?? 14) && ` · ${comeBackText(s.returnAfterDays ?? 14)}`}
                      </span>
                      {!s.active && (
                        <span className="mt-1 block">
                          <Pill tone="muted">{t('setup.off')}</Pill>
                        </span>
                      )}
                    </span>
                  </button>
                  {edit && <Switch label={t('setup.serviceOnOffer', { name: serviceName(s.name) })} checked={s.active} disabled={busyId === s.id} onChange={(on) => toggle(s, on)} />}
                  </div>
                  {nobody(s) &&
                    (edit ? (
                      <button type="button" className="min-h-12 pl-[52px] text-left text-sm font-medium text-warn underline" onClick={() => { setNote(null); setAsking(s) }}>
                        {t('setup.nobodyYet')}
                      </button>
                    ) : (
                      <p className="pt-1 pl-[52px] text-sm text-warn">{t('setup.nobodyYet')}</p>
                    ))}
                </li>
              ))}
            </ul>
          )}
          {edit && <Button variant={teamAsks ? 'secondary' : 'primary'} onClick={() => { setNote(null); open('new') }}>{t('setup.addService')}</Button>}
          <p className="text-sm text-muted">{t('setup.offServicesNote')}</p>
        </>
      )}
      {editing && (
        <ServiceSheet
          // The newest copy from the list, so a save after a reload sends the current version
          service={editing === 'new' ? null : (services.data?.find((x) => x.id === editing.id) ?? editing)}
          onClose={() => setEditing(null)}
          onAdded={(s) => void added(s)}
          weAsked={editing !== 'new' && Boolean(group.data?.suggestions.some((q) => q.serviceId === editing.id))}
          onSaved={(s) => {
            void groupAfterSave()
            if (s.photosTakenOff) {
              setLeft(s.photosTakenOff)
              void qc.invalidateQueries({ queryKey: workKey })
            }
            setGoTo(s.photosTakenOff ? 'photos-left' : viaGroup.current ? 'group-here' : null)
          }}
        />
      )}
      {trial && !asking && !editing && <BridalTrialSheet onClose={() => setTrial(false)} />}
      {asking && (
        <WhoDoes
          service={asking}
          onClose={() => setAsking(null)}
          onSaved={(names) => {
            setAsking(null)
            setNote(t('setup.theyDo', { names, service: serviceName(asking.name) }))
          }}
        />
      )}
    </Page>
  )
}

/** A row's price at the right of the name: the number big, "from" small before or after it, as the language has it. */
function RowPrice({ service: s }: { service: ServiceItem }) {
  const t = useT()
  const [before, after] = s.priceIsFrom ? t('day.priceFrom', { price: '|' }).split('|') : ['', '']
  return (
    <span className={`shrink-0 text-right whitespace-nowrap ${s.active ? '' : 'text-muted'}`}>
      {before && <span className="text-sm font-medium">{before}</span>}
      <span className="font-display text-[1.0625rem] font-bold">{rupees(s.pricePaise)}</span>
      {after && <span className="text-sm font-medium">{after}</span>}
    </span>
  )
}

export function ServiceSheet({
  service,
  onClose,
  onAdded,
  onSaved,
  weAsked,
}: {
  service: ServiceItem | null
  onClose: () => void
  onAdded?: (s: ServiceItem) => void
  /** Saved, new or changed */
  onSaved?: (s: ServiceItem) => void
  /** Our team asked about its price */
  weAsked?: boolean
}) {
  const t = useT()
  const qc = useQueryClient()
  const [start] = useState<Form>(() =>
    service
      ? {
          name: service.name,
          minutes: String(service.durationMinutes),
          rupees: String(service.pricePaise / 100),
          from: service.priceIsFrom,
          returnDays: String(service.returnAfterDays ?? 14),
          icon: (service.icon as ServiceIconName | null | undefined) ?? null,
          savedName: service.name,
        }
      : { name: '', minutes: '30', rupees: '', from: false, returnDays: '14', icon: null },
  )
  // Closed by a stray tap or the phone's Back: what was typed is there again, until it is saved or she taps Cancel
  const shop = useShop()
  const what = service ? `service-${service.id}` : 'service-new'
  const [kept] = useState(() => loadTyped<Form>(what, shop.id, start))
  const [form, setForm] = useState<Form>(kept ?? start)
  // Grow and Pro: the come-back reminder after the customer's own gap (in the app only since 21 Dec)
  const ownGap = usePlanFeatures().sees('OWN_GAP')
  // Something typed or picked: the sheet's Help asks before the sheet (and this) goes
  const dirty = (Object.keys(start) as Array<keyof Form>).some((k) => form[k] !== start[k])
  const forget = useKeepTyped(what, shop.id, dirty ? form : null, start)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const problems = touched ? checkService(form) : {}
  // "Is this price right?", for the price as typed then (another price asks again)
  const [ask, setAsk] = useState<(UnderHalf & { rupees: string; typedName: string }) | null>(null)

  async function save(priceChecked = false) {
    setTouched(true)
    if (Object.keys(checkService(form)).length) return
    const body: ServiceIn = serviceIn(form)
    setBusy(true)
    setError(null)
    try {
      const isNew = service === null
      const saved = isNew ? await setupApi.addService({ ...body, priceChecked }) : await setupApi.updateService(service.id, service.version, { ...body, priceChecked })
      forget()
      refreshSalonWork(qc, SETUP_KEYS)
      onClose()
      onSaved?.(saved)
      if (isNew) onAdded?.(saved)
    } catch (e) {
      const under = underHalfOf(e, body.name)
      if (under) {
        setAsk({ ...under, rupees: form.rupees, typedName: form.name })
        return
      }
      // A "Yes" that failed keeps the question, so it can be tapped again and focus stays in the sheet
      if (!priceChecked) setAsk(null)
      setError(e)
      if (isApiError(e, 'SERVICE_CHANGED')) await qc.invalidateQueries({ queryKey: salonKeys.services })
    } finally {
      setBusy(false)
    }
  }

  /** The question stands where Save was: "Yes" isn't tapped by the tap that asked for it */
  const asked = ask && ask.rupees === form.rupees && ask.typedName === form.name ? ask : null
  return (
    // The sheet covers the screen's Help: its own, in its header (it asks first when something is typed)
    <Sheet stepBack={STEP_BACK} open step={asked ? 'price' : undefined} title={service ? t('setup.editService') : t('setup.newService')} onClose={onClose} help={<SheetHelpLink dirty={dirty} />}>
      <div className="flex flex-col gap-3">
        {kept && dirty && <Note icon="warn" tone="warn">{t('page.leaveBody')}</Note>}
        <Field id="svc-name" label={t('setup.serviceName')} value={form.name} maxLength={60} onChange={(e) => setForm({ ...form, name: e.target.value })} error={problems.name ?? fieldError(error, 'name')} />
        <IconPicker name={form.name} value={pickedIcon(form)} onChange={(icon) => setForm({ ...form, icon })} error={fieldError(error, 'icon')} />
        <div className="grid grid-cols-2 gap-3">
          <Field id="svc-minutes" label={t('setup.minutesLabel')} inputMode="numeric" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value.replace(/\D/g, '') })} error={problems.minutes ?? fieldError(error, 'durationMinutes')} hint={t('setup.minutesHint')} />
          <Field id="svc-price" label={t('setup.priceLabel')} inputMode="decimal" value={form.rupees} onChange={(e) => setForm({ ...form, rupees: e.target.value })} error={problems.rupees ?? fieldError(error, 'pricePaise')} />
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="tick" checked={form.from} onChange={(e) => setForm({ ...form, from: e.target.checked })} />
          {t('setup.priceFrom')}
        </label>
        <Field
          id="svc-return"
          label={t('setup.returnLabel')}
          inputMode="numeric"
          value={form.returnDays}
          onChange={(e) => setForm({ ...form, returnDays: e.target.value.replace(/\D/g, '') })}
          error={problems.returnDays ?? fieldError(error, 'returnAfterDays')}
        />
        <p className="-mt-2 text-xs text-muted">{t('setup.returnHint')}</p>
        {ownGap && (
          <>
            {/* Only once WhatsApp goes out (backend #132: not set up yet, nothing is sent) */}
            <p className="text-sm text-muted">{t('setup.returnHintOwnGap')}</p>
          </>
        )}
        {error != null && !['name', 'durationMinutes', 'pricePaise', 'returnAfterDays', 'icon'].some((k) => fieldError(error, k)) && <Banner tone="bad">{messageOf(error)}</Banner>}
        {asked ? (
          <PriceRight ask={asked} weAsked={weAsked} busy={busy} onYes={() => save(true)} onChange={() => { setAsk(null); document.getElementById('svc-price')?.focus() }} />
        ) : (
          <Button busy={busy} onClick={() => save()}>
            {t('common.save')}
          </Button>
        )}
        <Button variant="ghost" onClick={() => { forget(); onClose() }}>
          {t('common.cancel')}
        </Button>
      </div>
    </Sheet>
  )
}

/**
 * The service's picture, which comes with it: the one its name fits best is shown, so the owner needn't do anything.
 * "Change" is there only when the name fits more than one (a "Beard trim": beard, clipper or scissors); it opens the
 * ones that fit (plus the general one, a salon chair, and the one saved while it is picked) as radio buttons, arrow
 * keys moving between them (one stop for Tab).
 */
export function IconPicker({
  name,
  value,
  onChange,
  error,
}: {
  name: string
  value: ServiceIconName
  onChange: (icon: ServiceIconName) => void
  error?: string
}) {
  const t = useT()
  const id = useId()
  const [open, setOpen] = useState(false)
  const line = useRef<HTMLParagraphElement>(null)
  const fits = iconsFor(name)
  const offered = fits.includes(value) ? fits : [value, ...fits]
  // A real choice: two pictures fit besides the general one, or the one picked isn't the best fit (a service saved
  // with the general one or another); once opened it stays until Done, even if the pick makes it the best fit
  const choice = open || fits.length > 2 || value !== fits[0]
  const label = name.trim() || t('setup.thisService')
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  function move(from: number, by: number) {
    const to = (from + by + offered.length) % offered.length
    onChange(offered[to])
    buttons.current[to]?.focus()
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm">
        <ServiceCircle icon={value} />
        <p ref={line} tabIndex={-1} aria-live="polite">
          {t('setup.picture')} <span className="font-medium">{t(ICON_LABELS[value])}</span>
        </p>
        {choice && (
          <button
            type="button"
            className="ml-auto font-medium text-link underline"
            aria-label={open ? t('setup.doneChoosingPicture', { name: label }) : t('setup.changePicture', { name: label })}
            aria-expanded={open}
            aria-controls={id}
            onClick={() => {
              // Done may take the button away (the pick is now the only fit): focus stays on the picture line
              if (open) line.current?.focus()
              setOpen(!open)
            }}
          >
            {open ? t('common.done') : t('common.change')}
          </button>
        )}
      </div>
      {open && (
        <div id={id} className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('setup.picturesFor', { name: label })}>
          {offered.map((icon, i) => (
            <button
              key={icon}
              ref={(b) => {
                buttons.current[i] = b
              }}
              type="button"
              role="radio"
              aria-checked={icon === value}
              tabIndex={icon === value ? 0 : -1}
              onClick={() => onChange(icon)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  move(i, 1)
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  move(i, -1)
                }
              }}
              className={`flex min-h-12 min-w-12 flex-col items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs ${icon === value ? 'border-brand bg-brand-deep text-brand-deep-ink font-semibold' : 'border-line bg-surface text-ink'}`}
            >
              <ServiceIcon icon={icon} size={24} />
              {t(ICON_LABELS[icon])}
            </button>
          ))}
        </div>
      )}
      {fits.length === 1 && name.trim().length >= 2 && (
        <p className="text-xs text-muted">{t('setup.noPictureMatch')}</p>
      )}
      {error && <p className="text-sm text-bad">{error}</p>}
    </div>
  )
}
