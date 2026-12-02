import { Link } from 'react-router'
import { useT } from '../../i18n'
import { helpHref } from './links'

/**
 * Under a list that stops at its newest items (the latest 300 messages, the latest 30 requests, the latest 100
 * offers): the way to an older one, a request to us with what is wanted already written in.
 */
export function NeedOlder({ note, about }: { note: string; about: string }) {
  const t = useT()
  return (
    <p className="text-center text-sm text-muted">
      {note} {t('help.needOlder')}{' '}
      <Link
        to={helpHref({ about, text: t('help.needOlderText'), write: true })}
        className="inline-flex min-h-11 items-center font-semibold text-link underline"
      >
        {t('help.writeToUs')}
      </Link>
    </p>
  )
}
