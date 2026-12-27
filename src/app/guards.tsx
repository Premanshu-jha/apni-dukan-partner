import { languageChosen } from '../i18n'
import { useEffect, useLayoutEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { ErrorState, Loading } from '../components/ui'
import { messageOf } from '../api/errors'
import { type Feature, featurePlan, featureRoles, planHas, usePlanFeatures } from '../features/subscription/features'
import { isApp } from '../lib/platform'
import { useShop } from '../api/shop'
import type { ShopRole, ShopType } from '../api/types'
import { forgetReturn, nextAfterSignIn, rememberReturn } from '../features/auth/flow'
import { NumberSeen } from '../features/profile/NumberSeen'
import { holdScreen, placeAfter } from '../store/heldScreen'
import { missingSteps, signedInHereBefore, useSession } from '../store/session'

/** Screens for signed-out people only (sign-in); a signed-in person goes on to the app. */
export function SignedOutOnly() {
  const status = useSession((s) => s.status)
  const user = useSession((s) => s.user)
  if (status === 'starting') return <Loading />
  // Same target as the sign-in step's own navigate, so the two never disagree.
  if (status === 'signedIn' && user) return <Navigate to={nextAfterSignIn(user)} replace />
  return <Outlet />
}

/**
 * The sign-up steps after the phone code: signed in, profile not finished yet. One step at a time, in order: the
 * privacy policy is agreed to before anything else (a typed /welcome/email or /welcome/name goes back to it).
 */
export function FinishingProfile() {
  const status = useSession((s) => s.status)
  const user = useSession((s) => s.user)
  const { pathname } = useLocation()
  if (status === 'starting') return <Loading />
  if (status !== 'signedIn' || !user) return <Navigate to="/signin" replace />
  const missing = missingSteps(user)
  if (missing.length === 0) {
    // Back to the screen that was held, with what it was opened with
    const next = placeAfter(user)
    return <Navigate to={next.to} state={next.state} replace />
  }
  if (pathname !== `/welcome/${missing[0]}`) return <Navigate to={`/welcome/${missing[0]}`} replace />
  return <Outlet />
}

/**
 * Where a first-time visitor goes after the language: About on the website (what Clozest is, with Sign in on it); Sign
 * in in the Play Store app, which they already chose to install (helpers and barbers there never see the salon's
 * price page first).
 */
export function firstVisitNext(): '/about' | '/signin' {
  return isApp() ? '/signin' : '/about'
}

/**
 * Everything else: signed in with phone, email and name done. The backend needs the same before a shop can be
 * registered (a verified email is how a lost phone number is recovered), and every screen needs a session.
 *
 * The policy changed while somebody is on a screen: the screen isn't taken away. It is held (store/heldScreen, App.tsx), the agree
 * screen comes, and after the yes it is there as it was, with every word typed.
 */
export function SignedIn() {
  const status = useSession((s) => s.status)
  const user = useSession((s) => s.user)
  const endedHere = useSession((s) => s.endedHere)
  const location = useLocation()
  const ready = status === 'signedIn' && user !== null && missingSteps(user).length === 0
  const navigate = useNavigate()
  /** Whose screen this is, once it was drawn for them with nothing missing */
  const [drawnFor, setDrawnFor] = useState<string | null>(null)
  const userId = user?.id ?? null
  useEffect(() => {
    if (!ready) return
    forgetReturn()
    setDrawnFor(userId)
  }, [ready, userId])
  const asked = status === 'signedIn' && user !== null ? missingSteps(user) : []
  const hold = asked.length === 1 && asked[0] === 'agree' && drawnFor !== null && drawnFor === userId
  useLayoutEffect(() => {
    if (!hold || userId === null) return
    // For a reload on the agree screen, where nothing is held any more
    rememberReturn(location.pathname + location.search)
    holdScreen(location, userId)
    void navigate('/welcome/agree', { replace: true })
    // Once per visit of the address (its key): App.tsx hands the same place on as a new object each time it draws
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hold, userId, location.key])
  if (status === 'starting') return <Loading />
  if (status !== 'signedIn' || !user) {
    // A first-time visitor opening the site's address (partner.clozest.in) sees what Clozest offers salons first, with
    // Sign in on it. Anyone who has signed in on this browser before (signed out, session ended, the installed app)
    // goes straight to sign-in, as before. A path saved by an earlier visit is dropped, so sign-in from About ends at
    // the start.
    if (location.pathname === '/' && !endedHere && !signedInHereBefore()) {
      forgetReturn()
      // A new phone: the language first (LanguageFirst), then About in it (the website) or Sign in (the app)
      const next = firstVisitNext()
      if (!languageChosen()) return <Navigate to="/language" replace state={{ next }} />
      return <Navigate to={next} replace />
    }
    // Coming from a link: come back here after sign-in. Just signed out here: the next person starts at Home.
    if (!endedHere) rememberReturn(location.pathname + location.search)
    return <Navigate to="/signin" replace />
  }
  const missing = missingSteps(user)
  if (missing.length && !hold) {
    rememberReturn(location.pathname + location.search)
    return <Navigate to={`/welcome/${missing[0]}`} replace />
  }
  return (
    <>
      <Outlet />
      <NumberSeen />
    </>
  )
}

/**
 * Screens that need the salon to be past registration: the owner once it is submitted, everyone else once it is
 * approved (helpers and barbers have nothing to do before the field team's visit). Others go back to the start.
 */
export function PastRegistration() {
  const shop = useShop()
  // A kirana's helpers bill from the day it is submitted, as the owner does (the counter works before approval)
  const ok = shop.myRole === 'OWNER' || (shop.type === 'KIRANA' && shop.status === 'PENDING_VISIT')
    ? shop.status !== 'DRAFT'
    : shop.status === 'APPROVED' || shop.status === 'SUSPENDED'
  if (!ok) return <Navigate to="/" replace />
  return <Outlet />
}

/** Registration screens: the owner of a draft only. */
export function DraftOwner() {
  const shop = useShop()
  if (shop.myRole !== 'OWNER' || shop.status !== 'DRAFT') return <Navigate to="/" replace />
  return <Outlet />
}

/** Screens only some roles use (setup for the owner and helpers, the team for the owner). */
export function RoleOnly({ roles }: { roles: ShopRole[] }) {
  const shop = useShop()
  // Today says why they landed there, and who can open it (never a silent jump)
  if (!roles.includes(shop.myRole)) return <Navigate to="/" replace state={{ refused: refusedFor(roles) }} />
  return <Outlet />
}

/**
 * Screens of a Grow or Pro feature (features.ts): opened only on a plan, and by a role, that has it. Anyone else goes
 * home (a message or an old link to a screen the salon's plan no longer has); while the plan is read, the screen
 * waits; a failed read says so with Try again (never a silent jump).
 */
export function PlanOnly({ feature }: { feature: Feature }) {
  const f = usePlanFeatures()
  if (f.pending) return <Loading />
  if (f.error) return <ErrorState message={messageOf(f.error)} onRetry={f.retry} />
  // Today says why (Ananya's review): the plan the screen comes with, with See plans; or, on a plan that has it, who may
  // open it (as RoleOnly)
  if (!f.sees(feature)) {
    const state = planHas(f.plan, feature) ? { refused: refusedFor(featureRoles(feature)) } : { refusedPlan: featurePlan(feature) }
    return <Navigate to="/" replace state={state} />
  }
  return <Outlet />
}

/** Who may open a screen, as Today says it: the owner only, or the owner and helpers. */
export type Refused = 'owner' | 'ownerHelper'
export function refusedFor(roles: ShopRole[]): Refused {
  return roles.includes('HELPER') ? 'ownerHelper' : 'owner'
}

/**
 * Screens for one kind of shop: a kirana's people never open a salon screen (its calls would only answer 409
 * NOT_A_SALON) and a salon's never a kirana one. Anyone else goes home, which knows where they belong.
 */
export function KindOnly({ kind }: { kind: ShopType }) {
  const shop = useShop()
  const location = useLocation()
  // A fix the field team asked a kirana for points to /setup (the salon's tab; a message marks it ?fix=1): its shop
  // card and papers are on More
  if (shop.type !== kind && shop.type === 'KIRANA' && location.pathname === '/setup' && new URLSearchParams(location.search).has('fix')) {
    return <Navigate to="/more" replace />
  }
  if (shop.type !== kind) return <Navigate to="/" replace />
  return <Outlet />
}
