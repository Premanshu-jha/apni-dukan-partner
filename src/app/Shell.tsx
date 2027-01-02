import { NavLink, Outlet, useLocation, type NavigationType } from 'react-router'
import { useShop } from '../api/shop'
import { useDashboardOn } from '../api/salon'
import { AppHeader } from '../components/AppHeader'
import { LineIcon, type LineIconName } from '../components/LineIcon'
import { TabMarker } from '../components/motion/TabMarker'
import { MARKER } from '../components/movements'
import { InTabShell } from '../components/ui'
import type { ShopType } from '../api/types'
import { useEffect, useLayoutEffect, useState } from 'react'
import { LANGUAGES, languageChosen, setLanguage, t, useLanguage, useT } from '../i18n'
import { LanguagePicker } from '../i18n/LanguagePicker'
import { announceLanguageChosen } from '../i18n/LanguageToast'
import { kiranaOn } from '../lib/config'
import { can } from '../lib/roles'
import { useLanguageOffer } from '../features/guide/languageOffer'
import { useNoteScreen } from '../features/help/lastScreen'
import { markSeen, wasSeen } from '../features/guide/storage'
import { useSession } from '../store/session'

/**
 * The bottom bar's tabs for a role: barbers have no Salon tab (setup is for the owner and helpers). A kirana's owner
 * and helpers (kirana switch on only; off, there are no kirana tabs): the counter, its bills, products and khata book.
 * `dashboard`: the salon owner's Dashboard, second (only while the backend has it on: useDashboardOn).
 */
export function tabsFor(role: Parameters<typeof can>[0], kind: ShopType = 'SALON', dashboard = false): { to: string; label: string; icon: LineIconName }[] {
  if (kind === 'KIRANA' && kiranaOn()) {
    return [
      { to: '/kirana/counter', label: t('app.tabCounter'), icon: 'counter' },
      { to: '/kirana/bills', label: t('app.tabBills'), icon: 'bills' },
      { to: '/kirana/products', label: t('app.tabProducts'), icon: 'products' },
      { to: '/kirana/khata', label: t('app.tabKhata'), icon: 'khata' },
      { to: '/more', label: t('app.tabMore'), icon: 'you' },
    ]
  }
  return [
    { to: '/salon/day', label: t('app.tabToday'), icon: 'today' },
    ...(dashboard && role === 'OWNER' ? [{ to: '/salon/dashboard', label: t('dash.tab'), icon: 'chart' as const }] : []),
    { to: '/salon/bookings', label: t('app.tabBookings'), icon: 'bookings' },
    ...(can(role).seeSetup ? [{ to: '/setup', label: t('app.tabSalon'), icon: 'salon' as const }] : []),
    { to: '/more', label: t('app.tabMore'), icon: 'you' },
  ]
}

/**
 * The signed-in app: the top bar, the screen, and the bottom bar (the active tab underlined). Wide screens get more room for the board.
 * `how` the person came here is App's to say: below its `<Routes location>` react-router calls everything POP.
 */
export function Shell({ how = 'POP' }: { how?: `${NavigationType}` }) {
  // Drawn again when the language changes, so tabsFor's words are in it
  const t = useT()
  const shop = useShop()
  const { pathname } = useLocation()
  const dashboard = useDashboardOn(shop.type === 'SALON' && shop.myRole === 'OWNER')
  const tabs = tabsFor(shop.myRole, shop.type, dashboard)
  // A salon's: one line for the whole bar, sliding to the open tab. A kirana's tabs have each their own, as before
  const salon = shop.type === 'SALON'
  const open = tabs.find((tab) => pathname === tab.to || pathname.startsWith(`${tab.to}/`))?.to ?? null
  // A salon's: another tab opens at its top, from the bar or from a link, though its grey shapes are as tall as the screen before. The
  // phone's Back keeps its place, and the tab that is open already has no new address. The screen's own scrolling comes after this
  useLayoutEffect(() => {
    if (salon && how !== 'POP') window.scrollTo(0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only another screen counts, not how its address changes after that
  }, [pathname])
  useNoteScreen()
  return (
    <div data-screen className="mx-auto flex min-h-dvh max-w-lg flex-col md:max-w-3xl">
      <AppHeader />
      {/* Not on Today: its blue card says it */}
      {pathname !== '/salon/day' && <ApprovalBar />}
      <LanguageOffer />
      <div className="flex flex-1 flex-col">
        <InTabShell value={true}>
          <Outlet />
        </InTabShell>
      </div>
      {/*
        With the Dashboard's tab (five tabs): columns as wide as their words (auto), 4 px apart and 4 px from the edges,
        so a long word (Tamil's ப்ரொஃபைல் at 130% text on a 360 px phone) takes the room the short ones leave and wraps
        rather than runs into its neighbour. Without it (the switch off): the bar exactly as before.
      */}
      <nav
        aria-label={t('app.navMain')}
        className={`sticky bottom-0 z-20 grid bg-surface pb-[env(safe-area-inset-bottom)] shadow-bar-up${dashboard ? ' gap-x-1 px-1' : ''}`}
        style={{ gridTemplateColumns: `repeat(${tabs.length}, ${dashboard ? 'auto' : 'minmax(0, 1fr)'})` }}
      >
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `flex min-h-14 min-w-12 flex-col items-center justify-center gap-0.5 text-xs ${isActive ? 'font-semibold text-link' : 'text-muted'}`
            }
          >
            {({ isActive }) => (
              <>
                <LineIcon name={tab.icon} />
                <span className={`flex flex-col items-center gap-0.5${dashboard ? ' text-center leading-tight [overflow-wrap:anywhere]' : ''}`}>
                  {tab.label}
                  {salon ? (
                    <span aria-hidden data-mark={tab.to} className="h-[3px] w-full" />
                  ) : (
                    <span aria-hidden className={`h-[3px] w-full rounded-full ${isActive ? 'bg-link' : 'bg-transparent'}`} />
                  )}
                </span>
              </>
            )}
          </NavLink>
        ))}
        {/* The Dashboard's tab comes late: it measures again by itself, and stands there without sliding */}
        {salon && <TabMarker at={open} {...MARKER} className="rounded-full" />}
      </nav>
    </div>
  )
}

/**
 * A salon sent but not yet approved: one quiet line at the top of every tab and every salon screen past registration,
 * so the walk-in button and the setup screens never look like a live salon's. Not on a salon's Today, where the blue card
 * says it (day/Today.tsx); a kirana's says what waits. Gone the moment it is approved. Helpers and barbers of such a
 * salon don't reach these screens (Home's "Waiting for approval").
 */
export function ApprovalBar() {
  const t = useT()
  const shop = useShop()
  if (shop.status !== 'PENDING_VISIT') return null
  return (
    <section aria-label={t('app.approvalWaiting')} className="flex min-h-12 flex-wrap items-center justify-center gap-x-2 border-b border-warn/60 bg-warn/15 px-4 py-1 text-center text-[0.9375rem] font-semibold text-warn">
      <LineIcon name="clock" size={20} />
      <p>{t('app.approvalWaiting')}</p>
      {shop.type === 'KIRANA' && <p className="w-full text-sm font-normal text-ink">{t('app.approvalBodyKirana', { name: shop.name })}</p>}
    </section>
  )
}

/**
 * Sign-in and full-screen steps: no bottom bar. `approvalBar` for the salon's own screens past registration (walk-in,
 * time off, services, hours…), so they too say a salon not approved yet is waiting.
 */
export function Bare({ approvalBar = false }: { approvalBar?: boolean }) {
  useNoteScreen()
  return (
    <div data-screen className="mx-auto flex min-h-dvh max-w-lg flex-col">
      {approvalBar && <ApprovalBar />}
      <Outlet />
    </div>
  )
}

/**
 * Someone signed in before languages came (or who never chose one): offered once, at the top of the tabs, until they
 * pick a language, keep the one showing (English, or the phone's own language) or leave the app; never again after
 * that first time (it is under More → Language and the top bar's globe).
 */
function LanguageOffer() {
  const t = useT()
  const shown = useLanguage()
  const userId = useSession((s) => s.user?.id ?? null)
  // Once: shown the first time, and never again on this phone for this account (More → Language has it after)
  const [open, setOpen] = useState(() => !languageChosen() && !(userId && wasSeen(userId, 'languageOffer')))
  useEffect(() => {
    if (open && userId) markSeen(userId, 'languageOffer')
  }, [open, userId])
  // Told to Today before anything is drawn (its tips and setup card wait while this is open: one card at a time)
  useLayoutEffect(() => {
    useLanguageOffer.setState({ open })
    return () => useLanguageOffer.setState({ open: false })
  }, [open])
  if (!open) return null
  // The phone's own language showing (not chosen yet): keeping it is one tap too
  const name = LANGUAGES.find((l) => l.code === shown)?.name ?? ''
  const keep = shown === 'en' ? t('language.keepEnglish') : t('language.keepShown', { name })
  return (
    <div role="region" aria-label={t('language.offerTitle')} className="m-3 rounded-2xl border border-line bg-raised p-3">
      <p className="mb-2 font-medium">{t('language.offerTitle')}</p>
      <LanguagePicker onChosen={() => setOpen(false)} />
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{t('language.hint')}</p>
        <button
          type="button"
          className="min-h-12 shrink-0 px-2 text-sm text-link underline"
          onClick={() => {
            void setLanguage(shown).then((ok) => ok && announceLanguageChosen())
            setOpen(false)
          }}
        >
          {keep}
        </button>
      </div>
    </div>
  )
}
