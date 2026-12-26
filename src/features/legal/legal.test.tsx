import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { MemoryRouter } from 'react-router'
import { type Lang, resetLanguageForTests, setLanguage } from '../../i18n'
import { BUSINESS, OPERATED_BY } from '../../lib/business'
import { useSession } from '../../store/session'
import { About } from './About'
import { Contact } from './Contact'
import { Delivery } from './Delivery'
import { Privacy } from './Privacy'
import { Refunds } from './Refunds'
import { Terms } from './Terms'

function at(path: string, page: React.ReactNode) {
  render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>)
}

const words = (lang: string, area: string) =>
  JSON.parse(readFileSync(join(process.cwd(), `src/i18n/${lang}/${area}.json`), 'utf8')) as Record<string, string>

describe('public pages', () => {
  beforeEach(() => useSession.setState({ status: 'signedOut', user: null }))
  afterEach(() => {
    resetLanguageForTests()
    window.localStorage.clear()
  })

  it.each([
    ['/about', <About key="a" />, 'Clozest for salons'],
    ['/contact', <Contact key="c" />, 'Contact us'],
    ['/terms', <Terms key="t" />, 'Terms of service'],
    ['/privacy', <Privacy key="p" />, 'Privacy policy'],
    ['/refunds', <Refunds key="r" />, 'Refunds and cancellation'],
    ['/delivery', <Delivery key="d" />, 'Shipping and delivery'],
  ])('%s says who runs Clozest and links to the other pages, itself not as a link', (path, page, title) => {
    at(path, page)
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    expect(screen.getByText(OPERATED_BY)).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'About Clozest' })
    const links = Array.from(nav.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    expect(links).toHaveLength(5)
    expect(links).not.toContain(path)
    expect(nav.querySelector('[aria-current="page"]')).not.toBeNull()
  })

  it('About (the front page) shows the logo, the price, the trial and how salons pay, and that customers pay nothing', () => {
    at('/about', <About />)
    expect(screen.getByText('Clozest Partner', { selector: '.sr-only' })).toBeInTheDocument()
    // The three plans as rows of one card: name, then price, all for one salon after the free days
    expect(screen.getByRole('heading', { level: 3, name: 'Free for 30 days, with everything in Pro' })).toBeInTheDocument()
    expect(screen.getByText('Then, for one salon:')).toBeInTheDocument()
    expect(screen.getAllByRole('term').map((x) => [x.textContent, x.nextElementSibling!.textContent])).toEqual([['Clozest Start', '₹499 a month'], ['Clozest Grow', '₹999 a month'], ['Clozest Pro', '₹1,999 a month']])
    expect(screen.getByText(/a bigger plan starts today, and you pay the difference for the days left/)).toBeInTheDocument()
    expect(screen.getByText('These are the full prices: no GST is added.')).toBeInTheDocument()
    // The single price is gone, and ₹1,999 always has its comma
    expect(document.body.textContent).not.toMatch(/₹500|1999/)
    expect(screen.getByText(/The trial starts when our team approves your salon/)).toBeInTheDocument()
    expect(screen.getByText(/UPI AutoPay .*card or netbanking, through Razorpay/)).toBeInTheDocument()
    expect(screen.getByText(/Cancel any time: you keep the month already paid, and nothing more is taken/)).toBeInTheDocument()
    expect(screen.getByText(/Customers book on Clozest for free and pay nothing to Clozest/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in or sign up' })).toHaveAttribute('href', '/signin')
    expect(screen.getByText(/no GST is added/)).toBeInTheDocument()
    expect(screen.getByText(/we tell you before the first payment/)).toBeInTheDocument()
    expect(screen.getByText(/the owner adds pay nothing/)).toBeInTheDocument()
  })

  it('About: signed in, the button opens the salon; while the session is starting, no button at all', () => {
    useSession.setState({ status: 'signedIn' })
    const { unmount } = render(<MemoryRouter initialEntries={['/about']}><About /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Open my salon' })).toHaveAttribute('href', '/')
    unmount()
    useSession.setState({ status: 'starting' })
    at('/about', <About />)
    expect(screen.queryByRole('link', { name: /Sign in or sign up|Open my salon/ })).toBeNull()
  })

  it('the refund policy: no refunds, and cancelling stops payment from the next month', () => {
    at('/refunds', <Refunds />)
    expect(screen.getByText(/Subscription payments are not refunded/)).toBeInTheDocument()
    expect(screen.getByText(/including for a month that has already started/)).toBeInTheDocument()
    expect(screen.getByText(/You keep the month already paid; nothing more is charged after you cancel/)).toBeInTheDocument()
    expect(screen.getByText(/keeps taking online bookings until the end of the month already paid/)).toBeInTheDocument()
    // M2: the app's own Stop AutoPay first; never "write to us" to stop it (the button works)
    expect(screen.getByText(/^Cancel any time: tap Stop AutoPay on the Subscription page in the app, or stop Clozest's AutoPay in your UPI\s+app \(PhonePe, Google Pay, Paytm…\) or with your bank\.$/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/write to us and we'll stop it/)
    expect(screen.getByText(/Customers pay Clozest nothing/)).toBeInTheDocument()
    // The policy's own words (docs/policy/drafts.md 2.3), every bullet and paragraph exactly
    const texts = Array.from(document.querySelectorAll('article li, article p')).map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim())
    for (const line of [
      "Customers pay Clozest nothing. Salons pay for one of three plans after a free trial of 30 days: Clozest Start ₹499 a month, Clozest Grow ₹999 a month or Clozest Pro ₹1,999 a month, through Razorpay (UPI AutoPay, card or netbanking), or through Google Play in the Play Store app. The month is paid at its start.",
      "A bigger plan starts today. You pay now the difference for the days left until your next payment date, worked out by the day and rounded down to the rupee. The app shows the amount before you pay. From your next payment date the new plan's price is taken.",
      "With UPI AutoPay or netbanking this is two steps: first pay the difference, then approve a new AutoPay (with your UPI PIN, or in your bank). Your old AutoPay stops only after the new one is approved. If you don't approve it, you keep the bigger plan until your next payment date; then your old AutoPay and plan go on.",
      "If your month was paid without AutoPay, it is the same two steps. If you don't set up the new AutoPay, nothing more is taken, and your paid month, on the bigger plan, ends on its date.",
      "With a card, it is one step: you pay the difference, and your card's AutoPay changes to the new price by itself.",
      "A smaller plan starts from your next payment date. Until then you keep the bigger plan. Nothing is refunded.",
      // Pooja's H1/M4 (18 Dec), ahead of drafts.md
      "In the free trial, once you have set up AutoPay, changing plan adds nothing to pay: the trial goes on as before, and the plan you pick is paid when it ends. With UPI or netbanking you approve a new AutoPay, with its ₹5 check (above). Without AutoPay, you simply pick the plan when you set it up.",
      "When you set up AutoPay before its first payment day (in the free trial, before a paid month ends, or for a plan change), Razorpay takes ₹5 to check your AutoPay and gives it back to you automatically. It is not a payment for your plan.",
      "A plan change can't start in the last 25 hours before a payment, because your bank has already been told the amount; you can change plan again once that payment is in. In the Play Store app, Google Play works out the amount and shows the new price, and anything to pay today, before you confirm.",
      "Subscription payments are not refunded, including for a month that has already started, whether or not the salon took bookings in it. This includes the difference paid for a bigger plan, and the rest of a month when you move to a smaller plan.",
      "We refund a payment in full, without you asking, if we take two payments for the same month, a difference after its plan change was cancelled or replaced, or a payment after your AutoPay was stopped through Clozest, your salon was closed or your account was deleted. We start the refund at once; your bank or UPI app shows it in a few working days.",
      "Payments through Google Play follow Google Play's own refund rules.",
      "Paid through Google Play? Cancel in the Play Store (Subscriptions).",
    ]) {
      expect(texts).toContain(line)
    }
    expect(screen.getByRole('heading', { level: 2, name: 'Changing plan' })).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/₹500|1999/)
  })

  it('Terms: the subscription, the 3-day lapse, and customers paying the salon', () => {
    at('/terms', <Terms />)
    // The policy's own words (docs/policy/drafts.md 2.2), every bullet exactly
    const texts = Array.from(document.querySelectorAll('article li')).map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim())
    for (const line of [
      "After a free trial of 30 days from approval, the salon pays for one of three plans: Clozest Start ₹499 a month, Clozest Grow ₹999 a month or Clozest Pro ₹1,999 a month, paid in advance through Razorpay, or through Google Play in the Play Store app. The free trial gives everything in Clozest Pro.",
      "If the trial ends unpaid, the salon has Clozest Start's features and keeps all its data. Start is not free: it is ₹499 a month. A salon paying in the Play Store app keeps Clozest Grow's features for the 3 days after its trial ends, then has Start's.",
      "If a month is not paid within 3 days of its start, the salon is hidden from customers and takes no new online bookings until it pays, and has Clozest Start's features until then, keeping all its data. Bookings already made stay.",
      "Every plan, and the free trial, includes one WhatsApp thank-you to each new walk-in who says yes, sent once from Clozest's number, naming your salon, with a link to your salon's page on clozest.in. It doesn't go to customers who use the Clozest app, and none goes by SMS instead. On a busy day it may go the next day, and Clozest can't promise every one is delivered. Come-back reminders and birthday wishes come with Clozest Grow and Pro, in the Clozest app.",
      "You can change plan in the app once your payments are up to date. A bigger plan starts at once; a smaller one starts from the next payment date.",
      "Grow and Pro have features that Start doesn't. Your plan's name is never shown to customers, and your plan never changes your place in the salon list.",
      "Changing plan, cancelling and refunds follow the refund and cancellation policy.",
      "You let Clozest send a WhatsApp thank-you automatically, naming your salon, to walk-ins who said yes. When your plan includes come-back reminders and birthday wishes, Clozest sends them in the Clozest app to your customers who use it. Messages about your offers go in the Clozest app between 9 AM and 9 PM, at most one a week to each customer. Customers can stop your salon's messages, and we don't tell you who.",
    ]) {
      expect(texts).toContain(line)
    }
    expect(document.body.textContent).not.toMatch(/₹500|1999/)
    expect(screen.getByText(/not paid within 3 days of its start, the salon is hidden from customers/)).toBeInTheDocument()
    expect(screen.getByText(/Customers book for free and pay you at the salon/)).toBeInTheDocument()
    expect(screen.getByText(/is responsible for what they\s+do in it/)).toBeInTheDocument()
    // Who we are: the company, its CIN and registered office (as on the Certificate of Incorporation)
    const intro = screen.getByText(/^These terms are an agreement/).textContent
    expect(intro).toContain(
      `an agreement between you and Clozest Network Private Limited (CIN U62099TS2026PTC226997, registered office: ${BUSINESS.registeredOffice}), which runs Clozest (`,
    )
    expect(intro).toContain('and the customer app at https://clozest.in). By using')
    expect(intro).toContain('(the partner app at https://partner.clozest.in and the customer')
  })

  it('the grievance officer can be written to or called: the support number, as text', () => {
    at('/contact', <Contact />)
    const officer = screen.getByText((_, el) => el?.tagName === 'P' && (el.textContent ?? '').includes(`write to ${BUSINESS.grievanceOfficer}, Director`))
    expect(officer).toHaveTextContent(`at ${BUSINESS.email} or call ${BUSINESS.phone}.`)
    expect(officer.querySelector('a[href^="tel:"], a[href^="mailto:"]')).toBeNull()
  })

  it('Privacy: customers see the owner\'s phone only when it is turned on, and never the email or documents', () => {
    at('/privacy', <Privacy />)
    expect(screen.getByText(/Customers see the owner's phone number only if the owner turns on "Show my number".*They never see the owner's email or documents/)).toBeInTheDocument()
    expect(screen.getByText(/Your salon also has a page on clozest\.in/)).toBeInTheDocument()
    expect(screen.getByText(/an owner closes or hands over the salon first\)\.$/)).toBeInTheDocument()
    expect(screen.getByText('Last updated: 25 December 2026')).toBeInTheDocument()
    expect(screen.getByText(/process data outside India/)).toBeInTheDocument()
  })

  it('Contact gives the phone and email as text with Copy, never a call or WhatsApp button, and the addresses', () => {
    at('/contact', <Contact />)
    // Twice each: customer care's line and the grievance officer's
    for (const text of [BUSINESS.phone, BUSINESS.email]) expect(screen.getAllByText(text)).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Copy: Customer care' })).toBeInTheDocument()
    expect(document.querySelector('a[href^=\"tel:\"], a[href^=\"mailto:\"], a[href*=\"wa.me\"]')).toBeNull()
    expect(screen.getByText(new RegExp(BUSINESS.address))).toBeInTheDocument()
    // The full contact address, with its PIN code: Razorpay's website check wants a full address
    expect(BUSINESS.address).toMatch(/G-10, A Block, G\.K\. Habitat Royale, Yapral, Secunderabad, Hyderabad, Telangana 500087/)
    expect(screen.getByText("Can't sign in? Write or call us with your mobile number, and we'll help.")).toBeInTheDocument()
    // The company runs Clozest; the grievance officer is a named person (IT Rules), with his role
    expect(screen.getByText(new RegExp(`^${BUSINESS.operator} \\(Clozest\\)`))).toBeInTheDocument()
    expect(document.body.textContent).toContain('write to Premanshu Jha, Director, at')
    expect(document.body.textContent).toContain('We acknowledge a complaint within 24 hours, give you its number, and resolve it within 7 days.')
    // The company's CIN and registered office, besides the contact address
    expect(screen.getByText('Contact address')).toBeInTheDocument()
    expect(screen.getByText('U62099TS2026PTC226997')).toBeInTheDocument()
    expect(screen.getByText(BUSINESS.registeredOffice)).toBeInTheDocument()
    expect(BUSINESS.registeredOffice).toMatch(/Nirmal Towers, East Maredpally, Nehrunagar, Secunderabad, Hyderabad 500026/)
  })

  it('Delivery: nothing is shipped; the subscription starts once paid', () => {
    at('/delivery', <Delivery />)
    expect(screen.getByText(/We sell and ship no physical goods/)).toBeInTheDocument()
    expect(screen.getByText(/starts as soon as it is paid/)).toBeInTheDocument()
  })

  it('About in Hindi: picked on the page (under the logo, kept as the phone\'s choice), every text in Hindi, the amounts unchanged', async () => {
    const hi = words('hi', 'about')
    at('/about', <About />)
    const picker = screen.getByRole('group', { name: 'Choose your language' })
    // Under the logo and the tagline, before everything else
    expect(screen.getByText('Near You. For You.').compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'हिन्दी' }))
    expect(await screen.findByRole('heading', { level: 1, name: hi.title })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'हिन्दी' })).toHaveAttribute('aria-pressed', 'true')
    expect(window.localStorage.getItem('language')).toBe('hi')
    // The price and the trial: the same figures, in Hindi words
    expect(screen.getByRole('heading', { level: 3, name: hi.priceFree.replace('{days}', '30') })).toBeInTheDocument()
    expect(screen.getByText(hi.priceThen)).toBeInTheDocument()
    expect(screen.getAllByRole('definition').map((x) => x.textContent)).toEqual(['₹499 महीना', '₹999 महीना', '₹1,999 महीना'])
    expect(screen.getByText(hi.priceNoGst)).toBeInTheDocument()
    expect(screen.getByText(hi.priceChange)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: hi.priceTitle })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: hi.signInOrUp })).toHaveAttribute('href', '/signin')
    expect(screen.getByRole('link', { name: hi.customersRefundLink })).toHaveAttribute('href', '/refunds')
    // Nothing of the English page is left, but the tagline and who runs Clozest stay in English
    expect(document.body.textContent).not.toMatch(/What you get|Online bookings|Cancel any time|Questions\?|Sign in or sign up/)
    expect(screen.getByText('Near You. For You.')).toBeInTheDocument()
    expect(screen.getByText(OPERATED_BY)).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: words('hi', 'misc').legalNavAria })).toBeInTheDocument()
  })

  it('About offers the languages only to someone signed out (signed in, it is under More)', () => {
    useSession.setState({ status: 'signedIn' })
    at('/about', <About />)
    expect(screen.queryByRole('group', { name: 'Choose your language' })).toBeNull()
  })

  it('Contact in Telugu: the words translated, the email, phone and address as they are', async () => {
    const te = words('te', 'about')
    await act(async () => {
      await setLanguage('te')
    })
    at('/contact', <Contact />)
    expect(screen.getByRole('heading', { level: 1, name: te.contactTitle })).toBeInTheDocument()
    expect(screen.getByText(words('te', 'help').customerCare)).toBeInTheDocument()
    for (const text of [BUSINESS.phone, BUSINESS.email]) expect(screen.getAllByText(text)).toHaveLength(2)
    expect(screen.getByText(new RegExp(BUSINESS.address))).toBeInTheDocument()
    expect(screen.getByText(words('te', 'help').cantSignIn)).toBeInTheDocument()
    expect(document.body.textContent).toContain('డైరెక్టర్ Premanshu Jha గారికి')
    expect(document.body.textContent).not.toMatch(/Can't sign in|Grievance officer|Signed in\?/)
  })

  it.each([
    ['/terms', <Terms key="t" />, 'termsTitle', 'Law and disputes'],
    ['/refunds', <Refunds key="r" />, 'refundsTitle', 'Cancelling'],
    ['/delivery', <Delivery key="d" />, 'deliveryTitle', 'Nothing is shipped'],
  ])('%s: the policy stays in English; in another language its title and links are translated and a line says the English applies', async (path, page, title, english) => {
    const en = words('en', 'about')
    const { unmount } = render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>)
    expect(screen.queryByText(en.englishApplies)).toBeNull()
    expect(screen.queryByRole('note')).toBeNull()
    unmount()

    const ta = words('ta', 'about')
    await act(async () => {
      await setLanguage('ta')
    })
    at(path, page)
    expect(screen.getByRole('heading', { level: 1, name: ta[title] })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(ta.englishApplies)
    const policy = screen.getByRole('heading', { level: 2, name: english })
    expect(policy.closest('[lang="en"]')).not.toBeNull()
    expect(screen.getByText(OPERATED_BY)).toHaveAttribute('lang', 'en')
    const nav = screen.getByRole('navigation', { name: words('ta', 'misc').legalNavAria })
    expect(nav).toHaveTextContent(words('ta', 'misc').legalContact)
  })

  it('the privacy policy is in the reader\'s language (DPDP notice), and says the English version applies', async () => {
    const te = words('te', 'privacy')
    await act(async () => {
      await setLanguage('te')
    })
    at('/privacy', <Privacy />)
    expect(screen.getByRole('heading', { level: 1, name: words('te', 'about').privacyTitle })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: te.customersTitle })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: te.breachTitle })).toBeInTheDocument()
    // Where to delete the account: the very words the app shows
    expect(screen.getByText(te.keepClose.replace('{tab}', words('te', 'app').tabMore)
      .replace('{delete}', words('te', 'profile').deleteMyAccount))).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(te.languageNote)
    expect(document.body.textContent).not.toMatch(/What we collect|Who we share it with/)
    expect(screen.getByText(OPERATED_BY)).toHaveAttribute('lang', 'en')
  })

  it('the privacy policy names every service that gets personal data, closing a salon, the locked copy, 18+ and breaches', () => {
    at('/privacy', <Privacy />)
    const text = document.body.textContent ?? ''
    // OpenStreetMap draws the map pictures: the map area looked at goes to it
    expect(text).toContain('OpenStreetMap, for map pictures: the map area you look at')
    for (const name of ['MSG91', 'Resend', 'Railway', 'Neon', 'Redis Cloud', 'Cloudflare R2', 'Google', 'Firebase',
      'Google Play', 'Razorpay']) {
      expect(text).toContain(name)
    }
    // The AI check of cards' pictures and words is named; the chat's files and the emails say how long they are kept
    expect(text).toContain('Anthropic, a company in the USA, for an automatic check of the pictures and words you add to your cards')
    expect(text).toContain("Emails to our support are kept in our support mailbox (Gmail)")
    // Walk-ins' numbers: shown until 12 months after the last visit; online numbers while the account and a visit exist
    expect(text).toContain("A walk-in's number, if they give it to you, shows until 12 months after their last visit at your salon.")
    expect(text).toContain("An online customer's number shows on their booking while it is ahead or in progress, and afterwards to the salon's owner only, for as long as they have a Clozest account and have visited your salon. An online customer's birthday, if they added it, is also shown to the owner only.")
    expect(text).not.toMatch(/only until the booking is over/)
    expect(text).toMatch(/When a salon is closed, the owner's name, the address, the documents, the business registration answer and number, the photos and video, the cards, the ad and their pictures, the staff's names and photos, and walk-ins' numbers are removed from Clozest at once/)
    expect(text).toContain("On Clozest Pro and in the free trial, the owner sees each staff member's visits and recorded income.")
    expect(text).toContain("and when we send a thank-you for your salon to walk-ins who said yes:")
    expect(text).toMatch(/locked, encrypted copy of what was removed is kept for one year/)
    expect(text).toContain('Payment records are kept for 8 years, as tax and company law require, then erased.')
    expect(text).toMatch(/only for people aged 18 or over/)
    expect(text).toMatch(/Data Protection Board of India as soon as we can/)
    expect(text).toMatch(/You → Delete my account/)
    expect(text).toContain('Clozest Network Private Limited is the data fiduciary')
  })

  it.each(['en', 'hi', 'mr', 'te', 'ta', 'kn'] as Lang[])(
    'in %s, Contact and Privacy name the company and the grievance officer (names in Latin script), with the times',
    async (lang) => {
      const contact = words(lang, 'about')
      const privacy = words(lang, 'privacy')
      await act(async () => {
        await setLanguage(lang)
      })
      const who = {
        brand: BUSINESS.brand,
        operator: BUSINESS.operator,
        earlierOperator: BUSINESS.earlierOperator,
        cin: BUSINESS.cin,
        office: BUSINESS.registeredOffice,
      }
      const fill = (s: string, values: Record<string, string>) =>
        Object.entries(values).reduce((text, [k, v]) => text.replaceAll(`{${k}}`, v), s)
      at('/contact', <Contact />)
      let text = document.body.textContent ?? ''
      expect(text).toContain(fill(contact.contactGrievanceMiddle, { officer: BUSINESS.grievanceOfficer }))
      expect(text).toContain(contact.contactGrievanceTimes)
      expect(text).toContain(`${BUSINESS.operator} (${BUSINESS.brand}), ${BUSINESS.address}`)
      expect(text).toContain(OPERATED_BY)
      expect(screen.getByText(contact.contactRegisteredOffice)).toBeInTheDocument()
      expect(text).toContain(BUSINESS.cin)
      expect(text).toContain(BUSINESS.registeredOffice)
      cleanup()
      at('/privacy', <Privacy />)
      text = document.body.textContent ?? ''
      expect(text).toContain(fill(privacy.intro, who))
      expect(text).toContain(fill(privacy.earlierData, who))
      expect(text).toContain(fill(privacy.whoWeAre, who))
      expect(fill(privacy.whoWeAre, who)).toContain(`CIN ${BUSINESS.cin}`)
      expect(text).toContain(fill(privacy.rightsWriteBefore, who))
      for (const s of [privacy.intro, privacy.whoWeAre, privacy.earlierData, privacy.rightsWriteBefore]) {
        // The company's name never takes a case ending glued to it: a space (or punctuation) follows it
        expect(fill(s, who)).not.toMatch(/Clozest Network Private Limited[^\s.,)]/)
      }
      expect(fill(contact.contactGrievanceMiddle, { officer: BUSINESS.grievanceOfficer })).not.toMatch(/Premanshu Jha[^\s.,)]/)
    },
  )

  it.each(['en', 'hi', 'mr', 'te', 'ta', 'kn'] as Lang[])(
    'in %s, the policy names WhatsApp: who gets the chats (Meta, MSG91), messages collected, kept without details after deleting',
    async (lang) => {
      const privacy = words(lang, 'privacy')
      expect(privacy.shareWhatsApp).toBeTruthy()
      for (const name of ['Meta (WhatsApp)', 'MSG91', 'WhatsApp Business']) expect(privacy.shareWhatsApp).toContain(name)
      expect(privacy.collectWork).toContain('WhatsApp')
      // Latin brand names never take a case ending glued to them
      for (const s of [privacy.shareWhatsApp, privacy.collectWork]) expect(s).not.toMatch(/(Meta|WhatsApp|MSG91|Business)[^\s.,:;)]/)
      await act(async () => {
        await setLanguage(lang)
      })
      at('/privacy', <Privacy />)
      // In the list of who gets data, after OpenStreetMap and the AI check
      const item = screen.getByText(privacy.shareWhatsApp)
      expect(item.tagName).toBe('LI')
      expect(item.previousElementSibling).toHaveTextContent(privacy.shareAi)
      expect(item.previousElementSibling?.previousElementSibling).toHaveTextContent(privacy.shareOsm)
      expect(screen.getByText(privacy.collectWork)).toBeInTheDocument()
      const keep = screen.getByText((_, el) => el?.tagName === 'P' && (el.textContent ?? '').startsWith(privacy.keepClose.split('{tab}')[0]))
      expect(keep).toBeInTheDocument()
      // Where the chat's files and the emails are kept, and for how long (Pooja's wording, Lakshmi's languages)
      expect(screen.getByText(privacy.keepChat)).toBeInTheDocument()
      expect(screen.getByText(privacy.keepDirect)).toBeInTheDocument()
    },
  )
})
