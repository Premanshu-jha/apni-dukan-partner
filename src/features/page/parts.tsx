import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router'
import { isApiError } from '../../api/errors'
import { pageKey, type PageView } from '../../api/salonPage'
import type { ServiceItem } from '../../api/types'
import { LineIcon } from '../../components/LineIcon'
import { ServiceCircle } from '../../components/ServiceRow'
import { STEP_BACK } from '../../components/movements'
import { Button, Sheet } from '../../components/ui'
import { useT } from '../../i18n'
import { serviceName } from '../../lib/serviceName'
import { useWholeWords } from '../setup/useWholeWords'
import { useLeaveGuard } from '../../lib/leaveGuard'
import { explainCheck } from './words'

/** What this screen is for, in one line. */
export function Lead({ children, sub, id }: { children: ReactNode; sub?: ReactNode; id?: string }) {
  return (
    <div>
      <h2 id={id} tabIndex={-1} className="font-display text-[1.375rem] leading-snug font-bold break-words outline-none">
        {children}
      </h2>
      {sub && <p className="mt-1 leading-snug text-muted">{sub}</p>}
    </div>
  )
}

/** One of several (role=radio): the whole row is tapped. `name`: the group's, for the browser's own arrow keys. */
export function Choice({ name, on, onPick, children, sub }: { name: string; on: boolean; onPick: () => void; children: ReactNode; sub?: ReactNode }) {
  return (
    <label className={`flex min-h-14 w-full cursor-pointer items-center gap-3.5 rounded-2xl border-2 px-4 py-2.5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${on ? 'border-brand bg-brand-deep text-brand-deep-ink' : 'border-edge bg-surface'}`}>
      <input type="radio" name={name} checked={on} onChange={onPick} className="sr-only" />
      <span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-white bg-white text-bg' : 'border-muted'}`}>
        {on && <LineIcon name="check" size={18} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-semibold break-words">{children}</span>
        {sub && <span className={`mt-0.5 block text-sm ${on ? 'text-white' : 'text-muted'}`}>{sub}</span>}
      </span>
    </label>
  )
}

/** The salon's own services as picture tiles. */
export function ServiceTiles({ list, picked, full = false, held = false, label, onTap }: { list: ServiceItem[]; picked: string[]; full?: boolean; /** Being saved as they are: a tap now would look chosen and not be */ held?: boolean; label: string; onTap: (id: string) => void }) {
  const tiles = useWholeWords(list.map((v) => serviceName(v.name)).join('\n'))
  return (
    <div ref={tiles} role="group" aria-label={label} className="grid grid-cols-3 gap-2 data-two:grid-cols-2">
      {list.map((v) => {
        const on = picked.includes(v.id)
        const quiet = full && !on
        return (
          <button
            key={v.id}
            type="button"
            aria-pressed={on}
            aria-disabled={held || undefined}
            onClick={() => !held && onTap(v.id)}
            className={`relative flex min-h-[6.25rem] ${held ? 'opacity-60' : ''} min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border-2 px-1 py-2 text-center text-sm leading-tight font-semibold ${on ? 'border-brand bg-brand-deep text-brand-deep-ink' : `border-edge bg-surface ${quiet ? 'text-muted' : ''}`}`}
          >
            <ServiceCircle service={v} quiet={quiet} />
            <span data-name className="max-w-full break-words">{serviceName(v.name).replaceAll('-', '\u2011')}</span>
            {on && (
              <span aria-hidden className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-bg">
                <LineIcon name="check" size={16} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** A tick with its whole sentence as the target. `ask`: the button was tapped too early, and this is what is missing. */
export function Tick({ id, on, onChange, children, ask }: { id: string; on: boolean; onChange: (on: boolean) => void; children: ReactNode; ask?: string | null }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className={`flex min-h-14 cursor-pointer items-start gap-3.5 rounded-2xl border-2 px-4 py-3.5 ${ask ? 'border-warn bg-warn/10' : on ? 'border-brand bg-brand/10' : 'border-edge bg-bg'}`}>
        <input id={id} type="checkbox" className="tick" checked={on} onChange={(e) => onChange(e.target.checked)} />
        <span className="min-w-0 flex-1 leading-snug font-medium">{children}</span>
      </label>
      {ask && (
        <p role="alert" className="flex items-center gap-2 text-sm font-semibold text-warn">
          <LineIcon name="warn" size={18} />
          {ask}
        </p>
      )}
    </div>
  )
}

/** How many letters, as the backend counts them (code points: an emoji or a Telugu sign is one). */
export const letters = (s: string) => [...s].length

/** One box to type in, big, with how many letters are left; what is wrong takes the hint's place. One line: a pasted break is a space. */
export function BigBox({ id, label, value, onChange, max, error, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; max: number; error?: string | null; hint?: string }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-1.5">
      <textarea
        id={id}
        aria-label={label}
        rows={2}
        value={value}
        onChange={(e) => onChange([...e.target.value.replace(/[\r\n\u2028\u2029\u0085]+/g, ' ')].slice(0, max).join(''))}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint || value ? `${id}-note` : undefined}
        className={`resize-none [field-sizing:content] rounded-2xl border-2 bg-surface px-4 py-3 text-lg leading-snug text-ink focus:border-brand focus:outline-none ${error ? 'border-bad' : 'border-edge'}`}
      />
      {error ? (
        <p id={`${id}-note`} role="alert" className="text-bad">
          {error}
        </p>
      ) : (
        (hint || value) && (
          <p id={`${id}-note`} className="flex justify-between gap-3 text-sm text-muted">
            <span>{hint}</span>
            {value && <span className="shrink-0">{t('page.ownLeft', { count: Math.max(0, max - letters(value)) })}</span>}
          </p>
        )
      )}
    </div>
  )
}

/** Leaving a part of the page with changes: asked once; staying is the orange one. */
export function LeaveSheet({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const t = useT()
  return (
    <Sheet stepBack={STEP_BACK} open title={t('cards.leaveTitle')} onClose={onStay} help={false}>
      <div className="flex flex-col gap-3">
        <p className="leading-snug">{t('page.leaveBody')}</p>
        <Button onClick={onStay}>{t('cards.stay')}</Button>
        <Button variant="secondary" className="font-semibold" onClick={onLeave}>
          {t('cards.leave')}
        </Button>
      </div>
    </Sheet>
  )
}

export const HUB = '/setup/page'
/** Set while going back to the page after a save: it then says so, once. */
export const savedKey = ['salon', 'page-saved'] as const

/** Back to the page: the entry it was opened from, or the page itself when this screen was opened by its address. */
export function useToHub() {
  const navigate = useNavigate()
  const { key } = useLocation()
  return (saved = false) => {
    if (key === 'default') navigate(HUB, { replace: true, state: { saved } })
    else navigate(-1)
  }
}

/**
 * One part of the page being changed: Save sends it with the newest version and goes back to the page, which says it was saved.
 * Not sent: what was chosen stays, and why is said. Changed meanwhile (another phone, or our team): the page is read again, and
 * the next Save counts. Leaving with changes asks; `forget`: what the phone kept of them then goes.
 */
export function usePart(dirty: boolean, forget?: () => void) {
  const t = useT()
  const qc = useQueryClient()
  const toHub = useToHub()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [leaving, setLeaving] = useState(false)
  useLeaveGuard(dirty && !busy, t('cards.leaveTitle'), forget)
  async function save(call: (version: number) => Promise<PageView>, { stay = false } = {}): Promise<boolean> {
    const now = qc.getQueryData<PageView | null>(pageKey)
    if (!now || busy) return false
    setBusy(true)
    setError(null)
    try {
      qc.setQueryData(pageKey, await call(now.version))
      if (!stay) {
        qc.setQueryData(savedKey, true)
        toHub(true)
      }
      return true
    } catch (e) {
      setError(e)
      if (isApiError(e, 'PAGE_CHANGED') || isApiError(e, 'WOMEN_STAFF_HIDDEN') || isApiError(e, 'WOMEN_STAFF_STOPPED')) await qc.refetchQueries({ queryKey: pageKey, exact: true })
      return false
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    error,
    clear: () => setError(null),
    /** The words for a failure this screen has no words of its own for. */
    failure: error === null ? null : isApiError(error, 'NETWORK') ? { offline: true, text: t('page.offlineSave') } : { offline: false, text: explainCheck(error) },
    save,
    back: () => (dirty ? setLeaving(true) : toHub()),
    leaveSheet: leaving ? <LeaveSheet onStay={() => setLeaving(false)} onLeave={() => { forget?.(); toHub() }} /> : null,
  }
}

/** Why it wasn't saved, above what she was doing. */
export function NotSaved({ failure }: { failure: { offline: boolean; text: string } | null }) {
  if (!failure) return null
  return (
    <div role="alert" className="flex min-h-12 items-center gap-3 rounded-xl border border-bad/50 bg-bad/10 px-3.5 py-2 text-[0.9375rem] font-medium text-bad">
      <LineIcon name={failure.offline ? 'wifi' : 'warn'} />
      <p className="min-w-0 flex-1 break-words">{failure.text}</p>
    </div>
  )
}
