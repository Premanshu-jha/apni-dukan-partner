import { useState } from 'react'
import { isApiError } from '../../api/errors'
import { pageApi, type PageView } from '../../api/salonPage'
import { lineProblem } from '../../api/whatsapp'
import { Button, ErrorSupportLink, Note, Page, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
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
  const [pick, setPick] = useState<string | null>(p.readyLine)
  const [writing, setWriting] = useState(Boolean(waits ?? p.ownWords))
  const [words, setWords] = useState(hers ?? '')
  const typed = words.trim()
  const dirty = writing ? typed !== '' && typed !== hers : pick !== null && (pick !== p.readyLine || waits !== null || p.ownWords !== null)
  const part = usePart(dirty)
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
      <Lead>{t('page.pickLine')}</Lead>
      {own}
      <div role="radiogroup" aria-label={t('page.standFor')} className="flex flex-col gap-2.5">
        {READY.map((k) => (
          <Choice key={k} name="stand-for" on={pick === k} onPick={() => setPick(k)}>
            {t(`page.${k}`)}
          </Choice>
        ))}
        <Choice name="stand-for" on={false} onPick={() => setWriting(true)}>
          {t('page.writeOwn')}
        </Choice>
      </div>
      {takeOff}
      {part.leaveSheet}
    </Page>
  )
}
