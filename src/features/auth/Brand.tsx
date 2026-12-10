import { Logo } from '../../components/Logo'
import { useT } from '../../i18n'

/** The brand's line under the logo: the brand's own words, the same in every language */
export const TAGLINE = 'Near You. For You.'

/**
 * The sign-in screens' header (also Language-first, About and the welcome screen): the Clozest logo with the app's
 * name under it, the tagline as live text, and a line about what the app is for.
 */
export function Brand({ subtitle }: { subtitle?: string }) {
  const t = useT()
  return (
    <div className="flex flex-col items-center gap-3 pt-8 pb-4 text-center">
      <div className="flex flex-col items-center gap-2">
        <p className="h-14 min-[390px]:h-16">
          <Logo name={t('auth.brandName')} className="h-full" />
        </p>
        <p aria-hidden="true" className="font-display text-sm font-semibold tracking-[0.3em] text-muted uppercase">{t('auth.brandPartner')}</p>
        <p lang="en" className="font-display text-sm text-muted">
          {TAGLINE}
        </p>
      </div>
      {subtitle && <p className="max-w-xs text-muted">{subtitle}</p>}
    </div>
  )
}
