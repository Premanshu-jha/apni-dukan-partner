import { useCallback, useState } from 'react'
import type { CantFindCard } from '../../api/types'
import { storage } from '../../lib/storage'

/** One sending of one booking: sent again, or for its new time, it is another one. */
export const lostKey = (c: CantFindCard): string => `${c.appointmentId} ${c.sentAt}`

/** Whether it still wants an answer. */
export const wantsAnswer = (c: CantFindCard): boolean => c.state === 'WAITING'

const PUT_AWAY = 'adp.lostPutAway'
const MOST = 20

/** "Nobody answered" stays for the rest of the day: put away on this phone, the other news has its place again. */
export function usePutAway(): [readonly string[], (c: CantFindCard) => void] {
  const [keys, setKeys] = useState<string[]>(() => storage.getJson<string[]>(PUT_AWAY) ?? [])
  const putAway = useCallback((c: CantFindCard) => {
    setKeys((old) => {
      const next = [...old, lostKey(c)].slice(-MOST)
      storage.set(PUT_AWAY, JSON.stringify(next))
      return next
    })
  }, [])
  return [keys, putAway]
}
