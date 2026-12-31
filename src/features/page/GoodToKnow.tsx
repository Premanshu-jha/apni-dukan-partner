import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { isApiError, messageOf } from '../../api/errors'
import { useStaff } from '../../api/salon'
import { pageApi, pageKey, type PageView, type Tick as Good } from '../../api/salonPage'
import type { Staff } from '../../api/types'
import { ContactUs } from '../../components/ContactUs'
import { Face } from '../../components/Face'
import { LineIcon } from '../../components/LineIcon'
import { STEP_BACK } from '../../components/movements'
import { Button, ErrorState, Loading, Note, Page, Sheet, TextArea, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { HUB, NotSaved, Tick, usePart } from './parts'
import { WithPage } from './WithPage'
import { useShop } from '../../api/shop'
import { useTypedText } from '../../lib/drafts'
import { TICK_WORD } from './words'

/** "Good to know" (P7c): only what is true, only what fits this kind of salon; and who of the staff is a woman, with her yes. */
export function GoodToKnowPage() {
  const t = useT()
  return <WithPage title={t('page.goodToKnow')}>{(page) => <GoodToKnow page={page} />}</WithPage>
}

/** The whole row is the switch, not only its knob. `held`: it can't be changed now. */
function SwitchRow({ label, on, held = false, onChange, children }: { label: string; on: boolean; held?: boolean; onChange: () => void; children?: ReactNode }) {
  return (
    <li className="border-b border-line last:border-b-0">
      <button type="button" role="switch" aria-checked={on} disabled={held} onClick={onChange} className="flex min-h-[3.75rem] w-full items-center gap-3 text-left">
        <span className={`min-w-0 flex-1 text-[1.0625rem] leading-snug break-words ${on ? 'font-semibold' : ''}`}>{label}</span>
        <span aria-hidden className={`relative h-8 w-14 shrink-0 rounded-full border ${on ? 'border-brand bg-brand' : 'border-edge bg-raised'} ${held ? 'opacity-45' : ''}`}>
          <span className={`absolute top-[3px] h-6 w-6 rounded-full transition-all duration-150 motion-reduce:transition-none ${on ? 'left-[27px] bg-brand-ink' : 'left-[3px] bg-ink'}`} />
        </span>
      </button>
      {children && <div className="pb-3.5">{children}</div>}
    </li>
  )
}

function GoodToKnow({ page: p }: { page: PageView }) {
  const t = useT()
  const staff = useStaff()
  const saved = p.womenStaff
  const [ticks, setTicks] = useState<Good[]>(p.goodToKnow)
  const [women, setWomen] = useState<string[]>(saved.staffIds)
  /** Her yes, ticked in the sheet for the women as they are now */
  const [saidYes, setSaidYes] = useState(false)
  const [sheet, setSheet] = useState<'who' | 'reply' | null>(null)
  // Our team hid it or took it off (also a moment ago, on this very save): what is there stays as it is
  const held = saved.state === 'HIDDEN' || saved.state === 'STOPPED'
  const now = held ? saved.staffIds : women
  const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x))
  const womenChanged = !same(now, saved.staffIds)
  const dirty = womenChanged || !same(ticks, p.goodToKnow)
  const part = usePart(dirty)
  const named = now.flatMap((id) => staff.data?.find((s) => s.id === id) ?? [])
  const toggle = (g: Good) => {
    if (part.busy) return
    part.clear()
    setTicks((x) => (x.includes(g) ? x.filter((y) => y !== g) : [...x, g]))
  }
  return (
    <Page
      back
      title={t('page.goodToKnow')}
      onBack={part.back}
      footer={
        dirty ? (
          <Button
            className="w-full"
            busy={part.busy}
            onClick={() =>
              void part.save((v) => pageApi.goodToKnow(v, p.canTick.filter((g) => ticks.includes(g)), womenChanged ? { staffIds: now, saidYes } : null))
            }
          >
            {t('common.save')}
          </Button>
        ) : undefined
      }
    >
      <p className="leading-snug text-muted">{t('page.trueOnly')}</p>
      <NotSaved failure={part.failure} />
      {saved.state === 'OFF' && saved.offBecause !== null && now.length === 0 && (
        <Note tone="warn" icon="warn">
          {t('page.offBecause', { name: saved.offBecause })}
        </Note>
      )}
      <ul className="rounded-2xl border border-edge bg-surface px-4">
        <SwitchRow
          label={t('page.womenStaff')}
          on={now.length > 0}
          held={held}
          onChange={() => {
            if (part.busy) return
            part.clear()
            if (now.length > 0) setWomen([])
            else setSheet('who')
          }}
        >
          {(named.length > 0 || held) && (
            <div className="flex flex-col gap-3">
              {named.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-x-2">
                  <span className="flex flex-wrap gap-x-4 gap-y-2">
                    {named.map((s) => (
                      <span key={s.id} className="flex min-w-0 items-center gap-2">
                        <Face name={s.name} fileId={s.photoFileId} className="h-10 w-10 rounded-full text-lg" />
                        <span className="min-w-0 font-semibold break-words">{s.name}</span>
                      </span>
                    ))}
                  </span>
                  {!held && <TextButton onClick={() => setSheet('who')}>{t('chat.change')}</TextButton>}
                </div>
              )}
              {saved.state === 'HIDDEN' && <Hidden page={p} onReply={() => setSheet('reply')} />}
              {saved.state === 'STOPPED' && (
                <div className="flex flex-col gap-1 rounded-2xl border border-warn/60 bg-warn/10 p-3.5">
                  <p className="leading-snug font-semibold text-warn">{t('page.womenStopped')}</p>
                  <ContactUs screen={t('page.womenStaff')} />
                </div>
              )}
            </div>
          )}
        </SwitchRow>
        {p.canTick.map((g) => (
          <SwitchRow key={g} label={t(TICK_WORD[g])} on={ticks.includes(g)} onChange={() => toggle(g)} />
        ))}
      </ul>
      {sheet === 'who' && (
        <WhoSheet
          start={women}
          known={saved.staffIds}
          onClose={() => setSheet(null)}
          onDone={(ids, yes) => {
            setWomen(ids)
            setSaidYes(yes)
            setSheet(null)
          }}
        />
      )}
      {sheet === 'reply' && <ReplySheet onClose={() => setSheet(null)} />}
      {part.leaveSheet}
    </Page>
  )
}

/** After a complaint: that customers don't see it, what we were told (never by whom), and her side. */
function Hidden({ page: p, onReply }: { page: PageView; onReply: () => void }) {
  const t = useT()
  const reply = p.womenStaff.reply
  const sent = useSaidOnce(reply !== null)
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-warn/60 bg-warn/10 p-3.5">
      <div className="flex gap-3">
        <span className="shrink-0 text-warn">
          <LineIcon name="warn" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-warn">{t('page.womenHidden')}</p>
          <p className="mt-0.5 leading-snug">
            {t('page.womenHiddenWhy')} {t('page.lookSoon')}
          </p>
        </div>
      </div>
      {reply ? (
        <>
          <p className="rounded-xl bg-bg px-3 py-2 leading-snug break-words">
            <span className="block text-sm text-muted">{t('page.yourAnswer')}</span>
            {reply}
          </p>
          <p ref={sent} tabIndex={-1} role="status" className="flex items-center gap-2.5 font-semibold text-good outline-none">
            <LineIcon name="check" />
            {t('page.replySent')}
          </p>
        </>
      ) : (
        <Button variant="secondary" className="font-semibold" onClick={onReply}>
          <LineIcon name="chat" />
          {t('page.reply')}
        </Button>
      )}
    </div>
  )
}

/** "Who is it?": her staff as faces. Somebody new among them needs the tick that she said yes; without it nothing is taken over. */
function WhoSheet({ start, known, onClose, onDone }: { start: string[]; known: string[]; onClose: () => void; onDone: (ids: string[], saidYes: boolean) => void }) {
  const t = useT()
  const navigate = useNavigate()
  const staff = useStaff()
  const [picked, setPicked] = useState(start)
  const [yes, setYes] = useState(false)
  const [ask, setAsk] = useState(false)
  const people: Staff[] = staff.data?.filter((s) => s.active) ?? []
  const fresh = picked.some((id) => !known.includes(id))
  if (staff.data && people.length === 0) {
    return (
      <Sheet stepBack={STEP_BACK} open title={t('page.staffFirst')} onClose={onClose} help={false}>
        <div className="flex flex-col gap-3">
          <Button onClick={() => navigate('/setup/staff', { state: { from: `${HUB}/good-to-know` } })}>
            <LineIcon name="plus" />
            {t('day.setupGoBarbers')}
          </Button>
          <Button variant="secondary" className="font-semibold" onClick={onClose}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    )
  }
  return (
    <Sheet stepBack={STEP_BACK} open title={t('page.who')} onClose={onClose} help={false}>
      <p className="-mt-3 mb-4 text-sm text-muted">{t('page.womenStaff')}</p>
      <div className="flex flex-col gap-3">
        {!staff.data ? (
          staff.isError ? (
            <ErrorState message={messageOf(staff.error)} onRetry={() => void staff.refetch()} />
          ) : (
            <Loading />
          )
        ) : (
          <div role="group" aria-label={t('page.who')} className="grid grid-cols-3 gap-2.5">
            {people.map((s) => {
              const on = picked.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  // Somebody else ticked: the yes was for the women as they were
                  onClick={() => {
                    setPicked(on ? picked.filter((x) => x !== s.id) : [...picked, s.id])
                    setYes(false)
                    setAsk(false)
                  }}
                  className={`relative min-w-0 overflow-hidden rounded-2xl border-2 bg-bg text-center ${on ? 'border-brand' : 'border-edge'}`}
                >
                  <Face name={s.name} fileId={s.photoFileId} className="h-[4.75rem] w-full text-3xl" />
                  <span className={`block px-1 py-1.5 leading-tight font-semibold [overflow-wrap:anywhere] ${on ? 'border-brand bg-brand-deep text-brand-deep-ink' : ''}`}>{s.name}</span>
                  {on && (
                    <span aria-hidden className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-brand-ink">
                      <LineIcon name="check" size={18} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}
        {fresh && (
          <Tick
            id="said-yes"
            on={yes}
            ask={ask ? t('page.tickFirst') : null}
            onChange={(on) => {
              setYes(on)
              setAsk(false)
            }}
          >
            {t('page.saidYes')}
          </Tick>
        )}
        {picked.length > 0 && <p className="text-[0.9375rem] leading-snug text-muted">{t('page.changesMind')}</p>}
        {(picked.length > 0 || start.length > 0) && (
          <Button
            onClick={() => {
              if (fresh && !yes) {
                setAsk(true)
                document.getElementById('said-yes')?.focus()
                return
              }
              onDone(picked, yes)
            }}
          >
            {t('common.done')}
          </Button>
        )}
      </div>
    </Sheet>
  )
}

/** Her reply has just gone: the line that says so takes the focus, as its button is gone. */
export function useSaidOnce(said: boolean) {
  const line = useRef<HTMLParagraphElement>(null)
  const before = useRef(said)
  useEffect(() => {
    if (said && !before.current) line.current?.focus()
    before.current = said
  }, [said])
  return line
}

/** Her side of the complaint, for our team. Not sent (offline): her words stay in the box. */
function ReplySheet({ onClose }: { onClose: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  return (
    <WriteToTeam
      about="women"
      why={t('page.womenHiddenWhy')}
      onClose={onClose}
      send={async (words) => {
        try {
          qc.setQueryData(pageKey, await pageApi.replyAboutWomen(words))
        } catch (e) {
          if (isApiError(e, 'NOTHING_HIDDEN')) void qc.invalidateQueries({ queryKey: pageKey })
          throw e
        }
      }}
    />
  )
}

/** One box to our team, about something that was hidden or not used. Closed before it was sent: her words are there again (`about`: which one). */
export function WriteToTeam({ about, why, send, onClose }: { about: string; why: string; send: (words: string) => Promise<void>; onClose: () => void }) {
  const t = useT()
  const [words, setWords] = useTypedText(`reply-${about}`, useShop().id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function go() {
    setBusy(true)
    setError(null)
    try {
      await send(words.trim())
      setWords('')
      onClose()
    } catch (e) {
      setError(isApiError(e, 'NETWORK') ? t('group.notSent') : messageOf(e))
      setBusy(false)
    }
  }
  return (
    <Sheet stepBack={STEP_BACK} open title={t('page.reply')} onClose={() => !busy && onClose()} help={false} busy={busy}>
      <p className="-mt-3 mb-4 text-sm leading-snug text-muted">{why}</p>
      <div className="flex flex-col gap-3">
        <TextArea id="to-team" label={t('page.yourAnswer')} maxLength={500} value={words} onChange={(e) => setWords(e.target.value)} />
        {error && (
          <Note tone="bad" icon="warn">
            {error}
          </Note>
        )}
        <Button busy={busy} missing={words.trim() ? null : 'to-team'} onClick={() => void go()}>
          {!busy && <LineIcon name="send" />}
          {t('common.send')}
        </Button>
      </div>
    </Sheet>
  )
}
