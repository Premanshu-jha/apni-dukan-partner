import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { explain, isApiError, serverText } from '../../api/errors'
import { salonKeys, setupApi, useCatalog, useServices } from '../../api/salon'
import type { CatalogService, ServiceItem } from '../../api/types'
import { Banner, Button, Card, ErrorState, Field, Loading, Page } from '../../components/ui'
import { t, useT } from '../../i18n'
import { backTo, leftAlready } from '../../lib/nav'
import { duration, rupees } from '../../lib/money'
import { checkService, comeBackText, IconPicker, pickedIcon, serviceIn, ServiceSheet, type ServiceForm } from '../setup/Services'
import { ServiceCircle, ServicePrice, ServiceText } from '../../components/ServiceRow'
import { useShop } from '../../api/shop'
import { SentBack, Steps } from './Register'
import { shopAsk } from './TeamReasons'
import { serviceName } from '../../lib/serviceName'
import { PriceRight, underHalfOf, type UnderHalf } from '../setup/PriceRight'
import { LineIcon } from '../../components/LineIcon'
import { priceGroupKey } from '../../api/priceGroup'
import { isBridalTrial } from '../setup/BridalTrial'
import { keepTyped, loadTyped } from '../../lib/drafts'

/** One line of the list: a service from the catalog (ticked or not) or one the owner typed in. */
export interface Row {
  key: string
  ticked: boolean
  /** From the catalog (its name is fixed) or typed in. */
  custom: boolean
  form: ServiceForm
}

/** The catalog's services the salon doesn't have yet (capitals ignored), unticked, with their suggestions. */
export function catalogRows(catalog: CatalogService[], have: ServiceItem[]): Row[] {
  const taken = new Set(have.filter((s) => s.active).map((s) => s.name.trim().toLowerCase()))
  return catalog
    .filter((c) => !taken.has(c.name.toLowerCase()))
    .map((c) => ({
      key: `c-${c.name.replace(/[^a-z0-9]/gi, '-')}`,
      ticked: false,
      custom: false,
      form: { name: c.name, minutes: String(c.durationMinutes), rupees: '', from: c.priceIsFrom === true, returnDays: String(c.returnAfterDays) },
    }))
}

/**
 * What a list would send: the ticked rows, each checked as one service would be, and no name twice (the salon's own
 * services count too). Returns the first problem, or null.
 */
/** The most services saved at once (SalonRequests.CreateServices). */
export const MAX_AT_ONCE = 30

/** Spaces inside a name count once, as the backend compares them ("Hair  wash" is "Hair wash"). */
const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

export function checkRows(rows: Row[], have: ServiceItem[]): string | null {
  const ticked = rows.filter((r) => r.ticked)
  if (ticked.length > MAX_AT_ONCE) {
    return t('register.tooManyAtOnce', { max: MAX_AT_ONCE, extra: ticked.length - MAX_AT_ONCE })
  }
  const names = new Set(have.filter((s) => s.active).map((s) => nameKey(s.name)))
  for (const r of ticked) {
    const p = checkService(r.form)
    const label = r.form.name.trim() || t('register.newServiceLabel')
    if (p.name) return t('register.rowProblem', { label, problem: p.name.toLowerCase() })
    if (p.rupees) return t('register.rowNeedsPrice', { label })
    if (p.minutes) return t('register.rowProblem', { label, problem: p.minutes.toLowerCase() })
    if (p.returnDays) return t('register.rowComeBackProblem', { label, problem: p.returnDays.toLowerCase() })
    const n = nameKey(r.form.name)
    if (names.has(n)) return t('register.rowTwice', { label })
    names.add(n)
  }
  return null
}

/** What of the list is his: ticked, typed in, or changed. The rest comes from the catalog again. */
export function typedRows(rows: Row[], fresh: Row[]): Row[] {
  return rows.filter((r) => r.custom || r.ticked || JSON.stringify(r.form) !== JSON.stringify(fresh.find((f) => f.key === r.key)?.form))
}

/**
 * The list with what he had typed before: his rows in the catalog's places, his own services after them. One that is saved by
 * now (its answer was lost, or another phone added it) isn't asked for twice.
 */
export function withTyped(kept: Row[], fresh: Row[], have: ServiceItem[]): Row[] {
  const names = new Set(have.filter((s) => s.active).map((s) => nameKey(s.name)))
  const own = kept.filter((r) => r.custom && !names.has(nameKey(r.form.name)))
  return [...fresh.map((f) => kept.find((r) => !r.custom && r.key === f.key) ?? f), ...own]
}

const DRAFT = 'services'

/**
 * The words for a refused batch save: a field error is about one of the ticked services ("services[2].name"), so
 * it names that service rather than showing the path.
 */
export function batchMessage(e: unknown, names: string[]): string {
  if (isApiError(e, 'VALIDATION_FAILED')) {
    for (const [key, value] of Object.entries(e.details)) {
      const m = /^services\[(\d+)\]\.(\w+)$/.exec(key)
      if (m && typeof value === 'string') {
        const name = names[Number(m[1])] || t('register.newServiceLabel')
        const whatKey = { name: 'batchFieldName', pricePaise: 'batchFieldPrice', durationMinutes: 'batchFieldMinutes', returnAfterDays: 'batchFieldComeBack' }[m[2]]
        const what = whatKey ? t(`register.${whatKey}`) : m[2]
        return t('register.batchFieldProblem', { name, what, problem: serverText(value) })
      }
    }
  }
  return explain(e)
}

/**
 * Registration step 3: the services the salon offers. Tick the common ones (with a price each; the time and the
 * come-back reminder are suggested and can be changed), add any others, and save them all at once. Services already
 * saved are listed above and can be edited.
 */
export function RegisterServices() {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const shop = useShop()
  const services = useServices()
  const catalog = useCatalog()
  const [rows, setRowsHere] = useState<Row[] | null>(null)
  // Fifteen prices can stand here before the first is saved: they stay on the phone until then, as step 1 does
  const [kept, setKept] = useState(() => loadTyped<Row[]>(DRAFT, shop.id))
  const [editing, setEditing] = useState<ServiceItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)
  // Prices under half he has said are right (row key → price as typed), and the one being asked about
  const [confirmed, setConfirmed] = useState<Record<string, string>>({})
  const [ask, setAsk] = useState<(UnderHalf & { key: string; rupees: string }) | null>(null)

  /** The services as saved, and the price group they give (shown on the last step). */
  const readAgain = () => Promise.all([qc.invalidateQueries({ queryKey: salonKeys.services }), qc.invalidateQueries({ queryKey: priceGroupKey })])

  // ?edit=<service>: from "Give Haircut one fixed price" on Check and send; once, then out of the address
  const [params, setParams] = useSearchParams()
  // From "Change" on Check and send: saved, she is there again, not led through the hours
  const fromReview = params.get('from') === 'review'
  const goOn = () => (fromReview ? backTo(navigate, '/register/review') : navigate('/register/hours'))
  const location = useLocation()
  const asked = params.get('edit')
  const saved = services.data
  // Saved in the sheet that Check and send opened: nothing behind it had the focus
  const [goTo, setGoTo] = useState<string | null>(null)
  useEffect(() => {
    if (!goTo || editing) return
    if (document.activeElement === document.body) document.getElementById(goTo)?.focus()
    setGoTo(null)
  }, [goTo, editing])
  useEffect(() => {
    if (!asked || !saved || leftAlready(location)) return
    setEditing(saved.find((x) => x.id === asked) ?? null)
    setParams((p) => { p.delete('edit'); return p }, { replace: true, state: location.state })
  }, [asked, saved, setParams, location])

  if (services.isPending || catalog.isPending) return <Loading />
  // Only when nothing was read: a failed background refresh keeps the page (and what was typed)
  if ((services.isError && !services.data) || (catalog.isError && !catalog.data)) {
    const failed = services.isError && !services.data ? services : catalog
    return (
      <Page back="/register/photos" title={t('register.servicesTitle')}>
        <ErrorState message={explain(failed.error)} onRetry={() => failed.refetch()} />
      </Page>
    )
  }
  const have = services.data.filter((s) => s.active)
  const fresh = catalogRows(catalog.data, services.data)
  // The rows as edited, plus any catalog service free again (one just removed above comes back to tick)
  const setRows = (next: Row[] | null) => {
    setRowsHere(next)
    setKept(null)
    const mine = next && typedRows(next, fresh)
    keepTyped(DRAFT, shop.id, mine?.length ? mine : null)
  }
  const list = kept ? withTyped(kept, fresh, services.data) : rows ? [...rows, ...fresh.filter((f) => !rows.some((r) => r.key === f.key))] : fresh
  const ticked = list.filter((r) => r.ticked)
  const problem = checkRows(list, services.data)

  const change = (key: string, update: (r: Row) => Row) => setRows(list.map((r) => (r.key === key ? update(r) : r)))
  const setField = (key: string, k: keyof ServiceForm, v: string | boolean | null) =>
    change(key, (r) => ({ ...r, ticked: true, form: { ...r.form, [k]: v } }))

  async function save(yes: Record<string, string> = confirmed) {
    setTouched(true)
    setError(null)
    if (ticked.length === 0) {
      if (have.length > 0) goOn()
      else setError(t('register.tickAtLeastOne'))
      return
    }
    if (problem) return
    setBusy(true)
    try {
      await setupApi.addServices(ticked.map((r) => ({ ...serviceIn(r.form), priceChecked: yes[r.key] === r.form.rupees })))
      setAsk(null)
      setRows(null)
      setTouched(false)
      await readAgain()
      goOn()
    } catch (e) {
      const under = underHalfOf(e, '')
      const row = under ? ticked[under.index] : undefined
      if (under && row) {
        setAsk({ ...under, name: under.name || row.form.name, key: row.key, rupees: row.form.rupees })
        return
      }
      setAsk(null)
      setError(batchMessage(e, ticked.map((r) => r.form.name.trim())))
      if (isApiError(e, 'SERVICE_NAME_TAKEN')) {
        // Saved already (a retry after a lost reply) or on another phone: start the list again from what is saved,
        // so the ticked rows don't then read as "in the list twice"
        setRows(null)
        await readAgain()
      }
    } finally {
      setBusy(false)
    }
  }

  /** A service saved by mistake: switched off, so it isn't offered (setup can switch it on again later). */
  async function remove(s: ServiceItem) {
    setBusy(true)
    setError(null)
    try {
      await setupApi.updateService(s.id, s.version, { active: false })
    } catch (e) {
      setError(explain(e))
    } finally {
      await readAgain()
      setBusy(false)
    }
  }

  return (
    <Page back="/register/photos" title={t('register.servicesTitle')}>
      <Steps at={3} />
      {shopAsk(shop) && <SentBack ask={shopAsk(shop)!} shop={shop} />}
      {have.length > 0 && (
        <Card className="flex flex-col gap-2">
          <p id="services-top" tabIndex={-1} className="scroll-mt-20 font-medium outline-none">{t('register.yourServices')}</p>
          <ul className="flex flex-col gap-1">
            {have.map((s) => (
              <li key={s.id} className="flex items-center gap-1">
                <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setEditing(s)}>
                  <ServiceCircle service={s} small />
                  <ServiceText name={serviceName(s.name)}>
                    {duration(s.durationMinutes)} · <ServicePrice>{rupees(s.pricePaise, s.priceIsFrom)}</ServicePrice>
                    {comeBackText(s.returnAfterDays) && <span className="block">{comeBackText(s.returnAfterDays)}</span>}
                  </ServiceText>
                </button>
                <Button variant="ghost" aria-label={t('register.removeNamed', { name: serviceName(s.name) })} disabled={busy} onClick={() => remove(s)}>
                  {t('common.remove')}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="text-sm text-muted">
        {t('register.servicesIntro')}
      </p>
      <ul className="flex flex-col gap-2">
        {list.map((r) => (
          <li key={r.key} className={`rounded-2xl bg-surface ${r.ticked ? 'border-2 border-brand p-[11px]' : 'border border-line p-3'}`}>
            {r.custom ? (
              <div className="flex items-end gap-2">
                <Field id={`${r.key}-name`} label={t('register.serviceName')} value={r.form.name} maxLength={60} onChange={(e) => setField(r.key, 'name', e.target.value)} />
                <Button variant="ghost" aria-label={r.form.name.trim() ? t('register.removeNamed', { name: r.form.name.trim() }) : t('register.removeThisService')} onClick={() => setRows(list.filter((x) => x.key !== r.key))}>
                  <LineIcon name="x" size={20} />
                </Button>
              </div>
            ) : (
              <label className="flex min-h-12 items-center gap-3">
                <input
                  type="checkbox"
                  className="tick"
                  checked={r.ticked}
                  onChange={(e) => change(r.key, (x) => ({ ...x, ticked: e.target.checked }))}
                />
                <ServiceCircle service={{ name: r.form.name, icon: pickedIcon(r.form) }} />
                <ServiceText name={serviceName(r.form.name)} />
              </label>
            )}
            {/* A service from the list comes with its picture; one typed in shows the picture its name gets ("Change" when
                more than one fits) */}
            {r.custom && r.form.name.trim().length >= 2 && (
              <div className="mt-2">
                <IconPicker name={r.form.name} value={pickedIcon(r.form)} onChange={(icon) => setField(r.key, 'icon', icon)} />
              </div>
            )}
            {(r.ticked || r.custom) && (
              <div className="mt-2 grid grid-cols-3 gap-2">
                <Field id={`${r.key}-price`} label={t('register.priceLabel')} aria-label={r.form.name.trim() ? t('register.priceOf', { name: r.form.name.trim() }) : t('register.priceOfNew')} inputMode="decimal" value={r.form.rupees} onChange={(e) => setField(r.key, 'rupees', e.target.value)} />
                <Field id={`${r.key}-min`} label={t('register.minutesLabel')} aria-label={r.form.name.trim() ? t('register.minutesOf', { name: r.form.name.trim() }) : t('register.minutesOfNew')} inputMode="numeric" value={r.form.minutes} onChange={(e) => setField(r.key, 'minutes', e.target.value.replace(/\D/g, ''))} />
                <Field id={`${r.key}-back`} label={t('register.backInLabel')} aria-label={r.form.name.trim() ? t('register.backInOf', { name: r.form.name.trim() }) : t('register.backInOfNew')} inputMode="numeric" value={r.form.returnDays} onChange={(e) => setField(r.key, 'returnDays', e.target.value.replace(/\D/g, ''))} />
              </div>
            )}
            {(r.ticked || r.custom) && (
              <label className="mt-2 flex min-h-12 items-center gap-3 text-sm">
                <input type="checkbox" className="tick" checked={r.form.from} onChange={(e) => setField(r.key, 'from', e.target.checked)} />
                {t('setup.priceFrom')}
              </label>
            )}
            {r.ticked && isBridalTrial(r.form.name) && <p className="mt-1 text-sm leading-snug text-muted">{t('group.trialTip')}</p>}
          </li>
        ))}
      </ul>
      <Button
        variant="secondary"
        onClick={() =>
          setRows([
            ...list,
            {
              key: `own-${1 + Math.max(0, ...list.filter((r) => r.custom).map((r) => Number(r.key.slice(4))))}`,
              ticked: true,
              custom: true,
              form: { name: '', minutes: '30', rupees: '', from: false, returnDays: '14' },
            },
          ])
        }
      >
        {t('register.addOwnService')}
      </Button>
      {touched && problem && <Banner tone="warn">{problem}</Banner>}
      {error && <Banner tone="bad">{error}</Banner>}
      {ask && ticked.some((r) => r.key === ask.key && r.form.rupees === ask.rupees) ? (
        <PriceRight
          ask={ask}
          busy={busy}
          onYes={() => {
            const yes = { ...confirmed, [ask.key]: ask.rupees }
            setConfirmed(yes)
            void save(yes)
          }}
          onChange={() => {
            setAsk(null)
            document.getElementById(`${ask.key}-price`)?.focus()
          }}
        />
      ) : (
      <Button busy={busy} onClick={() => save()}>
        {ticked.length ? t('register.saveServices', { count: ticked.length }) : t(fromReview ? 'register.backToReview' : 'common.continue')}
      </Button>
      )}
      {editing && <ServiceSheet service={services.data.find((x) => x.id === editing.id) ?? editing} onClose={() => setEditing(null)} onSaved={() => setGoTo('services-top')} />}
    </Page>
  )
}
