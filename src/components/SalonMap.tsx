import { useGoogleMap } from '../lib/googleMap'
import { useT } from '../i18n'
import { PinMap } from './PinMap'
import { Loading } from './ui'

/** Where the salon's pin is, to look at. No map (no key, no internet, refused): that the place is set, and Try again where it can help. */
export function SalonMap({ lat, lng }: { lat: number; lng: number }) {
  const t = useT()
  const map = useGoogleMap(true)
  if (map.maps) return <PinMap maps={map.maps} lat={lat} lng={lng} />
  if (!map.failed) return <Loading label={t('register.loadingMap')} />
  return <NoMap onRetry={map.failed === 'retry' ? map.retry : null}>{t('ui.placeSet')}</NoMap>
}

/** In the map's place: never an empty box. */
export function NoMap({ id, onRetry, children }: { id?: string; onRetry: (() => void) | null; children: React.ReactNode }) {
  const t = useT()
  return (
    <div id={id} tabIndex={id ? -1 : undefined} role="status" className="outline-none rounded-xl border border-line bg-raised px-3 py-2.5 text-[0.9375rem] leading-snug">
      {onRetry && <p>{t('ui.mapFailed')}</p>}
      <p>{children}</p>
      {onRetry && (
        <button type="button" className="min-h-12 font-semibold text-link underline underline-offset-4" onClick={onRetry}>
          {t('common.retry')}
        </button>
      )}
    </div>
  )
}
