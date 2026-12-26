import { useEffect, useState, useSyncExternalStore } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { LineIcon } from '../components/LineIcon'
import { cardInSight, waitingHere } from '../features/day/lostKeys'
import { useT } from '../i18n'
import { todayIst } from '../lib/ist'
import { mayLeave } from '../lib/leaveGuard'
import { onRinging, ringingNow, stopRinging } from '../lib/ring'

/** Nobody took it by then: the time is over anyway (it is kept until 10 minutes after the start). */
const GONE_MS = 40 * 60_000

/** How often to look whether the card is in sight, and how long today's board has to bring it before the bar comes. */
const LOOK_MS = 250
const CARD_COMES_MS = 1_500

/**
 * What rang, over everything, until it is tapped, put away or its card on Today can be read. Being on Today isn't enough: the card
 * comes with today's board only, not with another day's, and may be scrolled away or under a sheet.
 */
export function RingBar() {
  const t = useT()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const ringing = useSyncExternalStore(onRinging, ringingNow)
  const day = new URLSearchParams(search).get('date')
  const cardComes = pathname === '/salon/day' && (day === null || day === todayIst())
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (!ringing) return
    const before = waitingHere()
    const look = () => cardInSight(ringing.title, before) && stopRinging()
    look()
    const every = window.setInterval(look, LOOK_MS)
    const wait = window.setTimeout(stopRinging, GONE_MS)
    return () => {
      window.clearInterval(every)
      window.clearTimeout(wait)
    }
  }, [ringing])
  useEffect(() => {
    setLate(false)
    if (!ringing || !cardComes) return
    const wait = window.setTimeout(() => setLate(true), CARD_COMES_MS)
    return () => window.clearTimeout(wait)
  }, [ringing, cardComes])
  if (!ringing || (cardComes && !late)) return null
  return (
    <div role="alert" className="ticket fixed inset-x-2 top-2 z-60 mx-auto flex max-w-lg items-center rounded-2xl shadow-bar">
      <button
        type="button"
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left text-lg leading-snug font-bold"
        onClick={() => {
          if (!mayLeave()) return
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
