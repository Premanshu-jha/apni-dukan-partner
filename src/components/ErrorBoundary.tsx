import { Component, type ReactNode } from 'react'
import { useT } from '../i18n'
import { ContactText } from './ContactUs'
import { LineIcon } from './LineIcon'
import { Logo } from './Logo'

/**
 * Last line of defence: an error while a screen draws shows this instead of a blank page. "Start again" reloads
 * the app at the day board. If that screen is the one that breaks, our number and email stand there as text: links may not work on
 * a broken app. None of it needs the router.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <Failed />
  }
}

/** What the boundary shows (a component of its own: a class can't use the language hook). */
function Failed() {
  const t = useT()
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo name={t('register.appName')} className="h-9" />
      <span className="mt-3 text-warn">
        <LineIcon name="warn" size={48} />
      </span>
      <h1 className="font-display text-xl leading-snug font-bold">{t('ui.errorTitle')}</h1>
      <p className="text-muted">{t('ui.errorBody')}</p>
      <button type="button" className="min-h-12 rounded-xl bg-action px-5 font-semibold text-action-ink active:bg-action-deep" onClick={() => window.location.assign('/')}>
        {t('ui.errorStartAgain')}
      </button>
      <div className="mt-4 w-full">
        <ContactText />
      </div>
    </div>
  )
}
