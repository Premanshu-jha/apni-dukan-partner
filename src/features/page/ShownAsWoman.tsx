import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { isApiError, messageOf } from '../../api/errors'
import { pageApi, pageKey } from '../../api/salonPage'
import { Button, ErrorState, LinkRow, Loading, Note, Page } from '../../components/ui'
import { useT } from '../../i18n'
import { cameFrom } from '../shop/Register'
import { NotSaved } from './parts'

const KEY = ['salon', 'shown-as-woman'] as const

/** The way to it from You, only while "Woman" stands under her name: a deleted message isn't the only way to take it off. */
export function ShownAsWomanRow() {
  const t = useT()
  const mine = useQuery({ queryKey: KEY, queryFn: pageApi.shownAsWoman, staleTime: 60_000, retry: false })
  if (!mine.data?.shown) return null
  return (
    <li>
      <LinkRow to="/salon/shown-as-woman" state={{ from: '/more' }}>
        {t('notifications.typeSALON_SHOWN_AS_WOMAN')}
      </LinkRow>
    </li>
  )
}

/** From "Customers see “Woman” under your name" (/salon/shown-as-woman), for anybody who works here: what is shown, and "Take it off", by herself and at once. */
export function ShownAsWomanPage() {
  const t = useT()
  const qc = useQueryClient()
  const location = useLocation()
  const mine = useQuery({ queryKey: KEY, queryFn: pageApi.shownAsWoman, staleTime: 0 })
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<{ offline: boolean; text: string } | null>(null)
  const [off, setOff] = useState(false)
  const said = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (off) said.current?.focus()
  }, [off])
  async function takeOff() {
    setBusy(true)
    setFailure(null)
    try {
      qc.setQueryData(KEY, await pageApi.notAsWoman())
      void qc.invalidateQueries({ queryKey: pageKey })
      setOff(true)
    } catch (e) {
      setFailure(isApiError(e, 'NETWORK') ? { offline: true, text: t('page.offlineSave') } : { offline: false, text: messageOf(e) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Page back={cameFrom(location, '/salon/day')} title={t('page.asWomanTitle')}>
      {!mine.data ? (
        mine.isPending ? <Loading /> : <ErrorState message={messageOf(mine.error)} onRetry={() => void mine.refetch()} />
      ) : mine.data.shown ? (
        <>
          <p className="text-lg leading-snug break-words">{t('page.asWoman', { salon: mine.data.salonName })}</p>
          <NotSaved failure={failure} />
          <Button busy={busy} onClick={() => void takeOff()}>{t('page.takeOff')}</Button>
        </>
      ) : (
        <div ref={said} tabIndex={-1} className="rounded-xl outline-none">
          <Note tone="good" icon="check">{t('page.asWomanOff')}</Note>
        </div>
      )}
    </Page>
  )
}
