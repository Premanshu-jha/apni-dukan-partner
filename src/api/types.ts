// Response and request shapes, written to match the backend's records
// (auth/api/AuthResponses.java, shops/api/ShopResponse.java, salon/api/SalonResponses.java, BookingResponses.java).
// Instants are ISO strings in UTC; dates are yyyy-MM-dd (India); times "HH:mm" (India); money is in paise.

export interface User {
  id: string
  phone: string | null
  name: string | null
  email: string | null
  emailVerified: boolean
  admin: boolean
  /** The language the account reads ("hi"; its messages come in it); null until chosen. Missing from older backends. */
  language?: string | null
  /**
   * True until this person agrees (18 or over) to the partner app's privacy policy, in its current version: the app
   * then asks first (/welcome/agree), before anything else. Missing from older backends: nothing to ask.
   */
  consentNeeded?: boolean
  /** The privacy policy's current version, its date ("2026-12-03"): what POST /auth/me/consent agrees to. */
  policyVersion?: string | null
  /**
   * He owns a salon whose page shows customers this number, whatever it is changed to. null: not looked up (a sign-in, a refresh), so
   * ask GET /auth/me (lib/numberSeen.ts). Missing from older backends.
   */
  customersSeePhone?: boolean | null
}

export interface Tokens {
  accessToken: string
  accessExpiresAt: string
  refreshToken: string
  refreshExpiresAt: string
  user: User
  newUser: boolean
}

export interface ErrorBody {
  code: string
  message: string
  details?: Record<string, unknown>
}

// ---------- the shop ----------

/**
 * The salon's registration document. Only TRADE_LICENCE can be added now; a SHOPS_ESTABLISHMENT or UDYAM one added
 * before stays until replaced, and no longer counts (its check FAILED, NOT_TRADE_LICENCE).
 */
export type RegistrationDocType = 'SHOPS_ESTABLISHMENT' | 'TRADE_LICENCE' | 'UDYAM'

/** The automatic check of the trade licence: being checked, passed ("Licensed"), or not accepted. */
export type LicenceCheck = 'PENDING' | 'PASSED' | 'FAILED'

/** What the licence check read from the trade licence (null where not on it). */
export interface LicenceRead {
  readable: boolean
  tradeLicence: boolean
  looksEdited: boolean
  provisional: boolean
  salonTrade: boolean
  issuingBody: string | null
  licenceNumber: string | null
  tradeName: string | null
  ownerName: string | null
  address: string | null
  pincode: string | null
  tradeCategory: string | null
  validUntil: string | null
}

/** Why a trade licence wasn't accepted (LicenceCheckReason on the backend). */
export type LicenceCheckReason =
  | 'UNREADABLE'
  | 'NOT_TRADE_LICENCE'
  | 'LOOKS_EDITED'
  | 'NO_NUMBER'
  | 'NOT_A_SALON_TRADE'
  | 'NO_VALIDITY'
  | 'EXPIRED'
  | 'NAME_MISMATCH'
  | 'ADDRESS_MISMATCH'
  | 'DUPLICATE'
  | 'NOT_READ'
  | 'NOT_A_SHOP_TRADE'
  | 'NOT_SHOPS_ESTABLISHMENT'

/** CLOSED: its owner closed it for good (seen in the answer to closing; after that the owner has no shop). */
export type ShopStatus = 'DRAFT' | 'PENDING_VISIT' | 'APPROVED' | 'SUSPENDED' | 'CLOSED'
export type ShopType = 'KIRANA' | 'SALON'
export type ShopRole = 'OWNER' | 'HELPER' | 'BARBER'

/** GET /shops/me. The owner's photo comes only to the owner. A salon has no GSTIN or Udyam number (always null). */
export interface Shop {
  id: string
  shopCode: number
  /** A salon's short link: clozest.in/s/{linkCode}. Null for a kirana; missing from an older backend. */
  linkCode?: string | null
  name: string
  ownerName: string
  addressLine: string
  area: string
  city: string
  pincode: string
  latitude: number
  longitude: number
  gstin: string | null
  udyamNumber: string | null
  status: ShopStatus
  /** Why it was suspended, or the field team's own note with what to fix (may be null with reason codes). */
  statusReason: string | null
  /**
   * What the field team asked to fix, as fixed codes (ReviewReason: the app shows each in the reader's language);
   * empty when none (and from an older backend: missing). statusReason is then their optional note.
   */
  statusReasonCodes?: string[]
  type: ShopType
  myRole: ShopRole
  ownerPhotoFileId: string | null
  shopPhotoFileId: string | null
  /** The salon video (needed before Submit for visit); the owner's view only, null for helpers and barbers. */
  shopVideoFileId?: string | null
  /** The registration document (optional; the owner can add, change or remove it any time); the owner's view only. */
  registrationDocType?: RegistrationDocType | null
  registrationDocFileId?: string | null
  /** When it passed the automatic check; null if not (yet) or none. */
  registrationDocCheckedAt?: string | null
  /** The automatic check of the trade licence; null without one (or from an older backend). The owner's view only. */
  licenceCheck?: LicenceCheck | null
  /** Why it FAILED; null otherwise. */
  licenceCheckReason?: LicenceCheckReason | null
  /** Its last valid day (YYYY-MM-DD) once PASSED: customers see "Licensed" until then. */
  licenceValidUntil?: string | null
  /** When this check started (a PENDING one has waited since then). */
  licenceCheckSince?: string | null
  /** What the check read from it (to compare with the salon's details when it wasn't accepted); null if not read. */
  licenceRead?: LicenceRead | null
  /**
   * When our field team's re-check of a live salon's changes started waiting (the address or pin, a photo or the video
   * changed); null when nothing waits. The salon stays live meanwhile. The owner's view only.
   */
  recheckSince?: string | null
  /**
   * The address and pin were verified by our field team: the owner can't change them any more (409 ADDRESS_LOCKED);
   * the field team does. Missing from an older backend (then the save says so).
   */
  addressLocked?: boolean
  /** What kind of salon it is, as the owner said; null until picked (older salons), and for a kirana. */
  category?: SalonCategory | null
  /** How many work there, as the owner said; null as category, and for barbers. */
  staffCount?: StaffCount | null
  /** The old levels, still sent for installed apps (gone since the price groups): only `levelRequested` is read here. */
  level?: SalonLevel | null
  /** Set while a brand waits for our team; null for none, and for barbers (so are the names). */
  levelRequested?: SalonLevel | null
  /** The owner's words for his brand and this branch; null without one. */
  brandName?: string | null
  branchName?: string | null
  version: number
  createdAt: string
  updatedAt: string
}

/** What kind of salon (api.md 5): customers can filter by it. */
export type SalonCategory = 'MENS_SALON' | 'BEAUTY_PARLOUR' | 'UNISEX_SALON' | 'SPA_WELLNESS' | 'OTHER'
export const SALON_CATEGORIES: readonly SalonCategory[] = ['MENS_SALON', 'BEAUTY_PARLOUR', 'UNISEX_SALON', 'SPA_WELLNESS', 'OTHER']
/** How many work there; customers never see it. */
export type StaffCount = 'FROM_1_TO_2' | 'FROM_3_TO_5' | 'FROM_6_TO_10' | 'OVER_10'
export const STAFF_COUNTS: readonly StaffCount[] = ['FROM_1_TO_2', 'FROM_3_TO_5', 'FROM_6_TO_10', 'OVER_10']
/** The salon's level. The two brand levels wait for our team (levelRequested); the others are the salon's at once. */
export type SalonLevel = 'NEIGHBOURHOOD' | 'PREMIUM' | 'CITY_BRAND' | 'BIG_BRAND'

/** One photo of the salon (GET /shops/me/photos): the owner's (team only), the front, or one inside. */
export type PhotoKind = 'OWNER' | 'FRONT' | 'INSIDE'
/** CHECKING: our team hasn't looked yet; SENT_BACK: take it again (reasons say why). */
export type PhotoState = 'CHECKING' | 'OK' | 'SENT_BACK'
/** Why our team sent one photo back (PhotoReason): the app has the words and the fix for each. */
export type PhotoReason = 'BOARD_NOT_VISIBLE' | 'OWNER_PHOTO_UNCLEAR' | 'TOO_DARK' | 'SHAKY' | 'SHOWS_A_FACE' | 'NOT_THIS_SALON' | 'NOT_ALLOWED'
export interface ShopPhoto {
  /** The uploaded file's id. */
  id: string
  kind: PhotoKind
  /** Valid for at least 15 minutes. */
  url: string
  state: PhotoState
  /** Only when SENT_BACK. */
  reasons: PhotoReason[]
}
export interface MyPhotos {
  /** The owner's (owner only), the front, then the inside ones in order. */
  photos: ShopPhoto[]
  /** Some are being checked. */
  waiting: boolean
  /** How many to take again. */
  sentBack: number
}

export interface ShopDetailsIn {
  name: string
  ownerName: string
  addressLine: string
  area: string
  city: string
  pincode: string
  latitude: number
  longitude: number
  /** A kirana's GSTIN (optional; "" removes it on PATCH). A salon has none: the backend ignores it. */
  gstin?: string
  /** A salon's kind and staff number (both optional; a kirana's are ignored). */
  category?: SalonCategory
  staffCount?: StaffCount
  /** Together they ask for a brand, 2 to 60 characters each (else 400 naming the missing one); a blank brandName: of none. */
  brandName?: string
  branchName?: string
}

/** A new address and pin (an address change request to the field team). */
export interface AddressIn extends GeocodeIn {
  latitude: number
  longitude: number
}

/**
 * The owner's request to change a verified address (POST /shops/me/address-request). PENDING: waits for the field team
 * (the salon keeps its old address meanwhile); APPROVED: it is the salon's address now; DECLINED: see reason;
 * CANCELLED: taken back, or the field team set the address themselves.
 */
export interface AddressRequest extends AddressIn {
  id: string
  status: 'PENDING' | 'APPROVED' | 'DECLINED' | 'CANCELLED'
  /** The field team's note on a decline (may be null when they ticked reasons). */
  reason: string | null
  /** Why it was declined, as fixed codes (ReviewReason); empty when none (older backend: missing). */
  statusReasonCodes?: string[]
  createdAt: string
  decidedAt: string | null
}

/** POST /shops/geocode: the typed address (registration, before the shop exists). */
export interface GeocodeIn {
  addressLine: string
  area: string
  city: string
  pincode: string
}

/** How exact Google's pin is: on the building, on the street, or only somewhere in the area. */
export type GeocodePrecision = 'EXACT' | 'STREET' | 'AREA'

/** Where the typed address is: the pin the owner then drags onto the door. */
export interface Located {
  latitude: number
  longitude: number
  precision: GeocodePrecision
  formattedAddress: string
}

/** POST /shops/reverse-geocode: the address at a GPS point ("" where Google gave nothing). */
export interface Described {
  addressLine: string
  area: string
  city: string
  pincode: string
  formattedAddress: string
}

/** REG_DOC: the salon's registration document (a photo or a PDF); the owner only. */
export type FilePurpose = 'SHOP_PHOTO' | 'OWNER_PHOTO' | 'STAFF_PHOTO' | 'SHOP_VIDEO' | 'REG_DOC' | 'CARD_PHOTO' | 'WORK_PHOTO'

/** POST /files/video-uploads: where the phone sends the salon video itself (a one-time R2 link). */
export interface VideoUploadLink {
  uploadId: string
  /** PUT the file here with exactly this Content-Type; valid until expiresAt (15 minutes). */
  uploadUrl: string
  contentType: string
  sizeBytes: number
  /** By the server's clock; the phone counts expiresInSeconds from when the answer arrived instead. */
  expiresAt: string
  expiresInSeconds?: number
}

export interface StoredFile {
  id: string
  purpose: FilePurpose
  contentType: string
  sizeBytes: number
  originalName: string | null
  createdAt: string
  duplicate: boolean
}

export interface FileLink {
  url: string
  expiresAt: string
}

/** Someone in the shop (GET /shops/me/members, and the helper add/remove answers). */
export interface ShopMember {
  userId: string
  name: string | null
  phone: string | null
  role: ShopRole
  joinedAt: string
}

/** Someone in the salon with their walk-in access (GET /salon/members). */
export interface Member {
  userId: string
  name: string | null
  phone: string | null
  role: ShopRole
  /** The staff profile linked to this sign-in (barbers). */
  staffId: string | null
  walkInAccess: boolean
}

// ---------- salon setup ----------

export interface ServiceItem {
  id: string
  name: string
  durationMinutes: number
  pricePaise: number
  priceIsFrom: boolean
  active: boolean
  sortOrder: number
  /** Days after a visit the customer is reminded to come back for it; 0: no reminder. */
  returnAfterDays: number
  /** Its picture (lib/serviceIcons); null for one saved before icons (the one its name fits is shown). */
  icon?: string | null
  /** Of a save that made it a service for children: how many work photos left the salon's page (missing from an older backend) */
  photosTakenOff?: number
  version: number
  createdAt: string
  updatedAt: string
}

/** A common service to tick at registration (GET /salon/service-catalog): suggested time and come-back interval. */
export interface CatalogService {
  name: string
  durationMinutes: number
  returnAfterDays: number
  /** Make-up and the like: "Price can go up at the salon" starts ticked. Older backends send nothing. */
  priceIsFrom?: boolean
}

/** One open day of the salon: weekday 1 = Monday … 7 = Sunday, "HH:mm" ("24:00" = midnight). */
export interface OpenDay {
  weekday: number
  open: string
  close: string
}

/** GET /salon/hours: the open days (a weekday left out is closed) and the version to send back. */
export interface SalonHours {
  /** null while none are set */
  version: string | null
  days: OpenDay[]
}

export type RatingTag = 'ON_TIME' | 'CLEAN' | 'FRIENDLY' | 'SKILLED' | 'GOOD_VALUE'

export interface TagCount {
  tag: RatingTag
  label: string
  count: number
}

export interface RatingSummary {
  count: number
  /** To one decimal; null with no ratings. */
  average: number | null
  tags: TagCount[]
}

/** One customer's rating of a visit, as the salon sees it (the comment is for the salon only). */
export interface SalonRating {
  bookingId: string
  bookingNo: string
  stars: number
  tags: RatingTag[]
  comment: string | null
  services: string[]
  customerName: string | null
  visitAt: string
  ratedAt: string
}

/** GET /salon/ratings: the summary on the first page only (null on later pages). */
export interface RatingsPage {
  summary: RatingSummary | null
  items: SalonRating[]
  next: { afterAt: string; afterId: string } | null
}

/** The Customers chips (GET /salon/customers?filter=). */
/** DUE has no chip: it is opened from the Dashboard's Due this week ("N more"). */
export type CustomerFilter = 'ALL' | 'REGULAR' | 'NEW' | 'AWAY' | 'DUE'

/**
 * A customer of the salon (GET /salon/customers): worked out from completed visits. `id` is their first visit's id
 * (for /salon/customers/{id}/visits). `name` null: an account deleted or without a name, or a walk-in with only a
 * number ("Customer"). `phone`: a walk-in's number typed at the counter; an online customer's only while the backend's
 * app.customers.show-phones is on (off), else null.
 */
export interface Customer {
  id: string
  kind: 'ONLINE' | 'WALK_IN'
  name: string | null
  phone: string | null
  visits: number
  firstVisitAt: string
  lastVisitAt: string
  /** At most 2 service names, most frequent first. */
  usual: string[]
  regular: boolean
  newCustomer: boolean
  away: boolean
}

/** GET /salon/customers: counts (with the search applied) on every page. */
export interface CustomersPage {
  /** due: on the DUE list only (how many are due). */
  counts: { all: number; regular: number; newCustomer: number; away: number; due?: number }
  unnamedWalkInVisits: number
  items: Customer[]
  next: { afterAt: string; afterId: string } | null
}

export interface CustomerVisit {
  id: string
  at: string
  services: string[]
  barber: string | null
}

/** GET /salon/customers/{id}/visits: the customer on the first page only (null after). */
export interface CustomerVisitsPage {
  customer: Customer | null
  items: CustomerVisit[]
  next: { afterAt: string; afterId: string } | null
}

// ---------- Dashboard (GET /salon/dashboard, owner only; SalonDashboardResponses) ----------

/** The salon's plan: which Dashboard sections the backend sends (Start, then Grow, then Pro). */
export type SalonPlan = 'START' | 'GROW' | 'PRO'

/** GET /salon/dashboard/status: the tab shows only while `enabled` (the owner, with the backend's setting on). */
export interface DashboardStatus {
  enabled: boolean
  plan: SalonPlan | null
}

/** One day on Visits (India date). `booked`: this week only. */
export interface DashboardDay {
  date: string
  done: number
  booked: number
  closed: boolean
  beforeApproval: boolean
}

/** weekday: 1 = Monday; from and to: hours of the day, [from, to). */
export interface BusyWindow {
  weekday: number
  from: number
  to: number
  visits: number
}

/** One month of recorded income: soFar, this month (not over yet); beforeApproval, the whole month was before approval. */
export interface IncomeMonth {
  month: string
  paise: number
  soFar: boolean
  beforeApproval: boolean
}

/** GET /salon/dashboard/income-year (Pro, owner only): a calendar year, January to December. */
export interface IncomeYearView {
  year: number
  thisYear: number
  /** The furthest year back: 5 years, or the year of approval if nearer (the arrows stop there) */
  earliestYear: number
  totalPaise: number
  /** January to December; of this year, up to this month */
  months: IncomeMonth[]
  readAt: string
  /** The same full months a year before (fromMonth and toMonth 1 to 12); null when they have none in common */
  comparedWithYearBefore: { fromMonth: number; toMonth: number; paise: number; yearBeforePaise: number; differencePaise: number } | null
}

export interface NextQuiet {
  date: string
  from: string
  until: string
  /** The closed day skipped to get to `date`; null: none */
  closedOn: string | null
  /** An offer already runs then */
  offerId: string | null
}

/** GET /salon/dashboard/new-customers: the latest first, 30 a page. */
export interface NewCustomersPage {
  month: string
  thisMonth: string
  more: boolean
  customers: { id: string; name: string | null; at: string; services: string[] }[]
}

/** GET /salon/dashboard/free-days: the days whose free times can be shared. */
export interface FreeDay {
  kind: 'TODAY' | 'TOMORROW' | 'EMPTIEST'
  date: string
  from: string | null
  until: string | null
  free: boolean
  /** The path after clozest.in */
  link: string
}
export interface FreeDays {
  takingBookings: boolean
  days: FreeDay[]
}

/** The owner's answer about the business registration, and what customers see now. */
export interface Registration {
  waiting: boolean
  kind: string | null
  number: string | null
  answeredAt: string | null
  askAgainAt: string | null
  shown: { paper: string; number?: string | null }
  /** In the screen's order. */
  choices: { kind: string; numberShown: boolean; holdsPan: boolean }[]
}

export interface DashboardView {
  plan: SalonPlan
  /** How many saved the salon, never who; fewerThan5 (0 included) has no number. Older backends send nothing. */
  saved?: { count: number | null; fewerThan5: boolean }
  /** Booked in the app for the first time, and came. lastMonth null: the salon's first month. Older backends: nothing. */
  newOnClozest?: { thisMonth: number; lastMonth: number | null; since: string | null }
  customersOnClozest?: { onClozest: { count: number | null; fewerThan5: boolean }; customers: number }
  /** Show the card that asks about the business registration. Older backends: absent. */
  registrationWaiting?: boolean
  readAt: string
  approvedOn: string | null
  hasAny: boolean
  default14: boolean
  visits: { week: string; thisWeek: string; earliestWeek: string; days: DashboardDay[] }
  busy: {
    /** The next time with few customers (the emptiest time's next date). Null: none to offer; older backends: absent. */
    next?: NextQuiet | null
    ready: boolean
    visits: number
    fromHour: number | null
    toHour: number | null
    /** 7 rows, Monday first; one cell per hour from fromHour, null where closed. */
    days: (number | null)[][]
    emptiest: BusyWindow | null
    busiest: BusyWindow | null
    even: boolean
  }
  /** Grow and Pro; null on Start. */
  customers: { ready: boolean; total: number; fresh: number; away: number; regular: number; other: number } | null
  /** auto: how many Clozest reminds by itself (only the count: no item says who). */
  /** id: the customer's id as on Customers (their page: /salon/customers/{id}). */
  due: { count: number; auto: number; items: { id: string; name: string | null; service: string | null; dueOn: string }[] } | null
  back: { ready: boolean; months: { month: string; back: number; total: number }[] } | null
  /** Pro only. */
  income: { months: { month: string; paise: number; soFar: boolean; beforeApproval: boolean }[]; lastMonthByNowPaise: number | null } | null
  month: {
    month: string
    thisMonth: string
    earliestMonth: string
    ready: boolean
    visits: number
    services: { name: string | null; count: number; paise: number }[]
    other: { name: string | null; count: number; paise: number } | null
    barbers: { name: string; visits: number; paise: number; from: string | null }[]
  } | null
}

export interface Shift {
  /** 1 = Monday … 7 = Sunday */
  weekday: number
  start: string
  end: string
}

export interface Staff {
  id: string
  name: string
  active: boolean
  serviceIds: string[]
  hours: Shift[]
  /** The phone he signs in with, once he accepted the owner's invitation. */
  loginPhone: string | null
  /** The phone invited to sign in as him while that invitation waits (owner only); null or missing otherwise. */
  invitedPhone?: string | null
  photoFileId: string | null
  /** "Best at": up to 3 of his active services, the owner's pick (missing from an older backend: none) */
  bestAt?: string[]
  /** Customers see "Woman" under this name (missing from an older backend) */
  woman?: boolean
  /** Customers see "Woman" under this name, one with a coming booking asked for this person by name, or somebody signs in (or is invited) with it: the server's rule, never the app's. Ask before another name is saved (missing from an older backend, which refuses the answer) */
  askSamePerson?: boolean
  /** Of a save: customers saw "Woman" under this name and don't any more */
  womanTickEnded?: boolean
  version: number
  createdAt: string
  updatedAt: string
}

export interface Settings {
  minLeadMinutes: number
  maxDaysAhead: number
  /** null until the owner saves (the defaults). */
  version: number | null
  updatedAt: string | null
}

// ---------- the day ----------

export type AppointmentKind = 'BOOKING' | 'WALK_IN' | 'BLOCK'
export type BlockType = 'BREAK' | 'LEAVE' | 'CLOSED'
export type AppointmentStatus =
  | 'CONFIRMED'
  | 'IN_SERVICE'
  | 'COMPLETED'
  | 'CANCELLED_BY_CUSTOMER'
  | 'CANCELLED_BY_SALON'
  | 'NO_SHOW'
  | 'BLOCKED'
  | 'REMOVED'

export interface ServiceLine {
  serviceId: string
  name: string
  durationMinutes: number
  pricePaise: number
  priceIsFrom: boolean
  /** The price before the salon's offer or a loyalty reward; null (or missing from an older backend) without one. */
  listPricePaise?: number | null
  /** How the price was set; missing from an older backend. */
  pricedAs?: 'LIST' | 'OFFER' | 'LOYALTY'
  /** The offer beside its lowest price of the 30 days before; null without an offer. */
  offerPrice?: OfferPrice | null
}

/** A service's offer price beside its lowest price of the 30 days before the offer. */
export interface OfferPrice {
  serviceId: string
  name: string
  /** null in a preview */
  offerId: string | null
  offerPricePaise: number
  priceIsFrom: boolean
  /** null when there was no earlier price */
  lowestPricePaise: number | null
  lowestPriceIsFrom: boolean
  lowestPeriod: 'LAST_30_DAYS' | 'BEFORE_OFFER' | null
  /** Really cheaper than before: only then is anything crossed out or called an offer */
  lower: boolean
}

/** An appointment on the salon's screens. Never carries the customer's start code. */
export interface Appointment {
  id: string
  kind: AppointmentKind
  blockType: BlockType | null
  staffId: string
  status: AppointmentStatus
  startsAt: string
  endsAt: string
  startedAt: string | null
  startedWithCode: boolean | null
  services: ServiceLine[]
  bookingNo: string | null
  customerName: string | null
  /** Only for the owner and helpers (null for barbers); also a number given on the phone. */
  customerPhone: string | null
  guestName: string | null
  cancelReason: string | null
  /** CAME_LATE: closed because the late customer was added as a walk-in; NO_SHOW_UNDONE: the missed mark was taken back;
   *  null: somebody typed the reason. Missing from an older backend. */
  cancelReasonCode?: string | null
  closureId: string | null
  /** CONFIRMED and its start has passed: staff should press Start or No-show. */
  notStarted: boolean
  /** No-show is allowed from this moment (bookings and walk-ins). */
  noShowFrom: string | null
  /** The person looking added it (a barber removes only the breaks he added; fixes only walk-ins he added). */
  addedByMe: boolean
  /**
   * A walk-in kept for later whose WhatsApp reminder is waiting: when it goes (Grow; api.md 1.6); null otherwise, and
   * once it went or was cancelled. Optional: an older backend leaves it out.
   */
  whatsAppReminderAt?: string | null
  /** The barber the customer asked for when booking (null: anyone; missing from an older backend). It stays recorded
   *  when the salon gives the booking to another barber. */
  requestedStaffId?: string | null
  requestedStaffName?: string | null
  /** The customer chose somebody shown as "Woman": given to anybody else only after asking (missing from an older backend). */
  choseWoman?: boolean
  /** A walk-in the salon wrote down for somebody who phoned (missing from an older backend) */
  byPhone?: boolean
}

export interface HoursBlock {
  start: string
  end: string
}

export interface BarberColumn {
  staffId: string
  name: string
  hours: HoursBlock[]
  appointments: Appointment[]
  /** Customers see "Woman" under this name now (missing from an older backend) */
  woman?: boolean
}

export type CantFindAnswer = 'COMING_OUT' | 'WILL_CALL'

/** "I can't find the salon", sent by a customer for a booking today (backend CantFindViews.CantFindCard). */
export interface CantFindCard {
  appointmentId: string
  customerName: string
  /** For the owner and helpers only */
  customerPhone: string | null
  services: string[]
  startsAt: string
  keptUntil: string
  /** The latest time it was sent */
  sentAt: string
  /** NOBODY_ANSWERED: the kept time is over; stays for the rest of the day */
  state: 'WAITING' | CantFindAnswer | 'NOBODY_ANSWERED'
  /** Null: nobody, or somebody without a name */
  answeredBy: string | null
  answeredByMe: boolean
  canCall: boolean
  countsAsMissed: boolean
}

export interface DayView {
  date: string
  barbers: BarberColumn[]
  /** The caller's own barber profile (a barber), so the app knows which column is his; null for owner and helpers. */
  myStaffId: string | null
  /** Whether the caller may add walk-ins (always true for the owner). Missing from an older backend: not known. */
  mayAddWalkIns?: boolean
  /** True: `barbers` is the whole day. False (a delta, `?since=`): `barbers` is null, see `changed` and `removed`. */
  full?: boolean
  /** Send back exactly as received as `since` for the same date: only what changed after this answer. */
  seq?: string
  /** The salon's setup this answer was made under (for information: a change makes the next delta a whole day). */
  setupVersion?: number
  /** A delta's new or changed appointments, in the order written: replace by id, or add to the `staffId` column. */
  changed?: Appointment[] | null
  /** A delta's ids no longer on this board (moved to another day or barber, a removed block): drop them if shown. */
  removed?: string[] | null
  /** Customers who can't find the salon, the first sent first; always the whole list. Null: as in the answer before. Missing: an older backend. */
  cantFind?: CantFindCard[] | null
}

export interface HistoryView {
  from: string
  to: string
  /** How many ended in each status (the whole range): on the first page only, null on later pages. */
  counts: Record<string, number> | null
  /** The first page only, like `counts`. */
  completedPaise: number | null
  /** This page: at most 100, latest first. */
  appointments: Appointment[]
  /** Same as `next !== null` (kept by the backend for older apps). */
  truncated: boolean
  /** The next page's cursor, sent back exactly as received; null on the last page. */
  next: { afterStart: string; afterId: string } | null
}

/** GET /salon/walk-ins/prices: a service's price for a walk-in starting now (the salon's offer applied). */
export interface WalkInPrice {
  serviceId: string
  /** What the customer pays now: the offer price when one applies now. */
  pricePaise: number
  priceIsFrom: boolean
  /** Its own price when an offer applies now; null otherwise. */
  listPricePaise: number | null
  /** When the offer's hours end today ("14:00", India time); null when no offer applies or it runs all day. */
  offerUntil?: string | null
}

export interface WalkInOption {
  staffId: string
  name: string
  freeNow: boolean
  startAt: string | null
  time: string | null
  bookedMinutesToday: number
}

/** GET /salon/walk-ins/times: one day's free quarter hours for a booking by phone. */
export interface PhoneTimes {
  date: string
  /** The last day there is: as many as customers can book online */
  lastDate: string
  /** Everybody who does all of these services, also without a free time */
  people: { staffId: string; name: string; starts: string[] }[]
}

export interface PauseView {
  pausedUntil: string | null
}

export interface ClosureView {
  closureId: string
  date: string
  barbers: number
}

/** One entry of a 409 BLOCK_CONFLICTS: what is in the way. */
export interface InTheWay {
  id: string
  kind: AppointmentKind
  staffId: string
  startsAt: string
  endsAt: string
}

// ---------- handing a shop over ----------

/** The owner's waiting hand-over request (GET /shops/me/handover). */
export interface HandoverView {
  id: string
  /** The 10-digit number asked. */
  phone: string
  createdAt: string
  /** It runs out 7 days after it was made. */
  expiresAt: string
}

/** POST /shops/me/handover: 202. `message` is the same whether or not the number has an account. */
export interface HandoverRequested {
  message: string
  handover: HandoverView
}

/** A request waiting for the signed-in person's phone (GET /me/handover). */
export interface IncomingHandover {
  id: string
  shopId: string
  shopCode: number
  shopName: string
  type: ShopType
  area: string
  city: string
  ownerName: string
  createdAt: string
  expiresAt: string
}

// ---------- joining a shop by invitation ----------

/** A waiting invitation as the owner sees it (GET /shops/me/invites): the phone typed, never a name. */
export interface InviteView {
  id: string
  phone: string
  role: 'HELPER' | 'BARBER'
  /** The barber profile it would sign in as (BARBER), else null. */
  staffId: string | null
  /** They may add walk-ins once they accept. Missing from an older backend. */
  walkIns?: boolean
  createdAt: string
  expiresAt: string
}

/** POST /shops/me/helpers: 202. `message` is the same whether or not the number has an account. */
export interface InviteResult {
  message: string
  invite: InviteView
}

/** An invitation waiting for the signed-in person's phone (GET /me/invites). */
export interface IncomingInvite {
  id: string
  shopId: string
  shopCode: number
  shopName: string
  type: string
  area: string
  city: string
  role: 'HELPER' | 'BARBER'
  /** They may add walk-ins once they accept. Missing from an older backend. */
  walkIns?: boolean
  createdAt: string
  expiresAt: string
}

/** POST /helpdesk/tickets: the ticket made from "Need help". */
export interface HelpTicket {
  id: string
  /** CLZ-1042 */
  number: string
  /** The verified email our reply goes to. */
  sentTo: string
}

/** GET /helpdesk/tickets: one of my requests. OPEN: with support; WAITING: support replied; RESOLVED. */
export interface MyRequest {
  id: string
  /** CLZ-1042 */
  number: string
  subject: string | null
  status: 'OPEN' | 'WAITING' | 'RESOLVED'
  createdAt: string
  lastMessageAt: string
  /**
   * When support last wrote on it (null: not yet). A reply that also resolves it sets it too, while the status becomes
   * RESOLVED. Missing from a backend before this round (then: the last message while it is WAITING).
   */
  lastReplyAt?: string | null
  /**
   * Where it came from: the customer app, this app (PARTNER), WHATSAPP, EMAIL or EMAIL_MANUAL (taken by our team by
   * phone or letter). Only this app's are ever chosen for them in Write to us. Missing from a backend before V114.
   */
  source?: 'CUSTOMER' | 'PARTNER' | 'WHATSAPP' | 'EMAIL' | 'EMAIL_MANUAL'
  /** When the grievance promise says it is resolved by (15 days); null once resolved. Missing before V114. */
  dueBy?: string | null
  /** When it was resolved; null while open. Missing before V115. */
  resolvedAt?: string | null
  /** Writing on it is taken (open, or resolved within 7 days); false: start a new request. Missing before V115. */
  canAdd?: boolean
}

/** A message on my request: mine, or support's reply (with the support person's first name when known). */
export interface MyRequestMessage {
  seq: number
  fromSupport: boolean
  supportName: string | null
  body: string
  /** Files sent with an email (they stay in the email). */
  attachments: number
  at: string
  /** Photos, videos and PDFs sent with it in the app (or by support). Missing from a backend before round 4a. */
  files?: RequestFile[]
}

/** A file on a message (a photo, video or PDF shown; any other kind only downloaded). */
export interface RequestFile {
  id: string
  contentType: string
  sizeBytes: number
  name: string | null
  /** Opens it for at least 15 minutes (a file of a kind we don't show: downloads it); null once removed */
  url: string | null
  /** Saves it under its name; null once removed */
  downloadUrl?: string | null
  /** Deleted (6 months after the request was resolved, or the account was deleted) */
  removed: boolean
}

/** GET /helpdesk/tickets/{id} and the answer to adding a message. */
export interface MyRequestDetail {
  ticket: MyRequest
  messages: MyRequestMessage[]
  /** Where some of their messages on it were moved by support (new requests), oldest first. Missing before V115. */
  movedTo?: Array<{ ticketId: string; number: string; at: string }>
}

/**
 * The salon's subscription (GET /shops/me/subscription, SubscriptionService.View): a plan's price a month after a 30-day free
 * trial from the field team's approval. Only the owner pays; helpers and barbers see it.
 */
export type SubscriptionState = 'NONE' | 'AUTOPAY' | 'TRIAL' | 'PAID' | 'GRACE' | 'HIDDEN'

export interface SubscriptionView {
  /**
   * NONE: not approved yet; AUTOPAY: Razorpay charges each month by itself; TRIAL; PAID (paid up, AutoPay off);
   * GRACE: ended, still visible until hiddenFrom; HIDDEN: customers can't find the salon until it pays.
   */
  state: SubscriptionState
  trialEndsAt: string | null
  paidUntil: string | null
  /** The trial's or the paid month's end */
  accessUntil: string | null
  /**
   * When customers stop finding the salon without a payment: midnight (India time) ending the third day after
   * accessUntil, so "pay by" is the day before it.
   */
  hiddenFrom: string | null
  razorpayStatus: string | null
  pricePerMonth: number
  /** Whether the salon is really hidden then (payments live); false: it isn't yet */
  enforced: boolean
  /** The owner, with payments set up and AutoPay not on */
  canPay: boolean
  /** Razorpay is set up (else "Paying isn't available yet") */
  paymentsReady: boolean
  /** Razorpay test keys: nothing real is charged */
  testMode: boolean
  /** The last AutoPay charge failed, or one is overdue: the owner is told and may pay another way */
  autoPayFailed?: boolean
  /**
   * The Play Store app may take the payment itself (Google's choice screen, then Razorpay or Google Play), buying this
   * Google Play product; null (or missing, an older backend) while Google Play isn't set up: the app then only shows
   * the subscription
   */
  inAppProductId?: string | null
  /** AutoPay runs through Google Play (bought in the app): changed or stopped in the Play Store */
  googlePlay?: boolean
  /**
   * Google Play couldn't take a renewal and is retrying it (its grace period or account hold): Arjun's flag (backend,
   * coming). Missing from an older backend: text.ts playRetrying works it out instead
   */
  playRetrying?: boolean
  /**
   * From when the Play Store app offers paying: the free or paid time is then over (Google Play, and Razorpay from the
   * app, charge at once); null when the app can't take payments
   */
  inAppPayFrom?: string | null
  /** The plans (Start, Grow, Pro): the salon's plan, the prices, and any change of plan waiting */
  plans: PlansView
  /** Razorpay was asked to cancel the AutoPay and hasn't confirmed yet (an admin's stop, a closing): "being stopped" */
  autoPayStopPending?: boolean
  /** A Google Play renewal was asked to stop (by Clozest) and Google hasn't confirmed yet: "being stopped" */
  googlePlayStopPending?: boolean
}

/** The salon plans, from the smallest. */
export type PlanName = 'START' | 'GROW' | 'PRO'

/** SubscriptionService.PlansView: the plans part of the subscription (never shown to customers). */
export interface PlansView {
  /** The plan in effect now (its features) */
  plan: PlanName
  /** The free trial's plan (PRO since 18 Dec; GROW before) */
  trialPlan: PlanName
  /** The plans on sale and their monthly prices (a plan not set up isn't listed) */
  prices: Partial<Record<PlanName, number>>
  /**
   * Each plan's WhatsApp messages a month (START 0, GROW 150, PRO 300; the free trial has Grow's 150), for the cap line in the plan
   * details. Absent (an older backend): no cap line.
   */
  whatsAppCaps?: Partial<Record<PlanName, number>> | null
  /** The free trial's WhatsApp messages a month (150: Grow's, though the trial gives Pro; backend #142) */
  trialWhatsAppCap?: number | null
  /** This salon's cap now: the trial's in the trial, else its plan's (backend #142); never 300 in the trial */
  whatsAppCap?: number | null
  /** The plan the next AutoPay charge is on (Razorpay's or Google Play's); null without AutoPay */
  autoPayPlan: PlanName | null
  /** The plan the salon moves to at the next payment (a downgrade, or a trial's AutoPay for another plan) */
  scheduledPlan: PlanName | null
  scheduledFrom: string | null
  /** Each plan's Google Play product, for the Play Store app (only those set up) */
  inAppProducts: Partial<Record<PlanName, string>>
  /** A change waiting (being paid, approved or confirmed); null when none */
  change: PlanWaiting | null
  /**
   * Why no change can start now: PLAN_CHANGE_TOO_CLOSE (within 25 hours of the next charge), PLAN_CHANGE_UNPAID,
   * PLAN_CHANGE_NEEDS_AUTOPAY (in the trial without AutoPay: setting it up picks the plan), PLAN_CHANGE_IN_GOOGLE_PLAY
   */
  changeBlocked: string | null
  /** With PLAN_CHANGE_TOO_CLOSE: from when a change may start again */
  changesFrom: string | null
  /** The Razorpay AutoPay pays by card (a change is one step); false: UPI or netbanking (two steps); null: not known */
  autoPayCard?: boolean | null
  /** A change dropped this month with money on it (step 1 paid, step 2 not in time); null when none */
  dropped?: PlanDropped | null
  /** Why an upgrade can't start now: as changeBlocked, or PLAN_CHANGE_TOO_CLOSE in the hour before the cutoff (two steps) */
  upgradeBlocked?: string | null
  /** Until when an upgrade can start */
  upgradesUntil?: string | null
  /**
   * With ?app=play, for a Razorpay AutoPay the Play Store app opened: the external transaction id its payments name at
   * Google (its own "s-<subscription>"; for one made by a plan change, or a card changed in place in the app, that
   * change's "d-<payment>"). The app hands it to Google Play (SubscriptionUpdateParams.setOriginalExternalTransactionId)
   * to get the change's externalTransactionToken, which POST /plan?app=play then takes. Null on the website, for the
   * website's AutoPay, and until its first payment is reported (backend feat/grow-pro 7a3cd1c): no token is sent then.
   */
  originalExternalTransactionId?: string | null
}

/** PlanChanges.Dropped: a change dropped with money on it. */
export interface PlanDropped {
  plan: PlanName
  paidRupees: number
  paidAt: string | null
  /** KEPT: the higher plan runs to `until`, nothing refunded; REFUNDING / REFUNDED: paid too late, it goes back */
  money: 'KEPT' | 'REFUNDING' | 'REFUNDED'
  until: string
}

/** PlanChanges.Waiting: a change waiting. */
export interface PlanWaiting {
  id: string
  plan: PlanName
  /** OPEN (nothing done yet), PAID (step 1, the difference, paid: step 2 waits), APPROVED (being confirmed) */
  status: 'OPEN' | 'PAID' | 'APPROVED'
  amountRupees: number
  daysLeft: number
  cycleDays: number
  /** The next payment date: the new price's first charge */
  from: string
  /** By when the new AutoPay must be approved (25 hours before the next charge) */
  approveBy: string
  startedAt: string | null
  /** A card's AutoPay, changed in place: no new approval */
  card: boolean
}

/** Razorpay's checkout for an upgrade's difference: an order (PlanChanges.OrderCheckout). */
export interface OrderCheckout {
  keyId: string
  orderId: string
  amountPaise: number
  name: string
  description: string
  image: string
  themeColor: string
  prefill: { name?: string; email?: string; contact?: string }
  testMode: boolean
}

/** POST /shops/me/subscription/plan: what to show and open for a plan change (PlanChanges.PlanCheckout). */
export interface PlanCheckout {
  changeId: string
  plan: PlanName
  /** UPGRADE, DOWNGRADE, SAME (undoing a waiting downgrade), TRIAL (nothing to pay; the trial goes on) */
  kind: 'UPGRADE' | 'DOWNGRADE' | 'SAME' | 'TRIAL'
  /** PAY_DIFFERENCE (the order), APPROVE_AUTOPAY (the new AutoPay), DONE (a card's AutoPay changed in place) */
  step: 'PAY_DIFFERENCE' | 'APPROVE_AUTOPAY' | 'DONE'
  /** Paid now: the backend's quote, rounded down (0 when nothing is) */
  amountRupees: number
  diffRupees: number
  daysLeft: number
  cycleDays: number
  /** The quote before rounding down ("433.33") */
  exact: string
  /** The next payment date: the new price's first charge */
  from: string
  priceRupees: number
  approveBy: string
  difference: OrderCheckout | null
  autoPay: SubscriptionCheckout | null
}

/** POST /shops/me/subscription/checkout: what Razorpay's checkout opens with. */
export interface SubscriptionCheckout {
  keyId: string
  subscriptionId: string
  name: string
  description: string
  image: string
  themeColor: string
  prefill: { name?: string; email?: string; contact?: string }
  /** The first charge (the trial's end), or null: at once */
  firstChargeAt: string | null
  testMode: boolean
}
