import { useState } from 'react'
import { isApiError } from '../../api/errors'
import { pageApi, type PageView } from '../../api/salonPage'
import { lineProblem } from '../../api/whatsapp'
import { Button, ErrorSupportLink, Note, Page, TextButton } from '../../components/ui'
import { useShop } from '../../api/shop'
import { LineIcon } from '../../components/LineIcon'
import { useT } from '../../i18n'
import { loadTyped, useKeepTyped } from '../../lib/drafts'
import { useFocusNext } from '../../lib/focus'
import { BigBox, Choice, Lead, letters, NotSaved, usePart } from './parts'
import { WithPage } from './WithPage'
import { READY, textRefused, WORDS_MAX, wordsRefused } from './words'

/** "What we stand for" (P7a): one line, picked (every reader gets it in their language) or typed (shown as typed, once checked). */
export function StandForPage() {
  const t = useT()
  return <WithPage title={t('page.standFor')}>{(page) => <StandFor page={page} />}</WithPage>
}

function StandFor({ page: p }: { page: PageView }) {
  const t = useT()
  const waits = p.newWords
  const hers = waits?.words ?? p.ownWords
  const shop = useShop()
  const base = [p.readyLine, p.ownWords, waits?.words ?? null]
  const [kept] = useState(() => loadTyped<{ pick: string | null; writing: boolean; words: string }>('stand-for', shop.id, base))
  const [pick, setPick] = useState<string | null>(kept ? kept.pick : p.readyLine)
  const [writing, setWriting] = useState(kept ? kept.writing : Boolean(waits ?? p.ownWords))
  const [words, setWords] = useState(kept ? kept.words : (hers ?? ''))
  const focusNext = useFocusNext()
  const typed = words.trim()
  const dirty = writing ? typed !== '' && typed !== hers : pick !== null && (pick !== p.readyLine || waits !== null || p.ownWords !== null)
  // Her own words wait while she looks at the ready lines: leaving asks about them too, and the phone keeps them
  const unsaved = dirty || (typed !== '' && typed !== hers)
  const part = usePart(unsaved, useKeepTyped('stand-for', shop.id, unsaved ? { pick, writing, words } : null, base))
  // Customers read one of these now
  const hasLine = p.readyLine !== null || p.ownWords !== null
  const soon = lineProblem(words)
  const refusedNow = isApiError(part.error, 'CARD_REFUSED') ? part.error.details.reason : null
  const problem = soon === 'phone' ? t('page.noPhone') : soon === 'link' ? t('page.noLink') : textRefused(part.error)
  const stopped = isApiError(part.error, 'CARD_OWN_STOPPED')
  const refused = refusedNow ?? (waits?.state === 'REFUSED' && typed === waits.words ? waits.reason : null)
  const checking = waits?.state === 'CHECKING' && typed === waits.words
  const own = <NotSaved failure={problem || refusedNow ? null : part.failure} />
  const save = dirty && (
    <Button
      className="w-full"
      busy={part.busy}
      missing={writing && (problem || letters(typed) < 2) ? 'own-line' : null}
      onClick={() => void part.save((v) => pageApi.says(v, writing ? { ownWords: typed } : { readyLine: pick! }))}
    >
      {t('common.save')}
    </Button>
  )
  const takeOff = (hasLine || waits) && !dirty && (
    <TextButton className="self-center" disabled={part.busy} onClick={() => void part.save((v) => pageApi.says(v, {}))}>
      {t('page.takeOff')}
    </TextButton>
  )
  if (writing) {
    // Writing: the ready lines step aside, so the box, how it looks and Save fit above the keyboard
    return (
      <Page back title={t('page.standFor')} onBack={part.back} footer={save || undefined}>
        <Lead>{t('page.ownLabel')}</Lead>
        {own}
        {stopped && <ErrorSupportLink message={t('cards.ownStopped')} />}
        <BigBox
          id="own-line"
          label={t('page.ownLabel')}
          value={words}
          max={WORDS_MAX}
          hint={t('page.ownHint')}
          error={problem}
          onChange={(v) => {
            setWords(v)
            part.clear()
          }}
        />
        {checking && <Note icon="clock">{waits.waitsForApproval ? t('page.savedLater') : t('page.checking')}</Note>}
        {refused && (
          <Note tone="warn" icon="warn">
            {wordsRefused(refused, hasLine)}
          </Note>
        )}
        {typed && !problem && !refused && (
          <section className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-link">{t('sign.customersSee')}</p>
            <p className="ticket rounded-2xl border border-edge/60 p-4 font-display text-[1.375rem] leading-snug font-bold break-words text-white">{typed}</p>
          </section>
        )}
        <TextButton
          className="self-start"
          onClick={() => {
            setWriting(false)
            part.clear()
            focusNext('ready-lines')
          }}
        >
          {t('page.pickReady')}
        </TextButton>
        {takeOff}
        {part.leaveSheet}
      </Page>
    )
  }
  return (
    <Page back title={t('page.standFor')} onBack={part.back} footer={save || undefined}>
      <Lead id="ready-lines">{t('page.pickLine')}</Lead>
      {own}
      <div role="radiogroup" aria-label={t('page.standFor')} className="flex flex-col gap-2.5">
        {READY.map((k) => (
          <Choice key={k} name="stand-for" on={pick === k} onPick={() => !part.busy && setPick(k)}>
            {t(`page.${k}`)}
          </Choice>
        ))}
      </div>
      {/* Not one of the choices: it opens the box, so the arrow keys, which choose as they move, never do */}
      <button
        type="button"
        disabled={part.busy}
        onClick={() => {
          setWriting(true)
          focusNext('own-line')
        }}
        className="flex min-h-14 w-full items-center gap-3.5 rounded-2xl border-2 border-edge bg-surface px-4 py-2.5 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block leading-snug font-semibold break-words">{t('page.writeOwn')}</span>
          {typed && <span className="mt-0.5 block text-sm break-words text-muted">{typed}</span>}
        </span>
        <LineIcon name="chevron" />
      </button>
      {takeOff}
      {part.leaveSheet}
    </Page>
  )
}
