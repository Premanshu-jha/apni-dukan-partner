import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { isApiError, messageOf } from '../../api/errors'
import { numberApi, numberKey, type PublicNumber } from '../../api/publicNumber'
import { CodeInput } from '../../components/CodeInput'
import { LineIcon } from '../../components/LineIcon'
import { Button, Field, Note, Pill, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { Choice, Lead } from '../page/parts'
import { againAt, kindOf, numberText } from './words'

type Problem = { at: 'number' | 'code' | 'card'; tone: 'bad' | 'warn'; text: string; offline?: boolean }

/**
 * "Which number can customers call?": the one she signs in with, or another one, which gets a code by SMS once; a landline can't,
 * so our team calls it. Nothing is picked for her. What she typed stays whatever goes wrong, and a code sent before the app was
 * closed is still asked for. `view` null: the salon isn't saved yet, so nothing can be sent (registration's first step), or it is
 * still being read. `draft`: what was typed before that first save.
 */
export function useNumberChoice(view: PublicNumber | null, draft?: { pick: 'same' | 'other' | null; typed: string } | null) {
  const t = useT()
  const qc = useQueryClient()
  const waits = view?.waiting ?? null
  const chosen = view && !view.needsAnswer ? (view.sameAsSignIn ? 'same' : 'other') : null
  const wanted = waits?.number ?? (chosen === 'other' ? (view?.number ?? '') : '')
  const [pick, setPick] = useState<'same' | 'other' | null>(waits ? 'other' : (chosen ?? draft?.pick ?? null))
  const [typed, setTyped] = useState(wanted || (draft?.typed ?? ''))
  /** The mobile number a code was sent to and is asked for now */
  const [codeFor, setCodeFor] = useState<string | null>(waits && !waits.landline ? waits.number : null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const now = useRef(false)

  // Read after this screen was drawn: what is there now, unless she has picked something meanwhile
  const [read, setRead] = useState(view !== null)
  if (!read && view) {
    setRead(true)
    if (pick === null) {
      setPick(waits ? 'other' : chosen)
      setTyped(wanted)
      setCodeFor(waits && !waits.landline ? waits.number : null)
    }
  }

  const digits = typed.replace(/\D/g, '').slice(-10)
  const isIt = (n: string | null | undefined) => Boolean(n) && digits !== '' && n!.slice(-10) === digits
  const kind = pick === 'other' ? kindOf(typed) : null
  const asksCode = pick === 'other' && codeFor !== null && isIt(codeFor)
  // What is there now is what she picked: confirmed, or a landline our team is about to call
  const settled = pick === 'same' ? chosen === 'same' && !waits : pick === 'other' && ((chosen === 'other' && !waits && isIt(view?.number)) || (waits?.landline === true && isIt(waits.number)))

  async function run(call: () => Promise<PublicNumber>, onError: (e: unknown) => Problem): Promise<PublicNumber | null> {
    if (now.current) return null
    now.current = true
    setBusy(true)
    setProblem(null)
    try {
      const next = await call()
      qc.setQueryData(numberKey, next)
      return next
    } catch (e) {
      setProblem(isApiError(e, 'NETWORK') ? { at: 'card', tone: 'bad', text: t('number.offline'), offline: true } : onError(e))
      return null
    } finally {
      now.current = false
      setBusy(false)
    }
  }
  const refused = (e: unknown): Problem =>
    isApiError(e, 'TOO_MANY_CODES')
      ? { at: 'card', tone: 'warn', text: t('number.tooMany', { time: againAt(e.retryAfterSeconds) }) }
      : isApiError(e, 'TOO_MANY_REQUESTS')
        ? { at: 'card', tone: 'warn', text: t('number.tooManyLandlines', { time: againAt(e.retryAfterSeconds) }) }
      : { at: isApiError(e, 'INVALID_PHONE') || isApiError(e, 'VALIDATION_FAILED') ? 'number' : 'card', tone: 'bad', text: isApiError(e, 'VALIDATION_FAILED') ? t('number.notANumber') : messageOf(e) }

  /** Saves what she picked. A mobile: the code is on its way, and `null` is the answer until it is confirmed. */
  async function save(landline = kind === 'landline'): Promise<PublicNumber | null> {
    if (pick === 'same') {
      const next = await run(numberApi.same, refused)
      if (next) setCodeFor(null)
      return next
    }
    if (!kind) {
      setProblem({ at: 'number', tone: 'bad', text: t('number.notANumber') })
      document.getElementById('public-number')?.focus()
      return null
    }
    const next = await run(() => numberApi.other(typed.trim(), landline), refused)
    // Her own sign-in number typed again, or the one there is already: nothing to confirm
    if (!next || !next.waiting || next.waiting.landline) return next
    setCode('')
    setCodeFor(next.waiting.number)
    return null
  }

  async function confirm(six: string): Promise<PublicNumber | null> {
    const next = await run(
      () => numberApi.confirm(six),
      (e) => {
        setCode('')
        if (isApiError(e, 'NOTHING_TO_CONFIRM')) {
          setCodeFor(null)
          void qc.invalidateQueries({ queryKey: numberKey })
          return { at: 'card', tone: 'bad', text: messageOf(e) }
        }
        return { at: 'code', tone: 'bad', text: isApiError(e, 'WRONG_CODE') ? t('number.wrongCode') : messageOf(e) }
      },
    )
    if (next) setCodeFor(null)
    return next
  }

  return {
    view,
    pick,
    typed,
    kind,
    code,
    busy,
    problem,
    asksCode,
    settled,
    save,
    confirm,
    setCode: (c: string) => {
      setCode(c)
      setProblem(null)
    },
    choose: (p: 'same' | 'other') => {
      setPick(p)
      setProblem(null)
    },
    type: (text: string) => {
      setTyped(text)
      setProblem(null)
    },
    /** Something picked or typed that isn't saved: leaving asks. */
    dirty: !settled && pick !== null && (pick === 'same' || typed.trim() !== '') && !(asksCode && code === ''),
    /** The id of what is still missing before it can be saved. */
    missing: pick === null ? 'public-number-choice' : asksCode ? 'public-code' : null,
  }
}
export type NumberChoice = ReturnType<typeof useNumberChoice>

/**
 * @param signIn the number she signs in with (known before the salon is saved)
 * @param sendHere the button "Send a code" stands here; false: the screen's own button saves and sends (registration)
 * @param asked the screen's button was tapped with nothing picked
 */
export function NumberPart({ n, signIn, sendHere, asked = false, onDone }: { n: NumberChoice; signIn: string; sendHere: boolean; asked?: boolean; onDone?: (view: PublicNumber) => void }) {
  const t = useT()
  const { problem } = n
  const confirmed = n.settled && n.pick === 'other' && n.view?.waiting === null
  const landline = n.kind === 'landline' && !n.asksCode
  return (
    <section
      id="public-number-choice"
      aria-labelledby="public-number-title"
      className={`flex flex-col gap-3 rounded-2xl border bg-surface p-4 ${asked && n.pick === null ? 'border-warn' : 'border-line'}`}
    >
      <Lead id="public-number-title" sub={t('number.explain')}>
        {t('number.question')}
      </Lead>
      <div role="radiogroup" aria-labelledby="public-number-title" className="flex flex-col gap-2.5">
        <Choice name="public-number-is" on={n.pick === 'same'} onPick={() => n.choose('same')} sub={t('number.same')}>
          <span className="text-lg whitespace-nowrap">{numberText(signIn)}</span>
        </Choice>
        <Choice name="public-number-is" on={n.pick === 'other'} onPick={() => n.choose('other')}>
          {t('number.another')}
        </Choice>
      </div>
      {asked && n.pick === null && (
        <p role="alert" className="flex items-center gap-2 font-semibold text-warn">
          <LineIcon name="warn" size={20} />
          {t('number.need')}
        </p>
      )}
      {n.pick === 'other' && (
        <>
          {confirmed ? (
            <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-good/60 bg-good/10 px-4 py-3">
              <p className="min-w-0 flex-1 text-lg font-semibold whitespace-nowrap">{numberText(n.view!.number!)}</p>
              <Pill tone="good">{t('number.confirmed')}</Pill>
            </div>
          ) : null}
          {confirmed ? (
            <TextButton className="-my-2 self-start" onClick={() => n.type('')}>
              {t('number.another')}
            </TextButton>
          ) : (
            <Field
              id="public-number"
              label={t('number.anotherLabel')}
              inputMode="tel"
              autoComplete="off"
              maxLength={20}
              value={n.typed}
              onChange={(e) => n.type(e.target.value)}
              error={problem?.at === 'number' ? problem.text : undefined}
            />
          )}
          {n.asksCode && (
            <>
              <p className="-mb-1 leading-snug">{t('number.codeSent', { phone: numberText(n.typed.replace(/\D/g, '').slice(-10)) })}</p>
              <CodeInput
                id="public-code"
                label={t('auth.codeLabel')}
                value={n.code}
                error={problem?.at === 'code' ? problem.text : undefined}
                onChange={async (c) => {
                  n.setCode(c)
                  // The sixth digit checks by itself
                  if (c.length === 6) {
                    const done = await n.confirm(c)
                    if (done) onDone?.(done)
                  }
                }}
              />
              <TextButton className="-my-1 self-start" disabled={n.busy} onClick={() => void n.save(false)}>
                {t('auth.codeSendNew')}
              </TextButton>
            </>
          )}
          {(landline || n.view?.waiting?.landline === true) && !confirmed && !n.asksCode && <Note icon="phone">{t(sendHere ? 'number.landlineLater' : 'number.landline')}</Note>}
          {sendHere && !confirmed && !n.asksCode && !landline && n.typed.trim() !== '' && (
            <Button busy={n.busy} onClick={() => void n.save(false)}>
              {t('number.sendCode')}
            </Button>
          )}
          {n.kind === 'both' && !n.asksCode && !confirmed && (
            <TextButton
              className="-my-1 self-start"
              disabled={n.busy}
              onClick={async () => {
                const done = await n.save(true)
                if (done) onDone?.(done)
              }}
            >
              {t('number.isLandline')}
            </TextButton>
          )}
        </>
      )}
      {problem?.at === 'card' && (
        <Note tone={problem.tone} icon={problem.offline ? 'wifi' : problem.tone === 'warn' ? 'clock' : 'warn'}>
          {problem.text}
        </Note>
      )}
    </section>
  )
}
