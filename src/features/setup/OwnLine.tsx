import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { fieldError, messageOf } from '../../api/errors'
import { useServices } from '../../api/salon'
import { useShop } from '../../api/shop'
import { LINE_MAX, lineProblem, linesApi, messageLinesKey, useMessageLines, type MessageLines } from '../../api/whatsapp'
import { Banner, Button, ErrorBanner, ErrorState, Field, Loading, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { useLeaveGuard } from '../../lib/leaveGuard'
import { cameFrom } from '../shop/Register'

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
  const shop = useShop()
  const services = useServices()
  const lines = useMessageLines()
  const [typed, setTyped] = useState<Record<Kind, string> | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [saved, setSaved] = useState(false)
  const owner = shop.myRole === 'OWNER'

  // The lines as last read or saved fill the boxes once; what is typed is never replaced by a later read
  useEffect(() => {
    if (lines.data && typed === null) setTyped({ comeBack: lines.data.comeBack ?? '', birthday: lines.data.birthday ?? '' })
  }, [lines.data, typed])

  const base = lines.data
  const dirty = base !== undefined && typed !== null && (typed.comeBack !== (base.comeBack ?? '') || typed.birthday !== (base.birthday ?? ''))
  useLeaveGuard(dirty, t('register.unsaved'))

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
  const problem = (k: Kind) => {
    const p = lineProblem(now[k])
    return p === 'link' ? t('lines.noLink') : p === 'phone' ? t('lines.noPhone') : fieldError(error, k)
  }
  const blocked = (['comeBack', 'birthday'] as const).some((k) => lineProblem(now[k]))

  async function save() {
    if (!base || !typed || blocked) return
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
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const general = error && !fieldError(error, 'comeBack') && !fieldError(error, 'birthday') ? messageOf(error) : null
  return (
    <Page back={cameFrom(location, '/setup')} title={t('lines.title')} leaveWarning={dirty ? t('register.unsaved') : null}>
      <p className="text-muted">{t('lines.intro')}</p>
      <p className="text-sm text-muted">{t('lines.optional')}</p>
      {!owner && <Banner tone="info">{t('lines.onlyOwner')}</Banner>}
      {(['comeBack', 'birthday'] as const).map((k) => {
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
              readOnly={!owner}
              onChange={(e) => {
                // One line: a pasted line break becomes a space
                const v = e.target.value.replace(/[\r\n\u2028\u2029\u0085]+/g, ' ')
                setTyped({ ...now, [k]: v })
                setSaved(false)
              }}
              error={problem(k)}
            />
            {owner && now[k] && (
              <Button
                variant="ghost"
                className="self-start"
                onClick={() => {
                  setTyped({ ...now, [k]: '' })
                  // This button goes away with the text: focus goes to the box, ready for a new line
                  document.getElementById(`line-${k}-input`)?.focus()
                }}
              >
                {t('lines.remove')}
              </Button>
            )}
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
          </section>
        )
      })}
      {general && <ErrorBanner message={general} />}
      {saved && <Banner tone="good">{t('lines.saved')}</Banner>}
      {owner && (
        <Button busy={busy} disabled={!dirty || blocked} onClick={() => void save()}>
          {t('lines.save')}
        </Button>
      )}
    </Page>
  )
}
