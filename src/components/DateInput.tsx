import { useEffect, useRef, useState, type ChangeEvent, type InputHTMLAttributes } from 'react'
import { useT } from '../i18n'
import { LineIcon } from './LineIcon'

/** "2026-12-20" (what the app keeps and sends) as "20/12/2026" (what people in India read and type). */
export function showDate(iso: string | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

/**
 * What was typed as "2026-12-20", or '' while it isn't a whole, real date. Takes 20/12/2026, 20-12-2026, 20.12.2026,
 * 20122026 (day first, always) and 2026-12-20.
 */
export function parseDate(text: string): string {
  const s = text.trim()
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  let y: number, mo: number, d: number
  if (m) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  else {
    m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(s)
    if (!m) return ''
    ;[d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  }
  const at = new Date(Date.UTC(y, mo - 1, d))
  if (at.getUTCFullYear() !== y || at.getUTCMonth() !== mo - 1 || at.getUTCDate() !== d) return ''
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** Digits typed one by one get their slashes: "2012" → "20/12". Anything else is left as typed. */
function withSlashes(next: string, before: string): string {
  if (next.length < before.length || !/^[\d/]*$/.test(next)) return next
  const digits = next.replace(/\//g, '').slice(0, 8)
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/') + (/^\d{2}$|^\d{4}$/.test(digits) && next.endsWith('/') ? '/' : '')
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  id: string
  value: string
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void
}

/**
 * A date field that shows and takes dd/mm/yyyy in every language, whatever the phone's own date format (a browser's
 * date input follows the phone, so a phone set to US English shows mm/dd/yyyy). Typed digits get their slashes; the
 * calendar button opens the phone's own date picker. `value` and `onChange` work as a date input's do: the date as
 * yyyy-mm-dd, or '' while what is typed isn't a whole date. `min` and `max` limit the picker, as before.
 */
export function DateInput({ id, value, onChange, min, max, className = '', ...rest }: Props) {
  const t = useT()
  const [text, setText] = useState(() => showDate(value))
  const sent = useRef(value)
  const picker = useRef<HTMLInputElement>(null)

  // A date set from outside (a reset, a date kept from before) is shown; one we just sent isn't typed over
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value
      setText(showDate(value))
    }
  }, [value])

  const send = (iso: string) => {
    if (iso === sent.current) return
    sent.current = iso
    const target = { value: iso } as HTMLInputElement
    onChange?.({ target, currentTarget: target } as ChangeEvent<HTMLInputElement>)
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/yyyy"
        min={min}
        max={max}
        {...rest}
        value={text}
        onChange={(e) => {
          const next = withSlashes(e.target.value, text)
          setText(next)
          send(parseDate(next))
        }}
        onBlur={(e) => {
          const iso = parseDate(text)
          if (iso) setText(showDate(iso))
          rest.onBlur?.(e)
        }}
        className={`${className} w-full pr-14`}
      />
      <button
        type="button"
        aria-label={t('ui.pickDate')}
        onClick={() => {
          const p = picker.current
          if (!p) return
          try {
            p.showPicker()
          } catch {
            p.focus()
            p.click()
          }
        }}
        className="absolute inset-y-0 right-0 flex w-12 shrink-0 items-center justify-center rounded-r-xl text-link focus-visible:outline-2 focus-visible:outline-brand"
      >
        <LineIcon name="bookings" />
      </button>
      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        min={min}
        max={max}
        value={parseDate(text) || value || ''}
        onChange={(e) => {
          setText(showDate(e.target.value))
          send(e.target.value)
        }}
        className="pointer-events-none absolute bottom-0 right-0 h-px w-px opacity-0"
      />
    </div>
  )
}
