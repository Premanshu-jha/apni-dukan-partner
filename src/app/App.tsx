import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { OutOfSight } from '../components/sheetState'
import { CardPage, DonePage } from '../features/cards/CardPage'
import { CardsPage } from '../features/cards/CardsPage'
import { ChoosePage } from '../features/cards/ChoosePage'
import { LookPage } from '../features/cards/LookPage'
import { Link, type Location, Navigate, type NavigationType, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { CodeStep } from '../features/auth/CodeStep'
import { AgreeStep } from '../features/auth/AgreeStep'
import { EmailStep } from '../features/auth/EmailStep'
import { NameStep } from '../features/auth/NameStep'
import { PhoneStep } from '../features/auth/PhoneStep'
import { RecoverStep } from '../features/auth/RecoverStep'
import { Bookings } from '../features/day/Bookings'
import { Closures } from '../features/day/Closures'
import { TimeOff } from '../features/day/TimeOff'
import { CancelFailed } from '../features/day/CancelFailed'
import { Today } from '../features/day/Today'
import { WalkIn } from '../features/day/WalkIn'
import { Inbox } from '../features/notifications/Inbox'
import { About } from '../features/legal/About'
import { Contact } from '../features/legal/Contact'
import { Delivery } from '../features/legal/Delivery'
import { Privacy } from '../features/legal/Privacy'
import { Refunds } from '../features/legal/Refunds'
import { Terms } from '../features/legal/Terms'
import { ChangeEmail } from '../features/profile/ChangeEmail'
import { ChangePhone } from '../features/profile/ChangePhone'
import { DeleteAccount } from '../features/profile/DeleteAccount'
import { Profile } from '../features/profile/Profile'
import { Rules } from '../features/setup/Rules'
import { Services } from '../features/setup/Services'
import { SetupHub } from '../features/setup/SetupHub'
import { StaffList } from '../features/setup/Staff'
import { StaffDetail } from '../features/setup/StaffDetail'
import { Home } from '../features/shop/Home'
import { RegisterDetails, RegisterHours, RegisterLayout, RegisterPhotos, RegisterReview } from '../features/shop/Register'
import { SalonDocumentPage } from '../features/shop/SalonDocument'
import { RegistrationPage } from '../features/shop/RegistrationPage'
import { SalonKindPage } from '../features/shop/SalonKind'
import { OwnLinePage } from '../features/setup/OwnLine'
import { AsCustomerPage } from '../features/page/AsCustomer'
import { FindUsPage } from '../features/page/FindUs'
import { GoodToKnowPage } from '../features/page/GoodToKnow'
import { KnownForPage } from '../features/page/KnownFor'
import { PageHub } from '../features/page/PageHub'
import { StandForPage } from '../features/page/StandFor'
import { ShownAsWomanPage } from '../features/page/ShownAsWoman'
import { WorkPage } from '../features/page/Work'
import { NumberPage } from '../features/number/NumberPage'
import { CompleteSalonPage } from '../features/shop/SalonComplete'
import { AddressRequestPage } from '../features/shop/AddressRequest'
import { EditGate } from '../features/shop/EditGate'
import { SalonInfo } from '../features/setup/SalonInfo'
import { RegisterServices } from '../features/shop/RegisterServices'
import { RegisterReady } from '../features/shop/RegisterReady'
import { SalonHoursPage } from '../features/setup/SalonHours'
import { Ratings } from '../features/ratings/Ratings'
import { Customers } from '../features/customers/Customers'
import { Dashboard } from '../features/dashboard/Dashboard'
import { FreeTimes } from '../features/dashboard/FreeTimes'
import { NewCustomers } from '../features/dashboard/NewCustomers'
import { CustomerDetail } from '../features/customers/CustomerDetail'
import { NewOffer } from '../features/offers/NewOffer'
import { Offers } from '../features/offers/Offers'
import { ShopGate } from '../features/shop/ShopGate'
import { CloseShop } from '../features/shop/CloseShop'
import { HandOver } from '../features/shop/HandOver'
import { HandoverPage } from '../features/shop/HandoverOffers'
import { InvitesPage } from '../features/shop/InviteOffers'
import { Start } from '../features/shop/Start'
import { Team } from '../features/team/Team'
import { SubscriptionPage } from '../features/subscription/SubscriptionPage'
import { ChangePlanPage } from '../features/subscription/ChangePlanPage'
import { NeedHelp } from '../features/help/NeedHelp'
import { GooglePage } from '../features/share/GooglePage'
import { SharePage } from '../features/share/SharePage'
import { ChatScreen } from '../features/chat/ChatScreen'
import { helpHref } from '../features/help/links'
import { EmptyState, Page } from '../components/ui'
import { useT } from '../i18n'
import { LanguageFirst, LanguageFirstGate } from '../i18n/LanguageFirst'
import { kiranaOn } from '../lib/config'
import { noteScreen } from '../lib/nav'
import { letGo, useHeldScreen } from '../store/heldScreen'
import { missingSteps, useSession } from '../store/session'
import { FinishingProfile, KindOnly, PastRegistration, PlanOnly, RoleOnly, SignedIn, SignedOutOnly } from './guards'
import { AskLeave } from '../features/roster/AskLeave'
import { BarbersWeek } from '../features/roster/BarbersWeek'
import { Loyalty } from '../features/loyalty/Loyalty'
import { kiranaKindRoute, kiranaRegisterRoutes, kiranaScreenRoutes, kiranaTabRoutes } from './kiranaRoutes'
import { Bare, Shell } from './Shell'

/** A link to a screen that isn't here: home, or tell us which link it was (its address already in the message). */
function NotFound() {
  const t = useT()
  const location = useLocation()
  const path = location.pathname + location.search
  return (
    <Page back="/">
      <EmptyState
        title={t('app.notFoundTitle')}
        action={
          <div className="flex flex-col items-center gap-3">
            <Link to="/" className="inline-flex min-h-12 items-center text-link underline">
              {/* Off: the salon app's words ("Go to today"); on, "/" may be the counter */}
              {t(kiranaOn() ? 'app.notFoundStartLink' : 'app.notFoundLink')}
            </Link>
            <Link
              to={helpHref({ write: true, about: t('help.topicNotFound'), text: t('help.notFoundText', { path }) })}
              className="inline-flex min-h-12 items-center text-sm text-link underline"
            >
              {t('help.notFoundLink')}
            </Link>
          </div>
        }
      />
    </Page>
  )
}

/* The salon cards' test page, only in development and test builds (cards/TestPage.tsx) */
const CardsTest = import.meta.env.DEV || import.meta.env.MODE === 'e2e' ? lazy(() => import('../cards/TestPage')) : null

/**
 * The screens. While the privacy policy is asked in the middle of one (guards.tsx, SignedIn), that screen stays drawn out of sight, at
 * its own address, and the agree screen and the policy are drawn beside it: after the yes it is there as it was left.
 */
export function App() {
  const live = useLocation()
  const how = useNavigationType()
  const { pathname, key } = live
  // Before any effect of the screen itself asks what is behind it
  useLayoutEffect(() => noteScreen(pathname), [pathname, key])
  const held = useHeldScreen()
  const ready = useSession((s) => s.status === 'signedIn' && s.user !== null && missingSteps(s.user).length === 0)
  const behind = held !== null && pathname !== held.location.pathname && (!ready || pathname.startsWith('/welcome'))
  useLayoutEffect(() => {
    if (behind) window.scrollTo(0, 0)
  }, [behind])
  useLayoutEffect(() => {
    if (!held || behind || !ready) return
    if (pathname === held.location.pathname) {
      window.scrollTo(0, held.scrollY)
      if (held.focus?.isConnected) held.focus.focus({ preventScroll: true })
    }
    letGo()
  }, [held, behind, ready, pathname])
  // A sheet of the screen out of sight listens on the document: Escape isn't for it now
  useEffect(() => {
    if (!behind) return
    const notForIt = (e: KeyboardEvent) => e.key === 'Escape' && e.stopPropagation()
    window.addEventListener('keydown', notForIt, true)
    return () => window.removeEventListener('keydown', notForIt, true)
  }, [behind])
  return (
    <>
      <div className={behind ? 'hidden' : 'contents'} inert={behind} data-held={behind || undefined}>
        {/* Its open sheet is drawn outside it (components/ui.tsx Scrim) and goes out of sight, and inert, with it */}
        <OutOfSight.Provider value={behind}>
          <Screens location={behind ? held.location : live} how={how} />
        </OutOfSight.Provider>
      </div>
      {behind ? <Screens location={live} how={how} /> : <CancelFailed />}
    </>
  )
}

function Screens({ location, how }: { location: Location; how: NavigationType }) {
  return (
    <Routes location={location}>
      {CardsTest && <Route path="/cards-test" element={<Suspense><CardsTest /></Suspense>} />}
      <Route element={<Bare />}>
        <Route element={<SignedOutOnly />}>
          {/* The first screen on a phone where no language was chosen yet: the language, then sign-in in it */}
          <Route
            path="/signin"
            element={
              <LanguageFirstGate>
                <PhoneStep />
              </LanguageFirstGate>
            }
          />
          <Route path="/signin/code" element={<CodeStep />} />
          <Route
            path="/signin/recover"
            element={
              <LanguageFirstGate>
                <RecoverStep />
              </LanguageFirstGate>
            }
          />
        </Route>
        <Route element={<FinishingProfile />}>
          <Route path="/welcome/agree" element={<AgreeStep />} />
          <Route path="/welcome/email" element={<EmailStep />} />
          <Route path="/welcome/name" element={<NameStep />} />
        </Route>
        {/* Choose the language: first on a new phone, and from "Change" on the sign-in screen */}
        <Route path="/language" element={<LanguageFirst />} />
        {/* Public pages: open to everyone, signed in or not (Razorpay's website check, and anyone opening a link) */}
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/refunds" element={<Refunds />} />
        <Route path="/delivery" element={<Delivery />} />
        {/* Help: for everyone, signed in or not (the answers and Contact; the chat needs sign-in, see NeedHelp) */}
        <Route path="/help" element={<NeedHelp />} />
      </Route>

      <Route element={<SignedIn />}>
        <Route element={<Bare />}>
          <Route path="/start" element={<Start />} />
          {/* With or without a shop: hand-over requests to this person (the message points here), deleting the account */}
          <Route path="/handover" element={<HandoverPage />} />
          <Route path="/invites" element={<InvitesPage />} />
          <Route path="/profile/delete" element={<DeleteAccount />} />
          {/* The chat with Clozest support: one conversation with every request since the start, so the old list and
              its pages (still the address in support's notifications) open it */}
          <Route path="/help/chat" element={<ChatScreen />} />
          <Route path="/help/requests" element={<Navigate to="/help/chat" replace />} />
          <Route path="/help/requests/:id" element={<Navigate to="/help/chat" replace />} />
          <Route element={<RegisterLayout needShop={false} />}>
            {/* "What do you run?" (kirana switch on only; off, every shop registered is a salon) */}
            {kiranaKindRoute()}
            {/* "Before you start": be at the shop, what to keep ready (worded for the kind picked) */}
            <Route path="/register/ready" element={<RegisterReady />} />
            <Route path="/register" element={<RegisterDetails />} />
          </Route>
          <Route element={<RegisterLayout needShop />}>
            <Route path="/register/photos" element={<RegisterPhotos />} />
            <Route element={<KindOnly kind="SALON" />}>
              <Route path="/register/salon" element={<SalonKindPage />} />
              <Route path="/register/services" element={<RegisterServices />} />
              <Route path="/register/hours" element={<RegisterHours />} />
            </Route>
            {kiranaRegisterRoutes()}
            <Route path="/register/review" element={<RegisterReview />} />
          </Route>
        </Route>

        <Route element={<ShopGate />}>
          <Route element={<Bare />}>
            <Route index element={<Home />} />
            {/* Shop news in the inbox points here */}
            <Route path="/shops/me" element={<Navigate to="/" replace />} />
            {/* The owner, at any status (a draft too): closing or handing over */}
            <Route element={<RoleOnly roles={['OWNER']} />}>
              {/* A verified shop closes or is handed over only after the phone code, as its details are changed */}
              <Route path="/shop/close" element={<EditGate ending><CloseShop /></EditGate>} />
              <Route path="/shop/handover" element={<EditGate ending><HandOver /></EditGate>} />
              {/* Also from a draft that was verified before (sent back): its address is the field team's too */}
              <Route path="/setup/address" element={<EditGate><AddressRequestPage /></EditGate>} />
            </Route>
          </Route>
          <Route element={<PastRegistration />}>
            <Route element={<Shell how={how} />}>
              <Route path="/more" element={<Profile />} />
              <Route element={<KindOnly kind="SALON" />}>
                <Route path="/salon/day" element={<Today />} />
                <Route path="/salon/bookings" element={<Bookings />} />
                <Route element={<RoleOnly roles={['OWNER', 'HELPER']} />}>
                  <Route path="/setup" element={<SetupHub />} />
                </Route>
                {/* The owner's graphs (a tab only while the backend has the Dashboard on) */}
                <Route element={<RoleOnly roles={['OWNER']} />}>
                  <Route path="/salon/dashboard" element={<Dashboard />} />
                </Route>
              </Route>
              {/* A kirana's owner and helpers: the counter and its book (kirana switch on only) */}
              {kiranaTabRoutes()}
            </Route>
            <Route element={<Bare approvalBar />}>
              {/* A kirana's pages (kirana switch on only) */}
              {kiranaScreenRoutes()}
              <Route path="/notifications" element={<Inbox />} />
              <Route path="/profile/email" element={<ChangeEmail />} />
              <Route path="/profile/phone" element={<ChangePhone />} />
              <Route element={<RoleOnly roles={['OWNER']} />}>
                {/* What the owner gave at registration, editable any time (once verified: after a phone code) */}
                <Route path="/setup/details" element={<EditGate><RegisterDetails edit /></EditGate>} />
                <Route path="/setup/photos" element={<EditGate><RegisterPhotos edit /></EditGate>} />
                {/* The kind, staff number and brand: no code needed (api.md 5), a salon's only */}
                <Route element={<KindOnly kind="SALON" />}>
                  <Route path="/setup/kind" element={<SalonKindPage edit />} />
                  <Route path="/setup/complete" element={<CompleteSalonPage />} />
                  {/* "Your salon's page" and the number customers can call: from sign-up on, no code needed */}
                  <Route path="/setup/number" element={<NumberPage />} />
                  <Route path="/setup/page" element={<PageHub />} />
                  <Route path="/setup/page/stand-for" element={<StandForPage />} />
                  <Route path="/setup/page/known-for" element={<KnownForPage />} />
                  <Route path="/setup/page/good-to-know" element={<GoodToKnowPage />} />
                  <Route path="/setup/page/work" element={<WorkPage />} />
                  <Route path="/setup/page/find-us" element={<FindUsPage />} />
                  {/* The business registration: no code needed */}
                  <Route path="/setup/registration" element={<RegistrationPage />} />
                </Route>
              </Route>
            </Route>
            {/* The salon's page as a customer sees it: a frame of its own, nothing of ours above it */}
            <Route element={<Bare />}>
              <Route element={<RoleOnly roles={['OWNER']} />}>
                <Route element={<KindOnly kind="SALON" />}>
                  <Route path="/setup/page/as-customer" element={<AsCustomerPage />} />
                </Route>
              </Route>
            </Route>
            <Route element={<Bare approvalBar />}>
              <Route element={<KindOnly kind="SALON" />}>
              <Route path="/salon/walk-in" element={<WalkIn />} />
              <Route path="/salon/time-off" element={<TimeOff />} />
              {/* Anyone in the salon: hours, services, offers (a barber's only view of them) */}
              <Route path="/salon/info" element={<SalonInfo />} />
              {/* Anyone in the salon, about themselves */}
              <Route path="/salon/shown-as-woman" element={<ShownAsWomanPage />} />
              {/* Anyone in the salon sees the subscription; only the owner pays */}
              <Route path="/subscription" element={<SubscriptionPage />} />
              <Route path="/subscription/plan" element={<ChangePlanPage />} />
              {/* Anyone in the salon: its link and counter poster for customers (a barber shares with his regulars too) */}
              <Route path="/salon/share" element={<SharePage />} />
              <Route path="/salon/google" element={<GooglePage />} />
              {/* Grow: a barber asks for leave (L02, L03), from Today's "Ask for leave" */}
              <Route element={<PlanOnly feature="ASK_LEAVE" />}>
                <Route path="/salon/leave" element={<AskLeave />} />
              </Route>
              <Route element={<RoleOnly roles={['OWNER', 'HELPER']} />}>
                <Route path="/setup/services" element={<Services />} />
                <Route path="/setup/staff" element={<StaffList />} />
                <Route path="/setup/staff/:id" element={<StaffDetail />} />
                <Route path="/setup/rules" element={<Rules />} />
                <Route path="/setup/hours" element={<SalonHoursPage />} />
                <Route path="/salon/ratings" element={<Ratings />} />
                <Route path="/salon/customers" element={<Customers />} />
                <Route path="/salon/customers/:id" element={<CustomerDetail />} />
                <Route path="/salon/offers" element={<Offers />} />
                {/* Grow: who works which day, and leave requests to answer (R01–R06) */}
                <Route element={<PlanOnly feature="BARBERS_WEEK" />}>
                  <Route path="/salon/week" element={<BarbersWeek />} />
                </Route>
                {/* Pro: the loyalty rule and the rewards given (Y01–Y06) */}
                <Route element={<PlanOnly feature="LOYALTY" />}>
                  <Route path="/salon/loyalty" element={<Loyalty />} />
                </Route>
                {/* Grow: the owner's own line in the in-app come-back reminders and birthday wishes */}
                {/* On Start it opens only to take off a line set in the trial (the page sends everyone else home) */}
                <Route path="/salon/own-line" element={<OwnLinePage />} />
              </Route>
              <Route element={<RoleOnly roles={['OWNER']} />}>
                {/* What the owner gave at registration, editable any time (once verified: after a phone code) */}
                <Route path="/setup/document" element={<EditGate><SalonDocumentPage /></EditGate>} />
                <Route path="/team" element={<Team />} />
                <Route path="/salon/closures" element={<Closures />} />
                <Route path="/salon/offers/new" element={<NewOffer />} />
                <Route path="/salon/new-customers" element={<NewCustomers />} />
                <Route path="/salon/free-times" element={<FreeTimes />} />
                {/* "My own card": the salon's cards with its reminders and birthday wishes */}
                <Route path="/salon/cards" element={<CardsPage />} />
                <Route path="/salon/cards/:kind" element={<CardPage />} />
                <Route path="/salon/cards/:kind/choose" element={<ChoosePage />} />
                <Route path="/salon/cards/:kind/done" element={<DonePage />} />
                <Route path="/salon/cards/:kind/look" element={<LookPage />} />
              </Route>
              </Route>
            </Route>
          </Route>
        </Route>
      </Route>

      <Route element={<Bare />}>
        <Route
          path="*"
          element={<NotFound />}
        />
      </Route>
    </Routes>
  )
}
