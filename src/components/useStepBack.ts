import { QueryClientContext } from '@tanstack/react-query'
import { useContext } from 'react'
import { useLocation } from 'react-router'
import { ShopContext, shopKeys } from '../api/shop'
import type { Shop } from '../api/types'
import { shopKindHere } from '../features/help/links'
import { useSession } from '../store/session'
import type { StepBack } from './motion/stepBack'
import { STEP_BACK } from './movements'

/**
 * The screen steps back behind a sheet of a screen that a salon's and a kirana's people both see (More, the chat, the language): not
 * for a kirana, whose screens stay as they were. A screen outside the shop's gate knows the shop as it was last read.
 */
export function useStepBack(): StepBack | undefined {
  const { pathname } = useLocation()
  const userId = useSession((s) => s.user?.id)
  const shop = useContext(ShopContext)
  const kept = useContext(QueryClientContext)?.getQueryData<Shop | null>(shopKeys.mine)
  return shopKindHere(pathname, (shop ?? kept)?.type, userId) === 'KIRANA' ? undefined : STEP_BACK
}
