import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { cardsApi, cardsKey, useSalonCards, type CardKind, type CardLink, type CardToSave, type SalonCards } from '../../api/cards'
import { isApiError, messageOf } from '../../api/errors'
import { fileApi, useShop } from '../../api/shop'
import { LINE_MAX, lineProblem, useMessageLines } from '../../api/whatsapp'
import { Button, ErrorBanner, ErrorSupportLink, Page, Sheet, Spinner, Switch, TextArea } from '../../components/ui'
import { DESIGN, designName, lineText, linesFor, salonCardWords, WITH_PHOTO, type DrawnName, type LineId } from '../../cards'
import { useLanguage, useT } from '../../i18n'
import { useLeaveGuard } from '../../lib/leaveGuard'
import { formatPhone } from '../../lib/phone'
import { serviceName } from '../../lib/serviceName'
import { useOnline } from '../../lib/useOnline'
import { useSession } from '../../store/session'
import { CardsFailed, CardsLoading } from './CardsPage'
import { asBlob, dropDraft, keepDraft, readDraft, type OwnDraft } from './ownDraft'
import { OwnPhotoSheet } from './OwnPhotoSheet'
import { reasonKey } from './reasons'
import { CameraIcon, PenIcon, PhoneIcon, PlayIcon, WifiOffIcon } from './icons'
import { LinkSheet, linkProblemKey } from './LinkSheet'
import { adOf, canChooseCard, cardInput, cardOfKind, chosenServices, designsFor, firstLine, frontPhoto, kindOf, knownLine, NAME_KEY, occasionOf, salonKindOf, SLUG, TITLE_KEY } from './model'
import { ServicesSheet } from './ServicesSheet'
import { Art, Big, Stage, VideoCard } from './parts'
import { withoutLink, withoutPhone } from './words'

/** Whether the front photo can carry a card: read once, on this phone. */
function usePhotoState(url: string | undefined): 'good' | 'unclear' | 'none' | 'reading' {
  const [found, setFound] = useState<{ url: string; good: boolean }>()
  useEffect(() => {
    if (!url) return
    let live = true
    let answered = false
    const answer = (good: boolean) => {
      if (!live || answered) return
      answered = true
      setFound({ url, good })
    }
    // A slow network doesn't hold the drawn cards back: after two seconds they open as for a good photo
    const wait = window.setTimeout(() => answer(true), 2000)
    void import('../../cards/photo').then(async (m) => {
      const photo = await m.loadPhoto(url)
      // One that can't be read at all is left to the card itself (it draws the stand-in): no claim about it here
      answer(photo === null || m.usable(photo))
    })
    return () => {
      live = false
      window.clearTimeout(wait)
    }
  }, [url])
  if (!url) return 'none'
  return found?.url === url ? (found.good ? 'good' : 'unclear') : 'reading'
}

/** Choose a card (next visit, birthdays, or the ad to new people): the design, the words or prices, number and link. */
export function ChoosePage() {
  const t = useT()
  const kind = kindOf(useParams().kind)
  const cards = useSalonCards()
  const slot = kind && cards.data ? cardOfKind(cards.data, kind) : undefined
  // What waits (checked, or refused) is what he chose last: the page starts from it
  const saved = slot?.next?.card ?? slot?.card ?? null
  // With no card yet, the line he wrote for the messages is filled in, so nothing he wrote is lost
  const lines = useMessageLines(Boolean(kind && kind !== 'NEW_PEOPLE' && cards.data && !saved))
  const photo = usePhotoState(cards.data ? frontPhoto(cards.data)?.url : undefined)
  if (!kind || cards.data === null || (cards.data && !canChooseCard(cards.data, kind))) return <Navigate to="/salon/cards" replace />
  const title = t(TITLE_KEY[kind])
  if (!cards.data || photo === 'reading' || (!saved && lines.isLoading)) {
    return (
      <Page back="/salon/cards" title={title}>
        {cards.isError ? <CardsFailed error={cards.error} onRetry={() => void cards.refetch()} /> : <CardsLoading />}
      </Page>
    )
  }
  // The line written for the messages is offered for their cards, not for the ad to people who never booked
  const old = kind === 'NEW_PEOPLE' ? null : ((kind === 'BIRTHDAY' ? lines.data?.birthday : lines.data?.comeBack) ?? null)
  return <Choose key={kind} kind={kind} cards={cards.data} photo={photo} old={saved ? null : old} title={title} />
}

interface Draft {
  design: number | null
  line: LineId | null
  mine: boolean
  words: string
  showPhone: boolean
  link: CardLink | null
  /** His own picture: the one just picked (a data: address), and the "made with AI" tick for it */
  photo: string | null
  ai: boolean
  /** "Our prices": the services picked (none on the other cards) */
  services: string[]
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
  const ad = kind === 'NEW_PEOPLE'
  const occasion = occasionOf(kind)
  const salonKind = salonKindOf(cards)
  const slot = cardOfKind(cards, kind)
  const own = cards.own ?? 'OFF'
  // What he chose last stays, also when it was refused: his words, his number, his link. A refused picture is not one
  // of them: "My own" stays picked and he chooses another
  const next = own === 'OFF' ? null : (slot?.next ?? null)
  const saved = next?.card ?? slot?.card ?? null
  // What our team took off (this card, or one with the same while this one was checked) says what can't be used again
  const taken = next?.refused?.part === 'CARD' ? next.refused.reason : !next && slot?.state === 'TAKEN_OFF' ? (slot.takenOff?.reason ?? 'RULES') : null
  const refusedPart = taken ?? (next?.state === 'REFUSED' ? (next.refused?.part ?? 'PICTURE') : null)
  const badPicture = (refusedPart === 'PICTURE' || refusedPart === 'RULES') && saved?.design === DESIGN.own
  // Against our rules as a whole: he starts with nothing chosen
  const fresh = taken === 'RULES'
  const badLink = taken === 'LINK' ? (saved?.link?.url ?? null) : null
  // A new picture or new words can't be sent now (today's or the month's limit, or stopped)
  const blockedNew = own !== 'YES' && own !== 'OFF'
  // With checking off no new words can be sent: the line he wrote before isn't filled in
  const oldWords = own === 'OFF' ? null : old
  const [start] = useState<Draft>(() => ({
    design: fresh ? null : (saved?.design ?? null),
    line: saved && !fresh ? knownLine(saved.line, occasion) : null,
    mine: !fresh && Boolean(saved ? saved.words : oldWords),
    words: fresh ? '' : (saved?.words ?? oldWords ?? ''),
    showPhone: saved?.showPhone ?? false,
    link: fresh || badLink ? null : (saved?.link ?? null),
    photo: null,
    ai: saved?.design === DESIGN.own && !badPicture && saved.madeWithAi,
    services: ad ? chosenServices(cards, saved?.services) : [],
  }))
  // A photo picked earlier and not sent (the app closed, the network dropped) is still here
  const [left] = useState<OwnDraft | null>(() => {
    const kept = readDraft(shop.id, kind)
    if (!kept || own !== 'OFF') return kept
    // Checking is off: no new photo or words can go; the rest of what he chose stays
    if (kept.photo || kept.design === DESIGN.own) return null
    return { ...kept, mine: start.mine, words: start.words }
  })
  const [draft, setDraft] = useState<Draft>(() =>
    left
      ? { design: left.photo ? DESIGN.own : (left.design ?? start.design), line: left.line, mine: left.mine, words: left.words, showPhone: left.showPhone, link: left.link, photo: left.photo, ai: left.ai, services: ad ? chosenServices(cards, left.services ?? start.services) : [] }
      : start,
  )
  const [unsent, setUnsent] = useState(left?.sending ?? false)
  const [picking, setPicking] = useState(badPicture && own === 'YES' && !left)
  /** Why his own photo or words can't be used now, said before he takes or types one */
  const [why, setWhy] = useState<'photo' | 'words' | null>(null)
  /** Where the eye and the screen reader go next */
  const [focusOn, setFocusOn] = useState<{ id: string } | null>(() => (refusedPart === 'WORDS' && !left ? { id: 'card-own-words' } : null))
  useEffect(() => {
    if (!focusOn) return
    const wait = window.setTimeout(() => {
      const el = document.getElementById(focusOn.id)
      el?.focus({ preventScroll: true })
      el?.scrollIntoView?.({ block: 'center' })
    })
    return () => window.clearTimeout(wait)
  }, [focusOn])
  const [sending, setSending] = useState(false)
  const stop = useRef<AbortController | null>(null)
  useEffect(() => () => stop.current?.abort(), [])
  const change = (part: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...part }))
    setError(null)
  }
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [linking, setLinking] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [picks, setPicks] = useState(false)

  const offered = designsFor(salonKind, occasion, photo, cards.prices?.length ?? 0)
  // A salon that changed its kind keeps the card it has
  const kept = saved ? (designName(saved.design) as DrawnName) : null
  // Nobody at the salon does a service (the server lists only those somebody does): no "Our prices"
  const noPrices = ad && cards.prices?.length === 0
  const designs = kept && kept in NAME_KEY && !offered.includes(kept) && !(kept === 'prices' && noPrices) ? [kept, ...offered] : offered
  const design = draft.design != null && !(draft.design === DESIGN.prices && noPrices) ? draft.design : DESIGN[designs[0]]
  const name = designName(design)
  const isOwn = name === 'own'
  const savedOwn = saved?.design === DESIGN.own && !badPicture ? saved : null
  const ownPhoto = draft.photo ?? savedOwn?.photoUrl ?? null
  // The picture he has may be marked from the other card, or by us, since this page's choices were kept: it stays marked
  const ai = draft.ai || (!draft.photo && Boolean(savedOwn?.madeWithAi))
  // "My own" is offered while pictures can be checked (and always to a salon that has one on)
  const offersOwn = own !== 'OFF' || Boolean(savedOwn)
  const isPrices = name === 'prices'
  // Cards that carry no words: the premium ones show his photo and name, "Our prices" its prices
  const quiet = name === 'quiet' || (name === 'salon' && !salonCardWords(salonKind))
  // Under his own picture a line is his choice; a drawn design always has one
  const line = isOwn ? draft.line : (draft.line ?? firstLine(cards, kind, design) ?? (birthday ? 'WARM' : ad ? 'NEW_HERE' : 'SOON'))
  const words = draft.mine && !isPrices ? draft.words.trim() : ''
  const front = frontPhoto(cards)
  const keptPhoto = cards.photos.find((p) => p.fileId === saved?.photoFileId)
  const shownPhoto = keptPhoto ?? front
  const show = (n: number) =>
    n === DESIGN.own
      ? cardInput(shop, cards.services, lang, kind, { design: n, photo: ownPhoto, madeWithAi: ai }, adOf(cards, kind, draft.services))
      : cardInput(shop, cards.services, lang, kind, {
      design: n,
      line: draft.line ?? firstLine(cards, kind, n),
      words: designName(n) === 'quiet' ? null : words || null,
      photo: shownPhoto?.url,
      madeWithAi: saved?.madeWithAi && saved.photoFileId === shownPhoto?.fileId,
    }, adOf(cards, kind, draft.services))

  const dirty = JSON.stringify(draft) !== JSON.stringify(start)
  useLeaveGuard(dirty, t('cards.leaveTitle'))

  // What he chose is kept on the phone till it is sent
  useEffect(() => {
    if (dirty) keepDraft(shop.id, kind, { ...draft, sending: Boolean(draft.photo) && (unsent || sending) })
    else dropDraft(shop.id, kind)
  }, [draft, dirty, unsent, sending, shop.id, kind])

  const typed = !quiet && !isPrices && draft.mine ? lineProblem(draft.words) : null
  const refused = isApiError(error, 'CARD_WORDS_PHONE') ? 'phone' : isApiError(error, 'CARD_WORDS_LINK') ? 'link' : isApiError(error, 'CARD_WORDS_PRICE') ? 'price' : null
  const problem = typed ?? (isPrices ? null : refused)

  async function save() {
    setBusy(true)
    setError(null)
    setUnsent(false)
    const photoCard = WITH_PHOTO.has(name)
    try {
      let photoFileId = isOwn ? (savedOwn?.photoFileId ?? null) : photoCard ? (shownPhoto?.fileId ?? null) : null
      if (isOwn && draft.photo) {
        setSending(true)
        stop.current = new AbortController()
        photoFileId = (await fileApi.upload(asBlob(draft.photo), 'card.jpg', 'CARD_PHOTO', stop.current.signal)).id
      }
      const body: CardToSave = {
        design,
        // "My salon" must carry a line or words, also where the look draws none
        line: isPrices || (name === 'quiet') || (words && !quiet) ? null : line,
        words: quiet || !words ? null : words,
        photoFileId,
        madeWithAi: isOwn ? ai : Boolean(photoCard && saved?.madeWithAi && saved.photoFileId === shownPhoto?.fileId),
        showPhone: !birthday && draft.showPhone,
        link: birthday ? null : (draft.link?.url ?? null),
        ...(isPrices ? { services: chosenServices(cards, draft.services) } : {}),
        on: true,
      }
      const next = await cardsApi.put(kind, body)
      dropDraft(shop.id, kind)
      qc.setQueryData(cardsKey, next)
      const after = cardOfKind(next, kind)
      // Waiting for its check: the cards page says so
      const on = after?.state === 'ON' && !after.next
      navigate(on ? `/salon/cards/${SLUG[kind]}/done` : '/salon/cards', { replace: true, state: location.state })
    } catch (e) {
      setBusy(false)
      setSending(false)
      // He tapped "Stop sending": the photo stays, nothing to say
      if (e instanceof DOMException && e.name === 'AbortError') return
      if (isOwn && draft.photo && (isApiError(e, 'NETWORK') || isApiError(e, 'SERVICE_BUSY') || isApiError(e, 'CARD_PICTURE_GONE'))) return setUnsent(true)
      setError(e)
      if (isApiError(e, 'CARD_WORDS_PHONE') || isApiError(e, 'CARD_WORDS_LINK') || isApiError(e, 'CARD_WORDS_PRICE')) setFocusOn({ id: 'card-own-words' })
      if (isApiError(e, 'CARD_REFUSED')) setFocusOn({ id: e.details.part === 'WORDS' ? 'card-own-words' : 'card-refused' })
      if (isApiError(e, 'CARD_CHECK_OFF') || isApiError(e, 'CARD_OWN_STOPPED') || isApiError(e, 'CARD_CHECKS_LIMIT')) void qc.invalidateQueries({ queryKey: cardsKey })
      // The photos, the plan or the card changed: read them again
      if (isApiError(e, 'PHOTO_NOT_APPROVED') || isApiError(e, 'PLAN_FEATURE') || isApiError(e, 'CARD_TAKEN_OFF')) void qc.invalidateQueries({ queryKey: cardsKey })
    }
  }

  // New words or a new picture can't go now; what he had before, and the ready cards, still work
  const stopped =
    own === 'STOPPED' || isApiError(error, 'CARD_OWN_STOPPED')
      ? t('cards.ownStopped')
      : own === 'DAY_LIMIT' || (isApiError(error, 'CARD_CHECKS_LIMIT') && error.details.per === 'DAY')
        ? t('cards.ownDayLimit')
        : own === 'MONTH_LIMIT' || isApiError(error, 'CARD_CHECKS_LIMIT')
          ? t('cards.ownMonthLimit')
          : null
  const refusedBefore = isApiError(error, 'CARD_REFUSED') ? { part: error.details.part === 'WORDS' ? ('WORDS' as const) : ('PICTURE' as const), reason: error.details.reason } : null
  // The server said no at the end: the reason stands right above the button
  const blockedNow = isApiError(error, 'CARD_OWN_STOPPED') || isApiError(error, 'CARD_CHECKS_LIMIT')
  const failure =
    error === null || refused || refusedBefore || isApiError(error, 'CARD_CHECK_OFF')
      ? null
      : blockedNow
        ? stopped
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
    ) : problem === 'price' && ad && !noPrices ? (
      // His prices have their own card here
      <>
        <p role="alert" className="mb-2 text-sm text-bad">
          {t('cards.priceUseOurs')}
        </p>
        <Button className="w-full" onClick={() => change({ design: DESIGN.prices, line: null })}>
          {t('cards.useOurPrices')}
        </Button>
        <Button variant="ghost" className="w-full" onClick={() => navigate('/salon/offers/new', { state: { from: location.pathname } })}>
          <span className="text-link">{t('dash.makeOffer')}</span>
        </Button>
      </>
    ) : problem === 'price' ? (
      <>
        <p role="alert" className="mb-2 text-sm text-bad">
          {t('cards.priceInWords')}
        </p>
        <Button className="w-full" onClick={() => navigate('/salon/offers/new', { state: { from: location.pathname } })}>
          {t('dash.makeOffer')}
        </Button>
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
        {refusedBefore && (
          <div className="mb-2">
            <p id="card-refused" tabIndex={-1} role="alert" className="mb-2 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
              {t(refusedBefore.part === 'WORDS' ? 'cards.refusedWords' : 'cards.refusedPhoto')} <span className="font-semibold">{t(reasonKey(refusedBefore.part, refusedBefore.reason))}</span>
            </p>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                if (refusedBefore.part === 'PICTURE') return setPicking(true)
                change({})
                setFocusOn({ id: 'card-own-words' })
              }}
            >
              {t(refusedBefore.part === 'WORDS' ? 'cards.writeOther' : 'cards.pickAnother')}
            </Button>
            {refusedBefore.reason === 'PRICE' && (
              <Button variant="ghost" className="w-full" onClick={() => navigate('/salon/offers/new', { state: { from: location.pathname } })}>
                <span className="text-link">{t('dash.makeOffer')}</span>
              </Button>
            )}
          </div>
        )}
        {unsent && isOwn && (
          <p role="status" className="mb-2 flex items-center justify-center gap-2 text-sm font-medium text-warn">
            <WifiOffIcon />
            {t('cards.didNotSend')}
          </p>
        )}
        {sending ? (
          <div className="flex flex-col items-center gap-2 text-center text-sm">
            <Spinner label={t('cards.sendingPhoto')} />
            <p>{t('cards.keepOpen')}</p>
            {saved && cardOfKind(cards, kind)?.state === 'ON' && <p className="text-muted">{t('cards.earlierStays')}</p>}
            <Button variant="ghost" onClick={() => stop.current?.abort()}>
              <span className="text-link">{t('cards.stopSending')}</span>
            </Button>
          </div>
        ) : (
          <>
            <Button className="w-full" busy={busy} disabled={!online || (isOwn && !ownPhoto)} onClick={() => void save()}>
              {t(unsent && isOwn ? 'cards.sendAgain' : 'cards.use')}
            </Button>
            {isOwn && draft.photo && !unsent && <p className="mt-2 text-center text-sm text-muted">{t('cards.checkFirst')}</p>}
          </>
        )}
      </>
    )

  const tileName = (d: DrawnName | 'own') => ad && <span className="block pt-1 text-center text-xs leading-tight break-words">{d === 'own' ? t('cards.ownTile') : t(NAME_KEY[d])}</span>
  const chip = (on: boolean) =>
    `min-h-11 max-w-full rounded-xl border px-4 py-2 text-left text-sm ${on ? 'border-brand bg-brand-deep font-semibold text-brand-deep-ink' : 'border-line bg-surface text-ink hover:bg-raised'}`
  const services = cards.services.map(serviceName)
  return (
    <Page back="/salon/cards" title={title} onBack={dirty ? () => setLeaving(true) : undefined} footer={footer}>
      <Stage>
        <Big card={show(design)} />
        {isOwn && (
          <p className="max-w-full text-center text-sm break-words text-muted">
            {(words || (line && lineText(line, lang, cards.services.map(serviceName)))) && <span className="block text-ink">{words || lineText(line!, lang, cards.services.map(serviceName))}</span>}
            {[shop.name, shop.area, shop.city].filter(Boolean).join(', ')}
          </p>
        )}
      </Stage>
      <div role="group" aria-label={t('cards.pick')} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(5, designs.length + (offersOwn ? 1 : 0))}, minmax(0, 1fr))` }}>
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
              {tileName(d)}
              {picked && (
                <span aria-hidden className="absolute -top-2 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-ink">
                  ✓
                </span>
              )}
            </button>
          )
        })}
        {offersOwn && (
          <button
            type="button"
            aria-pressed={isOwn}
            onClick={() => {
              if (!ownPhoto && blockedNew) return setWhy('photo')
              if (!isOwn) change({ design: DESIGN.own, line: savedOwn ? knownLine(savedOwn.line, occasion) : null })
              if (!ownPhoto) setPicking(true)
            }}
            className={`flex aspect-[4/5] min-h-12 w-full flex-col items-center justify-center gap-1 self-start rounded-lg bg-surface text-xs font-semibold text-link ${isOwn ? 'ring-3 ring-brand' : 'ring-1 ring-line'}`}
          >
            <CameraIcon />
            {t('cards.ownTile')}
          </button>
        )}
      </div>
      {isOwn && (
        <>
          {(stopped && !draft.photo) || own === 'OFF' ? null : (
            <Button variant="secondary" onClick={() => (blockedNew ? setWhy('photo') : setPicking(true))}>
              <CameraIcon />
              {t(ownPhoto ? 'cards.pickAnother' : 'cards.pickPhoto')}
            </Button>
          )}
          {ownPhoto && (
            <label className="flex min-h-14 items-start gap-3 rounded-2xl border border-line bg-surface p-4">
              <input
                type="checkbox"
                className="mt-0.5 h-6 w-6 shrink-0 accent-brand"
                checked={ai}
                // Already marked on the picture he has: it can't be taken off
                disabled={!draft.photo && Boolean(savedOwn?.madeWithAi)}
                onChange={(e) => change({ ai: e.target.checked })}
              />
              <span>
                <span className="block font-semibold">{t('cards.aiTick')}</span>
                <span className="block text-sm text-muted">{t('cards.aiTickHint')}</span>
              </span>
            </label>
          )}
        </>
      )}
      {stopped && !blockedNow && (
        <div role="status" className="rounded-2xl border border-warn/40 bg-warn/10 p-3 text-sm">
          <p>{stopped}</p>
          {(own === 'STOPPED' || isApiError(error, 'CARD_OWN_STOPPED')) && <ErrorSupportLink message={stopped} />}
        </div>
      )}
      {noPrices && (
        <Link to="/setup/staff" state={{ from: `/salon/cards/${SLUG[kind]}/choose` }} className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-sm">
          <span className="min-w-0 flex-1">{t('cards.addWhoFirst')}</span>
          <span aria-hidden className="text-muted">›</span>
        </Link>
      )}
      {photo === 'none' && ad && !isOwn && (
        <Link to="/setup/photos" state={{ from: `/salon/cards/${SLUG[kind]}/choose` }} className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-sm">
          <span className="text-link"><CameraIcon /></span>
          <span className="min-w-0 flex-1 font-semibold text-link">{t('cards.noPhotoAd')}</span>
          <span aria-hidden className="text-muted">›</span>
        </Link>
      )}
      {photo !== 'good' && !isOwn && !(photo === 'none' && ad) && (
        <Link to="/setup/photos" state={{ from: `/salon/cards/${SLUG[kind]}/choose` }} className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-sm">
          {photo === 'unclear' && front ? <img src={front.url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" /> : <span className="text-link"><CameraIcon /></span>}
          <span className="min-w-0 flex-1">
            {t(photo === 'unclear' ? 'cards.unclearPhoto' : 'cards.noPhoto')} <span className="font-semibold text-link">{t(photo === 'unclear' ? 'cards.unclearPhotoNew' : 'cards.addPhoto')}</span>
          </span>
          <span aria-hidden className="text-muted">›</span>
        </Link>
      )}
      {isPrices ? (
        <button type="button" onClick={() => setPicks(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left">
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t('cards.changeServices')}</span>
            <span className="block text-sm text-muted">{t('cards.pricesFollow')}</span>
          </span>
          <span aria-hidden className="text-muted">›</span>
        </button>
      ) : quiet ? (
        <>
          <p className="rounded-xl bg-raised px-4 py-3 text-sm">{t('cards.quietNote')}</p>
          {/* On the ad a line stands beside this card on Home: he sees it and picks it */}
          {ad && name === 'salon' && (
            <section aria-labelledby="card-beside" className="flex flex-col gap-2">
              <h2 id="card-beside" className="font-semibold">
                {t('cards.besideIt')}
              </h2>
              <div className="flex flex-wrap gap-2">
                {linesFor(salonKind, occasion, { services: services.length, bridal: cards.bridal }).map((id) => (
                  <button key={id} type="button" aria-pressed={line === id} className={chip(line === id)} onClick={() => change({ line: id, mine: false })}>
                    {lineText(id, lang, services)}
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <section aria-labelledby="card-words" className="flex flex-col gap-2">
          <h2 id="card-words" className="font-semibold">
            {t(isOwn ? 'cards.ownWordsTitle' : 'cards.wordsTitle')}
          </h2>
          <div className="flex flex-wrap gap-2">
            {linesFor(salonKind, occasion, { services: services.length, bridal: cards.bridal }).map((id) => {
              const on = !draft.mine && line === id
              return (
                <button key={id} type="button" aria-pressed={on} className={chip(on)} onClick={() => change({ line: isOwn && on ? null : id, mine: false })}>
                  {lineText(id, lang, services)}
                </button>
              )
            })}
            {(own !== 'OFF' || Boolean(saved?.words)) && (
            <button type="button" aria-pressed={draft.mine} className={`inline-flex items-center gap-1.5 font-semibold ${chip(draft.mine)} ${draft.mine ? '' : 'border-transparent! bg-transparent! text-link!'}`} onClick={() => {
              const mine = !(isOwn && draft.mine)
              // New words can't be sent now: say so before he types them
              if (mine && !draft.mine && blockedNew && !draft.words) return setWhy('words')
              change({ mine })
              if (mine) setFocusOn({ id: 'card-own-words' })
            }}>
              <PenIcon />
              {t('cards.writeOwn')}
            </button>
            )}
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
            <p className="text-sm text-muted">{t(isOwn ? 'cards.ownWordsEmpty' : ad ? 'cards.readyReach' : 'cards.readyWords')}</p>
          )}
        </section>
      )}
      {!birthday && (
        <>
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t('cards.showNumber')}</p>
              <p className="text-sm text-muted">{t(ad ? 'cards.showNumberHintAd' : 'cards.showNumberHint')}</p>
            </div>
            <Switch label={t('cards.showNumber')} checked={draft.showPhone} onChange={(showPhone) => change({ showPhone })} />
          </div>
          {badLink && !draft.link && <p role="status" className="rounded-2xl border border-warn/40 bg-warn/10 p-3 text-sm">{t('cards.linkCantUse')}</p>}
          {draft.link ? (
            <section aria-labelledby="card-under" className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3">
              <h2 id="card-under" tabIndex={-1} className="px-1 font-semibold">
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
      {picks && (
        <ServicesSheet
          all={cards.prices ?? []}
          start={chosenServices(cards, draft.services)}
          onClose={() => setPicks(false)}
          onUse={(services) => {
            change({ services })
            setPicks(false)
          }}
        />
      )}
      <OwnPhotoSheet
        open={picking}
        onClose={() => setPicking(false)}
        onPhoto={(url) => {
          setPicking(false)
          setUnsent(false)
          change({ design: DESIGN.own, photo: url, ai: false })
        }}
      />
      {linking && (
        <LinkSheet
          start={draft.link?.url ?? ''}
          onClose={() => setLinking(false)}
          onUse={(link) => {
            change({ link })
            setLinking(false)
            setFocusOn({ id: 'card-under' })
          }}
        />
      )}
      <Sheet open={why !== null} title={t(why === 'words' ? 'cards.writeOwn' : 'cards.ownTitle')} onClose={() => setWhy(null)}>
        <div className="flex flex-col gap-3">
          <p role="alert">{stopped}</p>
          {own === 'STOPPED' && stopped && <ErrorSupportLink message={stopped} />}
          <Button onClick={() => setWhy(null)}>{t('cards.close')}</Button>
        </div>
      </Sheet>
      <Sheet open={leaving} title={t('cards.leaveTitle')} onClose={() => setLeaving(false)}>
        <div className="flex flex-col gap-3">
          <p>{t('cards.leaveBody')}</p>
          <Button onClick={() => setLeaving(false)}>{t('cards.stay')}</Button>
          <Button
            variant="ghost"
            onClick={() => {
              stop.current?.abort()
              dropDraft(shop.id, kind)
              navigate('/salon/cards')
            }}
          >
            <span className="text-link">{t('cards.leave')}</span>
          </Button>
        </div>
      </Sheet>
    </Page>
  )
}
