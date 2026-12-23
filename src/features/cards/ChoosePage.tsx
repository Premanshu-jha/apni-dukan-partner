import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { cardsApi, cardsKey, useSalonCards, type CardKind, type CardLink, type CardToSave, type SalonCards } from '../../api/cards'
import { isApiError, messageOf } from '../../api/errors'
import { useShop } from '../../api/shop'
import { LINE_MAX, lineProblem, useMessageLines } from '../../api/whatsapp'
import { Button, ErrorBanner, Page, Sheet, Switch, TextArea } from '../../components/ui'
import { DESIGN, designName, lineText, linesFor, WITH_PHOTO, type DrawnName, type LineId } from '../../cards'
import { useLanguage, useT } from '../../i18n'
import { useLeaveGuard } from '../../lib/leaveGuard'
import { formatPhone } from '../../lib/phone'
import { serviceName } from '../../lib/serviceName'
import { useOnline } from '../../lib/useOnline'
import { useSession } from '../../store/session'
import { CardsFailed, CardsLoading } from './CardsPage'
import { CameraIcon, PenIcon, PhoneIcon, PlayIcon, WifiOffIcon } from './icons'
import { LinkSheet, linkProblemKey } from './LinkSheet'
import { cardInput, cardOfKind, designsFor, firstLine, frontPhoto, kindOf, knownLine, NAME_KEY, occasionOf, salonKindOf, SLUG } from './model'
import { Art, Big, Stage, VideoCard } from './parts'
import { withoutLink, withoutPhone } from './words'

/** Whether the front photo can carry a card: read once, on this phone. */
function usePhotoState(url: string | undefined): 'good' | 'unclear' | 'none' | 'reading' {
  const [found, setFound] = useState<{ url: string; good: boolean }>()
  useEffect(() => {
    if (!url) return
    let live = true
    void import('../../cards/photo').then(async (m) => {
      const photo = await m.loadPhoto(url)
      // One that can't be read at all is left to the card itself (it draws the stand-in): no claim about it here
      if (live) setFound({ url, good: photo === null || m.usable(photo) })
    })
    return () => {
      live = false
    }
  }, [url])
  if (!url) return 'none'
  return found?.url === url ? (found.good ? 'good' : 'unclear') : 'reading'
}

/** Choose the card for the next visit, or for birthdays: the design, the words, and (next visit) number and link. */
export function ChoosePage() {
  const t = useT()
  const kind = kindOf(useParams().kind)
  const cards = useSalonCards()
  const saved = kind && cards.data ? cardOfKind(cards.data, kind)?.card : null
  // With no card yet, the line he wrote for the messages is filled in, so nothing he wrote is lost
  const lines = useMessageLines(Boolean(kind && cards.data && !saved))
  const photo = usePhotoState(cards.data ? frontPhoto(cards.data)?.url : undefined)
  if (!kind || cards.data === null || (cards.data && !cards.data.canChoose)) return <Navigate to="/salon/cards" replace />
  const title = t(kind === 'BIRTHDAY' ? 'cards.birthday' : 'cards.next')
  if (!cards.data || photo === 'reading' || (!saved && lines.isLoading)) {
    return (
      <Page back="/salon/cards" title={title}>
        {cards.isError ? <CardsFailed error={cards.error} onRetry={() => void cards.refetch()} /> : <CardsLoading />}
      </Page>
    )
  }
  const old = (kind === 'BIRTHDAY' ? lines.data?.birthday : lines.data?.comeBack) ?? null
  return <Choose key={kind} kind={kind} cards={cards.data} photo={photo} old={saved ? null : old} title={title} />
}

interface Draft {
  design: number | null
  line: LineId | null
  mine: boolean
  words: string
  showPhone: boolean
  link: CardLink | null
}

function Choose({ kind, cards, photo, old, title }: { kind: CardKind; cards: SalonCards; photo: 'good' | 'unclear' | 'none'; old: string | null; title: string }) {
  const t = useT()
  const lang = useLanguage()
  const shop = useShop()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const online = useOnline()
  const phone = useSession((s) => s.user?.phone)
  const birthday = kind === 'BIRTHDAY'
  const occasion = occasionOf(kind)
  const salonKind = salonKindOf(cards)
  const saved = cardOfKind(cards, kind)?.card ?? null

  const [start] = useState<Draft>(() => ({
    design: saved?.design ?? null,
    line: saved ? knownLine(saved.line, occasion) : null,
    mine: Boolean(saved ? saved.words : old),
    words: saved?.words ?? old ?? '',
    showPhone: saved?.showPhone ?? false,
    link: saved?.link ?? null,
  }))
  const [draft, setDraft] = useState(start)
  const change = (part: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...part }))
    setError(null)
  }
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [linking, setLinking] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const offered = designsFor(salonKind, occasion, photo)
  // A salon that changed its kind keeps the card it has
  const kept = saved ? (designName(saved.design) as DrawnName) : null
  const designs = kept && kept in NAME_KEY && !offered.includes(kept) ? [kept, ...offered] : offered
  const design = draft.design ?? DESIGN[designs[0]]
  const name = designName(design)
  const quiet = name === 'quiet'
  const line = draft.line ?? firstLine(cards, kind, design) ?? (birthday ? 'WARM' : 'SOON')
  const words = draft.mine ? draft.words.trim() : ''
  const front = frontPhoto(cards)
  const keptPhoto = cards.photos.find((p) => p.fileId === saved?.photoFileId)
  const shownPhoto = keptPhoto ?? front
  const show = (n: number) =>
    cardInput(shop, cards.services, lang, kind, {
      design: n,
      line: draft.line ?? firstLine(cards, kind, n),
      words: designName(n) === 'quiet' ? null : words || null,
      photo: shownPhoto?.url,
      madeWithAi: saved?.madeWithAi && saved.photoFileId === shownPhoto?.fileId,
    })

  const dirty = JSON.stringify(draft) !== JSON.stringify(start)
  useLeaveGuard(dirty, t('cards.leaveTitle'))

  const typed = !quiet && draft.mine ? lineProblem(draft.words) : null
  const refused = isApiError(error, 'CARD_WORDS_PHONE') ? 'phone' : isApiError(error, 'CARD_WORDS_LINK') ? 'link' : null
  const problem = typed ?? refused

  async function save() {
    setBusy(true)
    setError(null)
    const photoCard = WITH_PHOTO.has(name)
    const body: CardToSave = {
      design,
      line: quiet || words ? null : line,
      words: quiet || !words ? null : words,
      photoFileId: photoCard ? (shownPhoto?.fileId ?? null) : null,
      madeWithAi: Boolean(photoCard && saved?.madeWithAi && saved.photoFileId === shownPhoto?.fileId),
      showPhone: !birthday && draft.showPhone,
      link: birthday ? null : (draft.link?.url ?? null),
      on: true,
    }
    try {
      const next = await cardsApi.put(kind, body)
      qc.setQueryData(cardsKey, next)
      const on = cardOfKind(next, kind)?.state === 'ON'
      navigate(on ? `/salon/cards/${SLUG[kind]}/done` : '/salon/cards', { replace: true, state: location.state })
    } catch (e) {
      setError(e)
      setBusy(false)
      // The photos, the plan or the card changed: read them again
      if (isApiError(e, 'PHOTO_NOT_APPROVED') || isApiError(e, 'PLAN_FEATURE') || isApiError(e, 'CARD_TAKEN_OFF')) void qc.invalidateQueries({ queryKey: cardsKey })
    }
  }

  const failure =
    error === null || refused
      ? null
      : isApiError(error, 'CARD_LINK')
        ? t(linkProblemKey(error.details.reason))
        : isApiError(error, 'CARD_TAKEN_OFF')
          ? t('cards.cardTaken')
          : isApiError(error, 'PHOTO_NOT_APPROVED')
            ? t('cards.photoChanged')
            : messageOf(error)

  const footer =
    problem === 'phone' ? (
      <>
        <p role="alert" className="mb-2 text-sm text-bad">
          {birthday || !phone ? t('cards.phoneInWordsBirthday') : t('cards.phoneInWords', { number: formatPhone(phone) })}
        </p>
        {!birthday && (
          <Button className="w-full" onClick={() => change({ words: withoutPhone(draft.words), showPhone: true })}>
            <PhoneIcon />
            {t('cards.showNumberInstead')}
          </Button>
        )}
      </>
    ) : problem === 'link' ? (
      <>
        <p role="alert" className="mb-2 text-sm text-bad">
          {t(birthday ? 'cards.linkInWordsBirthday' : 'cards.linkInWords')}
        </p>
        <Button className="w-full" onClick={() => change({ words: withoutLink(draft.words) })}>
          {t('cards.takeLinkOut')}
        </Button>
      </>
    ) : (
      <>
        {!online && (
          <p role="status" className="mb-2 flex items-center justify-center gap-2 text-sm font-medium text-warn">
            <WifiOffIcon />
            {t('cards.offlineButton')}
          </p>
        )}
        {failure && (
          <div className="mb-2">
            <ErrorBanner message={failure} />
          </div>
        )}
        <Button className="w-full" busy={busy} disabled={!online} onClick={() => void save()}>
          {t('cards.use')}
        </Button>
      </>
    )

  const chip = (on: boolean) =>
    `min-h-11 max-w-full rounded-xl border px-4 py-2 text-left text-sm ${on ? 'border-brand bg-brand-deep font-semibold text-brand-deep-ink' : 'border-line bg-surface text-ink hover:bg-raised'}`
  const services = cards.services.map(serviceName)
  return (
    <Page back="/salon/cards" title={title} onBack={dirty ? () => setLeaving(true) : undefined} footer={footer}>
      <Stage>
        <Big card={show(design)} />
      </Stage>
      <div role="group" aria-label={t('cards.pick')} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(5, designs.length)}, minmax(0, 1fr))` }}>
        {designs.map((d, i) => {
          const picked = DESIGN[d] === design
          return (
            <button
              key={d}
              type="button"
              aria-pressed={picked}
              aria-label={t('cards.pickOne', { name: t(NAME_KEY[d]), i: i + 1, n: designs.length })}
              // Another design brings its own first line, unless he wrote his own
              onClick={() => change({ design: DESIGN[d], line: null })}
              className={`relative min-h-12 self-start rounded-lg ${picked ? 'ring-3 ring-brand' : 'ring-1 ring-line'}`}
            >
              <span className="block overflow-hidden rounded-lg">
                <Art card={show(DESIGN[d])} />
              </span>
              {picked && (
                <span aria-hidden className="absolute -top-2 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-ink">
                  ✓
                </span>
              )}
            </button>
          )
        })}
      </div>
      {photo !== 'good' && (
        <Link to="/setup/photos" state={{ from: `/salon/cards/${SLUG[kind]}/choose` }} className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-sm">
          {photo === 'unclear' && front ? <img src={front.url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" /> : <span className="text-link"><CameraIcon /></span>}
          <span className="min-w-0 flex-1">
            {t(photo === 'unclear' ? 'cards.unclearPhoto' : 'cards.noPhoto')} <span className="font-semibold text-link">{t(photo === 'unclear' ? 'cards.unclearPhotoNew' : 'cards.addPhoto')}</span>
          </span>
          <span aria-hidden className="text-muted">›</span>
        </Link>
      )}
      {quiet ? (
        <p className="rounded-xl bg-raised px-4 py-3 text-sm">{t('cards.quietNote')}</p>
      ) : (
        <section aria-labelledby="card-words" className="flex flex-col gap-2">
          <h2 id="card-words" className="font-semibold">
            {t('cards.wordsTitle')}
          </h2>
          <div className="flex flex-wrap gap-2">
            {linesFor(salonKind, occasion, { services: services.length, bridal: cards.bridal }).map((id) => {
              const on = !draft.mine && line === id
              return (
                <button key={id} type="button" aria-pressed={on} className={chip(on)} onClick={() => change({ line: id, mine: false })}>
                  {lineText(id, lang, services)}
                </button>
              )
            })}
            <button type="button" aria-pressed={draft.mine} className={`inline-flex items-center gap-1.5 font-semibold ${chip(draft.mine)} ${draft.mine ? '' : 'border-transparent! bg-transparent! text-link!'}`} onClick={() => change({ mine: true })}>
              <PenIcon />
              {t('cards.writeOwn')}
            </button>
          </div>
          {draft.mine ? (
            <div className="mt-1">
              <TextArea
                id="card-own-words"
                rows={2}
                label={t('cards.yourWords')}
                hint={t(old !== null && draft.words === old ? 'cards.oldWordsHint' : 'cards.ownWordsHint')}
                maxLength={LINE_MAX}
                value={draft.words}
                aria-invalid={problem ? true : undefined}
                onChange={(e) => change({ words: e.target.value.replace(/[\r\n\u2028\u2029\u0085]+/g, ' ') })}
              />
            </div>
          ) : (
            <p className="text-sm text-muted">{t('cards.readyWords')}</p>
          )}
        </section>
      )}
      {!birthday && (
        <>
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t('cards.showNumber')}</p>
              <p className="text-sm text-muted">{t('cards.showNumberHint')}</p>
            </div>
            <Switch label={t('cards.showNumber')} checked={draft.showPhone} onChange={(showPhone) => change({ showPhone })} />
          </div>
          {draft.link ? (
            <section aria-labelledby="card-under" className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3">
              <h2 id="card-under" className="px-1 font-semibold">
                {t('cards.underCard')}
              </h2>
              <VideoCard link={draft.link} />
              <div className="grid grid-cols-2">
                <Button variant="ghost" onClick={() => setLinking(true)}>
                  <span className="text-sm text-link">{t('cards.change')}</span>
                </Button>
                <Button variant="ghost" onClick={() => change({ link: null })}>
                  <span className="text-sm text-link">{t('cards.takeItOff')}</span>
                </Button>
              </div>
            </section>
          ) : (
            <button type="button" onClick={() => setLinking(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left">
              <span className="text-link">
                <PlayIcon size={24} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{t('cards.addLink')}</span>
                <span className="block text-sm text-muted">{t('cards.addLinkSub')}</span>
              </span>
              <span aria-hidden className="text-muted">
                ›
              </span>
            </button>
          )}
        </>
      )}
      {linking && (
        <LinkSheet
          start={draft.link?.url ?? ''}
          onClose={() => setLinking(false)}
          onUse={(link) => {
            change({ link })
            setLinking(false)
          }}
        />
      )}
      <Sheet open={leaving} title={t('cards.leaveTitle')} onClose={() => setLeaving(false)}>
        <div className="flex flex-col gap-3">
          <p>{t('cards.leaveBody')}</p>
          <Button onClick={() => setLeaving(false)}>{t('cards.stay')}</Button>
          <Button variant="ghost" onClick={() => navigate('/salon/cards')}>
            <span className="text-link">{t('cards.leave')}</span>
          </Button>
        </div>
      </Sheet>
    </Page>
  )
}
