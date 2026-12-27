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
   * When the policies last changed (shown as a date in the reader's language; English: "27 December 2026"). The
   * backend's app.policy.partner-version is the same date: changing the privacy policy changes both, and everyone is
   * asked to agree again.
   */
  policiesUpdated: '2026-12-27',
  /**
   * When the salon's Terms last changed: the date on their page. It moves with policiesUpdated on the day of a release that changes both
   * (README, "The policy date").
   */
  termsUpdated: '2026-12-27',
  /**
   * The day inside the Terms ("If your salon was approved before …"): since when a salon needs a number customers can call. The
   * server's POLICY_PUBLIC_NUMBER_VERSION, and it stays when the policies get a new date.
   */
  numberRuleSince: '2026-12-27',
} as const

/** A plan's monthly price as the policies show it, with en-IN grouping: "499", "1,999" (never "1999"). */
export function planPrice(plan: keyof typeof BUSINESS.plans): string {
  return BUSINESS.plans[plan].toLocaleString('en-IN')
}

/** "Clozest is operated by Clozest Network Private Limited." — the line every public page carries. */
export const OPERATED_BY = `${BUSINESS.brand} is operated by ${BUSINESS.operator}.`

/** A WhatsApp chat with any Indian number (10 digits, or with 91 in front), the message already typed. */
export function whatsappTo(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, '')
  const full = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
