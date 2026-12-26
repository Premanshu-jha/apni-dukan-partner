import { useQuery, useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { useLeaveGuard } from '../../lib/leaveGuard'
import { fieldError, isApiError, messageOf } from '../../api/errors'
import { fileApi, ShopContext, shopApi, shopKeys, useMyPhotos, useMyShop, usePhotoLink, useShop } from '../../api/shop'
import type { AddressIn, AddressRequest, GeocodePrecision, Shop, ShopDetailsIn, ShopPhoto, ShopType } from '../../api/types'
import { LocationGuide } from '../../components/LocationGuide'
import { SalonMap } from '../../components/SalonMap'
import { PhotoPicker } from '../../components/PhotoPicker'
import { readyForVisit } from '../../lib/salonVideo'
import { clock12, dayLabel } from '../../lib/ist'
import { weekLines } from '../../lib/salonHours'
import { addOwnerAsBarber, dayApi, ownProfile, salonKeys, useSalonHours, useServices, useStaff } from '../../api/salon'
import { ClosedDaysEditor } from '../day/Closures'
import { SalonHoursEditor } from '../setup/SalonHours'
import { licenceState } from './RegistrationDoc'
import { PHOTO_GENERAL_CODES } from './photoReasons'
import { RecheckWaiting } from './RecheckWaiting'
import { SalonVideo } from './SalonVideo'
import { INSIDE_MIN } from './insidePhotos'
import { SalonRegisterPhotos } from './SalonPhotos'
import { CATEGORY_WORD, kindDone, STAFF_TEXT } from './SalonKind'
import { photoOutbox, usePhotoJobs } from './photoOutbox'
import { photoReasonText } from './photoReasons'
import { shopAsk, TeamReasons, type FixShop, type TeamAsk } from './TeamReasons'
import { Banner, Button, Card, ErrorBanner, ErrorState, Field, LanguageInHeader, Loading, Page } from '../../components/ui'
import {
  insideIndia,
  locateOnce,
  metresBetween,
  permissionState,
  ROUGH_METRES,
  round6,
  type Fix,
  type LocateError,
} from '../../lib/locate'
import { t, useT } from '../../i18n'
import { backTo } from '../../lib/nav'
import { forgetRegisterDraft, forgetRegisterKind, forgetRegisterReady, loadRegisterDraft, loadRegisterKind, loadRegisterReady, saveRegisterDraft } from '../../lib/registerDraft'
import { useGoogleMap } from '../../lib/googleMap'
import { PinMap } from '../../components/PinMap'
import { NoMap } from '../../components/SalonMap'
import { useSession } from '../../store/session'
import { useFocusNext } from '../../lib/focus'
import {
  ADDRESS_FIELDS,
  addressSearchOff,
  canSearchAddress,
  filledText,
  fillEmpty,
  markAddressSearchOff,
  precisionHint,
  searchFailure,
  zoomFor,
} from './addressPin'
import { signOutHere } from '../profile/signOut'
import { CUSTOMER_APP_ON_PLAY, kiranaOn, shopTypeOn } from '../../lib/config'
import { withKiranaTexts } from '../../i18n/kirana'
import { usePriceGroup } from '../../api/priceGroup'
import { LineIcon } from '../../components/LineIcon'
import { usePublicNumber } from '../../api/publicNumber'
import { NumberPart, useNumberChoice } from '../number/NumberPart'
import { numberText } from '../number/words'
import { GroupCard, GroupPending } from '../setup/PriceGroup'

/** A kirana's last step: its own download (kirana switch on only; off, no kirana reaches registration). */
const KiranaReview = lazy(() => withKiranaTexts(import('./KiranaRegister')).then((m) => ({ default: m.KiranaReview })))
/** A kirana's "Like this / Not like this" before each photo and the video (its own download; never for a salon). */
const KiranaGuide = lazy(() =>
  withKiranaTexts(import('../kirana/Guides'))
    .then((m): { default: (p: { kind: 'face' | 'shopFront' | 'video' }) => ReactNode } => ({ default: m.PhotoGuide }))
    // Only a guide: a download that fails on a weak network leaves it out, never the photos step (EF#15)
    .catch(() => ({ default: () => null })),
)


/**
 * Registration screens. Step 1 works with no shop yet (it creates one); steps 2 and 3 need the owner's draft.
 * Anyone else (a shop already submitted, a helper) goes back to the start.
 */
export function RegisterLayout({ needShop }: { needShop: boolean }) {
  const t = useT()
  const shop = useMyShop()
  if (shop.isPending) return <Loading />
  if (shop.isError && shop.data === undefined) {
    return (
      <Page back="/" title={t(kiranaOn() ? 'register.registerTitleShop' : 'register.registerTitle')}>
        <ErrorState message={messageOf(shop.error)} onRetry={() => shop.refetch()} />
      </Page>
    )
  }
  const mine = shop.data ?? null
  // A kind this build doesn't serve (a kirana, switch off): home, whose gate says so
  if (mine && (mine.myRole !== 'OWNER' || mine.status !== 'DRAFT' || !shopTypeOn(mine.type))) return <Navigate to="/" replace />
  if (needShop && !mine) return <Navigate to="/register" replace />
  // Help is at the top right of every step (Page's, which asks first while an upload is under way), with the
  // language beside it: More, and its language card, open only after submitting
  return (
    <ShopContext.Provider value={mine}>
      <LanguageInHeader.Provider value>
        <Outlet />
      </LanguageInHeader.Provider>
    </ShopContext.Provider>
  )
}

/** Each step's screen, in order: a salon's, and a kirana's (no services or hours; its UPI ID instead). */
export const STEP_PATHS = ['/register', '/register/photos', '/register/services', '/register/hours', '/register/review'] as const
export const KIRANA_STEP_PATHS = ['/register', '/register/photos', '/register/licences', '/register/upi', '/register/review'] as const

/**
 * The kind picked on "What do you run?" on this phone (null: not yet). The type picker's gate: with the kirana switch
 * off nobody is asked, and every shop registered is a salon.
 */
export function pickedKind(userId: string | undefined): ShopType | null {
  return kiranaOn() ? loadRegisterKind(userId) : 'SALON'
}

/** The kind being registered: the saved draft's, else what was picked on "What do you run?" (null: not yet). */
export function useRegisterKind(): ShopType | null {
  const shop = useContext(ShopContext)
  const userId = useSession((s) => s.user?.id)
  return shop?.type ?? pickedKind(userId)
}

/** "shop" for a kirana, "salon" for a salon: the word the registration screens use. */
export function nounFor(kind: ShopType | null): 'shop' | 'salon' {
  return kind === 'KIRANA' ? 'shop' : 'salon'
}

/**
 * The step pills. Once the salon is saved (step 1 done), each pill is a link: the owner jumps straight to the step
 * he wants to fix instead of tapping Back or Continue through the others (the review step still checks everything).
 */
export function Steps({
  at,
  linked = at > 1,
  leaveWarning = null,
}: {
  at: 1 | 2 | 3 | 4 | 5
  linked?: boolean
  /** Asked before a pill leaves the page (unsaved typing, an upload under way). */
  leaveWarning?: string | null
}) {
  const t = useT()
  const kirana = useRegisterKind() === 'KIRANA'
  const names = kirana
    ? ['stepDetails', 'stepPhotos', 'stepLicences', 'stepUpi', 'stepSubmit']
    : ['stepDetails', 'stepPhotos', 'stepServices', 'stepHours', 'stepSubmit']
  const paths: readonly string[] = kirana ? KIRANA_STEP_PATHS : STEP_PATHS
  return (
    <>
    <KindLine leaveWarning={leaveWarning} />
    <ol className="flex gap-1.5" aria-label={t('register.stepsLabel')}>
      {names.map((n, i) => {
        // min-w-0 and a second line if ever needed: five pills fit a 360px phone in every language; each as wide as its word asks, and with large text they stop growing where a word would break
        const look = `block w-full min-w-0 rounded-full px-0.5 py-1 text-center text-[min(0.75rem,3.4vw)] leading-tight font-semibold [overflow-wrap:anywhere] ${i + 1 <= at ? 'bg-brand text-brand-ink' : 'bg-raised text-muted'} ${i + 1 === at ? 'ring-2 ring-link ring-offset-2 ring-offset-bg' : ''}`
        const text = (
          <>
            <span className="sr-only">{i + 1}. </span>
            {t(`register.${n}`)}
          </>
        )
        return (
          <li key={n} className="flex min-w-[48px] flex-auto" aria-current={i + 1 === at ? 'step' : undefined}>
            {linked && i + 1 !== at ? (
              <Link
                to={paths[i]}
                // The pill is small; what can be tapped is as tall as a finger
                className="-my-3 flex min-h-12 min-w-0 flex-1 items-center underline-offset-2 hover:underline"
                onClick={(e) => {
                  if (leaveWarning && !window.confirm(leaveWarning)) e.preventDefault()
                }}
              >
                <span className={look}>{text}</span>
              </Link>
            ) : (
              <span className="flex min-w-0 flex-1 items-center">
                <span className={look}>{text}</span>
              </span>
            )}
          </li>
        )
      })}
    </ol>
    </>
  )
}

/**
 * "Registering a Salon · Change" on every registration step: picked the wrong kind by mistake, the owner goes back to
 * "What do you run?" and changes it, any time before Submit (the backend's PUT /shops/me/type).
 */
export function KindLine({ leaveWarning = null }: { leaveWarning?: string | null }) {
  const t = useT()
  const kind = useRegisterKind()
  const shop = useContext(ShopContext)
  // Kirana switch off: there is no other kind to pick, so no line
  if (!kind || !kiranaOn()) return null
  // Approved once (then suspended and sent back): its kind was verified, it can't change any more
  const canChange = !shop?.addressLocked
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
      <span>
        {t('register.kindLineBefore')}{' '}
        <span className="font-semibold text-ink">{t(kind === 'KIRANA' ? 'register.kindLineKirana' : 'register.kindLineSalon')}</span>
      </span>
      {canChange && (
      <Link
        to="/register/kind"
        className="text-link underline"
        aria-label={t('register.kindLineChangeLabel')}
        onClick={(e) => {
          if (leaveWarning && !window.confirm(leaveWarning)) e.preventDefault()
        }}
      >
        {t('register.kindLineChange')}
      </Link>
      )}
    </p>
  )
}

type Form = Omit<ShopDetailsIn, 'latitude' | 'longitude' | 'gstin' | 'category' | 'staffCount' | 'level' | 'brandName' | 'branchName'>

/**
 * A GPS location farther than this from the address found is worth a question: an exact address is on the building,
 * a street can be a few hundred metres off, an area only says the neighbourhood.
 */
export const FAR_FROM_ADDRESS_METRES: Record<GeocodePrecision, number> = { EXACT: 300, STREET: 700, AREA: 2000 }

/** "450 m" or "1.2 km": the same in every language (the digits and units read on any phone). */
export function distanceText(metres: number): string {
  const tens = Math.round(metres / 10) * 10
  return tens < 1000 ? `${tens} m` : `${(metres / 1000).toFixed(1)} km`
}

/**
 * Whether the phone's location is too far from the address found to be inside the shop: farther than the search's
 * precision allows plus the phone's own uncertainty (a rough indoor fix isn't taken for being elsewhere).
 */
export function farFromAddressFound(metres: number, precision: GeocodePrecision, gpsAccuracy: number): boolean {
  return metres > FAR_FROM_ADDRESS_METRES[precision] + Math.max(0, gpsAccuracy)
}

const empty: Form = { name: '', ownerName: '', addressLine: '', area: '', city: '', pincode: '' }

/** The address fields of a request, as the form holds them. */
function addressOf(a: AddressIn): Pick<Form, 'addressLine' | 'area' | 'city' | 'pincode'> {
  return { addressLine: a.addressLine, area: a.area, city: a.city, pincode: a.pincode }
}

function formOf(shop: Shop): Form {
  return {
    name: shop.name,
    ownerName: shop.ownerName,
    addressLine: shop.addressLine,
    area: shop.area,
    city: shop.city,
    pincode: shop.pincode,
  }
}

interface Pin {
  lat: number
  lng: number
  /** Where GPS put it, to tell how far it was dragged. */
  gps: Fix | null
  /** Where Google's search put it, not moved since: not to be kept (Google's terms), and rarely the door. His own location or his own hand: false */
  googles: boolean
  /** He said it is his door (or it is the one saved before) */
  door: boolean
  /** The map's zoom when it was placed. */
  zoom: number
  /** Counts placements, so the map re-centres even on the same point. */
  placement: number
}

/** The same limits as the backend's CreateShop, so most mistakes show before sending. */
export function checkDetails(f: Form, noun: 'shop' | 'salon' = 'salon'): Partial<Record<keyof Form, string>> {
  const e: Partial<Record<keyof Form, string>> = {}
  const len = (v: string, min: number, max: number) => v.trim().length >= min && v.trim().length <= max
  if (!len(f.name, 2, 100)) e.name = t(noun === 'shop' ? 'register.needShopNameKirana' : 'register.needSalonName')
  if (!len(f.ownerName, 2, 100)) e.ownerName = t('register.needOwnerName')
  if (!len(f.addressLine, 5, 200)) e.addressLine = t('register.needAddressLine')
  if (!len(f.area, 2, 100)) e.area = t('register.needArea')
  if (!len(f.city, 2, 60)) e.city = t('register.needCity')
  if (!/^[1-9]\d{5}$/.test(f.pincode.trim())) e.pincode = t('register.needPincode')
  return e
}

/** Step 1: the salon's details and its location pin. */
/**
 * Step 1: the salon's details and its pin. With `edit`, the same form after registration (the Salon tab → Salon
 * details, the owner only): it stays on the page with "Saved.", and on a live salon a changed address or pin is saved
 * only after the owner confirms it goes back to the field team.
 */
export function RegisterDetails({
  edit = false,
  request = null,
}: {
  edit?: boolean
  /**
   * Asking the field team for a new address (a verified salon, AddressRequestPage): only the address and pin, starting
   * from the request still waiting (else the salon's own); Send goes to them instead of saving.
   */
  request?: { start: AddressIn | null; waiting: boolean; onSent: (r: AddressRequest) => void; top: ReactNode } | null
}) {
  const t = useT()
  const UNSAVED = t('register.unsaved')
  const qc = useQueryClient()
  const navigate = useNavigate()
  // Opened from the review's "Edit details" (or a step pill there): saving goes back to it, not on to Photos
  const location = useLocation()
  const fromReview = !edit && new URLSearchParams(location.search).get('from') === 'review'
  const shop = useContext(ShopContext)
  const userId = useSession((s) => s.user?.id)
  /**
   * Verified by the field team: the address and pin are theirs to change now (the backend refuses ADDRESS_LOCKED); the
   * owner asks them (request mode, where they can be typed and moved again).
   */
  const locked = Boolean(shop?.addressLocked) && !request
  // What was picked on "What do you run?", read once: forgetting it after the first save mustn't send this screen back
  const [picked] = useState(() => pickedKind(userId))
  // "Before you start" answered on this phone ("I'm at my shop"): read once, as the kind is
  const [ready] = useState(() => loadRegisterReady(userId))
  const kind = shop?.type ?? picked
  const kirana = kind === 'KIRANA'
  const noun = nounFor(kind)
  /** A kirana's GSTIN (optional; kept for its bills and online orders later); a salon has none. */
  const [gstin, setGstin] = useState(() => shop?.gstin ?? loadRegisterDraft<{ gstin: string }>(userId)?.gstin ?? '')
  const [gstinBase, setGstinBase] = useState(() => shop?.gstin ?? '')
  const start = request?.start ?? null
  // Which number customers can call: asked here while signing up (later it has a screen of its own). The salon must be saved before a
  // code can be sent, so "Save and continue" does both, and the code is then asked for on this very screen
  const asksNumber = !kirana && !request && !edit
  const publicNumber = usePublicNumber(asksNumber && shop !== null)
  const [numberDraft] = useState(() => (shop ? null : loadRegisterDraft<{ numberPick: 'same' | 'other' | null; numberTyped: string }>(userId)))
  const number = useNumberChoice(publicNumber.data ?? null, numberDraft && { pick: numberDraft.numberPick ?? null, typed: numberDraft.numberTyped ?? '' })
  const [numberAsked, setNumberAsked] = useState(false)
  const signIn = useSession((x) => x.user?.phone ?? '')
  // An older backend has no such question
  const showNumber = asksNumber && (shop === null || publicNumber.data !== null)
  const [form, setForm] = useState<Form>(() =>
    shop ? { ...formOf(shop), ...(start ? addressOf(start) : {}) } : { ...empty, ...loadRegisterDraft<Form>(userId) },
  )
  const [pin, setPin] = useState<Pin | null>(() =>
    start
      ? { lat: start.latitude, lng: start.longitude, gps: null, googles: false, door: true, zoom: 18, placement: 0 }
      : shop
        ? { lat: shop.latitude, lng: shop.longitude, gps: null, googles: false, door: true, zoom: 18, placement: 0 }
        : null,
  )
  /**
   * The details as last loaded or saved, to tell unsaved changes: the form as the backend stored it (capitals,
   * squeezed spaces), so a save never leaves a false "not saved", and a change made on another phone meanwhile isn't
   * taken for one made here.
   */
  const [baseline, setBaseline] = useState<{ form: Form; lat: number; lng: number } | null>(() =>
    shop
      ? start
        ? { form: { ...formOf(shop), ...addressOf(start) }, lat: start.latitude, lng: start.longitude }
        : { form: formOf(shop), lat: shop.latitude, lng: shop.longitude }
      : null,
  )
  // Loaded once there is a pin to show. Without a key, or when it doesn't load, he stands at his door instead
  const map = useGoogleMap(pin !== null && !locked)
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState<LocateError | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searchHidden, setSearchHidden] = useState(addressSearchOff)
  /** How exact the pin from the address is; null once GPS, a drag or a later edit took over. */
  const [found, setFound] = useState<GeocodePrecision | null>(null)
  /** The address was edited after it placed the pin. */
  const [addressChanged, setAddressChanged] = useState(false)
  /** "Find my salon on the map" tapped before the address was filled in. */
  const [needFields, setNeedFields] = useState(false)
  /** After the search was turned off, focus goes to "Use my location". */
  const [focusGps, setFocusGps] = useState(false)
  /**
   * The last thing the owner did to the pin (a button tapped or the pin dragged). An answer to an older tap (a slow
   * GPS fix, a slow search) is dropped, so the last one wins and a drag is never undone.
   */
  const latest = useRef(0)
  /** The form as last drawn, to tell whether the address from the GPS point filled anything. */
  const formNow = useRef(form)
  useEffect(() => {
    formNow.current = form
  }, [form])
  /** The address fields were filled from the GPS point. */
  const [filled, setFilled] = useState(false)
  /** Editing: saved just now; and the owner was asked to confirm a re-check (address or pin of a live salon). */
  const [saved, setSaved] = useState(false)
  const [confirmRecheck, setConfirmRecheck] = useState(false)
  /**
   * The pin was taken again from GPS while the address fields were already filled (so nothing was filled from it):
   * the owner is asked to check the address still matches the new pin. Cleared when he edits an address field.
   */
  const [checkAddress, setCheckAddress] = useState(false)
  /**
   * Where "Find my salon on the map" put the typed address, and how exactly Google found it: a GPS location taken
   * afterwards farther from it than that precision allows ({@link FAR_FROM_ADDRESS_METRES}) asks whether the owner is
   * really at the shop.
   */
  const [addressPoint, setAddressPoint] = useState<{ lat: number; lng: number; precision: GeocodePrecision } | null>(null)
  /** "Yes, I'm inside": the owner answered the far-from-address question (or placed the pin by hand) for this fix. */
  const [farAnswered, setFarAnswered] = useState(false)
  const focusNext = useFocusNext()

  // Nothing is on the backend before the first save: keep the typing on this phone meanwhile.
  useEffect(() => {
    if (!shop && userId) saveRegisterDraft(userId, { ...form, gstin, ...(asksNumber ? { numberPick: number.pick, numberTyped: number.typed } : {}) })
  }, [form, gstin, shop, userId, asksNumber, number.pick, number.typed])

  useEffect(() => {
    void permissionState().then((s) => setBlocked(s === 'denied'))
  }, [locError])

  // Asking for a new address checks only the address (the other fields aren't on screen to fix)
  const problems = request
    ? Object.fromEntries(Object.entries(checkDetails(form, noun)).filter(([k]) => (ADDRESS_FIELDS as readonly string[]).includes(k)))
    : checkDetails(form, noun)
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setForm((f) => ({ ...f, [k]: value }))
    setSaved(false)
    setConfirmRecheck(false)
    if ((ADDRESS_FIELDS as readonly string[]).includes(k)) {
      setCheckAddress(false)
      // The address found was for the address as it was: no distance to it is worth a question any more
      setAddressPoint(null)
      setNeedFields(false)
      setSearchError(null)
      if (found) {
        // The pin came from the address as it was; the owner keeps it but should search again or drag it
        setFound(null)
        setAddressChanged(true)
      }
    }
  }

  useEffect(() => {
    if (!focusGps) return
    // "Use my location", or the card's heading when the guide to turn location on shows instead
    ;(document.getElementById('use-my-location') ?? document.getElementById('salon-location'))?.focus()
    setFocusGps(false)
  }, [focusGps])

  function place(lat: number, lng: number, gps: Fix | null, zoom: number) {
    setPin((p) => ({ lat, lng, gps, googles: gps === null, door: false, zoom, placement: (p?.placement ?? 0) + 1 }))
  }

  /** The owner dragged the pin (or tapped the map): it stays there, whatever answer comes in later. */
  function moveByHand(lat: number, lng: number) {
    latest.current++
    setPin((p) => (p ? { ...p, lat, lng, googles: false, door: false } : p))
    setFound(null)
    setAddressChanged(false)
    setFarAnswered(true)
  }
  const show = (k: keyof Form) => (touched ? problems[k] : undefined) ?? fieldError(error, k)

  async function locate() {
    const tap = ++latest.current
    setLocating(true)
    setLocError(null)
    try {
      const fix = await locateOnce()
      if (tap !== latest.current) return
      place(fix.lat, fix.lng, fix, 18)
      setFarAnswered(false)
      setFound(null)
      setSearchError(null)
      setAddressChanged(false)
      setFilled(false)
      // Only worth asking (it uses the same Google budget) while an address field is still empty
      if (ADDRESS_FIELDS.some((k) => !formNow.current[k].trim())) void fillFromPoint(fix, tap)
      else setCheckAddress(true)
    } catch (e) {
      if (tap === latest.current) setLocError(e as LocateError)
    } finally {
      setLocating(false)
    }
  }

  /**
   * The address at the GPS point fills the empty address fields. Quiet when it fails: the pin is what matters, and
   * the owner can still type. Fields the owner filled meanwhile are kept, and the answer is dropped if the owner took
   * the location again, searched the address or moved the pin since (`tap`, as for the pin).
   */
  async function fillFromPoint(fix: Fix, tap: number) {
    if (addressSearchOff()) return
    try {
      const at = await shopApi.reverseGeocode(round6(fix.lat), round6(fix.lng))
      if (tap !== latest.current) return
      if (fillEmpty(formNow.current, at) === formNow.current) return
      setForm((f) => fillEmpty(f, at))
      setFilled(true)
    } catch (e) {
      if (isApiError(e, 'GEOCODING_OFF')) {
        markAddressSearchOff()
        setSearchHidden(true)
      }
    }
  }

  /** "Find my salon on the map": the typed address becomes the pin, to be dragged onto the door. */
  async function searchAddress() {
    if (!canSearchAddress(form)) {
      setNeedFields(true)
      return
    }
    const tap = ++latest.current
    setSearching(true)
    setSearchError(null)
    setNeedFields(false)
    setFilled(false)
    const sent = {
      addressLine: form.addressLine.trim(),
      area: form.area.trim(),
      city: form.city.trim(),
      pincode: form.pincode.trim(),
    }
    try {
      const at = await shopApi.geocode(sent)
      if (tap !== latest.current) return
      place(at.latitude, at.longitude, null, zoomFor(at.precision))
      // Edited while the search ran: the pin is for the address as it was
      const edited = ADDRESS_FIELDS.some((k) => formNow.current[k].trim() !== sent[k])
      setAddressPoint(edited ? null : { lat: at.latitude, lng: at.longitude, precision: at.precision })
      setFound(edited ? null : at.precision)
      setAddressChanged(edited)
      setLocError(null)
    } catch (e) {
      if (tap !== latest.current) return
      const failure = searchFailure(e)
      setAddressPoint(null)
      // The old "on your door" hint no longer fits; the pin itself stays for the owner to drag
      setFound(null)
      setAddressChanged(false)
      if (failure.hide) {
        setSearchHidden(true)
        setFocusGps(true)
      } else setSearchError(failure.text)
    } finally {
      setSearching(false)
    }
  }

  async function save() {
    setTouched(true)
    setError(null)
    const noNumber = showNumber && number.pick === null
    setNumberAsked(noNumber)
    if (noNumber) document.getElementById('public-number-choice')?.scrollIntoView?.({ block: 'center' })
    if (noNumber || Object.keys(problems).length || !pin || !insideIndia(pin.lat, pin.lng)) return
    const details: ShopDetailsIn = {
      name: form.name.trim(),
      ownerName: form.ownerName.trim(),
      addressLine: form.addressLine.trim(),
      area: form.area.trim(),
      city: form.city.trim(),
      pincode: form.pincode.trim(),
      latitude: round6(pin.lat),
      longitude: round6(pin.lng),
    }
    // A kirana's GSTIN: sent when typed (registering) or changed ("" removes it); the backend checks it
    if (kirana && !request) {
      const typed = gstin.replace(/\s+/g, '').toUpperCase()
      if (shop ? typed !== (shop.gstin ?? '') : typed) details.gstin = typed
    }
    // A kirana's trade licence that passed was matched against the name, owner and address: changing one checks it again
    // (ShopService.update). Say so first and save only on the second tap. A salon's details check nothing again.
    const licensed = shop !== null && shop.type === 'KIRANA' && licenceState(shop) === 'LICENSED'
    const matchedChanged = licensed && (details.name !== shop.name || details.ownerName !== shop.ownerName
      || (!locked && (details.addressLine !== shop.addressLine || details.area !== shop.area || details.pincode !== shop.pincode)))
    if (edit && matchedChanged && !confirmRecheck) {
      setConfirmRecheck(true)
      return
    }
    // Locked: the address fields are read-only, so only the other details are sent (the backend would refuse a move)
    if (locked && shop) {
      details.addressLine = shop.addressLine
      details.area = shop.area
      details.city = shop.city
      details.pincode = shop.pincode
      details.latitude = shop.latitude
      details.longitude = shop.longitude
    }
    setBusy(true)
    setSaved(false)
    if (request && shop) {
      try {
        const sent = await shopApi.requestAddress(shop.version, {
          addressLine: details.addressLine,
          area: details.area,
          city: details.city,
          pincode: details.pincode,
          latitude: details.latitude,
          longitude: details.longitude,
        })
        setCheckAddress(false)
        setBaseline({ form: { ...form, ...addressOf(sent) }, lat: sent.latitude, lng: sent.longitude })
        setForm((f) => ({ ...f, ...addressOf(sent) }))
        // The salon has a new version (the field team's decision must see this request)
        await qc.invalidateQueries({ queryKey: shopKeys.mine })
        request.onSent(sent)
        setSaved(true)
      } catch (e) {
        // Changed meanwhile, or the answer was lost on the way (it may have gone through): read both again, so the
        // page shows what waits now and the next Send has the salon's version
        if (isApiError(e, 'SHOP_CHANGED') || isApiError(e, 'NETWORK') || (isApiError(e) && e.status === 0)) {
          await Promise.all([
            qc.invalidateQueries({ queryKey: shopKeys.mine }),
            qc.invalidateQueries({ queryKey: shopKeys.addressRequest }),
          ])
        }
        setError(e)
      } finally {
        setBusy(false)
      }
      return
    }
    try {
      const result = shop
        ? await shopApi.update(shop.version, details)
        : await shopApi.create(details, kind ?? 'SALON')
      forgetRegisterDraft()
      forgetRegisterKind()
      forgetRegisterReady()
      setGstin(result.gstin ?? '')
      setGstinBase(result.gstin ?? '')
      qc.setQueryData(shopKeys.mine, result)
      setCheckAddress(false)
      // The form as stored now: nothing unsaved any more
      setForm(formOf(result))
      setBaseline({ form: formOf(result), lat: result.latitude, lng: result.longitude })
      // The number after the salon it belongs to. A code is on its way, or something is wrong with it: this screen stays and says so
      if (showNumber && !number.settled && !(await number.save())) {
        document.getElementById('public-number-choice')?.scrollIntoView?.({ block: 'center' })
        return
      }
      if (fromReview) {
        backTo(navigate, '/register/review')
      } else if (edit) {
        setSaved(true)
        setConfirmRecheck(false)
      } else {
        // A salon says what kind it is and its level next (still step 1); a kirana goes on to its photos
        navigate(result.type === 'SALON' ? '/register/salon' : '/register/photos')
      }
    } catch (e) {
      if (isApiError(e, 'ALREADY_HAS_SHOP') || isApiError(e, 'SHOP_CHANGED')) {
        // Registered from another tab or phone, or changed meanwhile: start from what the backend has.
        await qc.invalidateQueries({ queryKey: shopKeys.mine })
        // Editing a live salon: the form shows the newest details, so the next Save can't undo the other change
        const newest = qc.getQueryData<Shop>(shopKeys.mine)
        if (edit && newest) {
          setForm(formOf(newest))
          setBaseline({ form: formOf(newest), lat: newest.latitude, lng: newest.longitude })
          setPin({ lat: newest.latitude, lng: newest.longitude, gps: null, googles: false, door: true, zoom: 18, placement: 0 })
          setConfirmRecheck(false)
        }
      }
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  // A pin still to be put right before saving, once everything else is filled in: where it is asked
  const pinAsks =
    locked || !pin || pin.door || Object.keys(problems).length > 0 || !insideIndia(pin.lat, pin.lng) ? null : !pin.googles ? 'the-door' : map.failed ? 'use-my-location' : 'the-map'
  const moved = pin?.gps ? metresBetween(pin.gps, pin) : 0
  // The phone's location far from the address found: is the owner really at the shop?
  const far =
    pin?.gps && addressPoint && !farAnswered
      ? farFromAddressFound(metresBetween(pin.gps, addressPoint), addressPoint.precision, pin.gps.accuracy)
        ? metresBetween(pin.gps, addressPoint)
        : 0
      : 0
  // Editing: something typed or moved that isn't saved yet (leaving asks first, so it isn't lost)
  // Something typed or moved since the last load or save (a saved draft too: the step pills leave this page)
  const dirty =
    baseline !== null &&
    !busy &&
    ((Object.keys(empty) as Array<keyof Form>).some((k) => form[k].trim() !== baseline.form[k].trim()) ||
      (kirana && gstin.replace(/\s+/g, '').toUpperCase() !== gstinBase) ||
      (pin !== null && (Math.abs(pin.lat - baseline.lat) > 1e-6 || Math.abs(pin.lng - baseline.lng) > 1e-6)))
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = UNSAVED
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, UNSAVED])
  // The phone's Back button in the app asks too
  useLeaveGuard(dirty, UNSAVED)
  // Field errors show under their fields; the banner is for everything else.
  // EDIT_LOCKED: the code sheet comes up instead (EditGate), and after the code Save works
  const generalError =
    error && !isApiError(error, 'EDIT_LOCKED') && ![...Object.keys(empty), 'gstin'].some((k) => fieldError(error, k)) ? messageOf(error) : null

  // Nothing saved and nothing picked yet: "What do you run?" comes first
  if (!shop && !kind && !edit && !request) return <Navigate to="/register/kind" replace />
  // A new registration starts at "Before you start" (be at the shop, what to keep ready), worded for the kind picked
  if (!shop && !edit && !request && !ready) return <Navigate to="/register/ready" replace />

  const address = (
    <>
      <Field id="address" label={t('register.addressLine')} value={form.addressLine} onChange={set('addressLine')} maxLength={200} readOnly={locked} error={show('addressLine')} />
      <Field id="area" label={t('register.area')} value={form.area} onChange={set('area')} maxLength={100} readOnly={locked} error={show('area')} />
      <div className="grid grid-cols-2 gap-3">
        <Field id="city" label={t('register.city')} value={form.city} onChange={set('city')} maxLength={60} readOnly={locked} error={show('city')} />
        <Field id="pincode" label={t('register.pincode')} inputMode="numeric" value={form.pincode} onChange={set('pincode')} maxLength={6} readOnly={locked} error={show('pincode')} />
      </div>
      {locked && (
        <div id="address-locked" className="flex flex-col gap-1 text-sm">
          <p className="text-muted">
            {t('register.addressLocked')}
          </p>
          <Link
            to="/setup/address"
            state={{ from: edit ? '/setup/details' : '/register' }}
            className="self-start text-link underline"
            onClick={(e) => {
              if (dirty && !window.confirm(UNSAVED)) e.preventDefault()
            }}
          >
            {t('register.requestAddressChange')}
          </Link>
        </div>
      )}
    </>
  )
  return (
    // A saved draft has no screen before this one ("/" comes back here), so no back arrow then; opened by "Change" on Check and send it has
    <Page
      back={request ? cameFrom(location, '/setup/details') : edit ? cameFrom(location, '/setup') : fromReview && shop ? '/register/review' : shop ? undefined : '/start'}
      title={
        request
          ? t('register.requestAddressChange')
          : edit
            ? t(kirana ? 'register.shopDetailsTitleKirana' : 'register.salonDetailsTitle')
            : t(kirana ? 'register.registerTitleShop' : 'sign.yourSalon')
      }
      leaveWarning={dirty ? UNSAVED : null}
    >
      {!edit && !request && <Steps at={1} linked={shop !== null} leaveWarning={dirty ? UNSAVED : null} />}
      {edit && <RecheckWaiting />}
      {!edit && !request && shop && shopAsk(shop) && <SentBack ask={shopAsk(shop)!} shop={shop} />}
      {request?.top}
      <Card className="flex flex-col gap-4">
        {request ? (
          <p className="text-sm text-muted">
            {t(kirana ? 'register.requestAddressIntroKirana' : 'register.requestAddressIntro')}
          </p>
        ) : (
          <>
            <Field id="shop-name" label={t(kirana ? 'register.shopNameKirana' : 'register.salonName')} value={form.name} onChange={set('name')} maxLength={100} error={show('name')} />
            <Field
              id="owner-name"
              label={t('register.ownerName')}
              hint={t(kirana ? 'register.ownerNameHintKirana' : 'register.ownerNameHint')}
              value={form.ownerName}
              onChange={set('ownerName')}
              maxLength={100}
              autoComplete="name"
              error={show('ownerName')}
            />
          </>
        )}
        {!showNumber && address}
      </Card>
      {showNumber && (
        <>
          <NumberPart n={number} signIn={publicNumber.data?.signInNumber ?? signIn} sendHere={false} asked={numberAsked} onDone={() => (fromReview ? backTo(navigate, '/register/review') : navigate('/register/salon'))} />
          <Card className="flex flex-col gap-4">{address}</Card>
        </>
      )}

      {kirana && !request && (
        <Card className="flex flex-col gap-2">
          <Field
            id="gstin"
            label={t('register.gstinLabel')}
            hint={shop?.status === 'APPROVED' ? t('register.gstinHintApproved') : t('register.gstinHint')}
            value={gstin}
            onChange={(e) => {
              setGstin(e.target.value)
              setSaved(false)
            }}
            maxLength={20}
            autoCapitalize="characters"
            error={fieldError(error, 'gstin')}
          />
        </Card>
      )}

      {locked && shop ? (
        <Card className="flex flex-col gap-2">
          <p className="font-semibold">{t(kirana ? 'register.shopLocationKirana' : 'register.salonLocation')}</p>
          <SalonMap lat={shop.latitude} lng={shop.longitude} />
        </Card>
      ) : (
      <Card className="flex flex-col gap-3">
        <div>
          <p id="salon-location" tabIndex={-1} className="font-semibold outline-none">
            {t(kirana ? 'register.shopLocationKirana' : 'register.salonLocation')}
          </p>
          <p className="text-sm text-muted">
            {map.failed
              ? t('register.noMapIntro')
              : searchHidden
              ? t(kirana ? 'register.locationIntroGpsOnlyKirana' : 'register.locationIntroGpsOnly')
              : t(kirana ? 'register.locationIntroKirana' : 'register.locationIntro')}
          </p>
        </div>
        {/* Google's point can't be kept as it is, so without a map to move it on there is no search */}
        {!searchHidden && !map.failed && (
          <Button
            variant="secondary"
            busy={searching}
            disabled={locating}
            aria-disabled={!canSearchAddress(form) || undefined}
            className={canSearchAddress(form) ? '' : 'opacity-50'}
            onClick={searchAddress}
            aria-describedby={needFields ? 'address-search-needs' : undefined}
          >
            {t(kirana ? 'register.findOnMapKirana' : 'register.findOnMap')}
          </Button>
        )}
        {/* One live region for every location message, always there, so screen readers hear each change once */}
        <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
          {needFields && (
            <p id="address-search-needs" className="text-sm text-muted">
              {t('register.findNeedsFields')}
            </p>
          )}
          {filled && (
            <Banner tone="info" live={false}>
              {filledText()}
              {/* The address is Google's: its name stands with it where its map doesn't */}
              {map.failed && (
                <span translate="no" lang="en" className="mt-1 block font-sans text-sm whitespace-nowrap text-white">
                  Google Maps
                </span>
              )}
            </Banner>
          )}
          {searchError && <Banner tone="warn" live={false}>{searchError}</Banner>}
          {found && !map.failed && <Banner tone={found === 'EXACT' ? 'info' : 'warn'} live={false}>{precisionHint(found)}</Banner>}
          {addressChanged && !map.failed && (
            <Banner tone="info" live={false}>
              {t(kirana ? 'register.addressChangedKirana' : 'register.addressChanged')}
            </Banner>
          )}
          {locError === 'timeout' && <Banner tone="warn" live={false}>{t('register.locTimeout')}</Banner>}
          {locError === 'unavailable' && <Banner tone="warn" live={false}>{t('register.locUnavailable')}</Banner>}
          {locError === 'unsupported' && <Banner tone="bad" live={false}>{t('register.locUnsupported')}</Banner>}
        </div>
        {pin && (
          <>
            {map.maps ? (
              <PinMap id="the-map" maps={map.maps} lat={pin.lat} lng={pin.lng} zoom={pin.zoom} placement={pin.placement} onMove={moveByHand} />
            ) : map.failed ? (
              (pin.door || pin.googles || map.failed === 'retry') && (
                <NoMap id="door-done" onRetry={map.failed === 'retry' ? map.retry : null}>
                  {pin.googles ? t('register.noMapPin', { button: t('register.useMyLocation') }) : pin.door ? t('ui.placeSet') : null}
                </NoMap>
              )
            ) : (
              <Loading label={t('register.loadingMap')} />
            )}
            {/* The one thing to be sure of: customers walk to this pin. Asked again after every move */}
            {far === 0 && !pin.googles && (map.maps || map.failed) && !pin.door && (
              <div id="the-door" tabIndex={-1} role="group" aria-labelledby="door-q" className="flex flex-col gap-2 rounded-xl border border-edge bg-raised p-3 outline-none">
                <p id="door-q" className="text-lg leading-snug font-bold">{t(map.failed ? 'register.atDoorQ' : 'register.doorQ')}</p>
                {!map.failed && <p className="text-sm text-muted">{t('register.doorNo')}</p>}
                <Button onClick={() => { setPin((p) => (p ? { ...p, door: true } : p)); focusNext('door-done') }}>{t(map.failed ? 'register.atDoorYes' : 'register.doorYes')}</Button>
              </div>
            )}
            {pin.door && pin.placement > 0 && map.maps && (
              <p id="door-done" tabIndex={-1} role="status" className="flex items-center gap-2.5 font-semibold text-good outline-none">
                <LineIcon name="check" />
                {t('register.doorDone')}
              </p>
            )}
            {(pin.gps || moved > 0) && (
              <p className="text-sm text-muted">
                {pin.gps && t('register.gpsAccuracy', { metres: String(pin.gps.accuracy) })}
                {moved > 0 && ` ${t('register.pinMoved', { metres: String(moved) })}`}
              </p>
            )}
            {pin.gps && pin.gps.accuracy > ROUGH_METRES && (
              <Banner tone="warn">{t('register.gpsRough')}</Banner>
            )}
            {!insideIndia(pin.lat, pin.lng) && <Banner tone="bad">{t('register.pinInIndia')}</Banner>}
            {/* Far from the address: one question with its two answers (not also "check the address") */}
            {far > 0 ? (
              <div id="the-door" role="group" aria-labelledby="door-q" className="flex flex-col gap-2 rounded-xl border border-warn/40 bg-warn/10 p-3">
                <p id="door-q" className="text-sm font-semibold">
                  {t(kirana ? 'register.locationFarKirana' : 'register.locationFar', { distance: distanceText(far) })}
                </p>
                <Button
                  onClick={() => {
                    setFarAnswered(true)
                    // Without a map there is nothing more to look at
                    if (map.failed) setPin((p) => (p ? { ...p, door: true } : p))
                    focusNext(map.failed ? 'door-done' : 'the-door')
                  }}
                >
                  {t('register.locationFarYes')}
                </Button>
                <Button variant="ghost" busy={locating} onClick={locate}>
                  {t('register.takeLocationAgain')}
                </Button>
              </div>
            ) : (
              checkAddress && !map.failed && <Banner tone="info">{t('register.checkAddressMatches')}</Banner>
            )}
          </>
        )}
        {locError === 'denied' || (!pin && blocked) ? (
          <LocationGuide onRetry={locate} />
        ) : (
          <>
          {/* Said where it matters: the location is only right when taken inside the shop */}
          {!edit && !pin?.gps && map.failed !== 'never' && (
            <p className="flex items-start gap-2 rounded-xl bg-raised p-3 text-sm font-semibold">
              <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-link" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
                <path d="M12 22s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              {t(kirana ? 'register.locationAtShopAskKirana' : 'register.locationAtShopAsk', { button: t('register.useMyLocation') })}
            </p>
          )}
          <Button id="use-my-location" variant={pin ? 'secondary' : 'primary'} busy={locating} disabled={searching} onClick={locate}>
            {pin?.gps ? t('register.takeLocationAgain') : t('register.useMyLocation')}
          </Button>
          </>
        )}
        {touched && !pin && <p className="text-sm text-bad">{t(kirana ? 'register.needLocationKirana' : 'register.needLocation')}</p>}
      </Card>
      )}

      {generalError && <ErrorBanner message={generalError} />}
      {confirmRecheck && (
        <Banner tone="warn">
          {t(
            kirana
              ? shop?.registrationDocType === 'SHOPS_ESTABLISHMENT'
                ? 'register.confirmRecheckKiranaShopsEstablishment'
                : 'register.confirmRecheckKirana'
              : 'register.confirmRecheck',
          )}
        </Banner>
      )}
      {saved && (
        <Banner tone="good">
          {request ? t(kirana ? 'register.sentToFieldTeamKirana' : 'register.sentToFieldTeam') : t('register.saved')}
        </Banner>
      )}
      {/* One orange button at a time: Use my location until there is a pin, then "Yes, this is my door", then this */}
      <Button variant={pin && (pin.door || pin.googles) ? 'primary' : 'secondary'} busy={busy || number.busy} missing={showNumber && number.asksCode && !number.settled ? 'public-code' : pinAsks} onClick={save}>
        {request ? (request.waiting ? t('register.sendChangedRequest') : t('register.sendToFieldTeam')) : edit ? (confirmRecheck ? t('register.saveAndRecheck') : t('common.save')) : t('register.saveAndContinue')}
      </Button>
      {!edit && !request && (
        <Button variant="ghost" onClick={() => signOutHere(qc).then(() => navigate('/signin', { replace: true }))}>
          {t('register.signOut')}
        </Button>
      )}
      {!edit && !request && shop && <DraftExits name={shop.name} />}
    </Page>
  )
}

/**
 * A registered draft's owner who isn't going ahead: hand it over or close it (after closing, Start offers deleting the
 * account). An owner can't delete their account while they own a shop.
 */
export function DraftExits({ name, kirana = false }: { name: string; kirana?: boolean }) {
  const t = useT()
  const link = 'inline-flex min-h-12 min-w-12 items-center justify-center underline underline-offset-4'
  return (
    <div className="text-center text-sm text-muted">
      <p>{t('register.draftExitsBefore', { name })}</p>
      <p className="flex flex-wrap justify-center gap-x-6">
        <Link to="/shop/handover" className={`${link} text-link`}>
          {t('register.draftExitsHandover')}
        </Link>
        <Link to="/shop/close" className={`${link} text-bad`}>
          {t('register.draftExitsClose')}
        </Link>
      </p>
      <p>{t(kirana ? 'register.draftExitsDeleteKirana' : 'register.draftExitsDelete')}</p>
    </div>
  )
}

/**
 * Step 2, and the Salon tab's "Photos and video" (edit, the owner only): a salon's live-camera photos one by one
 * (SalonRegisterPhotos), or a kirana's owner photo, shop front and video as before (KiranaPhotos).
 */
export function RegisterPhotos({ edit = false }: { edit?: boolean }) {
  const shop = useShop()
  return shop.type === 'KIRANA' ? <KiranaPhotos edit={edit} /> : <SalonRegisterPhotos edit={edit} />
}

/** A kirana's step 2: the owner's photo, the shop front (customers see it) and the shop video, with its guides. */
function KiranaPhotos({ edit = false }: { edit?: boolean }) {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const shop = useShop()
  const location = useLocation()
  // Opened from the review's "Change": Continue goes back to it
  const fromReview = !edit && new URLSearchParams(location.search).get('from') === 'review'
  /** How many photo uploads are under way (leaving asks first meanwhile). */
  const [photosBusy, setPhotosBusy] = useState(0)
  const photoBusy = useCallback((busy: boolean) => setPhotosBusy((n) => Math.max(0, n + (busy ? 1 : -1))), [])

  // Both pickers can be busy at once: their saves go one after the other, each with the version the last one left.
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  function setPhoto(kind: 'OWNER_PHOTO' | 'SHOP_PHOTO', photo: Blob) {
    const upload = fileApi.upload(photo, kind === 'OWNER_PHOTO' ? 'owner.jpg' : 'shop.jpg', kind)
    upload.catch(() => undefined) // its failure is reported through run below
    // Waits for the save before it whatever happens to this upload; the upload itself runs meanwhile
    const run = queue.current
      .catch(() => undefined)
      .then(() => upload)
      .then((file) => attach(kind, file.id))
    queue.current = run
    return run
  }

  async function attach(kind: 'OWNER_PHOTO' | 'SHOP_PHOTO', fileId: string) {
    const latest = qc.getQueryData<Shop>(shopKeys.mine) ?? shop
    try {
      const saved = await shopApi.setPhotos(
        latest.version,
        kind === 'OWNER_PHOTO' ? { ownerPhotoFileId: fileId } : { shopPhotoFileId: fileId },
      )
      qc.setQueryData(shopKeys.mine, saved)
    } catch (e) {
      if (isApiError(e, 'SHOP_CHANGED')) await qc.invalidateQueries({ queryKey: shopKeys.mine })
      throw e
    }
  }

  /**
   * Sets the salon video on the shop, after any photo save still under way (each needs the version the last left).
   * Someone else saved the shop meanwhile (409 SHOP_CHANGED): the shop is read again and the save tried once more;
   * a second refusal goes to the card, which says to reload.
   */
  function setVideo(fileId: string, signal: AbortSignal) {
    const attempt = async () => {
      // Left the page meanwhile (the card is gone): nothing more is saved
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
      const latest = qc.getQueryData<Shop>(shopKeys.mine) ?? shop
      qc.setQueryData(shopKeys.mine, await shopApi.setVideo(latest.version, fileId))
    }
    const run = queue.current
      .catch(() => undefined)
      .then(async () => {
        try {
          await attempt()
        } catch (e) {
          if (!isApiError(e, 'SHOP_CHANGED')) throw e
          await qc.refetchQueries({ queryKey: shopKeys.mine, exact: true })
          await attempt()
        }
      })
    queue.current = run
    return run
  }

  const [videoBusy, setVideoBusy] = useState(false)
  const done = readyForVisit(shop)
  // A kirana's video is the same; its papers (food answer, FSSAI, shop licence) have their own step next
  const kirana = shop.type === 'KIRANA'
  const leaveWarning = videoBusy
    ? t(kirana ? 'register.leaveDuringVideoKirana' : 'register.leaveDuringVideo')
    : photosBusy
        ? t('register.leaveDuringPhoto')
        : null
  return (
    <Page
      back={edit ? cameFrom(location, '/setup') : fromReview ? '/register/review' : '/register'}
      title={t('register.photosVideoTitle')}
      leaveWarning={leaveWarning}
    >
      {!edit && (
        <Steps
          at={2}
          leaveWarning={leaveWarning}
        />
      )}
      {!edit && shopAsk(shop) && <SentBack ask={shopAsk(shop)!} shop={shop} />}
      {edit && shop.status === 'APPROVED' && (
        <Banner tone="info">
          {t(kirana ? 'register.newPhotoRecheckKirana' : 'register.newPhotoRecheck')}
        </Banner>
      )}
      {edit && <RecheckWaiting />}
      {kirana && <Suspense fallback={null}><KiranaGuide kind="face" /></Suspense>}
      <PhotoPicker
        label={t('register.yourPhoto')}
        hint={t('register.yourPhotoHint')}
        capture="user"
        fileId={shop.ownerPhotoFileId}
        upload={(p) => setPhoto('OWNER_PHOTO', p)}
        onBusy={photoBusy}
      />
      {kirana && <Suspense fallback={null}><KiranaGuide kind="shopFront" /></Suspense>}
      <PhotoPicker
        label={t('register.shopFront')}
        hint={t('register.shopFrontHint')}
        capture="environment"
        fileId={shop.shopPhotoFileId}
        upload={(p) => setPhoto('SHOP_PHOTO', p)}
        onBusy={photoBusy}
      />
      {kirana && <Suspense fallback={null}><KiranaGuide kind="video" /></Suspense>}
      <SalonVideo fileId={shop.shopVideoFileId ?? null} save={setVideo} onBusy={setVideoBusy} kirana={kirana} />
      {!edit && (
        <>
          <Button
            disabled={!done || videoBusy || photosBusy > 0}
            onClick={() => (fromReview ? backTo(navigate, '/register/review') : navigate(kirana ? '/register/licences' : '/register/services'))}
          >
            {fromReview ? t('register.backToReview') : t('common.continue')}
          </Button>
          {!done && (
            <p className="text-center text-sm text-muted">
              {t(kirana ? 'register.photosVideoNeededKirana' : 'register.photosVideoNeeded')}
            </p>
          )}
        </>
      )}
    </Page>
  )
}

/** Where Back goes on an edit page: the screen that opened it (More passes `from`), else `fallback` (the Salon tab). */
export function cameFrom(location: { state: unknown }, fallback: string): string {
  const from = (location.state as { from?: unknown } | null)?.from
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : fallback
}

/** Step 4: the salon's opening hours and weekly off. */
export function RegisterHours() {
  const t = useT()
  const navigate = useNavigate()
  const shop = useShop()
  const hours = useSalonHours()
  // From "Change" on Check and send: back to it, not a second one after it
  const fromReview = new URLSearchParams(useLocation().search).get('from') === 'review'
  const toReview = () => (fromReview ? backTo(navigate, '/register/review') : void navigate('/register/review'))
  return (
    <Page back="/register/services" title={t('register.openingHours')}>
      <Steps at={4} />
      {shopAsk(shop) && <SentBack ask={shopAsk(shop)!} shop={shop} />}
      {hours.isPending ? (
        <Loading />
      ) : hours.isError && !hours.data ? (
        <ErrorState message={messageOf(hours.error)} onRetry={() => hours.refetch()} />
      ) : (
        <SalonHoursEditor
          hours={hours.data}
          saveLabel={t('register.saveAndContinue')}
          onSaved={toReview}
        />
      )}
      {hours.data && hours.data.days.length > 0 && (
        <Link
          to="/register/review"
          className="flex min-h-12 items-center justify-center text-center text-sm text-link underline"
          onClick={(e) => {
            if (!fromReview) return
            e.preventDefault()
            toReview()
          }}
        >
          {t('register.keepHours')}
        </Link>
      )}
    </Page>
  )
}

/**
 * "Do you cut hair here yourself?": yes adds the owner as a barber (his own sign-in, every service, the salon's
 * hours), so customers can book his chair too. Once he is one, it says so.
 */
export function OwnerAsBarber() {
  const t = useT()
  const qc = useQueryClient()
  const staff = useStaff()
  const phone = useSession((s) => s.user?.phone ?? null)
  const [no, setNo] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // After Yes or No the buttons go: the answer takes the focus, so a screen reader hears it and the place isn't lost
  const answer = useRef<HTMLDivElement>(null)
  const [answered, setAnswered] = useState(false)
  useEffect(() => {
    if (answered) answer.current?.focus()
  }, [answered, no, staff.data])
  if (staff.isError && !staff.data) {
    return (
      <Card>
        <p className="font-semibold">{t('register.cutHairQuestion')}</p>
        <ErrorState message={t('register.barbersReadFailed', { reason: messageOf(staff.error) })} onRetry={() => staff.refetch()} />
      </Card>
    )
  }
  if (!staff.data) return null
  const mine = ownProfile(staff.data, phone)
  if (mine) {
    return (
      <Card>
        <div ref={answer} tabIndex={-1} role="status" className="outline-none">
          <p className="text-sm">
            {mine.active
              ? t('register.youAreBarber')
              : t('register.barberProfileOff')}
          </p>
        </div>
      </Card>
    )
  }
  if (no) {
    return (
      <div ref={answer} tabIndex={-1} role="status" className="text-sm text-muted outline-none">
        {t('register.onlyStaffCut')}
      </div>
    )
  }
  async function addMe() {
    setBusy(true)
    setError(null)
    try {
      await addOwnerAsBarber(qc)
      setAnswered(true)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <p className="font-semibold">{t('register.cutHairQuestion')}</p>
        <p className="text-sm text-muted">
          {t('register.cutHairBody')}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {/* Two equal answers, neither the main one ("Submit for the visit" is) */}
        <Button variant="secondary" busy={busy} onClick={addMe}>
          {t('register.yesAddMe')}
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            setNo(true)
            setAnswered(true)
          }}
        >
          {t('register.noOnlyStaff')}
        </Button>
      </div>
      {error && <ErrorBanner message={error} />}
    </Card>
  )
}

/** The last step: a kirana's review (KiranaReview) or a salon's. */
export function RegisterReview() {
  const shop = useShop()
  return shop.type === 'KIRANA' ? (
    <Suspense fallback={<Loading />}>
      <KiranaReview />
    </Suspense>
  ) : (
    <SalonReview />
  )
}

/** "Closed days ahead (optional)": one row; the days are added right here, without leaving "Check and send". */
function ClosedDaysAhead() {
  const t = useT()
  const [open, setOpen] = useState(false)
  const list = useQuery({ queryKey: salonKeys.closures, queryFn: dayApi.closures })
  const days = list.data ?? []
  return (
    <section aria-labelledby="holidays" className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-3xl border border-line bg-surface px-4 py-1.5">
        <div className="min-w-0 flex-1">
          <h2 id="holidays" className="leading-snug font-semibold">
            {t('register.holidaysTitle')}
          </h2>
          {!open && days.length > 0 && <p className="text-sm break-words text-muted">{days.map((d) => dayLabel(d.date)).join(' · ')}</p>}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-describedby="holidays"
          onClick={() => setOpen(!open)}
          className="-mr-2 flex min-h-12 min-w-12 shrink-0 items-center justify-center px-2 font-semibold text-link underline underline-offset-4"
        >
          {t(open ? 'common.close' : days.length ? 'chat.change' : 'common.add')}
        </button>
      </div>
      {open && (
        <>
          <p className="text-sm text-muted">{t('register.holidaysBody')}</p>
          <ClosedDaysEditor optional />
        </>
      )}
    </section>
  )
}

/**
 * Step 5, "Check and send" (4.17): everything given, split by who sees it, each row with its own Change that comes back
 * here. Photos our team sent back come first, each with its reasons and the camera (4.19); Send again opens once all are
 * taken again (4.20). Nobody visits: our team checks the photos and video.
 */
function SalonReview() {
  const t = useT()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const shop = useShop()
  const services = useServices()
  const hours = useSalonHours()
  const photos = useMyPhotos()
  const jobs = usePhotoJobs()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const list = photos.data?.photos ?? []
  const inside = list.filter((p) => p.kind === 'INSIDE')
  const front = list.find((p) => p.kind === 'FRONT')
  const owner = list.find((p) => p.kind === 'OWNER')
  // A photo taken again and still on its way counts as fixed: only Send waits for it
  // (one whose retake failed is still to fix, and is listed below with Retry and Remove)
  const toFix = list.filter((p) => p.state === 'SENT_BACK' && !jobs.some((j) => j.state !== 'failed' && (j.replaces === p.id || (j.kind === p.kind && p.kind !== 'INSIDE'))))
  const sending = jobs.some((j) => j.state !== 'failed')
  const failed = jobs.filter((j) => j.state === 'failed')
  const offered = services.data?.filter((s) => s.active).length ?? 0
  const open = hours.data?.days ?? []
  const group = usePriceGroup(true)
  const number = usePublicNumber()
  // A landline waits for our call, and she can still send; a mobile only needs its code. An older backend doesn't ask
  const numberOk = !number.data || !number.data.needsAnswer || number.data.waiting?.landline === true
  // Not read is not "none": then nothing is said to be missing, and she can't send past it either
  const insideOk = !shop.category || !photos.data || inside.length >= INSIDE_MIN
  // The first thing still to do, where it stands on this screen; null: it can be sent
  const missing =
    toFix.length > 0 ? 'to-fix-list' : failed.length > 0 ? 'not-up-list' : !insideOk || !readyForVisit(shop) ? 'review-photos' : services.data && offered === 0 ? 'review-services' : hours.data && open.length === 0 ? 'review-hours' : !numberOk ? 'review-number' : null
  // Lists still being read, or a photo on its way: nothing for her to do but wait
  const unread = [services, hours, photos, number].filter((q) => q.data === undefined)
  const notYet = unread.length > 0 || sending
  const sentBackBefore = Boolean(shopAsk(shop)) || list.some((p) => p.state === 'SENT_BACK' || p.state === 'OK')
  const part = (p: string) => `/register/photos?part=${p}&from=review`

  // Two taps before React re-renders would both see busy=false: a ref holds the first one
  const submitting = useRef(false)

  async function submit() {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setError(null)
    try {
      qc.setQueryData(shopKeys.mine, await shopApi.submit(shop.version))
      navigate('/', { replace: true })
    } catch (e) {
      setError(messageOf(e))
      if (isApiError(e, 'SHOP_CHANGED') || isApiError(e, 'PHOTOS_REQUIRED') || isApiError(e, 'WRONG_STATUS')) {
        await Promise.all([qc.invalidateQueries({ queryKey: shopKeys.mine }), qc.invalidateQueries({ queryKey: shopKeys.photos })])
      }
      if (isApiError(e, 'REGISTRATION_INCOMPLETE')) {
        await Promise.all([
          qc.invalidateQueries({ queryKey: shopKeys.mine }),
          qc.invalidateQueries({ queryKey: salonKeys.services }),
          qc.invalidateQueries({ queryKey: salonKeys.hours }),
        ])
      }
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  const change = (to: string, what: string) => (
    <Link to={to} aria-label={t('sign.changeThe', { what })} className="-mr-2 flex min-h-12 min-w-12 shrink-0 items-center justify-center px-2 font-semibold text-link underline underline-offset-4">
      {t('chat.change')}
    </Link>
  )
  const row = (what: string, value: ReactNode, to: string, id?: string) => (
    <div id={id} tabIndex={id ? -1 : undefined} className="flex items-center gap-3 border-b border-line py-1.5 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">{what}</p>
        <div className="break-words">{value}</div>
      </div>
      {change(to, what)}
    </div>
  )
  return (
    <Page back="/register/hours" title={t('register.reviewTitle')}>
      <Steps at={5} />
      {shopAsk(shop) && <SentBack ask={shopAsk(shop)!} shop={shop} />}
      {toFix.length > 0 && (
        <section id="to-fix-list" tabIndex={-1} aria-labelledby="to-fix" className="flex flex-col gap-3 rounded-3xl border border-bad/40 bg-surface p-4">
          <div>
            <h2 id="to-fix" className="font-display text-xl leading-snug font-semibold">
              {t('sign.fixTitle', { count: toFix.length })}
            </h2>
            <p className="mt-1 text-sm text-muted">{t('sign.fixBody')}</p>
          </div>
          {toFix.map((p) => (
            <div key={p.id} className="flex items-start gap-3">
              <img src={p.url} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover ring-[3px] ring-bad" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <ul className="flex flex-col gap-1 text-sm">
                  {p.reasons.map((r) => {
                    const w = photoReasonText(p.kind, r)
                    return <li key={r}>{w.title ? `${w.title}. ${w.fix}` : w.fix}</li>
                  })}
                </ul>
                <Link to={part(p.kind === 'OWNER' ? 'owner' : p.kind === 'FRONT' ? 'front' : 'inside')} className="self-start font-semibold text-link underline">
                  {t('sign.takeAgain')}
                </Link>
              </div>
            </div>
          ))}
        </section>
      )}
      {failed.length > 0 && (
        <section id="not-up-list" tabIndex={-1} aria-labelledby="not-up" className="flex flex-col gap-3 rounded-3xl border border-bad/40 bg-surface p-4">
          <h2 id="not-up" className="font-display text-xl leading-snug font-semibold">
            {t('sign.photoFailed')}
          </h2>
          {failed.map((j) => (
            <div key={j.key} className="flex items-start gap-3">
              <img src={j.url} alt={t(j.kind === 'OWNER' ? 'register.yourPhoto' : j.kind === 'FRONT' ? 'sign.frontTitle' : 'sign.insideTitle')} className="h-20 w-20 shrink-0 rounded-xl object-cover ring-[3px] ring-bad" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="text-sm break-words">{j.error ?? t('sign.photoFailed')}</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" onClick={() => photoOutbox.retry(j.key)}>
                    {t('common.retry')}
                  </Button>
                  <Button variant="ghost" onClick={() => photoOutbox.drop(j.key)}>
                    {t('sign.remove')}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}
      <div>
        <h2 className="font-display text-[1.375rem] leading-snug font-bold">{t('sign.checkSend')}</h2>
        <p className="mt-1 leading-snug text-muted">{t(CUSTOMER_APP_ON_PLAY ? 'sign.sendHint' : 'sign.sendHintSoon')}</p>
      </div>
      <section aria-label={t('sign.customersSee')} className="rounded-3xl border border-line bg-surface px-4 pt-4 pb-1">
        <h3 className="mb-2 text-sm font-semibold text-link">{t('sign.customersSee')}</h3>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl leading-snug font-bold break-words">{shop.name}</p>
            <p className="mt-0.5 text-muted">
              {kindDone(shop) ? t(CATEGORY_WORD[shop.category!]) : t('sign.notPicked')}
            </p>
            {shop.brandName && <p className="text-sm text-muted break-words">{`${shop.brandName}, ${shop.branchName ?? ''}`}</p>}
          </div>
          {change('/register/salon?from=review', t('sign.rowFront'))}
        </div>
        <div className="mt-3">
          {group.data ? (
            <GroupCard view={group.data} prices="/register/services?from=review" review />
          ) : (
            group.data === undefined && <GroupPending failed={group.isError} onRetry={() => void group.refetch()} />
          )}
        </div>
        <div id="review-photos" tabIndex={-1} className="mt-3 border-y border-line py-1.5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted">{t('sign.rowPhotos')}</p>
            {change(part('front'), t('sign.rowPhotos'))}
          </div>
          <div className="mb-1.5 flex gap-2 overflow-x-auto" data-scroll-x>
            {[front, ...inside].filter((p): p is ShopPhoto => Boolean(p)).map((p) => (
              <img key={p.id} src={p.url} alt="" className="h-24 w-32 shrink-0 rounded-2xl object-cover" />
            ))}
          </div>
          {!insideOk && <p className="text-sm text-warn">{t('sign.atLeast1')}</p>}
        </div>
        {number.data &&
          row(
            t('group.number'),
            number.data.number ? (
              <span className="whitespace-nowrap">{numberText(number.data.number)}</span>
            ) : number.data.waiting?.landline ? (
              t('number.weCall', { phone: numberText(number.data.waiting.number) })
            ) : (
              <span className="text-warn">{t('number.need')}</span>
            ),
            '/register?from=review',
            'review-number',
          )}
        {row(t('sign.rowAddress'), `${shop.addressLine}, ${shop.area}, ${shop.city} ${shop.pincode}`, '/register?from=review')}
        <div className="flex flex-col gap-1 border-b border-line py-1.5">
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-sm text-muted">{t('sign.rowPin')}</p>
            {change('/register?from=review', t('sign.rowPin'))}
          </div>
          <SalonMap lat={shop.latitude} lng={shop.longitude} />
        </div>
        {row(
          t('sign.rowServices'),
          !services.data ? (services.isError ? messageOf(services.error) : '…') : offered ? t('register.reviewServicesAdded', { count: offered }) : t('register.reviewServicesMissing'),
          '/register/services?from=review',
          'review-services',
        )}
        {row(
          t('sign.rowHours'),
          !hours.data ? (hours.isError ? messageOf(hours.error) : '…') : open.length ? weekLines(open, clock12).map((l) => <p key={l}>{l}</p>) : t('register.reviewHoursMissing'),
          '/register/hours?from=review',
          'review-hours',
        )}
      </section>
      {unread.some((q) => q.isError) && (
        <ErrorState message={messageOf(unread.find((q) => q.isError)!.error)} onRetry={() => void Promise.all(unread.map((q) => q.refetch()))} />
      )}
      <section aria-label={t('sign.teamSees')} className="rounded-3xl border border-line bg-surface px-4 pt-4 pb-1">
        <h3 className="mb-2 text-sm font-semibold text-link">{t('sign.teamSees')}</h3>
        <div className="flex items-center gap-3 border-b border-line py-1.5">
          {owner ? <img src={owner.url} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" /> : null}
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">{t('sign.rowOwner')}</p>
            <p className="break-words">{shop.ownerName}</p>
          </div>
          {change(part('owner'), t('sign.rowOwner'))}
        </div>
        {row(t('sign.rowStaff'), shop.staffCount ? STAFF_TEXT[shop.staffCount] : t('sign.notPicked'), '/register/salon?from=review')}
        {row(t('sign.rowVideo'), shop.shopVideoFileId ? t('register.reviewVideoAdded') : t('register.reviewVideoMissing'), part('video'))}
      </section>
      <ClosedDaysAhead />
      <OwnerAsBarber />
      {sending && <Banner tone="info">{t('sign.upWait')}</Banner>}
      {error && <ErrorBanner message={error} />}
      {toFix.length > 0 ? (
        <Button missing={missing}>{t('sign.fixLeft', { count: toFix.length })}</Button>
      ) : (
        <Button className="min-h-14 text-lg!" missing={missing} disabled={!missing && notYet} busy={busy} onClick={() => void submit()}>
          {!busy && <LineIcon name="send" />}
          {sentBackBefore && shop.statusReasonCodes?.length ? t('sign.sendAgain') : t('sign.sendNow')}
        </Button>
      )}
      {/* Coming back lands here: not going ahead is one tap away, as on step 1 */}
      <DraftExits name={shop.name} />
    </Page>
  )
}

/** A photo, small, on the review step (or a dash while there is none). */
export function Thumb({ fileId, label }: { fileId: string | null; label: string }) {
  const t = useT()
  const link = usePhotoLink(fileId)
  return (
    <figure className="flex flex-col gap-1">
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-line bg-raised">
        {link.data?.url ? (
          <img src={link.data.url} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="text-xs text-muted">{fileId ? '…' : t('register.notAdded')}</span>
        )}
      </div>
      <figcaption className="text-xs text-muted">{label}</figcaption>
    </figure>
  )
}

export function Line({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <p className="break-words">{value}</p>
    </div>
  )
}

/** The field team sent the registration back: what to fix before submitting again. */
export function SentBack({ ask: asked, shop }: { ask: TeamAsk; shop: FixShop }) {
  const t = useT()
  // This step's own reasons first; each other one links to its step
  const here = useLocation().pathname
  // A salon's photos show their own reasons, one by one (the general codes are for older apps), and no licence is asked
  const ask = shop.type === 'SALON' ? { ...asked, codes: asked.codes.filter((c) => !PHOTO_GENERAL_CODES.includes(c) && !c.startsWith('LICENCE_')) } : asked
  if (ask.codes.length === 0 && !ask.note) return null
  // Before reason codes (or only a note): the team's words in the sentence, as always
  if (ask.codes.length === 0) {
    return (
      <Banner tone="warn">
        {t('register.sentBack', { reason: ask.note ?? '' })}
      </Banner>
    )
  }
  return (
    <Banner tone="warn">
      <p>{t('register.sentBackList')}</p>
      <TeamReasons ask={ask} fixes={{ shop, here }} />
    </Banner>
  )
}
