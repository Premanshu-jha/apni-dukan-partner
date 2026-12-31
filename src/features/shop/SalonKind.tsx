import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { fieldError, isApiError, messageOf } from '../../api/errors'
import { priceGroupKey } from '../../api/priceGroup'
import { shopApi, shopKeys, useShop } from '../../api/shop'
import { SALON_CATEGORIES, STAFF_COUNTS, type SalonCategory, type Shop, type StaffCount } from '../../api/types'
import { LineIcon } from '../../components/LineIcon'
import { STEP_BACK } from '../../components/movements'
import { Banner, Button, ErrorBanner, Field, Loading, Note, Page, Sheet, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { backTo } from '../../lib/nav'
import { useMessageNews } from '../../lib/useMessageNews'
import { helpHref } from '../help/links'
import { loadTyped, useKeepTyped } from '../../lib/drafts'
import { cameFrom, Steps } from './Register'

/** The words of each kind (kind.json); the staff numbers are digits, the same in every language. */
export const CATEGORY_WORD: Record<SalonCategory, string> = {
  MENS_SALON: 'kind.mens',
  BEAUTY_PARLOUR: 'kind.beauty',
  UNISEX_SALON: 'kind.unisex',
  SPA_WELLNESS: 'kind.spa',
  OTHER: 'kind.other',
}
export const STAFF_TEXT: Record<StaffCount, string> = { FROM_1_TO_2: '1–2', FROM_3_TO_5: '3–5', FROM_6_TO_10: '6–10', OVER_10: '10+' }

/** Whether the kind and the staff number are given (4.22: an older salon's row asks until they are). */
export function kindDone(shop: Pick<Shop, 'category' | 'staffCount'>): boolean {
  return Boolean(shop.category && shop.staffCount)
}

/**
 * "Part of a brand?" as answered before: yes with a brand's name; no once the kind and staff are given without one (they are
 * saved together with this answer); not answered yet (null) otherwise.
 */
export function brandAnswer(shop: Pick<Shop, 'category' | 'staffCount' | 'brandName'>): boolean | null {
  return shop.brandName ? true : kindDone(shop) ? false : null
}

/** A person of the kinds' pictures: a man, or (`woman`) a woman, in the app's own light blue and light orange. */
function Person({ x, woman = false }: { x: number; woman?: boolean }) {
  return (
    <g>
      {woman && <path d={`M${x - 11} 37c-3-18 2-27 11-27s14 9 11 27z`} fill="#241a16" />}
      <path d={`M${x - 15} 52c1-13 7-19 15-19s14 6 15 19z`} fill={woman ? '#ffbe7b' : '#6fb2ff'} />
      <path d={`M${x - 3.5} 27h7v6q-3.5 3.5-7 0z`} fill="#c98a63" />
      <circle cx={x} cy="21" r="8.5" fill="#e2a982" />
      {woman ? (
        <path d={`M${x - 9.2} 22c-1-8 3-11.5 9.2-11.5s10.2 3.5 9.2 11.5c-2-4.5-5-7-9.2-7.5-4.2.5-7.2 3-9.2 7.5z`} fill="#241a16" />
      ) : (
        <path d={`M${x - 9} 20c0-8 4-10.5 9-10.5s9 2.5 9 10.5c-1.5-3-3-4.5-4-5-3 1.2-7 1.2-10 0-1 .5-2.5 2-4 5z`} fill="#241a16" />
      )}
    </g>
  )
}

const KIND_ART: Record<SalonCategory, ReactNode> = {
  MENS_SALON: <Person x={40} />,
  BEAUTY_PARLOUR: <Person x={40} woman />,
  UNISEX_SALON: (
    <>
      <Person x={24} />
      <Person x={56} woman />
    </>
  ),
  SPA_WELLNESS: (
    <>
      <ellipse cx="40" cy="48" rx="22" ry="5" fill="#c9d3e6" />
      <ellipse cx="40" cy="41" rx="16" ry="4.5" fill="#eef3ff" />
      <path d="M40 35c-10-6-10-19 0-25 10 6 10 19 0 25z" fill="#3ddc97" />
      <path d="M40 35V17" stroke="#0f5a3c" strokeWidth="1.5" />
    </>
  ),
  OTHER: (
    <>
      <circle cx="40" cy="30" r="21" fill="#ffe2c2" />
      <g fill="none" stroke="#0a1f44" strokeWidth="2.6" strokeLinecap="round">
        <circle cx="33.5" cy="39" r="4.5" />
        <circle cx="46.5" cy="39" r="4.5" />
        <path d="M36 35.3 48 18M44 35.3 32 18" />
      </g>
    </>
  ),
}

const Question = ({ children, sub, ref }: { children: ReactNode; sub?: string; ref?: React.Ref<HTMLHeadingElement> }) => (
  <div>
    <h2 ref={ref} tabIndex={-1} className="font-display text-[1.375rem] leading-snug font-bold break-words outline-none">
      {children}
    </h2>
    {sub && <p className="mt-1 leading-snug text-muted">{sub}</p>}
  </div>
)

type Asked = 'kind' | 'staff' | 'brand'
interface Answers {
  category: SalonCategory | null
  staff: StaffCount | null
  branded: boolean | null
  brand: string
  branch: string
}

/**
 * Step 1's second part, for a salon: what kind it is, how many work there, and whether it is part of a brand with other
 * branches (then the brand's and this branch's names; our team checks them). One page, nothing chosen beforehand. Tapped
 * too early, Save marks the first question still open. The salon's price group isn't asked: its own prices say it. With
 * `edit`, the same from the Salon tab or the Today row of an older salon (4.22b); it comes back where it was opened from.
 */
export function SalonKindPage({ edit = false }: { edit?: boolean }) {
  const t = useT()
  const qc = useQueryClient()
  // From "Your salon's brand" (taken off, or not taken): the questions as they are answered now, and what customers see
  const readShop = useCallback(() => qc.invalidateQueries({ queryKey: shopKeys.mine }), [qc])
  const { asked, read } = useMessageNews('brand', readShop)
  return read ? <TheKind edit={edit} brandOff={asked} /> : <Page back="/setup" title={t('sign.kindRow')}><Loading /></Page>
}

function TheKind({ edit, brandOff }: { edit: boolean; brandOff: boolean }) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const shop = useShop()
  const fromReview = new URLSearchParams(location.search).get('from') === 'review'
  // As saved; while her answers differ from it they stay on the phone, so the arrow, Back or a phone call loses none
  const saved: Answers = { category: shop.category ?? null, staff: shop.staffCount ?? null, branded: brandAnswer(shop), brand: shop.brandName ?? '', branch: shop.branchName ?? '' }
  const [start] = useState(() => loadTyped<Answers>('kind', shop.id, saved) ?? saved)
  const [category, setCategory] = useState(start.category)
  const [staff, setStaff] = useState(start.staff)
  const [branded, setBranded] = useState(start.branded)
  const [brand, setBrand] = useState(start.brand)
  const [branch, setBranch] = useState(start.branch)
  // Answered "No": a brand typed before isn't part of it
  const answers: Answers = { category, staff, branded, brand: branded ? brand : '', branch: branded ? branch : '' }
  const forget = useKeepTyped('kind', shop.id, JSON.stringify(answers) === JSON.stringify(saved) ? null : answers, saved)
  const [naming, setNaming] = useState(false)
  const [asked, setAsked] = useState<Asked | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const groups = useRef<Partial<Record<Asked, HTMLDivElement | null>>>({})
  const back = edit ? cameFrom(location, '/setup') : fromReview ? '/register/review' : '/register'

  useEffect(() => heading.current?.focus(), [])

  const open: Asked | null = !category ? 'kind' : !staff ? 'staff' : branded === null ? 'brand' : null
  const named = brand.trim().length >= 2 && branch.trim().length >= 2

  /** Marks the first question still open, there, and moves the focus to its first answer. */
  function show(q: Asked) {
    setAsked(q)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    groups.current[q]?.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
    groups.current[q]?.querySelector('button')?.focus({ preventScroll: true })
  }

  async function save() {
    if (open) {
      setNaming(false)
      return show(open)
    }
    if (branded && !named) return setNaming(true)
    setBusy(true)
    setError(null)
    try {
      const latest = qc.getQueryData<Shop>(shopKeys.mine) ?? shop
      // The brand only when it changes: its names ask for it, a blank one says there is none (any more)
      const names = brand.trim() !== (latest.brandName ?? '') || branch.trim() !== (latest.branchName ?? '')
      const about = branded ? (names ? { brandName: brand.trim(), branchName: branch.trim() } : {}) : latest.brandName || latest.levelRequested ? { brandName: '' } : {}
      qc.setQueryData(shopKeys.mine, await shopApi.update(latest.version, { category: category!, staffCount: staff!, ...about }))
      // The kind says which services count
      void qc.invalidateQueries({ queryKey: priceGroupKey })
      setNaming(false)
      forget()
      if (fromReview) backTo(navigate, '/register/review')
      else if (edit) backTo(navigate, cameFrom(location, '/setup'))
      else navigate('/register/photos')
    } catch (e) {
      if (isApiError(e, 'SHOP_CHANGED')) await qc.invalidateQueries({ queryKey: shopKeys.mine })
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const general = error && !fieldError(error, 'brandName') && !fieldError(error, 'branchName') ? messageOf(error) : null
  const group = (q: Asked, label: string) => ({
    ref: (el: HTMLDivElement | null) => {
      groups.current[q] = el
    },
    role: 'radiogroup',
    'aria-label': label,
    'data-asked': asked === q && open === q ? '' : undefined,
  })
  const answerThis = (q: Asked) =>
    asked === q &&
    open === q && (
      <p role="alert" className="flex items-center gap-2 font-semibold text-warn">
        <LineIcon name="warn" size={20} />
        {t('sign.answerThis')}
      </p>
    )
  const option = (on: boolean) => `rounded-2xl border-2 ${on ? 'border-brand bg-brand-deep text-brand-deep-ink' : 'border-edge bg-surface'}`
  return (
    <Page back={back} title={edit ? t('sign.kindRow') : t('sign.yourSalon')}>
      {!edit && <Steps at={1} />}
      {brandOff && !shop.brandName && (
        <Note icon="salon">
          {t('sign.brandOff', { name: shop.name })}{' '}
          <Link to={helpHref({ from: '/setup/kind', about: t('sign.kindRow'), text: t('sign.brandOffText'), write: true })} className="inline-flex min-h-12 items-center font-semibold whitespace-nowrap text-link underline underline-offset-4">
            {t('help.writeToUs')}
          </Link>
        </Note>
      )}
      <Question ref={heading}>{t('sign.kindQ')}</Question>
      <div {...group('kind', t('sign.kindQ'))} className="flex flex-wrap gap-2.5 rounded-2xl">
        {SALON_CATEGORIES.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={category === c} onClick={() => setCategory(c)} className={`kind-tile relative flex flex-col overflow-hidden text-left ${option(category === c)}`}>
            <span className="band block w-full pt-2.5">
              {/* Two people fill their picture: they step aside for the tick, so it never lies on a face */}
              <svg viewBox="0 6 80 46" aria-hidden className={`mx-auto h-[3.3125rem] w-full transition-transform motion-reduce:transition-none ${category === c && c === 'UNISEX_SALON' ? '-translate-x-2.5' : ''}`}>
                {KIND_ART[c]}
              </svg>
            </span>
            <span className="flex min-h-12 w-full flex-1 items-center px-2.5 py-1.5 leading-tight font-semibold">{t(CATEGORY_WORD[c])}</span>
            {category === c && (
              <span aria-hidden className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-bg">
                <LineIcon name="check" size={16} />
              </span>
            )}
          </button>
        ))}
      </div>
      {answerThis('kind')}
      <Question sub={t('sign.staffHint')}>{t('sign.staffQ')}</Question>
      <div {...group('staff', t('sign.staffQ'))} className="grid grid-cols-4 gap-2.5 rounded-2xl">
        {STAFF_COUNTS.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={staff === s} onClick={() => setStaff(s)} className={`min-h-14 font-display text-lg font-bold ${option(staff === s)}`}>
            {STAFF_TEXT[s]}
          </button>
        ))}
      </div>
      {answerThis('staff')}
      <Question>{t('sign.brandQ')}</Question>
      <div {...group('brand', t('sign.brandQ'))} className="grid grid-cols-2 gap-2.5 rounded-2xl">
        {[false, true].map((yes) => (
          <button
            key={String(yes)}
            type="button"
            role="radio"
            aria-checked={branded === yes}
            onClick={() => {
              setBranded(yes)
              setError(null)
              setNaming(yes)
            }}
            className={`min-h-14 text-lg font-semibold ${option(branded === yes)}`}
          >
            {t(yes ? 'sign.yes' : 'sign.no')}
          </button>
        ))}
      </div>
      {answerThis('brand')}
      {branded && named && (
        <div className="-mt-2 flex items-center gap-3">
          <p className="min-w-0 flex-1 break-words">{`${brand.trim()}, ${branch.trim()}`}</p>
          <TextButton onClick={() => setNaming(true)}>{t('common.change')}</TextButton>
        </div>
      )}
      {branded && shop.levelRequested && <Banner tone="info">{t('sign.brandCheck')}</Banner>}
      <p className="flex gap-3 text-[0.9375rem] leading-snug text-muted">
        <span aria-hidden className="font-display font-bold text-link">
          ₹
        </span>
        {t('sign.priceGroupLater')}
      </p>
      {general && !naming && <ErrorBanner message={general} />}
      <Button busy={busy && !naming} onClick={() => void save()}>
        {t(edit ? 'common.save' : 'register.saveAndContinue')}
      </Button>
      <Sheet stepBack={STEP_BACK} open={naming} title={t('sign.brandTitle')} help={false} onClose={() => !busy && setNaming(false)}>
        <div className="flex flex-col gap-4">
          <Field id="brand-name" label={t('sign.brandName')} value={brand} maxLength={60} onChange={(e) => setBrand(e.target.value)} error={fieldError(error, 'brandName')} />
          <Field id="branch-name" label={t('sign.brandBranch')} value={branch} maxLength={60} onChange={(e) => setBranch(e.target.value)} error={fieldError(error, 'branchName')} />
          <p className="text-[0.9375rem] leading-snug text-muted">
            {t('sign.brandEach')} {t('sign.brandCheck')}
          </p>
          {general && <ErrorBanner message={general} />}
          <Button busy={busy} missing={brand.trim().length < 2 ? 'brand-name' : branch.trim().length < 2 ? 'branch-name' : null} onClick={() => void save()}>
            {t(edit ? 'common.save' : 'register.saveAndContinue')}
          </Button>
          <Button variant="secondary" className="font-semibold" disabled={busy} onClick={() => setNaming(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </Page>
  )
}
