import { useRef, useState } from 'react'
import { CameraTroubleSheet, LiveCamera, type CameraTrouble } from '../../components/LiveCamera'
import { STEP_BACK } from '../../components/movements'
import { Banner, Button, Sheet, Spinner } from '../../components/ui'
import { useT } from '../../i18n'
import { shrinkPhoto } from '../../lib/image'
import { isApp } from '../../lib/platform'
import bad from './examples/bad.webp'
import good from './examples/good.webp'
import { CameraIcon } from './icons'
import { asDataUrl } from './ownDraft'
import { LineIcon } from '../../components/LineIcon'

/** What the backend takes; anything else the phone can't redraw as a JPEG is refused here. */
const USABLE = ['image/jpeg', 'image/png']

const EXAMPLES = [
  { key: 'cards.ownGood', src: good, mark: 'bg-good', sign: 'check' as const },
  { key: 'cards.ownBad', src: bad, mark: 'bg-bad', sign: 'x' as const },
]

/** "My own photo": what makes a good one, the rules about faces, then the camera or a photo he has. */
export function OwnPhotoSheet({ open, onClose, onPhoto }: { open: boolean; onClose: () => void; onPhoto: (dataUrl: string) => void }) {
  const t = useT()
  const gallery = useRef<HTMLInputElement>(null)
  const [camera, setCamera] = useState(false)
  const [trouble, setTrouble] = useState<CameraTrouble | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function use(file: Blob) {
    setError(null)
    setBusy(true)
    try {
      const small = await shrinkPhoto(file as File)
      if (small === file && !USABLE.includes(file.type)) return setError(t('ui.photoFormat'))
      onPhoto(await asDataUrl(small))
    } catch {
      setError(t('ui.photoFormat'))
    } finally {
      setBusy(false)
    }
  }

  const tile = 'flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-raised p-3 text-center font-semibold text-link'
  // Refused in the app: the way to turn it on, or a photo he already has
  const blocked = trouble === 'denied' && isApp()
  return (
    <>
      <input
        ref={gallery}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label={t('cards.pickPhoto')}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void use(file)
        }}
      />
      <Sheet stepBack={STEP_BACK} open={open && !camera && !trouble} title={t('cards.ownTitle')} onClose={onClose}>
        <div className="flex flex-col gap-3">
          <p>{t('cards.ownTip')}</p>
          <div className="grid grid-cols-2 gap-3">
            {EXAMPLES.map((x) => (
              <figure key={x.key} className="relative">
                <img src={x.src} alt="" className="h-28 w-full rounded-xl object-cover" />
                <span aria-hidden className={`absolute top-2 left-2 flex h-7 w-7 items-center justify-center rounded-full font-bold text-bg ${x.mark}`}>
                  <LineIcon name={x.sign} size={18} />
                </span>
                <figcaption className="mt-1 text-sm text-muted">{t(x.key)}</figcaption>
              </figure>
            ))}
          </div>
          <p>{t('cards.ownRules')}</p>
          {error && <Banner tone="bad">{error}</Banner>}
          {busy ? (
            <div className="flex justify-center py-6">
              <Spinner label={t('cards.gettingPhoto')} />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={tile} onClick={() => setCamera(true)}>
                <CameraIcon />
                {t('cards.takePhoto')}
              </button>
              <button type="button" className={tile} onClick={() => gallery.current?.click()}>
                <span aria-hidden className="text-2xl leading-none">▣</span>
                {t('cards.pickPhoto')}
              </button>
            </div>
          )}
          <Button variant="ghost" onClick={onClose}>
            <span className="text-link">{t('cards.close')}</span>
          </Button>
        </div>
      </Sheet>
      {camera && (
        <LiveCamera
          title={t('cards.ownTitle')}
          line={t('cards.ownGood')}
          facing="environment"
          darkText={{ title: t('sign.badDark'), fix: t('sign.darkFix') }}
          onKeep={(taken) => {
            setCamera(false)
            URL.revokeObjectURL(taken.url)
            void use(taken.blob)
          }}
          onClose={(why) => {
            setCamera(false)
            if (why) setTrouble(why)
          }}
        />
      )}
      <Sheet stepBack={STEP_BACK} open={blocked} title={t('cards.camTitle')} onClose={() => setTrouble(null)}>
        <div className="flex flex-col gap-3">
          <p>{t('cards.camBody')}</p>
          <Button
            onClick={() => {
              setTrouble(null)
              gallery.current?.click()
            }}
          >
            {t('cards.pickOwned')}
          </Button>
          <Button variant="ghost" onClick={() => setTrouble(null)}>
            <span className="text-link">{t('cards.close')}</span>
          </Button>
        </div>
      </Sheet>
      <CameraTroubleSheet trouble={blocked ? null : trouble} onRetry={() => setCamera(true)} onClose={() => setTrouble(null)} />
    </>
  )
}
