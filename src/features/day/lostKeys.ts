import { useCallback, useState } from 'react'
import { create } from 'zustand'
import type { CantFindCard } from '../../api/types'
import { storage } from '../../lib/storage'

/** One sending of one booking: sent again, or for its new time, it is another one. */
export const lostKey = (c: CantFindCard): string => `${c.appointmentId} ${c.sentAt}`

/** Whether it still wants an answer. */
export const wantsAnswer = (c: CantFindCard): boolean => c.state === 'WAITING'

/** Whether Today has such a card in front of them now. Today sets it; nothing else does. */
export const useLostWaits = create<{ waits: boolean }>(() => ({ waits: false }))

/** The waiting cards on the screen, each with its sending and its customer (LostCards puts both on it). */
const waitingCards = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-lost-waits]')]
export const waitingHere = (): string[] => waitingCards().map((e) => e.dataset.lostWaits!)

/** The phone's bottom bar, and a little: a title behind it isn't seen. */
const BOTTOM_BAR = 64

/**
 * Whether the card of the customer a message is about can be read now: its title on the screen and nothing over it. Several wait:
 * his is the one the message names; a customer without a name: one that wasn't there (`before`) when the message came.
 */
export function cardInSight(title: string, before: readonly string[]): boolean {
  if (document.querySelector('[role="dialog"][aria-modal="true"]')) return false
  const cards = waitingCards()
  const named = cards.filter((e) => e.dataset.lostName && title.includes(e.dataset.lostName)).sort((a, b) => b.dataset.lostName!.length - a.dataset.lostName!.length)
  const his = named.length ? named.filter((e) => e.dataset.lostName === named[0].dataset.lostName) : cards.filter((e) => !before.includes(e.dataset.lostWaits!))
  return his.some((e) => {
    const r = (e.querySelector('h2') ?? e).getBoundingClientRect()
    return r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight - BOTTOM_BAR
  })
}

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
