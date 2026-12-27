import { useState } from 'react'
import { useNavigate } from 'react-router'
import { messageOf } from '../../api/errors'
import { useServices } from '../../api/salon'
import { pageApi, type PageView } from '../../api/salonPage'
import { LineIcon } from '../../components/LineIcon'
import { Button, ErrorState, Loading, Page, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { HUB, Lead, NotSaved, ServiceTiles, usePart } from './parts'
import { WithPage } from './WithPage'
import { KNOWN_MAX } from './words'

/** "Known for" (P7b): up to three of the salon's own services that are on, in the order they were tapped. */
export function KnownForPage() {
  const t = useT()
  return <WithPage title={t('page.knownFor')}>{(page) => <KnownFor page={page} />}</WithPage>
}

function KnownFor({ page: p }: { page: PageView }) {
  const t = useT()
  const navigate = useNavigate()
  const services = useServices()
  const [picked, setPicked] = useState(p.knownFor)
  const [full, setFull] = useState(false)
  const dirty = picked.join() !== p.knownFor.join()
  const part = usePart(dirty)
  const list = services.data?.filter((s) => s.active) ?? []
  // One switched off meanwhile isn't among the tiles: it can't stay picked unseen
  const here = services.data ? picked.filter((id) => list.some((s) => s.id === id)) : picked
  function tap(id: string) {
    part.clear()
    if (here.includes(id)) {
      setFull(false)
      setPicked(here.filter((x) => x !== id))
    } else if (here.length >= KNOWN_MAX) setFull(true)
    else setPicked([...here, id])
  }
  if (services.data && list.length === 0) {
    return (
      <Page back title={t('page.knownFor')} onBack={part.back}>
        <div className="flex flex-1 flex-col items-center justify-center gap-5 pb-24 text-center">
          <span aria-hidden className="row-icon flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full">
            <LineIcon name="best" size={34} />
          </span>
          <h2 className="font-display text-[1.375rem] font-bold">{t('page.servicesFirst')}</h2>
          <Button onClick={() => navigate('/setup/services', { state: { from: `${HUB}/known-for` } })}>
            <LineIcon name="plus" />
            {t('day.setupGoServices')}
          </Button>
        </div>
      </Page>
    )
  }
  return (
    <Page
      back
      title={t('page.knownFor')}
      onBack={part.back}
      footer={
        dirty && here.length > 0 ? (
          <Button className="w-full" busy={part.busy} onClick={() => void part.save((v) => pageApi.knownFor(v, here))}>
            {t('common.save')}
          </Button>
        ) : undefined
      }
    >
      <div className="flex items-baseline justify-between gap-3">
        <span role="status" className="min-w-0">
          <Lead>{t(full ? 'page.takeOneOff' : 'page.tapUpTo3')}</Lead>
        </span>
        <span className={`font-semibold whitespace-nowrap ${here.length >= KNOWN_MAX ? 'text-link' : 'text-muted'}`}>{t('barber.bestCount', { count: here.length })}</span>
      </div>
      <NotSaved failure={part.failure} />
      {services.data ? (
        <ServiceTiles list={list} picked={here} full={here.length >= KNOWN_MAX} held={part.busy} label={t('page.knownFor')} onTap={tap} />
      ) : services.isError ? (
        <ErrorState message={messageOf(services.error)} onRetry={() => void services.refetch()} />
      ) : (
        <Loading />
      )}
      {/* All taken off: there is nothing to save but that */}
      {here.length === 0 && p.knownFor.length > 0 && (
        <TextButton className="self-center" disabled={part.busy} onClick={() => void part.save((v) => pageApi.knownFor(v, []))}>
          {t('page.takeOff')}
        </TextButton>
      )}
      {part.leaveSheet}
    </Page>
  )
}
