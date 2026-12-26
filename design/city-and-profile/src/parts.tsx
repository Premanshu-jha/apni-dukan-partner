/** The shared parts of these drawings, all in this one file: change a card, button or sheet here and every screen follows. */
import { useEffect, useRef, type ReactNode } from 'react'
import { LineIcon, type LineIconName } from '../../../src/components/LineIcon'
import { ServiceCircle } from '../../../src/components/ServiceRow'
import { Button, Spinner } from '../../../src/components/ui'
import { useT } from '../../../src/i18n'
import { useWholeWords } from '../../../src/features/setup/useWholeWords'
import { serviceName } from './serviceName'
import type { ServiceItem } from '../../../src/api/types'
import type { Person } from './data'
import { useW } from './words'

/** The map pin of shop/RegisterReady.tsx. */
export function PinIcon({ size = 22 }: { size?: number }) {
  return <svg viewBox="0 0 24 24" aria-hidden width={size} height={size} className="shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z" strokeLinejoin="round" /><circle cx="12" cy="10" r="2.5" /></svg>
}
export type IconName = LineIconName | 'pin' | 'chevron' | 'copy' | 'qr' | 'share'
/** LineIcon, plus the five it lacks: pin, copy and share (as in the customer app), a drawn chevron (today a typed ›) and a QR mark. */
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  if (name === 'pin') return <PinIcon size={size} />
  const p = { chevron: <path d="m9 5 7 7-7 7" />, copy: <><rect x="8.5" y="8.5" width="12" height="12" rx="2" /><path d="M15.500 5.500v-1a1 1 0 0 0-1-1h-10a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1" /></>, share: <path d="M12 15V3.500M8 7l4-3.500L16 7M6 11H4.500v9.500h15V11H18" />, qr: <><rect x="3.500" y="3.500" width="6.500" height="6.500" rx="1" /><rect x="14" y="3.500" width="6.500" height="6.500" rx="1" /><rect x="3.500" y="14" width="6.500" height="6.500" rx="1" /><path d="M14 14h2.500v2.500H14zM18.500 18.500h2v2h-2zM18.500 14h2M14 20.500h1.500" /></> }[name as 'copy']
  if (!p) return <LineIcon name={name as LineIconName} size={size} />
  return <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{p}</svg>
}
export const Round = ({ icon, tone = 'bg-brand-deep text-white', size = 44 }: { icon: IconName; tone?: string; size?: number }) => <span aria-hidden style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }} className={`flex shrink-0 items-center justify-center rounded-full ${tone}`}><Icon name={icon} size={size > 44 ? 28 : 22} /></span>

/** ui.tsx's Sheet with the brand review's two changes: a grab bar, and the first focus on its title (not on the first choice). */
export function Sheet({ title, children, onClose, small }: { title: string; children: ReactNode; onClose?: () => void; small?: ReactNode }) {
  const h = useRef<HTMLHeadingElement>(null)
  useEffect(() => h.current?.focus({ preventScroll: true }), [])
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-scrim/70" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="max-h-[calc(100dvh-0.5rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border-t border-edge bg-surface px-5 pt-2.5 pb-5">
        <span aria-hidden className="mx-auto mb-3 block h-1.5 w-11 rounded-full bg-edge" />
        <h2 ref={h} tabIndex={-1} className="font-display text-[1.375rem] leading-snug font-bold break-words outline-none">{title}</h2>
        {small && <p className="mt-1 text-sm text-muted">{small}</p>}
        <div className="mt-4 flex flex-col gap-3">{children}</div>
      </div>
    </div>
  )
}
/** A screen that couldn't load (ui.tsx's ErrorState): a 48 px sign, one bold line, Try again, and a person to ask. */
export function ErrorPage({ title }: { title: string }) {
  const t = useT()
  return <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 pb-24 text-center"><span className="text-warn"><Icon name="warn" size={48} /></span><h2 className="font-display text-xl leading-snug font-bold">{title}</h2><Quiet className="min-w-40">{t('common.retry')}</Quiet><p className="text-sm text-muted">{t('help.stillNotWorking')} <TextButton>{t('help.writeToUs')}</TextButton></p></div>
}
/** The app's approval bar (Shell.tsx) as one quiet line with a drawn clock. Not on Today while the blue card says it. */
export function WaitingBar() {
  const t = useT()
  return <p role="status" className="flex min-h-10 items-center justify-center gap-2 border-b border-warn/60 bg-warn/15 px-4 text-[0.9375rem] font-semibold text-warn"><Icon name="clock" size={20} />{t('app.approvalWaiting')}</p>
}
/** One line about this screen, with an optional action. */
export function Note({ icon, children, tone = 'info', act }: { icon?: IconName; children: ReactNode; tone?: 'info' | 'warn' | 'good' | 'bad'; act?: ReactNode }) {
  const look = { info: 'border-line bg-raised text-ink', warn: 'border-warn/50 bg-warn/10 text-warn', good: 'border-good/50 bg-good/10 text-good', bad: 'border-bad/50 bg-bad/10 text-bad' }[tone]
  return <div role={tone === 'bad' ? 'alert' : 'status'} className={`flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2 text-[0.9375rem] font-medium ${look}`}>{icon && <Icon name={icon} />}<p className="min-w-0 flex-1 break-words">{children}</p>{act}</div>
}
export function TextButton({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <button type="button" className={`inline-flex min-h-12 min-w-12 items-center justify-center font-semibold text-link underline underline-offset-4 ${className}`}>{children}</button>
}
/** A button with its icon, outlined: the quiet second choice. */
export function Quiet({ icon, children, className = '', tall }: { icon?: IconName; children: ReactNode; className?: string; tall?: boolean }) {
  return <button type="button" className={`inline-flex ${tall ? 'min-h-14 text-lg' : 'min-h-12'} items-center justify-center gap-2.5 rounded-xl border border-edge bg-raised px-4 py-1.5 leading-tight font-semibold text-ink active:bg-line ${className}`}>{icon && <Icon name={icon} />}<span className="min-w-0 break-words">{children}</span></button>
}
/** The one orange button. Never grey: tapped too early it says what is missing, at that very place. */
export function Main({ icon, children, busy, tall }: { icon?: IconName; children: ReactNode; busy?: boolean; tall?: boolean }) {
  return <Button busy={busy} className={`w-full py-1.5 leading-tight ${tall ? 'min-h-14 text-lg!' : ''} gap-2.5!`}>{icon && !busy && <Icon name={icon} />}<span className="min-w-0 break-words">{children}</span></Button>
}
/** A tick with its whole sentence as the target. `ask`: tapped the button too early. */
export function Tick({ on, children, ask }: { on?: boolean; children: ReactNode; ask?: string }) {
  return <div className="flex flex-col gap-1.5"><label className={`flex min-h-14 cursor-pointer items-start gap-3.5 rounded-2xl border-2 px-4 py-3.5 ${ask ? 'border-warn bg-warn/10' : on ? 'border-brand bg-brand/10' : 'border-edge bg-bg'}`}><input type="checkbox" className="tick" defaultChecked={on} /><span className="min-w-0 flex-1 leading-snug font-medium">{children}</span></label>{ask && <p role="alert" className="flex items-center gap-2 text-sm font-semibold text-warn"><Icon name="warn" size={18} />{ask}</p>}</div>
}
/** One choice of several (role=radio): a line of words, 56 high. */
export function Choice({ on, children, sub, bad }: { on?: boolean; children: ReactNode; sub?: ReactNode; bad?: boolean }) {
  return <button type="button" role="radio" aria-checked={Boolean(on)} className={`flex min-h-14 w-full items-center gap-3.5 rounded-2xl border-2 px-4 py-2.5 text-left ${on ? 'border-brand bg-brand-deep text-brand-deep-ink' : bad ? 'border-warn bg-surface' : 'border-edge bg-surface'}`}><span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-white bg-white text-brand-deep' : 'border-muted'}`}>{on && <Icon name="check" size={18} />}</span><span className="min-w-0 flex-1"><span className="block leading-snug font-semibold break-words">{children}</span>{sub && <span className={`mt-0.5 block text-sm ${on ? 'text-white' : 'text-muted'}`}>{sub}</span>}</span></button>
}
/** A person's photo; without one, the initials on the blue band (never a grey box). */
export function Face({ p, className = '' }: { p: Pick<Person, 'name' | 'photo'>; className?: string }) {
  return p.photo ? <img src={p.photo} alt="" className={`object-cover ${className}`} /> : <span aria-hidden className={`band flex items-center justify-center font-display text-3xl font-bold text-white ${className}`}>{p.name[0]}</span>
}
/** The salon's own services as picture tiles (BestAt of setup/StaffDetail.tsx, with the strong edge). */
export function ServiceTiles({ list, picked, full = false }: { list: ServiceItem[]; picked: string[]; full?: boolean }) {
  const tiles = useWholeWords(list.map((v) => serviceName(v.name)).join('\n'))
  return <div ref={tiles} role="group" className="grid grid-cols-3 gap-2 data-two:grid-cols-2">{list.map((v) => { const on = picked.includes(v.id), quiet = full && !on; return <button key={v.id} type="button" aria-pressed={on} className={`relative flex min-h-[6.25rem] min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border-2 px-1 py-2 text-center text-sm leading-tight font-semibold ${on ? 'border-brand bg-brand-deep text-white' : `border-edge bg-surface ${quiet ? 'text-muted' : ''}`}`}><ServiceCircle service={v} quiet={quiet} /><span data-name className="max-w-full break-words">{serviceName(v.name).replaceAll('-', '\u2011')}</span>{on && <span aria-hidden className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-brand-deep"><Icon name="check" size={16} /></span>}</button> })}</div>
}
/** A big lead: what this screen is for, in one line. */
export const Lead = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => <div><h2 className="font-display text-[1.375rem] leading-snug font-bold break-words">{children}</h2>{sub && <p className="mt-1 leading-snug text-muted">{sub}</p>}</div>
export const Grey = ({ className = '' }: { className?: string }) => <span aria-hidden className={`block animate-pulse rounded-xl bg-raised motion-reduce:animate-none ${className}`} />
export const Loader = ({ label }: { label: string }) => <span className="sr-only"><Spinner label={label} /></span>
export const useWords = () => [useT(), useW()] as const
/** ui.tsx's Switch as a drawing inside a row that is itself the switch (role=switch): the whole row is tapped, not 32 px. */
export const SwitchMark = ({ on }: { on?: boolean }) => <span aria-hidden className={`relative h-8 w-14 shrink-0 rounded-full border ${on ? 'border-brand bg-brand' : 'border-edge bg-raised'}`}><span className={`absolute top-[3px] h-6 w-6 rounded-full transition-all duration-150 ${on ? 'left-[27px] bg-brand-ink' : 'left-[3px] bg-ink'}`} /></span>
/** One box to type in, big, with what is left; the error takes the hint's place. */
export function BigBox({ label, text, max, error, hint, rows = 2 }: { label: string; text: string; max: number; error?: string; hint?: string; rows?: number }) {
  const w = useW()
  return <div className="flex flex-col gap-1.5"><textarea aria-label={label} rows={rows} maxLength={max} defaultValue={text} aria-invalid={Boolean(error) || undefined} className={`resize-none [field-sizing:content] rounded-2xl border-2 bg-surface px-4 py-3 text-lg leading-snug focus:border-brand focus:outline-none ${error ? 'border-bad' : 'border-edge'}`} />{error ? <p role="alert" className="text-bad">{error}</p> : (hint || text) && <p className="flex justify-between gap-3 text-sm text-muted"><span>{hint}</span>{text && <span className="shrink-0">{w('page.ownLeft', { count: max - text.length })}</span>}</p>}</div>
}
/** Two buttons side by side while both fit on one line; else one under the other (Telugu, large text). */
export const Pair = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap gap-2.5 [&>*]:flex-[1_1_max-content]">{children}</div>
