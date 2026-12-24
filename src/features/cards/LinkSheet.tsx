import { useEffect, useRef, useState } from 'react'
import { cardsApi, type CardLink } from '../../api/cards'
import { isApiError, messageOf } from '../../api/errors'
import { Button, Field, Sheet, Spinner } from '../../components/ui'
import { useT } from '../../i18n'
import { SITE_NAME } from './model'
import { adviceKey, VideoCard } from './parts'

const REASONS: Record<string, string> = {
  NOT_HTTPS: 'cards.linkHttps',
  SHORT_LINK: 'cards.linkShort',
  WHATSAPP: 'cards.linkWhatsApp',
  NOT_THIS_PAGE: 'cards.linkNotPage',
}

/** What a refused link is told (details.reason of CARD_LINK). */
export const linkProblemKey = (reason: unknown) => REASONS[String(reason)] ?? 'cards.linkWrong'

type Found = { for: string; link: CardLink } | { for: string; problem: string } | null

/** Add the salon's video or page: paste it, see what it is, use it. The server reads the text and never opens it. */
export function LinkSheet({ start, onUse, onClose }: { start: string; onUse: (link: CardLink) => void; onClose: () => void }) {
  const t = useT()
  const [text, setText] = useState(start)
  const [found, setFound] = useState<Found>(null)
  const input = useRef<HTMLDivElement>(null)
  const typed = text.trim()
  const now = found && found.for === typed ? found : null

  useEffect(() => {
    if (!typed) return
    let live = true
    const wait = window.setTimeout(() => {
      cardsApi
        .link(typed)
        .then((link) => live && setFound({ for: typed, link }))
        .catch((e) => {
          if (live) setFound({ for: typed, problem: isApiError(e, 'CARD_LINK') ? t(linkProblemKey(e.details.reason)) : messageOf(e) })
        })
    }, 500)
    return () => {
      live = false
      window.clearTimeout(wait)
    }
    // t changes with the language only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed])

  const focus = () => input.current?.querySelector('input')?.focus()
  async function paste() {
    try {
      const copied = (await navigator.clipboard.readText()).trim()
      if (copied) return setText(copied)
    } catch {
      // Not allowed to read the clipboard: he pastes into the box himself
    }
    focus()
  }

  const good = now && 'link' in now ? now.link : null
  const bad = now && 'problem' in now ? now.problem : undefined
  return (
    <Sheet open title={t('cards.addLink')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {!good && <p className="text-muted">{t('cards.linkIntro')}</p>}
        <div ref={input}>
          <Field
            id="card-link"
            label={t('cards.linkLabel')}
            placeholder={t('cards.linkPlaceholder')}
            value={text}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => setText(e.target.value)}
            error={bad}
          />
        </div>
        {typed && !now && <Spinner label={t('cards.checking')} />}
        {good && (
          <>
            {/* Opens the address the server read, so he can check it is the right one */}
            <a href={good.url} target="_blank" rel="noopener noreferrer" aria-label={t('cards.linkOpenCheck')} className="block rounded-2xl bg-raised p-3">
              <VideoCard link={good} />
            </a>
            <p className="rounded-xl bg-raised px-3 py-2.5 text-sm font-semibold">{t(adviceKey(good))}</p>
            <p className="text-sm">{t('cards.customersSee', { site: SITE_NAME[good.site] ?? good.site })}</p>
          </>
        )}
        {!typed ? (
          <Button onClick={() => void paste()}>{t('cards.pasteLink')}</Button>
        ) : bad ? (
          <Button
            onClick={() => {
              setText('')
              void paste()
            }}
          >
            {t('cards.pasteAnother')}
          </Button>
        ) : (
          <Button disabled={!good} onClick={() => good && onUse(good)}>
            {t('cards.useLink')}
          </Button>
        )}
        <Button variant="ghost" onClick={onClose}>
          <span className="text-link">{t('cards.close')}</span>
        </Button>
      </div>
    </Sheet>
  )
}
