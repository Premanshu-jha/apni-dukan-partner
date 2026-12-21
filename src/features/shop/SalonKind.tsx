import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { fieldError, isApiError, messageOf } from '../../api/errors'
import { shopApi, shopKeys, useShop } from '../../api/shop'
import { BRAND_LEVELS, SALON_CATEGORIES, SALON_LEVELS, STAFF_COUNTS, type SalonCategory, type SalonLevel, type Shop, type StaffCount } from '../../api/types'
import { Banner, Button, ErrorBanner, Field, Page, Sheet } from '../../components/ui'
import { useT } from '../../i18n'
import { cameFrom, Steps } from './Register'

/** The words of each value (kind.json, level.json); the staff numbers are digits, the same in every language. */
export const CATEGORY_WORD: Record<SalonCategory, string> = {
  MENS_SALON: 'kind.mens',
  BEAUTY_PARLOUR: 'kind.beauty',
  UNISEX_SALON: 'kind.unisex',
  SPA_WELLNESS: 'kind.spa',
  OTHER: 'kind.other',
}
export const LEVEL_WORD: Record<SalonLevel, string> = {
  NEIGHBOURHOOD: 'level.local',
  PREMIUM: 'level.premium',
  CITY_BRAND: 'level.city',
  BIG_BRAND: 'level.big',
}
export const STAFF_TEXT: Record<StaffCount, string> = { FROM_1_TO_2: '1–2', FROM_3_TO_5: '3–5', FROM_6_TO_10: '6–10', OVER_10: '10+' }

/** The level the owner sees as his: a brand level waiting for our team, else the one he has. */
export function levelShown(shop: Pick<Shop, 'level' | 'levelRequested'>): SalonLevel | null {
  return shop.levelRequested ?? shop.level ?? null
}

/** Whether the kind, staff number and level are all given (4.22: an older salon's row asks until they are). */
export function kindDone(shop: Pick<Shop, 'category' | 'staffCount' | 'level' | 'levelRequested'>): boolean {
  return Boolean(shop.category && shop.staffCount && levelShown(shop))
}

function KindIcon({ kind }: { kind: SalonCategory }) {
  const head = (x: number, hair: ReactNode) => (
    <g>
      <circle cx={x} cy="20" r="9" fill="#e2a982" />
      {hair}
      <path d={`M${x - 15} 52c1-14 7-21 15-21s14 7 15 21z`} fill="#3d5a8c" />
    </g>
  )
  const man = (x: number) => head(x, <path d={`M${x - 9} 18c1-7 5-10 9-10s8 3 9 10c-3-3-6-4-9-4s-6 1-9 4z`} fill="#2b2420" />)
  const woman = (x: number) => head(x, <path d={`M${x - 10} 30c-2-14 3-22 10-22s12 8 10 22c-2-6-5-10-10-10s-8 4-10 10z`} fill="#2b2420" />)
  return (
    <svg viewBox="0 0 80 56" aria-hidden className="h-16 w-full">
      {kind === 'MENS_SALON' && man(40)}
      {kind === 'BEAUTY_PARLOUR' && woman(40)}
      {kind === 'UNISEX_SALON' && (
        <>
          {man(26)}
          {woman(54)}
        </>
      )}
      {kind === 'SPA_WELLNESS' && (
        <>
          <ellipse cx="40" cy="48" rx="22" ry="5" fill="#8a8f9c" />
          <ellipse cx="40" cy="40" rx="16" ry="5" fill="#a9aeb8" />
          <path d="M40 34c-10-6-10-20 0-26 10 6 10 20 0 26z" fill="#3fa76b" />
        </>
      )}
      {kind === 'OTHER' && (
        <g fill="none" stroke="#3d9bff" strokeWidth="3">
          <circle cx="30" cy="40" r="7" />
          <circle cx="50" cy="40" r="7" />
          <path d="M35 35 54 10M45 35 26 10" />
        </g>
      )}
    </svg>
  )
}

/** How many branches each level has, drawn: one shop, one with a star, three, many. */
function LevelIcon({ level }: { level: SalonLevel }) {
  const shop = (x: number, y: number, s = 1) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect width="22" height="18" rx="2" fill="#f2efe8" />
      <rect x="2" y="2" width="18" height="5" fill="#1d3a6b" />
      <rect x="8" y="9" width="6" height="9" fill="#5c6b84" />
    </g>
  )
  return (
    <svg viewBox="0 0 80 64" aria-hidden className="h-full w-full bg-raised">
      {level === 'NEIGHBOURHOOD' && shop(22, 16, 1.6)}
      {level === 'PREMIUM' && (
        <>
          {shop(22, 20, 1.6)}
          <path d="M58 10l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6-4.5-4 6-1z" fill="#f58a07" />
        </>
      )}
      {level === 'CITY_BRAND' && (
        <>
          {shop(6, 24)}
          {shop(29, 14)}
          {shop(52, 24)}
        </>
      )}
      {level === 'BIG_BRAND' &&
        [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <g key={`${r}${c}`}>{shop(4 + c * 25, 4 + r * 20, 0.8)}</g>))}
    </svg>
  )
}

const tick = (
  <span aria-hidden className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-brand-ink">
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3">
      <path d="m5 12 5 5 9-10" />
    </svg>
  </span>
)

/**
 * Step 1's second part, for a salon: what kind it is and how many work there (4.02, 4.02b), then its level (4.03), with
 * the brand's and branch's names for a brand level (4.04). Pictures to tap, nothing chosen beforehand. With `edit`,
 * the same from the Salon tab or the Today row of an older salon (4.22b); it comes back where it was opened from.
 */
export function SalonKindPage({ edit = false }: { edit?: boolean }) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const shop = useShop()
  const params = new URLSearchParams(location.search)
  const fromReview = params.get('from') === 'review'
  const part = params.get('part') === 'level' ? 'level' : 'kind'
  const [category, setCategory] = useState<SalonCategory | null>(shop.category ?? null)
  const [staff, setStaff] = useState<StaffCount | null>(shop.staffCount ?? null)
  const [level, setLevel] = useState<SalonLevel | null>(levelShown(shop))
  const [brand, setBrand] = useState(shop.brandName ?? '')
  const [branch, setBranch] = useState(shop.branchName ?? '')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const back = edit ? cameFrom(location, '/setup') : fromReview ? '/register/review' : '/register'
  const query = (p: string) => `${edit ? '/setup/kind' : '/register/salon'}?part=${p}${fromReview ? '&from=review' : ''}`

  useEffect(() => {
    heading.current?.focus()
    setError(null)
  }, [part])

  async function save(body: Parameters<typeof shopApi.update>[1], then: () => void) {
    setBusy(true)
    setError(null)
    try {
      const latest = qc.getQueryData<Shop>(shopKeys.mine) ?? shop
      qc.setQueryData(shopKeys.mine, await shopApi.update(latest.version, body))
      then()
    } catch (e) {
      if (isApiError(e, 'SHOP_CHANGED')) await qc.invalidateQueries({ queryKey: shopKeys.mine })
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  function afterLevel() {
    setAsking(false)
    if (fromReview) navigate('/register/review')
    else if (edit) navigate(cameFrom(location, '/setup'))
    else navigate('/register/photos')
  }

  function pickLevel() {
    if (!level) return
    if (BRAND_LEVELS.includes(level)) setAsking(true)
    else void save({ level }, afterLevel)
  }

  const general = error && !fieldError(error, 'brandName') && !fieldError(error, 'branchName') ? messageOf(error) : null
  const choice = (on: boolean) => `relative flex min-w-0 flex-col overflow-hidden rounded-2xl bg-surface text-left ${on ? 'ring-[3px] ring-brand' : 'ring-1 ring-line'}`
  return (
    <Page back={part === 'level' ? query('kind') : back} title={edit ? t('sign.kindRow') : t('register.registerTitle')}>
      {!edit && <Steps at={1} />}
      {part === 'kind' ? (
        <>
          <h2 ref={heading} tabIndex={-1} className="font-display text-xl leading-snug font-semibold outline-none">
            {t('sign.kindQ')}
          </h2>
          <div role="radiogroup" aria-label={t('sign.kindQ')} className="grid grid-cols-2 gap-3">
            {SALON_CATEGORIES.map((c, i) => (
              <button key={c} type="button" role="radio" aria-checked={category === c} onClick={() => setCategory(c)} className={`${choice(category === c)} ${i === 4 ? 'col-span-2' : ''}`}>
                <span className="block bg-raised pt-2">
                  <KindIcon kind={c} />
                </span>
                {category === c && tick}
                <span className="flex min-h-12 flex-1 items-center px-3 py-2 font-semibold leading-snug">{t(CATEGORY_WORD[c])}</span>
              </button>
            ))}
          </div>
          <div>
            <h2 className="font-display text-xl leading-snug font-semibold">{t('sign.staffQ')}</h2>
            <p className="mt-1 text-sm text-muted">{t('sign.staffHint')}</p>
          </div>
          <div role="radiogroup" aria-label={t('sign.staffQ')} className="grid grid-cols-4 gap-2">
            {STAFF_COUNTS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={staff === s}
                onClick={() => setStaff(s)}
                className={`flex min-h-14 items-center justify-center rounded-2xl border-2 font-display text-lg font-semibold ${staff === s ? 'border-brand bg-brand-deep text-brand-deep-ink' : 'border-line bg-surface'}`}
              >
                {STAFF_TEXT[s]}
              </button>
            ))}
          </div>
          {general && <ErrorBanner message={general} />}
          {category && staff ? (
            <Button busy={busy} onClick={() => void save({ category, staffCount: staff }, () => navigate(query('level'), { state: location.state }))}>
              {t('register.saveAndContinue')}
            </Button>
          ) : (
            <Button waiting>{t('sign.pickKind')}</Button>
          )}
        </>
      ) : (
        <>
          <div>
            <h2 ref={heading} tabIndex={-1} className="font-display text-xl leading-snug font-semibold outline-none">
              {t('sign.levelQ')}
            </h2>
            <p className="mt-1 text-sm text-muted">{t('sign.levelHint')}</p>
          </div>
          <div role="radiogroup" aria-label={t('sign.levelQ')} className="flex flex-col gap-3">
            {SALON_LEVELS.map((l) => (
              <button key={l} type="button" role="radio" aria-checked={level === l} onClick={() => setLevel(l)} className={`${choice(level === l)} min-h-[104px] flex-row`}>
                <span className="block w-28 shrink-0">
                  <LevelIcon level={l} />
                </span>
                <span className={`flex min-w-0 flex-1 flex-col justify-center gap-0.5 p-3 ${level === l ? 'pr-11' : ''}`}>
                  <span className="font-display text-lg leading-snug font-semibold break-words">{t(LEVEL_WORD[l])}</span>
                  <span className="text-sm text-muted">{t(`${LEVEL_WORD[l]}Sub`)}</span>
                </span>
                {level === l && tick}
              </button>
            ))}
          </div>
          {shop.levelRequested && <Banner tone="info">{t('sign.brandCheck')}</Banner>}
          {general && !asking && <ErrorBanner message={general} />}
          {level ? (
            <Button busy={busy && !asking} onClick={pickLevel}>
              {t('register.saveAndContinue')}
            </Button>
          ) : (
            <Button waiting>{t('register.saveAndContinue')}</Button>
          )}
          <Sheet open={asking} title={t('sign.brandTitle')} onClose={() => !busy && setAsking(false)}>
            <div className="flex flex-col gap-4">
              <Field id="brand-name" label={t('sign.brandName')} value={brand} maxLength={60} onChange={(e) => setBrand(e.target.value)} error={fieldError(error, 'brandName')} />
              <Field id="branch-name" label={t('sign.brandBranch')} value={branch} maxLength={60} onChange={(e) => setBranch(e.target.value)} error={fieldError(error, 'branchName')} />
              <p className="text-sm text-muted">{t('sign.brandEach')}</p>
              <p className="text-sm text-muted">{t('sign.brandCheck')}</p>
              {general && <ErrorBanner message={general} />}
              <Button busy={busy} onClick={() => level && void save({ level, brandName: brand.trim(), branchName: branch.trim() }, afterLevel)}>
                {t('register.saveAndContinue')}
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => setAsking(false)}>
                {t('common.cancel')}
              </Button>
            </div>
          </Sheet>
        </>
      )}
    </Page>
  )
}
