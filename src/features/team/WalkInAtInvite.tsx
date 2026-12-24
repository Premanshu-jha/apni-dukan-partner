import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { dayApi, salonKeys } from '../../api/salon'
import { useShop } from '../../api/shop'
import { Switch } from '../../components/ui'
import { useT } from '../../i18n'
import { normalizePhone } from '../../lib/phone'
import { setWalkInWish, walkInWishes } from '../../lib/walkInWishes'

/** "Can add walk-ins" where someone is invited (off unless the owner turns it on), and when it starts to hold. */
export function WalkInAtInvite({ checked, onChange, name }: { checked: boolean; onChange: (on: boolean) => void; name?: string }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">{t('team.canAddWalkIns')}</span>
        <Switch label={name ? t('team.memberCanAddWalkIns', { name }) : t('team.canAddWalkIns')} checked={checked} onChange={onChange} />
      </div>
      {checked && <p className="text-sm text-muted">{t('team.walkInsOnceJoined')}</p>}
    </div>
  )
}

/** The owner's app, open after someone he ticked at the invitation has joined: their walk-ins are turned on now. */
export function useApplyWalkInWishes() {
  const qc = useQueryClient()
  const shop = useShop()
  const wanted = shop.myRole === 'OWNER' && walkInWishes(shop.id).length > 0
  const members = useQuery({ queryKey: salonKeys.members, queryFn: dayApi.members, enabled: wanted })
  const busy = useRef(false)
  useEffect(() => {
    if (!wanted || !members.data || busy.current) return
    const joined = members.data.filter((m) => m.role !== 'OWNER' && walkInWishes(shop.id).includes(normalizePhone(m.phone ?? '') ?? ''))
    if (joined.length === 0) return
    busy.current = true
    void (async () => {
      try {
        for (const m of joined) {
          if (!m.walkInAccess) await dayApi.setWalkInAccess(m.userId, true)
          setWalkInWish(shop.id, m.phone ?? '', false)
        }
      } catch {
        // Not turned on: the wish stays, and is tried again the next time this screen opens
      } finally {
        busy.current = false
        void qc.invalidateQueries({ queryKey: salonKeys.members })
      }
    })()
  }, [wanted, members.data, shop.id, qc])
}
