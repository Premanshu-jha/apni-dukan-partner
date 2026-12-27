import { useId, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useShop } from '../../api/shop'
import { useSubscription } from '../../api/subscription'
import type { Shop } from '../../api/types'
import { inEnglish, language, t, useT } from '../../i18n'
import { GROUPS, howToFor, matches, targetOf, type HowTo } from './howto'
import { LineIcon } from '../../components/LineIcon'

/**
 * "How do I…?": the answers for this person's role, grouped, with a search box that narrows them as they type. Opened
 * from a screen (`from`), that screen's answers come first. The texts are in the language files; only the salon's subscription is read,
 * for the two answers that depend on it.
 */
export function HowToAnswers({ shop, from, onAsk }: { shop: Shop | null; from: string | null; onAsk: (query: string) => void }) {
  const t = useT()
  const searchId = useId()
  const [query, setQuery] = useState('')
  const sub = useSubscription(false, shop?.type === 'SALON' && shop.status !== 'DRAFT' && shop.status !== 'CLOSED').data
  const list = useMemo(() => howToFor(shop, sub), [shop, sub])
  // No shop yet (the start screen): the early answers, whose screens are the same for everyone
  const role = shop?.myRole ?? 'OWNER'
  const name = shop?.name ?? ''
  const fromPath = from?.split('?')[0] ?? null
  const text = (h: HowTo) => `${t(`howto.${h.id}Q`)} ${answerOf(h, name)} ${h.find ?? ''}`
  // In another language, the English words find it too (many type "offer", "QR" or "barber" in English letters)
  const english = (h: HowTo) => `${inEnglish(`howto.${h.id}Q`)} ${answerOf(h, name, true)} ${h.find ?? ''}`
  const found = query.trim()
    ? list.filter((h) => matches(query, text(h)) || (language() !== 'en' && matches(query, english(h))))
    : null
  const here = fromPath ? list.filter((h) => targetOf(h, role) === fromPath) : []
  // Today's first-time tips, again (Today opens them on ?tips=1): right under the search box, or first in "About this
  // screen" when Help was opened from Today
  const tipsInHere = fromPath === '/salon/day' && here.length > 0 && !found
  // Before the salon is live there is no Today to show the tips on
  // (nor for a kirana: the tips are Today's)
  const early = list.every((h) => h.group !== 'setup' && h.group !== 'day' && h.group !== 'customers' && h.group !== 'account')
  const tipsLink = (
    <Link
      to="/salon/day?tips=1"
      className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-5 text-base text-ink hover:bg-line"
    >
      {t('help.tipsAgain')}
    </Link>
  )

  if (list.length === 0) return null
  return (
    <section aria-labelledby={`${searchId}-title`} className="flex flex-col gap-3">
      <h2 id={`${searchId}-title`} className="font-display text-lg font-semibold">
        {t('help.howToTitle')}
      </h2>
      <div className="flex flex-col gap-2">
        <label htmlFor={searchId} className="text-sm font-medium text-muted">
          {t('help.searchLabel')}
        </label>
        <input
          id={searchId}
          type="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('help.searchPlaceholder')}
          className="min-h-12 rounded-xl border border-edge bg-surface px-4 text-base text-ink placeholder:text-muted/75 focus:border-brand focus:outline-none"
        />
      </div>
      {!tipsInHere && !early && tipsLink}
      {found ? (
        <>
          <p role="status" className="text-sm text-muted">
            {found.length ? t('help.matchCount', { count: found.length }) : t('help.noMatch', { query: query.trim() })}
          </p>
          {found.length === 0 ? (
            <button type="button" className="min-h-12 self-start text-link underline" onClick={() => onAsk(query.trim())}>
              {t('help.askThisInstead')}
            </button>
          ) : (
            <Answers items={found} shop={shop} open />
          )}
        </>
      ) : (
        <>
          {here.length > 0 && (
            <Group title={t('help.aboutThisScreen')}>
              {tipsInHere && tipsLink}
              <Answers items={here} shop={shop} />
            </Group>
          )}
          {GROUPS.map((g) => {
            const items = list.filter((h) => h.group === g && !here.includes(h))
            if (items.length === 0) return null
            return (
              <Group key={g} title={t(`howto.group_${g}`)}>
                <Answers items={items} shop={shop} />
              </Group>
            )
          })}
        </>
      )}
    </section>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-muted">{title}</h3>
      {children}
    </div>
  )
}

/** The answer, with each button's name as that screen shows it in this language (or in English, for the search). */
function answerOf(h: HowTo, salonName: string, english = false): string {
  const say = english ? inEnglish : t
  if (h.says) return say(h.says.key, h.says.fill)
  const words = Object.fromEntries(Object.entries(h.words ?? {}).map(([blank, key]) => [blank, say(key, { name: salonName })]))
  return say(`howto.${h.answer ?? h.id}A`, { ...h.numbers, ...words })
}

/**
 * A question right where it comes up, its answer one tap away: the same texts as on the help page. Nothing for somebody the
 * help page wouldn't show it to; no "Take me there" to the screen it stands on.
 */
export function AskedHere({ ids }: { ids: readonly string[] }) {
  const shop = useShop()
  const { pathname } = useLocation()
  const sub = useSubscription(false, ids.includes('whyHalf') || ids.includes('notPaying')).data
  const items = howToFor(shop, sub).filter((h) => ids.includes(h.id))
  return items.length > 0 && <Answers items={items} shop={shop} here={pathname} />
}

function Answers({ items, shop, open = false, here }: { items: readonly HowTo[]; shop: Shop | null; open?: boolean; /** The screen they stand on */ here?: string }) {
  const t = useT()
  const role = shop?.myRole ?? 'OWNER'
  const name = shop?.name ?? ''
  return (
    <ul className="flex flex-col gap-2">
      {items.map((h) => (
        <li key={h.id}>
          {/* A search shows its answers open; otherwise a question opens with one tap (a long list stays short) */}
          <details open={open || undefined} className="group rounded-2xl border border-edge bg-surface">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 break-words">{t(`howto.${h.id}Q`)}</span>
              <span aria-hidden="true" className="shrink-0 text-link transition group-open:rotate-90">
                <LineIcon name="chevron" size={20} />
              </span>
            </summary>
            <div className="flex flex-col gap-3 px-4 pb-4">
              <p className="text-muted">{answerOf(h, name)}</p>
              {h.ownerChanges && role !== 'OWNER' && <p className="text-sm text-muted">{t('howto.ownerOnly')}</p>}
              {targetOf(h, role) !== here && (
                <Link
                  to={targetOf(h, role)}
                  aria-label={h.go ? undefined : t('help.takeMeThereAria', { question: t(`howto.${h.id}Q`) })}
                  className="inline-flex min-h-12 items-center justify-center self-start rounded-xl bg-brand/15 px-4 text-sm font-semibold text-link"
                >
                  {t(h.go ?? 'help.takeMeThere')}
                </Link>
              )}
            </div>
          </details>
        </li>
      ))}
    </ul>
  )
}
