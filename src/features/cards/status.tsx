import { useEffect, useState } from 'react'
import { Button } from '../../components/ui'
import { useLanguage, useT } from '../../i18n'
import type { CardInput } from '../../cards'
import { useShop } from '../../api/shop'
import { sharePngInApp } from '../../lib/appShare'
import { isApp } from '../../lib/platform'
import { salonLink } from '../share/link'
import { shareWords } from '../share/words'
import { WhatsAppIcon } from './icons'

const FILE = 'clozest-status.png'

/**
 * "Put it on your WhatsApp Status": the card as a 9:16 picture through the phone's own share sheet, with the salon's
 * link in the text. The picture is drawn as soon as the button is on the screen, because a browser only opens the
 * share sheet straight after a tap. Where files can't be shared, the picture is saved and he adds it himself.
 */
export function StatusButton({ card, label, variant = 'primary', className = '', onShared }: { card: CardInput; label: string; variant?: 'primary' | 'secondary'; className?: string; onShared?: () => void }) {
  const t = useT()
  const shop = useShop()
  const lang = useLanguage()
  const [picture, setPicture] = useState<Blob | 'failed' | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const key = JSON.stringify([card.design, card.line, card.text, card.salon, card.area, lang, attempt])

  useEffect(() => {
    let live = true
    setPicture(null)
    import('../../cards/picture')
      .then((m) => m.cardPicture(card, 'status'))
      .then((blob) => live && setPicture(blob))
      .catch(() => live && setPicture('failed'))
    return () => {
      live = false
    }
    // The card object is new on every drawing; what it says is in the key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  async function share() {
    setNote(null)
    if (picture === 'failed') {
      setNote(t('cards.pictureFailed'))
      return setAttempt((n) => n + 1)
    }
    if (!picture) return
    const title = t('share.shareTitle', { salon: shop.name })
    const text = shareWords().message(shop.name, salonLink(shop))
    if (isApp()) {
      if ((await sharePngInApp(picture, FILE, title, text)) === 'failed') return setNote(t('cards.pictureFailed'))
      return onShared?.()
    }
    const files = [new File([picture], FILE, { type: 'image/png' })]
    if (typeof navigator.share === 'function' && navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files, title, text })
        onShared?.()
      } catch {
        // Closed without sending: nothing to say
      }
      return
    }
    const url = URL.createObjectURL(picture)
    const a = document.createElement('a')
    a.href = url
    a.download = FILE
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setNote(t('cards.pictureSaved'))
    onShared?.()
  }

  return (
    <>
      <Button variant={variant} className={className} busy={picture === null} onClick={() => void share()}>
        <WhatsAppIcon />
        {label}
      </Button>
      {note && (
        <p role="status" className="w-full text-sm text-warn">
          {note}
        </p>
      )}
    </>
  )
}
