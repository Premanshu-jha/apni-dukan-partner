import { useEffect, useState } from 'react'
import { useT } from '../../i18n'

/** The white margin the QR standard asks for, in modules, inside the picture. */
const QUIET = 4

/**
 * The salon's link as a QR code: crisp squares at any size, black on white with its own white margin, error correction Q (a
 * quarter of it can be dirty or in a glare and it still reads), as on the poster. Drawn on this phone: no internet needed
 * once the app is open. While its drawer downloads the white square stands; if that fails (offline), that is said.
 */
export function QrCode({ link, label, className = '' }: { link: string; label: string; className?: string }) {
  const t = useT()
  const [code, setCode] = useState<{ path: string; size: number } | 'drawing' | 'failed'>('drawing')
  useEffect(() => {
    let live = true
    import('qrcode')
      .then(({ create }) => {
        const { modules } = create(link, { errorCorrectionLevel: 'Q' })
        let path = ''
        for (let r = 0; r < modules.size; r++) for (let c = 0; c < modules.size; c++) if (modules.get(r, c)) path += `M${c + QUIET} ${r + QUIET}h1v1h-1z`
        if (live) setCode({ path, size: modules.size + 2 * QUIET })
      })
      .catch(() => live && setCode('failed'))
    return () => {
      live = false
    }
  }, [link])
  if (typeof code === 'string') {
    return (
      <span className={`flex aspect-square items-center justify-center bg-white p-3 text-center text-sm text-black/70 ${className}`} role={code === 'failed' ? 'alert' : undefined}>
        {code === 'failed' && t('share.qrFailed')}
      </span>
    )
  }
  return (
    <svg viewBox={`0 0 ${code.size} ${code.size}`} role="img" aria-label={label} shapeRendering="crispEdges" className={`bg-white ${className}`}>
      <path d={code.path} fill="#000" />
    </svg>
  )
}
