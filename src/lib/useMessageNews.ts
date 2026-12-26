import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { leftAlready } from './nav'

/**
 * Opened from a message that marks its screen (`?news=<name>`, messageLinks.ts MESSAGE_NEWS): `read` asks the server again, as what
 * the phone kept is from before the message. `read` true: that is over, whether it worked or not. The mark leaves the address, so
 * Back or a reload is the everyday screen.
 */
export function useMessageNews(name: string, readAgain: () => Promise<unknown>): { asked: boolean; read: boolean } {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const here = params.get('news') === name
  const [asked, setAsked] = useState(here)
  const [read, setRead] = useState(!here)
  useEffect(() => {
    if (!here || leftAlready(location)) return
    setAsked(true)
    setRead(false)
    const over = () => setRead(true)
    readAgain().then(over, over)
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.delete('news')
        return next
      },
      { replace: true, state: location.state },
    )
  }, [here, readAgain, setParams, location])
  return { asked, read }
}
