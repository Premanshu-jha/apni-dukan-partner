import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { chatApi, chatKeys, loadOlder, refreshLinks, useChat, useChatState, type ChatState, type ChatTopic } from '../../api/chat'
import { isApiError, messageOf } from '../../api/errors'
import { pushSupported, turnOnPush } from '../../api/push'
import { useMyShop } from '../../api/shop'
import { LineIcon, type LineIconName } from '../../components/LineIcon'
import { Banner, Button, ErrorState, Loading } from '../../components/ui'
import { useT } from '../../i18n'
import { dateOfIst, dayLabel, fullDate } from '../../lib/ist'
import { useTightScreen } from '../../lib/textSize'
import { useSession } from '../../store/session'
import { validKey } from '../help/screenKey'
import { PushProblem, pushErrorText, resultText, useSubscribed } from '../profile/Notifications'
import { Message, Mine, topicText, useOffline, useWaiting, Waiting } from './Bubbles'
import { CallButton } from './CallButton'
import { Composer } from './Composer'
import { useChatDraft } from './draft'
import { openOutbox } from './outbox'
import { teamIsIn, timeline, waitsForFirstAnswer, type Item } from './timeline'

/** This app's quick choices (the customer app has its own: my booking, a problem with a salon, something else). No
 *  visit is picked here: the backend takes one from the customer app only. */
const CHOICES: Array<{ topic: ChatTopic; icon: LineIconName; label: string; hint: string }> = [
  { topic: 'BOOKING', icon: 'bookings', label: 'chat.q1', hint: 'chat.q1s' },
  { topic: 'MY_SALON', icon: 'salon', label: 'chat.q2', hint: 'chat.q2s' },
  { topic: 'OTHER', icon: 'help', label: 'chat.q3', hint: 'chat.q3s' },
]
/** A kirana has no bookings and no salon: only "Something else" (the kirana switch is off in production). */
const KIRANA_CHOICES = CHOICES.filter((c) => c.topic === 'OTHER')
const isTopic = (v: string | null): v is ChatTopic => CHOICES.some((c) => c.topic === v)

/** This close to the bottom counts as reading the latest: a new message is then scrolled to. */
const NEAR_BOTTOM = 140
const atBottom = () => document.documentElement.scrollHeight - window.innerHeight - window.scrollY < NEAR_BOTTOM
const toBottom = () => window.scrollTo(0, document.documentElement.scrollHeight)

/**
 * /help/chat: the one conversation with Clozest support, the same as in the customer app (one chat per person). Links
 * open it ready: `topic` picks what it is about, `text` starts the words (never over what they typed), `from` is the
 * screen it was opened from. An owner, a helper and a barber each have their own chat: it is the person's, not the shop's.
 */
export function ChatScreen() {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const user = useSession((s) => s.user)!
  const chat = useChat(user.id)
  const state = useChatState(user.id)
  const waiting = useWaiting()
  const offline = useOffline()
  const tight = useTightScreen()
  const { draft, open, change } = useChatDraft()
  const shop = useMyShop()
  const choices = shop.data?.type === 'KIRANA' ? KIRANA_CHOICES : CHOICES
  const box = useRef<HTMLTextAreaElement | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [speakNow] = useState(() => (location.state as { speak?: boolean } | null)?.speak === true)

  useEffect(() => {
    open(user.id)
    openOutbox(qc, user.id)
  }, [open, qc, user.id])
  useEffect(() => title.current?.focus(), [])

  // What the link asked for, once; then the address is clean, so a reload or Back doesn't ask again
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if ([...params.keys()].length === 0) return
    const topic = params.get('topic')
    const text = params.get('text')
    const now = useChatDraft.getState().draft
    change({
      ...(isTopic(topic) ? { topic } : {}),
      ...(text && !now.text.trim() ? { text } : {}),
      about: validKey(params.get('from')),
    })
    setParams({}, { replace: true, state: null })
  }, [params, setParams, change])

  // Where the "New reply" line stands: how far they had read when the chat opened (it stays while they are here)
  const [readSeq, setReadSeq] = useState<number | null>(null)
  if (readSeq === null && state.data) setReadSeq(state.data.unread > 0 ? state.data.readSeq : Infinity)
  const newest = chat.data?.messages.at(-1)?.seq ?? 0
  const read = state.data?.readSeq ?? 0
  const unread = state.data?.unread ?? 0
  const visible = useVisible()
  useEffect(() => {
    // Everything up to here has been on screen; told once for each new last message, on all their phones
    if (!visible || !state.data || newest === 0 || (newest <= read && unread === 0)) return
    let gone = false
    void chatApi.read(newest).then(
      (now) => {
        if (!gone) qc.setQueryData<ChatState>(chatKeys.state(user.id), now)
      },
      () => {},   // offline or busy: the next message, or the next visit, tells it
    )
    return () => {
      gone = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each newest message, not for each answer to it
  }, [visible, newest, state.data !== undefined, qc, user.id])

  const items = useMemo(() => (chat.data ? timeline(chat.data, readSeq) : []), [chat.data, readSeq])
  const loaded = chat.data !== undefined

  // ---------- where the screen stands ----------
  const firstShown = useRef(false)
  const stick = useRef(true)
  const before = useRef<number | null>(null)
  const [below, setBelow] = useState(false)
  const firstSeq = chat.data?.messages[0]?.seq
  useLayoutEffect(() => {
    if (!loaded) return
    if (!firstShown.current) {
      // Opens at the first new answer, else at the latest
      firstShown.current = true
      const line = document.getElementById('chat-new')
      if (line) line.scrollIntoView({ block: 'center' })
      else toBottom()
      return
    }
    if (before.current !== null) {
      // Older messages came in above: what they were reading stays where it was
      window.scrollBy(0, document.documentElement.scrollHeight - before.current)
      before.current = null
      return
    }
    if (stick.current) toBottom()
    else if (chat.data?.messages.at(-1)?.fromSupport) setBelow(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when a message came, at either end
  }, [loaded, newest, firstSeq, waiting.length])
  useEffect(() => {
    const look = () => {
      stick.current = atBottom()
      if (stick.current) setBelow(false)
    }
    // The keyboard opening takes room away: whoever was at the bottom stays there
    const resized = () => stick.current && toBottom()
    window.addEventListener('scroll', look, { passive: true })
    window.addEventListener('resize', resized)
    return () => {
      window.removeEventListener('scroll', look)
      window.removeEventListener('resize', resized)
    }
  }, [])

  const [older, setOlder] = useState<'idle' | 'loading' | 'failed'>('idle')
  const showOlder = useCallback(async () => {
    setOlder('loading')
    try {
      before.current = document.documentElement.scrollHeight
      await loadOlder(qc, user.id)
      setOlder('idle')
    } catch {
      before.current = null
      setOlder('failed')
    }
  }, [qc, user.id])

  function choose(topic: ChatTopic) {
    change({ topic })
    requestAnimationFrame(() => box.current?.focus())
  }

  // Nothing written yet, or what comes next starts a new request: the choices are there again
  const request = chat.data?.request ?? null
  const startsNew = loaded && (request === null || (request.status === 'RESOLVED' && !request.writingReopens))
  const empty = loaded && chat.data!.messages.length === 0 && waiting.length === 0
  const showChoices = startsNew && waiting.length === 0 && draft.topic === null
  const thanked = chat.data !== undefined && waiting.length === 0 && waitsForFirstAnswer(chat.data)

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 flex min-h-16 items-center gap-2 bg-surface px-1 py-1 shadow-bar">
        <button
          type="button"
          aria-label={t('common.back')}
          // Opened by a notification there is nothing behind it: to Help then
          onClick={() => (location.key === 'default' ? navigate('/help', { replace: true }) : navigate(-1))}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl hover:bg-raised"
        >
          ←
        </button>
        <SupportFace />
        <div className="min-w-0 flex-1">
          <h1 ref={title} tabIndex={-1} className="font-display text-base leading-normal font-semibold break-words outline-none">
            {t('chat.title')}
          </h1>
          {!tight && <p className="pb-0.5 text-xs leading-snug text-muted">{t('chat.hours')}</p>}
        </div>
        <CallButton onSpeak={() => navigate('/help/chat', { replace: true, state: { speak: true } })} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-link hover:bg-raised">
          <LineIcon name="phone" />
          <span className="sr-only">{t('help.callUs')}</span>
        </CallButton>
      </header>
      {offline && (
        <div role="status" className="flex items-start gap-2 bg-warn/15 px-4 py-2.5 text-sm text-warn">
          <LineIcon name="wifi" size={20} />
          <span className="min-w-0">{t('chat.offline')}</span>
        </div>
      )}
      <main className="flex flex-1 flex-col justify-end gap-3 px-3 py-4 [overflow-anchor:none]">
        {chat.data?.hasOlder && (
          <div className="flex flex-col items-center gap-1">
            <Button variant="ghost" className="text-sm text-link" busy={older === 'loading'} onClick={() => void showOlder()}>
              {t('chat.older')}
            </Button>
            {older === 'failed' && (
              <p role="alert" className="text-sm text-bad">
                {t('chat.olderFailed')}
              </p>
            )}
          </div>
        )}
        {!loaded && !offline && chat.isPending && <Loading />}
        {!loaded && chat.isError && <ErrorState message={messageOf(chat.error)} onRetry={() => void chat.refetch()} />}
        {loaded && chat.isError && !offline && !isApiError(chat.error, 'TOO_MANY_REQUESTS') && <Banner tone="warn">{t('help.couldntRefresh', { reason: messageOf(chat.error) })}</Banner>}

        <div role="log" aria-label={t('chat.title')} className="flex flex-col gap-3 empty:hidden">
          {items.map((item) => (
            <Line key={keyOf(item)} item={item} onBroken={(seq) => void refreshLinks(qc, user.id, seq).catch(() => {})} />
          ))}
          {waiting.map((m) => (
            <Waiting key={m.id} m={m} onDropped={() => box.current?.focus()} />
          ))}
        </div>
        {thanked && (
          <div className="flex flex-col gap-3">
            <p className="mx-auto flex max-w-[92%] items-start gap-2 text-sm text-muted">
              <span className="mt-0.5">
                <LineIcon name="clock" size={18} />
              </span>
              <span className="min-w-0">{t(teamIsIn() ? 'chat.gotIt' : 'chat.gotItNight')}</span>
            </p>
            <RepliesLine />
          </div>
        )}
        {showChoices && <Choices choices={choices} name={user.name?.trim().split(/\s+/)[0] ?? ''} large={empty} tight={tight} onChoose={choose} />}
        {/* What was tapped, and what helps us help: it goes with the next message */}
        {draft.topic && (
          <Mine
            foot={
              <button type="button" onClick={() => change({ topic: null })} className="min-h-11 px-2 text-sm font-semibold text-link">
                {t('chat.change')}
              </button>
            }
          >
            {topicText(draft.topic)}
          </Mine>
        )}
      </main>
      {below && (
        <div className="pointer-events-none sticky bottom-20 z-10 flex justify-center">
          <button
            type="button"
            onClick={() => {
              toBottom()
              setBelow(false)
            }}
            className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-full border border-brand bg-raised px-4 text-sm font-semibold text-link shadow-bar"
          >
            {t('chat.newReply')} ↓
          </button>
        </div>
      )}
      <Composer key={speakNow ? 'speak' : 'write'} userId={user.id} box={box} speakNow={speakNow} onSent={() => { stick.current = true; requestAnimationFrame(toBottom) }} />
    </div>
  )
}

/** The hello and the quick choices. */
function Choices({ choices, name, large, tight, onChoose }: { choices: typeof CHOICES; name: string; large: boolean; tight: boolean; onChoose: (topic: ChatTopic) => void }) {
  const t = useT()
  return (
    <section className="flex flex-col gap-2.5" aria-labelledby="chat-hello">
      <div className="mb-1 flex flex-col gap-1 px-1">
        <p id="chat-hello" className={`font-display leading-snug font-semibold break-words ${large ? 'text-2xl' : 'text-lg'}`}>
          {t('chat.hello', { name })}
        </p>
        <p className="text-muted">{t('chat.helloHint')}</p>
        {tight && <p className="text-sm text-muted">{t('chat.hours')}</p>}
      </div>
      {choices.map((c) => (
        <button
          key={c.topic}
          type="button"
          onClick={() => onChoose(c.topic)}
          className="flex min-h-[72px] items-center gap-4 rounded-2xl border border-brand/45 bg-surface px-4 py-3 text-left hover:bg-raised"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-link">
            <LineIcon name={c.icon} size={24} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col break-words">
            <span className="font-semibold">{t(c.label)}</span>
            <span className="text-sm text-muted">{t(c.hint)}</span>
          </span>
        </button>
      ))}
    </section>
  )
}


const keyOf = (i: Item) =>
  i.kind === 'message' ? `m${i.message.seq}` : i.kind === 'day' ? `d${i.date}` : i.kind === 'new' ? 'new' : i.kind === 'question' ? `q${i.number}` : `e${i.event.id}`

function Line({ item, onBroken }: { item: Item; onBroken: (seq: number) => void }) {
  const t = useT()
  if (item.kind === 'message') return <Message m={item.message} named={item.named} onBroken={onBroken} />
  if (item.kind === 'day') return <Rule>{[dayLabel(item.date), item.number && t('chat.ref', { number: item.number })].filter(Boolean).join(' · ')}</Rule>
  if (item.kind === 'question') return <Rule>{`${t('chat.newTopic')} · ${t('chat.ref', { number: item.number })}`}</Rule>
  if (item.kind === 'new') {
    return (
      <p id="chat-new" className="my-1 flex items-center gap-3 text-xs font-semibold text-accent">
        <span className="h-px flex-1 bg-line" />
        {t('chat.newReply')}
        <span className="h-px flex-1 bg-line" />
      </p>
    )
  }
  if (item.kind === 'reopened') {
    return (
      <p className="mx-auto flex max-w-[92%] items-start gap-2 text-sm text-muted">
        <span className="mt-0.5">
          <LineIcon name="chat" size={18} />
        </span>
        <span className="min-w-0">{t('chat.reopened')}</span>
      </p>
    )
  }
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-good/45 bg-surface p-4">
      <span className="mt-0.5 text-good">
        <LineIcon name="check" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-good">{t('chat.solved', { day: fullDate(dateOfIst(item.event.at)) })}</p>
        {item.now && <p className="mt-1 text-sm text-muted">{t('chat.solvedHint')}</p>}
      </div>
    </div>
  )
}

function Rule({ children }: { children: string }) {
  return (
    <p className="my-1 flex items-center gap-3 text-center text-xs text-muted">
      <span className="h-px flex-1 bg-line" />
      {children}
      <span className="h-px flex-1 bg-line" />
    </p>
  )
}

/** Our mark, where a person's face would be. */
export function SupportFace() {
  return (
    <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-bg ring-1 ring-line">
      <img src="/icon.svg" alt="" className="h-full w-full object-cover" />
    </span>
  )
}

function useVisible(): boolean {
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden')
  useEffect(() => {
    const look = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  return visible
}

/** Notifications are off on this phone: our reply won't ring it, with one tap to turn them on (as Today's alerts line). */
function RepliesLine() {
  const t = useT()
  const [on, setOn] = useSubscribed()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!pushSupported() || on !== false) return null
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-warn/40 bg-warn/10 px-4 py-2">
      <p className="text-sm">{t('chat.notifyOff')}</p>
      {error && <PushProblem text={error} />}
      <Button
        variant="secondary"
        busy={busy}
        className="min-h-11"
        onClick={async () => {
          setBusy(true)
          setError(null)
          try {
            const r = await turnOnPush()
            if (r === 'on') setOn(true)
            else setError(resultText(r))
          } catch (e) {
            setError(pushErrorText(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        {t('day.alertsTurnOn')}
      </Button>
    </div>
  )
}
