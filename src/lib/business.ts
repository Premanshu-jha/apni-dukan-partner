import { SUPPORT_EMAIL } from './config'

/**
 * Who runs Clozest, as shown on the partner app's public pages (About, Contact and the policies). Salons pay the
 * subscription here, so this is the website registered with Razorpay, which checks that the name on it matches the name
 * on its account: the operator is the company, Clozest Network Private Limited. The customer app (clozest.in) has its
 * own copy for its customer pages. Change these in one place when the business details change.
 */
export const BUSINESS = {
  brand: 'Clozest',
  /** The company that runs Clozest: named in the policies as the party to the terms and the data fiduciary */
  operator: 'Clozest Network Private Limited',
  /**
   * The grievance officer named on the Contact page: the IT Rules ask for a named person, not a company. He is a
   * Director of the company; the role is in the contactGrievanceMiddle text, in the reader's language.
   */
  grievanceOfficer: 'Premanshu Jha',
  /**
   * Who ran Clozest before the company, as a sole proprietor: the privacy policy says the data collected then is now
   * held by the company, under the same policy.
   */
  earlierOperator: 'Premanshu Jha',
  /** The company's Corporate Identity Number and incorporation date, from its Certificate of Incorporation */
  cin: 'U62099TS2026PTC226997',
  incorporated: '2026-12-02',
  /**
   * The registered office, as printed on the Certificate of Incorporation (shown on Contact and in the policies). The
   * contact address below is where to reach us; this is the company's legal address. Fix it here only.
   */
  registeredOffice:
    '10-3-1 3 13, Flat No 303, Nirmal Towers, East Maredpally, Nehrunagar, Secunderabad, Hyderabad 500026, Telangana',
  email: SUPPORT_EMAIL,
  phone: '+91 63016 47629',
  /** The contact address (not the registered office), shown on the Contact page */
  address: 'G-10, A Block, G.K. Habitat Royale, Yapral, Secunderabad, Hyderabad, Telangana 500087, India',
  website: 'https://partner.clozest.in',
  /** The customer app, where customers find salons and book */
  customerSite: 'https://clozest.in',
  /** The three plans' monthly prices, in rupees (Premanshu, 16 Dec 2026), and the free trial before them, which gives Pro (backend #142) */
  plans: { start: 499, grow: 999, pro: 1999 },
  trialDays: 30,
  /**
   * When the policies last changed (shown as a date in the reader's language; English: "25 December 2026"). The
   * backend's app.policy.partner-version is the same date: changing the privacy policy changes both, and everyone is
   * asked to agree again.
   */
  policiesUpdated: '2026-12-25',
} as const

/**
 * Whether customers can get the Clozest app on Google Play. Until then nobody who opens a salon's link can book, so what
 * the partner app shares (messages, the poster) invites them to look, not to book. Turn it on the day the app is there:
 * all the booking words come back.
 */
export const CUSTOMER_APP_ON_PLAY: boolean = false

/** A plan's monthly price as the policies show it, with en-IN grouping: "499", "1,999" (never "1999"). */
export function planPrice(plan: keyof typeof BUSINESS.plans): string {
  return BUSINESS.plans[plan].toLocaleString('en-IN')
}

/** "Clozest is operated by Clozest Network Private Limited." — the line every public page carries. */
export const OPERATED_BY = `${BUSINESS.brand} is operated by ${BUSINESS.operator}.`

/** The phone number as a dialler and WhatsApp take it: digits only, with the country code (916301647629). */
const PHONE_DIGITS = BUSINESS.phone.replace(/\D/g, '')

/** "Call us": opens the phone's dialler with our number (a plain link: it works outside the app's screens too). */
export const CALL_US = `tel:+${PHONE_DIGITS}`

/**
 * "WhatsApp us": a chat with our number, the message already typed (the screen they were on, the shop code), so
 * someone who can't type much only taps Send. WhatsApp opens on the phone; on a computer, WhatsApp Web.
 */
export function whatsappUs(text?: string): string {
  return whatsappTo(PHONE_DIGITS, text)
}

/** A WhatsApp chat with any Indian number (10 digits, or with 91 in front), the message already typed. */
export function whatsappTo(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, '')
  const full = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
