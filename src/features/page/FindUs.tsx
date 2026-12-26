import { useState } from 'react'
import { pageApi, type PageView } from '../../api/salonPage'
import { useShop } from '../../api/shop'
import { lineProblem } from '../../api/whatsapp'
import { LineIcon } from '../../components/LineIcon'
import { Button, Page, TextButton } from '../../components/ui'
import { useT } from '../../i18n'
import { BigBox, Lead, letters, NotSaved, usePart } from './parts'
import { WithPage } from './WithPage'
import { loadTyped, useKeepTyped } from '../../lib/drafts'
import { LANDMARK_MAX, textRefused } from './words'

/** "How to find us" (P7e): what is near the door, and right under the box how a customer reads it. */
export function FindUsPage() {
  const t = useT()
  return <WithPage title={t('page.findUs')}>{(page) => <FindUs page={page} />}</WithPage>
}

function FindUs({ page: p }: { page: PageView }) {
  const t = useT()
  const shop = useShop()
  const [text, setText] = useState(() => loadTyped<string>('landmark', shop.id, p.landmark) ?? p.landmark ?? '')
  const typed = text.trim()
  const dirty = typed !== (p.landmark ?? '')
  const part = usePart(dirty, useKeepTyped('landmark', shop.id, dirty ? text : null, p.landmark))
  const soon = lineProblem(text)
  const problem = soon === 'phone' ? t('page.noPhone') : soon === 'link' ? t('page.noLink') : textRefused(part.error)
  return (
    <Page
      back
      title={t('page.findUs')}
      onBack={part.back}
      footer={
        dirty && typed ? (
          <Button className="w-full" busy={part.busy} missing={problem || letters(typed) < 2 ? 'landmark' : null} onClick={() => void part.save((v) => pageApi.landmark(v, typed))}>
            {t('common.save')}
          </Button>
        ) : undefined
      }
    >
      <Lead>{t('page.nearDoor')}</Lead>
      <NotSaved failure={textRefused(part.error) ? null : part.failure} />
      <BigBox
        id="landmark"
        label={t('page.nearDoor')}
        value={text}
        max={LANDMARK_MAX}
        error={problem}
        onChange={(v) => {
          setText(v)
          part.clear()
        }}
      />
      {!typed && (
        <p className="leading-snug">
          <span className="block text-sm text-muted">{t('page.example')}</span>
          {t('page.nearExample')}
        </p>
      )}
      {typed && !problem && (
        <section className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-link">{t('page.withAddress')}</p>
          <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-4">
            <p className="break-words text-muted">
              {shop.addressLine}, {shop.area}
            </p>
            <p className="flex items-start gap-2.5 text-lg leading-snug font-semibold">
              <span className="shrink-0 text-link">
                <LineIcon name="pin" />
              </span>
              <span className="min-w-0 break-words">{typed}</span>
            </p>
          </div>
        </section>
      )}
      {p.landmark && (!dirty || !typed) && (
        <TextButton className="self-center" disabled={part.busy} onClick={() => void part.save((v) => pageApi.landmark(v, null))}>
          {t('page.takeOff')}
        </TextButton>
      )}
      {part.leaveSheet}
    </Page>
  )
}
