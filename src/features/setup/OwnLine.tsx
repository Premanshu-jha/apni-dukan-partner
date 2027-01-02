import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { fieldError, isApiError, messageOf } from '../../api/errors'
import { useServices } from '../../api/salon'
import { useShop } from '../../api/shop'
import { LINE_MAX, lineProblem, linesApi, messageLinesKey, useMessageLines, type MessageLines } from '../../api/whatsapp'
import { SavedLine } from '../../components/SavedLine'
import { Banner, Button, ErrorBanner, ErrorState, Field, Loading, Page } from '../../components/ui'
import { useOneAtATime, useSavedTick } from '../../components/useSavedTick'
import { useT } from '../../i18n'
import { useLeaveGuard } from '../../lib/leaveGuard'
import { cameFrom } from '../shop/Register'
import { featurePlan, featureRoles, planHas, usePlanFeatures } from '../subscription/features'
import { refusedFor } from '../../app/guards'

type Kind = 'comeBack' | 'birthday'

/** The words the customer gets, with the line after a space (VisitFollowUpJob.lineValue), in the reader's language. */
export function linePreview(t: (k: string, v?: Record<string, string | number>) => string, kind: Kind, salon: string, service: string, line: string) {
  const extra = line.trim() ? ` ${line.trim()}` : ''
  return kind === 'comeBack'
    ? { title: t('lines.comeBackTitle', { services: service }), body: t('lines.comeBackBody', { ago: t('lines.twoWeeks'), services: service, salon, line: extra }) }
    : { title: t('lines.birthdayTitle'), body: t('lines.birthdayBody', { salon, line: extra }) }
}

/**
 * The salon's own line (Grow and Pro, the owner): one optional line added to the come-back reminder and to the birthday
 * wish its customers get in the Clozest app, with the whole message shown live as it will read. A link or a phone number
 * is said at once; the backend checks again. Editable any time; it counts from the next message that goes.
 */
export function OwnLinePage() {
  const t = useT()
  const qc = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  const shop = useShop()
  const services = useServices()
  const plan = usePlanFeatures()
  const owner = shop.myRole === 'OWNER'
  // Start: the screen is closed, except to take off a line that was set in the trial (read only, one button). The lines
  // are read only for someone who may open the screen (a helper's address by hand reads nothing).
  const removeOnly = !plan.pending && !plan.error && !plan.sees('OWN_LINE') && !planHas(plan.plan, 'OWN_LINE')
  const lines = useMessageLines(!plan.pending && !plan.error && (plan.sees('OWN_LINE') || (removeOnly && owner)))
  const [typed, setTyped] = useState<Record<Kind, string> | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [saved, setSaved] = useState(false)

  // The lines as last read or saved fill the boxes once; what is typed is never replaced by a later read
  useEffect(() => {
    if (lines.data && typed === null) setTyped({ comeBack: lines.data.comeBack ?? '', birthday: lines.data.birthday ?? '' })
  }, [lines.data, typed])

  const base = lines.data
  const dirty = base !== undefined && typed !== null && (typed.comeBack !== (base.comeBack ?? '') || typed.birthday !== (base.birthday ?? ''))
  useLeaveGuard(dirty, t('register.unsaved'))
  const form = JSON.stringify(typed)
  const tick = useSavedTick(form, dirty, true)
  const one = useOneAtATime()

  const back = cameFrom(location, '/setup')
  if (plan.pending) return <Page back={back} title={t('lines.title')}><Loading /></Page>
  if (plan.error) return <Page back={back} title={t('lines.title')}><ErrorState message={messageOf(plan.error)} onRetry={plan.retry} /></Page>
  // Not on this plan, or not this person's: Today says why (as PlanOnly does); on Start the owner stays only for a line to take off
  const hasLine = Boolean(base?.comeBack || base?.birthday)
  if (!plan.sees('OWN_LINE') && !(removeOnly && owner && (lines.isPending || hasLine || saved))) {
    const state = planHas(plan.plan, 'OWN_LINE') ? { refused: refusedFor(featureRoles('OWN_LINE')) } : { refusedPlan: featurePlan('OWN_LINE') }
    return <Navigate to="/" replace state={state} />
  }
  if (lines.isPending) return <Page back={cameFrom(location, '/setup')} title={t('lines.title')}><Loading /></Page>
  if (lines.isError && !lines.data) {
    return (
      <Page back={cameFrom(location, '/setup')} title={t('lines.title')}>
        <ErrorState message={messageOf(lines.error)} onRetry={() => lines.refetch()} />
      </Page>
    )
  }
  const now = typed ?? { comeBack: '', birthday: '' }
  const service = services.data?.find((s) => s.active)?.name ?? t('lines.exampleService')
  // A price or a discount is the backend's to spot; said under the line it was in, with the way to Offers
  const priced = (k: Kind) => isApiError(error, 'LINE_PRICE') && error.details.field === k
  const problem = (k: Kind) => {
    const p = lineProblem(now[k])
    return p === 'link' ? t('lines.noLink') : p === 'phone' ? t('lines.noPhone') : priced(k) ? t('lines.priceInLine') : fieldError(error, k)
  }
  const blocked = (['comeBack', 'birthday'] as const).some((k) => lineProblem(now[k]))

  async function save() {
    if (!base || !typed || blocked || !one.start()) return
    tick.over()
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      // Only what changed: "" removes a line
      const body: { comeBack?: string; birthday?: string } = {}
      if (typed.comeBack !== (base.comeBack ?? '')) body.comeBack = typed.comeBack.trim()
      if (typed.birthday !== (base.birthday ?? '')) body.birthday = typed.birthday.trim()
      const next = await linesApi.put(body)
      qc.setQueryData<MessageLines>(messageLinesKey, next)
      setTyped({ comeBack: next.comeBack ?? '', birthday: next.birthday ?? '' })
      setSaved(true)
      tick.show(form)
    } catch (e) {
      setError(e)
    } finally {
      one.end()
      setBusy(false)
    }
  }

  async function takeOff(k: Kind) {
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      const next = await linesApi.put({ [k]: '' })
      qc.setQueryData<MessageLines>(messageLinesKey, next)
      setTyped({ comeBack: next.comeBack ?? '', birthday: next.birthday ?? '' })
      setSaved(true)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const general = error && !isApiError(error, 'LINE_PRICE') && !fieldError(error, 'comeBack') && !fieldError(error, 'birthday') ? messageOf(error) : null
  return (
    <Page back={cameFrom(location, '/setup')} title={t('lines.title')} leaveWarning={dirty ? t('register.unsaved') : null}>
      {removeOnly ? (
        <p className="text-muted">{t('lines.needPlan')}</p>
      ) : (
        <>
          <p className="text-muted">{t('lines.intro')}</p>
          <p className="text-sm text-muted">{t('lines.optional')}</p>
        </>
      )}
      {!owner && <Banner tone="info">{t('lines.onlyOwner')}</Banner>}
      {(['comeBack', 'birthday'] as const).filter((k) => !removeOnly || (base?.[k] ?? '') !== '').map((k) => {
        const p = linePreview(t, k, shop.name, service, now[k])
        return (
          <section key={k} aria-labelledby={`line-${k}`} className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4">
            <h2 id={`line-${k}`} className="font-display text-lg font-semibold">
              {t(`lines.${k}`)}
            </h2>
            <Field
              id={`line-${k}-input`}
              label={t('lines.your')}
              hint={`${t('lines.rules')} ${t('lines.left', { count: Math.max(0, LINE_MAX - now[k].length) })}`}
              value={now[k]}
              maxLength={LINE_MAX}
              readOnly={!owner || removeOnly}
              onChange={(e) => {
                // One line: a pasted line break becomes a space
                const v = e.target.value.replace(/[\r\n\u2028\u2029\u0085]+/g, ' ')
                setTyped({ ...now, [k]: v })
                setSaved(false)
                if (priced(k)) setError(null)
              }}
              error={problem(k)}
            />
            {owner && priced(k) && (
              <Button variant="secondary" className="self-start" onClick={() => navigate('/salon/offers/new', { state: { from: '/salon/own-line' } })}>
                {t('dash.makeOffer')}
              </Button>
            )}
            {owner && now[k] && (
              <Button
                variant="ghost"
                className="self-start"
                busy={removeOnly && busy}
                onClick={() => {
                  // On Start there is no Save: taking a line off is the whole job, and goes at once
                  if (removeOnly) return void takeOff(k)
                  setTyped({ ...now, [k]: '' })
                  // This button goes away with the text: focus goes to the box, ready for a new line
                  document.getElementById(`line-${k}-input`)?.focus()
                }}
              >
                {t('lines.remove')}
              </Button>
            )}
            {!removeOnly && (
            <div>
              <p className="mb-1 text-sm font-semibold text-link">{t('lines.preview')}</p>
              {/* As a notification on the customer's phone: the salon's line is the end of the text. Not a live region: it
                  changes with every key, and a screen reader would read the whole message after each letter. */}
              <div className="rounded-2xl bg-raised px-4 py-3 text-sm break-words">
                <p className="font-semibold">{p.title}</p>
                <p>{p.body}</p>
              </div>
              <p className="mt-1 text-xs text-muted">{t('lines.previewNote')}</p>
            </div>
            )}
          </section>
        )
      })}
      {general && <ErrorBanner message={general} />}
      {saved && <SavedLine quiet={tick.done || dirty}>{t(removeOnly ? 'lines.taken' : 'lines.saved')}</SavedLine>}
      {/* Comes with the first change, and goes when it has said "Saved." */}
      {owner && !removeOnly && (dirty || tick.done) && (
        <Button busy={busy} progress={tick.progress} missing={blocked ? `line-${lineProblem(now.comeBack) ? 'comeBack' : 'birthday'}-input` : null} onClick={() => void save()}>
          {t('lines.save')}
        </Button>
      )}
    </Page>
  )
}
