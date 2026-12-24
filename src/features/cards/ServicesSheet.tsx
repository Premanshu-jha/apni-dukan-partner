import { useState } from 'react'
import type { CardService } from '../../api/cards'
import { Button, Sheet } from '../../components/ui'
import { useT } from '../../i18n'
import { rupees } from '../../lib/money'
import { serviceName } from '../../lib/serviceName'

/** "Which three services?" for "Our prices": his services at today's prices, three ticks at most. */
export function ServicesSheet({ all, start, onUse, onClose }: { all: readonly CardService[]; start: string[]; onUse: (ids: string[]) => void; onClose: () => void }) {
  const t = useT()
  const [ids, setIds] = useState(start)
  const full = ids.length >= 3
  return (
    <Sheet open title={t('cards.whichServices')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <ul className="flex flex-col">
          {all.map((s) => {
            const on = ids.includes(s.id)
            return (
              <li key={s.id} className="border-b border-line last:border-0">
                <label className="flex min-h-14 items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-6 w-6 shrink-0 accent-brand"
                    checked={on}
                    disabled={!on && full}
                    // Shown in the order of his Services page, however they were ticked
                    onChange={() => setIds(all.map((x) => x.id).filter((id) => (id === s.id ? !on : ids.includes(id))))}
                  />
                  <span className="min-w-0 flex-1 break-words">{serviceName(s.name)}</span>
                  <span className="shrink-0 text-muted">{rupees(s.pricePaise, s.priceIsFrom)}</span>
                </label>
              </li>
            )
          })}
        </ul>
        {full && all.length > 3 && <p role="status" className="text-sm text-muted">{t('cards.tickOneOff')}</p>}
        <Button disabled={ids.length === 0} onClick={() => onUse(ids)}>
          {t('cards.useThese')}
        </Button>
      </div>
    </Sheet>
  )
}
