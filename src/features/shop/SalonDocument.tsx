import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { explain, isApiError, serverText } from '../../api/errors'
import { shopApi, shopKeys, useShop } from '../../api/shop'
import type { Shop } from '../../api/types'
import { Banner, Button, Card, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { useLocation } from 'react-router'
import { cameFrom } from './Register'

/** The backend's own words: no salon is asked for a trade licence any more (409 LICENCE_NOT_NEEDED). */
export const LICENCE_NOT_NEEDED = "You don't need a trade licence on Clozest any more. Nothing to add here."

/**
 * The Salon tab → Trade licence (the owner), only while a salon still has one stored from before: nothing is added,
 * read or shown any more (api.md 5), and the owner can remove it. Our team deletes stored ones once the new policy text
 * is approved.
 */
export function SalonDocumentPage() {
  const t = useT()
  const qc = useQueryClient()
  const shop = useShop()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)

  // Saves and the removal go one after the other, each with the version the last one left
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  function withLatest(run: (latest: Shop) => Promise<Shop>) {
    const next = queue.current
      .catch(() => undefined)
      .then(async () => {
        const latest = qc.getQueryData<Shop>(shopKeys.mine) ?? shop
        try {
          qc.setQueryData(shopKeys.mine, await run(latest))
        } catch (e) {
          if (isApiError(e, 'SHOP_CHANGED')) await qc.invalidateQueries({ queryKey: shopKeys.mine })
          throw e
        }
      })
    queue.current = next
    return next
  }

  async function remove() {
    setBusy(true)
    setError(null)
    try {
      await withLatest((latest) => shopApi.removeRegistrationDoc(latest.version))
      setAsking(false)
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
    }
  }

  const has = Boolean(shop.registrationDocFileId)
  return (
    <Page
      back={cameFrom(location, '/setup')}
      title={t('shop.licencePageTitle')}
    >
      <p className="text-sm text-muted">{serverText(LICENCE_NOT_NEEDED)}</p>
      {has && (
        <Card className="flex flex-col gap-2">
          {asking ? (
            <>
              <Button variant="danger" busy={busy} onClick={remove}>
                {t('shop.licenceRemoveIt')}
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => setAsking(false)}>
                {t('shop.licenceKeepIt')}
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setAsking(true)}>
              {t('shop.licenceRemove')}
            </Button>
          )}
        </Card>
      )}
      {error && <Banner tone="bad">{error}</Banner>}
    </Page>
  )
}
