import { useEffect, useSyncExternalStore } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { LineIcon } from '../components/LineIcon'
import { useT } from '../i18n'
import { leaveQuestion } from '../lib/leaveGuard'
import { onRinging, ringingNow, stopRinging } from '../lib/ring'

/** Nobody took it by then: the time is over anyway (it is kept until 10 minutes after the start). */
const GONE_MS = 40 * 60_000

/** What rang while another screen was open, over everything, until it is tapped, put away or Today is open (its card says it there). */
export function RingBar() {
  const t = useT()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const ringing = useSyncExternalStore(onRinging, ringingNow)
  const onToday = pathname === '/salon/day'
  useEffect(() => {
    if (!ringing) return
    if (onToday) return stopRinging()
    const wait = window.setTimeout(stopRinging, GONE_MS)
    return () => window.clearTimeout(wait)
  }, [ringing, onToday])
  if (!ringing || onToday) return null
  return (
    <div role="alert" className="ticket fixed inset-x-2 top-2 z-60 mx-auto flex max-w-lg items-center rounded-2xl shadow-bar">
      <button
        type="button"
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left text-lg leading-snug font-bold"
        onClick={() => {
          const question = leaveQuestion()
          if (question && !window.confirm(question)) return
          stopRinging()
          navigate(ringing.path)
        }}
      >
        <span className="shrink-0">
          <LineIcon name="pin" size={26} />
        </span>
        <span className="min-w-0 flex-1 break-words">{ringing.title}</span>
        <LineIcon name="chevron" />
      </button>
      <button type="button" aria-label={t('common.close')} className="flex h-16 w-14 shrink-0 items-center justify-center" onClick={stopRinging}>
        <LineIcon name="x" />
      </button>
    </div>
  )
}
