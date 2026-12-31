import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type Ref, type InputHTMLAttributes, type ReactNode, type RefObject, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router'
import { HelpButton, SheetHelpLink } from '../features/help/HelpButton'
import { helpHref, shopKindHere, topicFor } from '../features/help/links'
import { ShopContext } from '../api/shop'
import { LANGUAGES, useLanguage, useT } from '../i18n'
import { GlobeIcon, LanguagePicker } from '../i18n/LanguagePicker'
import { useSession } from '../store/session'
import { OutOfSight, SheetContext, type SheetState } from './sheetState'
import { DateInput } from './DateInput'
import { LineIcon, type LineIconName } from './LineIcon'
import { ButtonFace, type Progress } from './motion/ButtonFace'
import { panelIn, type StepBack } from './motion/stepBack'
import { useStepBack } from './useStepBack'
import { goBack } from '../lib/nav'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

const variants: Record<Variant, string> = {
  // Disabled: grey, not a faded orange (navy on half-faded orange reads as brown); busy stays orange (see Button)
  primary:
    'bg-action text-action-ink font-semibold active:bg-action-deep disabled:opacity-60 disabled:bg-raised disabled:text-muted disabled:border disabled:border-line',
  secondary: 'bg-raised text-ink border border-edge hover:bg-line',
  danger: 'bg-bad/15 text-bad border border-bad/40 hover:bg-bad/20',
  ghost: 'text-ink hover:bg-raised',
}

/** A button's look, for the one that is held (motion/HoldButton.tsx). */
export const buttonLook = (variant: Variant, className = '') =>
  // (8 px over and under the words: where they take two lines, the button grows)
  `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2 text-base transition disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-progress ${variants[variant]} ${className}`

export function Button({
  variant = 'primary',
  busy = false,
  progress,
  className = '',
  children,
  disabled,
  ref,
  keepFocus = false,
  missing,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  busy?: boolean
  /** Its words turn into a loader while busy, and into a tick when done (movements.ts SAVE); left out: a small spinner beside the words */
  progress?: Progress
  ref?: Ref<HTMLButtonElement>
  keepFocus?: boolean
  /**
   * The id of what is still to be filled in or picked first; null or left out: nothing. Never a dead grey button: it stays
   * orange, and a tap marks that very place, moves the focus to it and says so (useMissing).
   */
  missing?: string | null
}) {
  const ask = useMissing(missing)
  // The main button stays orange while busy (with the spinner): the tap, and Enter in a form (it clicks the default
  // button), are only blocked. Other buttons are disabled while busy, as before, unless they keep focus (keepFocus:
  // aria-disabled instead, so focus stays on the button when the call fails)
  const held = busy && (variant === 'primary' || keepFocus)
  const button = (
    <button
      ref={ref}
      type="button"
      {...rest}
      disabled={disabled || (busy && !held)}
      aria-busy={busy || rest['aria-busy'] || undefined}
      aria-disabled={held || rest['aria-disabled'] || undefined}
      onClick={held ? (e) => e.preventDefault() : missing ? ask.show : rest.onClick}
      className={buttonLook(variant, className)}
    >
      {progress ? (
        <>
          {busy && <SaysLoading />}
          <ButtonFace busy={busy} {...progress}>
            {children}
          </ButtonFace>
        </>
      ) : (
        <>
          {busy && <Spinner small />}
          {children}
        </>
      )}
    </button>
  )
  if (missing === undefined) return button
  return (
    <>
      {ask.asked && (
        <p role="alert" className="flex items-center gap-2 text-sm font-semibold text-warn">
          <LineIcon name="warn" size={18} />
          {ask.text}
        </p>
      )}
      {button}
    </>
  )
}

/**
 * A button tapped too early: what it still needs is outlined, scrolled to and focused, and a line says so, until it is
 * filled in. `missing`: that field's id (or the id of a group of choices).
 */
function useMissing(missing: string | null | undefined) {
  const t = useT()
  const [asked, setAsked] = useState<string | null>(null)
  if (asked !== null && asked !== missing) setAsked(null)
  useEffect(() => {
    if (!asked) return
    const place = document.getElementById(asked)
    place?.setAttribute('data-asked', '')
    return () => place?.removeAttribute('data-asked')
  }, [asked])
  return {
    asked: asked !== null,
    text: t('ui.firstThis'),
    show: (e: { preventDefault: () => void }) => {
      e.preventDefault()
      if (!missing) return
      setAsked(missing)
      const place = document.getElementById(missing)
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      place?.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
      // A group of choices isn't focusable itself: its first one
      const to = place?.matches('input, textarea, select, button, [tabindex]') ? place : place?.querySelector<HTMLElement>('input, button, textarea')
      to?.focus({ preventScroll: true })
    },
  }
}

/** A date field's props for DateInput (it is a text box underneath, so not type="date"). */
function withoutType<T extends { type?: unknown; value?: unknown }>({ type: _type, value: _value, ...rest }: T) {
  return rest
}

export function Field({
  label,
  hint,
  error,
  id,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string; id: string }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      {rest.type === 'date' ? (
        // dd/mm/yyyy in every language, whatever the phone's own date format
        <DateInput
          id={id}
          {...withoutType(rest)}
          value={String(rest.value ?? '')}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`min-h-12 min-w-0 rounded-xl border bg-surface px-4 text-base text-ink placeholder:text-muted/75 focus:border-brand focus:outline-none ${error ? 'border-bad' : 'border-edge'}`}
        />
      ) : (
        <input
          id={id}
          {...rest}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`min-h-12 min-w-0 rounded-xl border bg-surface px-4 text-base text-ink placeholder:text-muted/75 focus:border-brand focus:outline-none ${error ? 'border-bad' : 'border-edge'}`}
        />
      )}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-bad">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/** The drawn chevron at the end of whatever opens another screen (never a typed "›"). */
export function Chevron({ size = 20 }: { size?: number }) {
  return (
    <span aria-hidden className="shrink-0 text-link">
      <LineIcon name="chevron" size={size} />
    </span>
  )
}

/** A row's picture: one of our icons, or a sign everybody reads ("%"). */
export type RowPicture = LineIconName | '%'

/**
 * A row's picture: a white icon on the deep blue circle, so it is found in sunlight. `done`: what it stands for is done. `small`:
 * 40 px, in a list of many rows.
 */
export function RowIcon({ name, done = false, small = false }: { name: RowPicture; done?: boolean; small?: boolean }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full ${small ? 'h-10 w-10' : 'h-11 w-11'} ${done ? 'bg-good/15 text-good' : 'row-icon'}`}>
      {done ? <LineIcon name="check" /> : name === '%' ? <span className="font-display text-lg leading-none font-semibold">%</span> : <LineIcon name={name} />}
    </span>
  )
}

/** The rows of a card, one under the other with a thin line between them (each a {@link CardRow}, or 56 px of its own). */
export function CardRows({ children }: { children: ReactNode }) {
  return <ul className="-mb-2 flex flex-col divide-y divide-line">{children}</ul>
}

/**
 * One thing to open from inside a card (You): a line icon, the words, and an arrow, 56 px high. `to`: another screen. `onClick`:
 * something in this very card, with `open` (the arrow points down while it is).
 */
export function CardRow({ icon, to, state, onClick, open, children }: { icon: LineIconName; to?: string; state?: unknown; onClick?: () => void; open?: boolean; children: ReactNode }) {
  const className = 'flex min-h-14 w-full items-center gap-4 py-2 text-left font-medium active:bg-raised'
  const inside = (
    <>
      <span aria-hidden className="shrink-0 text-link">
        <LineIcon name={icon} size={24} />
      </span>
      <span className="min-w-0 flex-1 break-words">{children}</span>
      <span aria-hidden className="shrink-0 text-link">
        <LineIcon name={open ? 'down' : 'chevron'} size={20} />
      </span>
    </>
  )
  return to ? (
    <Link to={to} state={state} className={className}>
      {inside}
    </Link>
  ) : (
    <button type="button" onClick={onClick} aria-expanded={open} className={className}>
      {inside}
    </button>
  )
}

/** Two buttons side by side while both fit on their own width; else one under the other (Telugu, large text). */
export function Pair({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2.5 [&>*]:flex-[1_1_max-content]">{children}</div>
}

/** Words that are a button: 48 px to tap, underlined. */
export function TextButton({ className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...rest} className={`inline-flex min-h-12 min-w-12 items-center justify-center font-semibold text-link underline underline-offset-4 disabled:opacity-60 ${className}`} />
}

/** One line about this screen, with its picture. */
export function Note({ icon, tone = 'info', children }: { icon?: LineIconName; tone?: Tone; children: ReactNode }) {
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2 text-[0.9375rem] font-medium ${tones[tone]}`}>
      {icon && (
        <span className="shrink-0">
          <LineIcon name={icon} />
        </span>
      )}
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  )
}

/**
 * A row that opens another screen: its words on the left (wrapping, however long the language makes them) and a
 * chevron on the right that keeps its own room, with a gap, so the words never run into it. `icon`: its picture on the left.
 */
export function LinkRow({ to, state, icon, children }: { to: string; state?: unknown; icon?: RowPicture; children: ReactNode }) {
  return (
    <Link to={to} state={state} className={`flex items-center justify-between rounded-2xl border border-edge bg-surface hover:bg-raised ${icon ? 'gap-3.5 p-3' : 'gap-3 p-4'}`}>
      {icon && <RowIcon name={icon} small />}
      <span className="min-w-0 flex-1 break-words">{children}</span>
      <Chevron />
    </Link>
  )
}

export function Card({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  return <div id={id} className={`rounded-2xl border border-line bg-surface p-4 ${className}`}>{children}</div>
}

/** What the small spinner says, for a loader that is only drawn. */
export function SaysLoading() {
  const t = useT()
  return (
    <span role="status" className="sr-only">
      {t('ui.spinnerLoading')}
    </span>
  )
}

export function Spinner({ small = false, label }: { small?: boolean; label?: string }) {
  const t = useT()
  const size = small ? 'h-4 w-4 border-2' : 'h-8 w-8 border-[3px]'
  return (
    <span role="status" className="inline-flex items-center gap-3">
      <span className={`${size} animate-spin rounded-full border-muted/30 border-t-brand`} aria-hidden />
      <span className={label ? 'text-muted' : 'sr-only'}>{label ?? t('ui.spinnerLoading')}</span>
    </span>
  )
}

export function Loading({ label }: { label?: string }) {
  const t = useT()
  return (
    <div className="flex min-h-40 items-center justify-center">
      <Spinner label={label ?? t('common.loading')} />
    </div>
  )
}

type Tone = 'info' | 'good' | 'warn' | 'bad'
const tones: Record<Tone, string> = {
  info: 'border-line bg-raised text-ink',
  good: 'border-good/40 bg-good/10 text-good',
  warn: 'border-warn/40 bg-warn/10 text-warn',
  bad: 'border-bad/40 bg-bad/10 text-bad',
}

/** @param live false inside a region that already announces (aria-live), so it isn't announced twice */
export function Banner({ tone = 'info', live = true, children }: { tone?: Tone; live?: boolean; children: ReactNode }) {
  return (
    <div role={live ? (tone === 'bad' ? 'alert' : 'status') : undefined} className={`rounded-xl border px-4 py-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useT()
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <span className="text-warn">
        <LineIcon name="warn" size={48} />
      </span>
      <h2 className="font-display text-xl leading-snug font-bold break-words">{message}</h2>
      {onRetry && (
        <Button variant="secondary" className="min-w-40" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      )}
      <ErrorSupportLink message={message} />
    </div>
  )
}

/**
 * Under every shared error: support, one tap away, with the error already in the message (and the screen as the
 * subject), so nobody has to describe it. Signed out or without a verified email, the help page still opens: it
 * says why writing needs an email, and leads to Contact.
 */
export function ErrorSupportLink({ message, about }: { message: string; about?: string }) {
  const t = useT()
  const location = useLocation()
  const shop = useContext(ShopContext)
  const userId = useSession((s) => s.user?.id)
  const kind = shopKindHere(location.pathname, shop?.type, userId)
  const to = helpHref({
    from: location.pathname + location.search,
    about: about ?? topicFor(location.pathname, kind) ?? t('help.topicError'),
    text: t('help.errorText', { message }),
    write: true,
  })
  return (
    <p className="text-sm text-muted">
      {t('help.stillNotWorking')}{' '}
      <Link to={to} className="inline-flex min-h-12 items-center text-link underline">
        {t('help.writeToUs')}
      </Link>
    </p>
  )
}

/**
 * A save or a send that failed: the red line, and under it "Still not working? Write to us" with the words it said
 * already in the message (the full-page ErrorState has the same). `onRetry`: "Try again", for what got no answer.
 */
export function ErrorBanner({ message, about, onRetry }: { message: string; about?: string; onRetry?: () => void }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-1">
      <Banner tone="bad">{message}</Banner>
      {onRetry && (
        <Button variant="secondary" className="my-1 self-start" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      )}
      <ErrorSupportLink message={message} about={about} />
    </div>
  )
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {body && <p className="max-w-xs text-muted">{body}</p>}
      {action}
    </div>
  )
}

/** The short name in the tab screens' top bar: a letter or two in the language's own script */
const SHORT_LANGUAGE: Record<string, string> = { en: 'EN', hi: 'हि', te: 'తె', mr: 'म', ta: 'த', kn: 'ಕ' }

/**
 * The globe and the language showing (in its own script): opens the languages in a sheet. For screens where More, and
 * its language card, can't be opened yet (sign-up, registration, the wait for approval, the start), and the tab
 * screens' top bar (`compact`: a round button with the globe and a short name; the full name is in its label).
 */
export function LanguageButton({ className = '', stacked = false, compact = false }: { className?: string; stacked?: boolean; compact?: boolean }) {
  const t = useT()
  const lang = useLanguage()
  const [open, setOpen] = useState(false)
  const stepBack = useStepBack()
  const name = LANGUAGES.find((l) => l.code === lang)?.name ?? lang
  return (
    <>
      <button
        type="button"
        aria-label={t('language.button', { name })}
        onClick={() => setOpen(true)}
        className={
          compact
            ? `inline-flex h-12 min-w-12 shrink-0 items-center justify-center gap-1 rounded-full border border-line px-2.5 text-link hover:bg-raised ${className}`
            : stacked
              ? // The globe with the name under it, like a tab: narrow enough for a crowded header on a 360px phone
                `inline-flex min-h-12 min-w-12 shrink-0 flex-col items-center justify-center rounded-xl px-1.5 text-link hover:bg-raised ${className}`
              : `inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border border-line px-3 text-sm text-link hover:bg-raised ${className}`
        }
      >
        <GlobeIcon size={compact ? 14 : stacked ? 18 : undefined} />
        <span lang={lang} className={compact ? 'text-xs font-semibold' : stacked ? 'text-[11px] leading-tight' : undefined}>
          {compact ? (SHORT_LANGUAGE[lang] ?? lang) : name}
        </span>
      </button>
      {/* Out of the header: its backdrop blur would hold a fixed panel inside it */}
      {open &&
        createPortal(
          <Sheet stepBack={stepBack} open title={t('language.title')} onClose={() => setOpen(false)} help={false}>
            <LanguagePicker onChosen={() => setOpen(false)} />
          </Sheet>,
          document.body,
        )}
    </>
  )
}

/** Set by a layout (registration) whose every screen shows the language beside Help. */
export const LanguageInHeader = createContext(false)

/** True inside the tab screens (Shell): their top bar (AppHeader) carries Help, so Page shows its title as a heading. */
export const InTabShell = createContext(false)

/**
 * A screen with a title bar; `back` shows a back arrow. Every screen gets Help at the top right (HelpButton: not on
 * the help pages, nor a kirana's); a screen without a title bar (Today, sign-in, Start) gets it in a slim row above
 * its own top line, so it never sits on the screen's own buttons (Today's bell).
 */
/** The path the last page opened on: null until the first page (the app's first load gets no focus move). */
let lastPagePath: string | null = null
/** A page that went away with the focus on its heading ("Loading" gives way to the screen itself): the heading after it has it again. */
let leftOnHeading: string | null = null

/**
 * After a move to another screen, its heading gets the focus, so a screen reader says where they are now (as a page
 * load would on the web). Not on the first load, not for a change of the address's query alone, and never when the
 * screen already put the focus somewhere in its content itself (a form field, a warning).
 */
function usePageHeading() {
  const heading = useRef<HTMLHeadingElement>(null)
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    const mine = heading.current
    return () => {
      leftOnHeading = mine !== null && document.activeElement === mine ? pathname : null
    }
  }, [pathname])
  useEffect(() => {
    const before = lastPagePath
    lastPagePath = pathname
    const again = leftOnHeading === pathname && document.activeElement === document.body
    leftOnHeading = null
    if (before === null || (before === pathname && !again)) return
    // The screen focused something of its own (inside its <main>, or an open sheet): left there. A tab bar's link keeps no claim.
    if (document.activeElement?.closest('main, [role="dialog"]')) return
    heading.current?.focus({ preventScroll: true })
  }, [pathname])
  return heading
}

export function Page({
  title,
  back,
  onBack,
  children,
  footer,
  leaveWarning,
  helpTopic,
  ownHelp = false,
  language = false,
}: {
  title?: string
  /** The arrow does what the phone's Back does: to the screen before. A string: where to when there is none (opened by a link) */
  back?: boolean | string
  /** The screen asks in its own words before leaving: the arrow calls this and goes nowhere by itself */
  onBack?: () => void
  children: ReactNode
  footer?: ReactNode
  /** When set, the back button asks first (e.g. an upload under way). Help asks the same. */
  leaveWarning?: string | null
  /** What a question from this screen is about, when its address alone doesn't say enough (links.ts topicFor) */
  helpTopic?: string
  /** The screen draws Help itself, in its own header (Today, next to its bell), so Page adds none */
  ownHelp?: boolean
  /** The language, one tap away beside Help: screens where More (and its language card) can't be opened yet */
  language?: boolean
}) {
  const t = useT()
  const navigate = useNavigate()
  const heading = usePageHeading()
  const withLanguage = useContext(LanguageInHeader) || language
  const inTabShell = useContext(InTabShell)
  if (inTabShell && !back)
    return (
      <div className="flex flex-1 flex-col">
        <main className="flex flex-1 flex-col gap-4 px-4 py-4">
          {title && (
            <h1 ref={heading} tabIndex={-1} className="font-display text-xl font-bold break-words focus:outline-none">
              {title}
            </h1>
          )}
          {children}
        </main>
        {footer && (
          <div className="sticky bottom-0 border-t border-line bg-bg/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
            {footer}
          </div>
        )}
      </div>
    )
  return (
    <div className="flex flex-1 flex-col">
      {!(title || back) && !ownHelp && (
        <div className="-mb-3 flex justify-end gap-2 px-4 pt-3 empty:hidden">
          {withLanguage && <LanguageButton />}
          <HelpButton topic={helpTopic} leaveWarning={leaveWarning} />
        </div>
      )}
      {(title || back) && (
        <header data-bar="top" className="sticky top-0 z-10 flex min-h-14 items-center gap-2 bg-surface px-2 shadow-bar">
          {back && (
            <button
              type="button"
              aria-label={t('common.back')}
              onClick={() => {
                if (onBack) return onBack()
                if (leaveWarning && !window.confirm(leaveWarning)) return
                if (typeof back === 'string') goBack(navigate, back)
                else navigate(-1)
              }}
              className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-raised"
            >
              <LineIcon name="back" size={24} />
            </button>
          )}
          {/* Two lines at most (index.css): a longer name stands in full below, on the screen itself */}
          {title && (
            <h1
              ref={heading}
              tabIndex={-1}
              className={`page-title min-w-0 flex-1 font-display font-semibold focus:outline-none ${back ? '' : 'px-2'}`}
            >
              {title}
            </h1>
          )}
          {/* The compact globe; Help a round "?" below 390 px and the "? Help" pill from 390 px, as in the customer app */}
          {withLanguage ? (
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <LanguageButton compact />
              <HelpButton compact pillFrom390 topic={helpTopic} leaveWarning={leaveWarning} />
            </div>
          ) : (
            <HelpButton compact pillFrom390 topic={helpTopic} leaveWarning={leaveWarning} />
          )}
        </header>
      )}
      <main className="flex flex-1 flex-col gap-4 px-4 py-4">{children}</main>
      {footer && (
        <div data-bar="bottom" className="sticky bottom-0 border-t border-line bg-bg/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          {footer}
        </div>
      )}
    </div>
  )
}

type FormField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
function fields(root: HTMLElement | null): FormField[] {
  return Array.from(root?.querySelectorAll<FormField>('input, textarea, select') ?? []).filter(
    (el) => !(el instanceof HTMLInputElement && (el.type === 'hidden' || el.type === 'file')),
  )
}
function fieldValue(el: FormField): string {
  return el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio') ? String(el.checked) : el.value
}
/** A field that appeared after the sheet opened (a later step): changed when it holds anything */
function emptyValue(el: FormField): string {
  return el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio') ? 'false' : ''
}

/** How long after a sheet opens (or changes to a step that acts) a tap in it still belongs to the tap that brought it there. */
const OPENING_MS = 500

/**
 * The dark part around a sheet, with the sheet in it. A sheet opens right under the finger: the second half of a double tap (or an
 * impatient tap while its question was on the way) would answer what nobody has read yet. So for the first half second no tap or
 * click in it counts, a finger put down in that time neither; the sheet's edge lights up instead, so a tap is never lost without a
 * sign. The keyboard and a screen reader (a click without a pointer: `detail` 0) count at once.
 *
 * `step`: inside an open sheet, a step whose one tap can't be taken back and that comes right under the finger ("No-show", then
 * "Mark no-show"): the same half second for it. Left out for every other step.
 *
 * `stepBack` (and the `panel` in it): it comes up while the screen behind steps back (motion/stepBack.ts). It is drawn outside the
 * screen, which would else take it along; closed, it is gone at once, and only a drawing of it leaves.
 */
function Scrim({ onClose, step, stepBack, panel, children }: { onClose: () => void; step?: string; stepBack?: StepBack; panel: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  const dim = useRef<HTMLSpanElement>(null)
  const how = useRef(stepBack)
  const steps = stepBack !== undefined
  // Its screen is out of sight (the privacy policy is asked): so is this, though it isn't in it, and no tap, focus or Back is for it
  const away = useContext(OutOfSight) && steps
  useLayoutEffect(() => {
    const box = dim.current?.parentElement
    if (!steps || away || !box || !panel.current || !dim.current || !how.current) return
    return panelIn(box, panel.current, dim.current, how.current)
  }, [steps, away, panel])
  /** The step whose half second is over ('': the sheet's own); null: none yet */
  const [ready, setReady] = useState<string | null>(null)
  const opening = ready === null || (step !== undefined && ready !== step)
  const [tooSoon, setTooSoon] = useState(false)
  const early = useRef(true)
  useEffect(() => {
    if (!opening) {
      if (step === undefined) setReady('')   // left the step: it counts anew the next time
      return
    }
    // From when it is on the screen, not from when it was made (a slow phone)
    let timer: ReturnType<typeof setTimeout> | undefined
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setReady(step ?? ''), OPENING_MS)
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [opening, step])
  useEffect(() => {
    if (!tooSoon) return
    const timer = setTimeout(() => setTooSoon(false), 700)
    return () => clearTimeout(timer)
  }, [tooSoon])
  const layer = (
    <div
      inert={away}
      data-opening={opening || undefined}
      data-too-soon={tooSoon || undefined}
      className={`group/scrim fixed inset-0 z-30 items-end justify-center ${away ? 'hidden' : 'flex'} ${steps ? '' : 'bg-scrim/70'}`}
      onPointerDownCapture={() => {
        early.current = opening
      }}
      // The mouse's part of the tap that brought the step comes after it: it would take the focus from what is to be read there first
      onMouseDownCapture={steps ? (e) => opening && e.preventDefault() : undefined}
      onClickCapture={(e) => {
        const held = e.detail > 0 && (opening || early.current)
        early.current = false
        if (!held) return
        e.preventDefault()
        e.stopPropagation()
        setTooSoon(true)
      }}
      onClick={onClose}
    >
      {steps && <span ref={dim} aria-hidden className="absolute inset-0 bg-scrim" />}
      {children}
    </div>
  )
  return steps ? createPortal(layer, document.body) : layer
}

/**
 * A panel that slides up over the screen, for confirmations. It covers the screen's own Help, so it has Help in its
 * own header (about this screen, and back here after); a sheet with a form gives its own (`help`, asking first when
 * something is typed), and `help={false}` leaves it out.
 */
export function Sheet({
  open,
  title,
  onClose,
  children,
  help,
  busy = false,
  step,
  stepBack,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  help?: ReactNode | false
  /** Something on its way (a save, a leave): no Help then (leaving would cut it off) */
  busy?: boolean
  /** The step it shows, only where one tap of it can't be taken back (see Scrim) */
  step?: string
  /** It rises and the screen behind steps back (movements.ts); left out: both are there at once */
  stepBack?: StepBack
}) {
  const panel = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // What each field held when the sheet opened: Help asks first when any differs (typing is never lost unasked)
  const initial = useRef(new WeakMap<Element, string>())
  const sheetState = useRef<SheetState>({
    typed: () => fields(panel.current).some((el) => fieldValue(el) !== (initial.current.get(el) ?? emptyValue(el))),
    busy: () => Boolean(panel.current?.querySelector('[aria-busy="true"], button:disabled [role="status"]')),
  })
  // The latest onClose, so a parent re-render (a new inline function) doesn't re-run the focus handling
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  }, [onClose])
  // Going back to a button that isn't in sight: the page must not scroll for it
  const quiet = stepBack !== undefined
  useEffect(() => {
    if (!open) return
    for (const el of fields(panel.current)) initial.current.set(el, fieldValue(el))
    const before = document.activeElement as HTMLElement | null
    const focusable = () =>
      Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input, textarea, [tabindex="0"]') ?? [])
    // The title: a screen reader says what opened, and nothing is one stray tap on Enter away
    heading.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab') return
      const list = focusable()
      // Nothing to move to (every button busy): Tab stays in the sheet rather than going to the page behind it
      if (!list.length) {
        e.preventDefault()
        return
      }
      const first = list[0]
      const last = list[list.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      before?.focus({ preventScroll: quiet })
    }
  }, [open, quiet])
  if (!open) return null
  return (
    <Scrim onClose={onClose} step={step} stepBack={stepBack} panel={panel}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[calc(100dvh-0.5rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border-t border-edge bg-surface px-5 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] group-data-[too-soon]/scrim:outline-3 group-data-[too-soon]/scrim:-outline-offset-3 group-data-[too-soon]/scrim:outline-brand ${stepBack ? 'relative' : ''}`}
      >
        <SheetContext.Provider value={sheetState.current}>
        <span aria-hidden className="mx-auto mb-3 block h-1.5 w-11 rounded-full bg-edge" />
        <div className="mb-4 flex items-start justify-between gap-2">
          <h2 ref={heading} tabIndex={-1} className="min-w-0 font-display text-[1.375rem] leading-snug font-bold break-words focus:outline-none">
            {title}
          </h2>
          {/* Busy: out of use. Where the screen steps back it keeps its place, so that the title and the sheet stay as they are */}
          {help !== false && (!busy || stepBack) && <span data-sheet-help className="max-w-[55%] shrink-0" style={busy ? { visibility: 'hidden' } : undefined}>{help ?? <SheetHelpLink dirty={false} />}</span>}
        </div>
        {children}
        </SheetContext.Provider>
      </div>
    </Scrim>
  )
}

export function Chip({
  selected,
  children,
  onClick,
  disabled,
}: {
  selected: boolean
  children: ReactNode
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-12 shrink-0 rounded-xl border px-4 text-sm transition disabled:opacity-40 ${selected ? 'border-brand bg-brand-deep text-brand-deep-ink font-semibold' : 'border-edge bg-surface text-ink hover:bg-raised'}`}
    >
      {children}
    </button>
  )
}

export function TextArea({
  label,
  hint,
  error,
  id,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; error?: string; id: string }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        {...rest}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`rounded-xl border bg-surface px-4 py-3 text-base text-ink placeholder:text-muted/75 focus:border-brand focus:outline-none ${error ? 'border-bad' : 'border-edge'}`}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-bad">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

const pillTones = {
  brand: 'bg-brand/15 text-link',
  good: 'bg-good/15 text-good',
  warn: 'bg-warn/15 text-warn',
  bad: 'bg-bad/15 text-bad',
  muted: 'bg-raised text-muted',
} as const

export function Pill({ tone, wrap = false, children }: { tone: keyof typeof pillTones; wrap?: boolean; children: ReactNode }) {
  // Never wraps or shrinks: the name beside it wraps instead (status words stay whole in every language). A long pill
  // (a phone number, a few words in Tamil or Kannada) may take a second line instead of pushing out of a 360px phone.
  const fit = wrap ? 'min-w-0 whitespace-normal text-center [overflow-wrap:anywhere]' : 'shrink-0 whitespace-nowrap'
  return <span className={`inline-flex ${fit} rounded-full px-2.5 py-0.5 text-xs font-semibold ${pillTones[tone]}`}>{children}</span>
}

/** An on/off switch with a visible label. */
export function Switch({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string
  checked: boolean
  onChange: (on: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="-my-2 flex h-12 w-14 shrink-0 items-center rounded-full disabled:opacity-50"
    >
      {/* The switch is 32 px tall; a tap counts a little above and below it too */}
      <span className={`relative block h-8 w-14 rounded-full border transition ${checked ? 'border-brand bg-brand' : 'border-edge bg-raised'}`}>
        <span className={`absolute top-[3px] h-6 w-6 rounded-full transition ${checked ? 'left-[27px] bg-brand-ink' : 'left-[3px] bg-ink'}`} />
      </span>
    </button>
  )
}
