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
    expect(screen.getByText(/₹500 a month per salon, after a free trial of 30 days/)).toBeInTheDocument()
    expect(screen.getByText(/The trial starts when the field team approves your salon/)).toBeInTheDocument()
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
    expect(screen.getByText(/stop Clozest's AutoPay in your UPI app .* or with your bank, or\s+write to us and we'll stop it/)).toBeInTheDocument()
    expect(screen.getByText(/Customers pay Clozest nothing/)).toBeInTheDocument()
    // Cancelling never points to an in-app button that doesn't exist yet
    expect(document.body.textContent).not.toMatch(/partner app or/)
  })

  it('Terms: the subscription, the 3-day lapse, and customers paying the salon', () => {
    at('/terms', <Terms />)
    expect(screen.getByText(/the subscription is ₹\s*500 a month, paid in advance through Razorpay/)).toBeInTheDocument()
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

  it('the grievance officer can be written to or called: the support number, as a phone link', () => {
    at('/contact', <Contact />)
    const officer = screen.getByText((_, el) => el?.tagName === 'P' && (el.textContent ?? '').includes(`write to ${BUSINESS.grievanceOfficer}, Director`))
    expect(officer).toHaveTextContent(`at ${BUSINESS.email} or call ${BUSINESS.phone}.`)
    expect(officer.querySelector('a[href^="tel:"]')).toHaveAttribute('href', 'tel:+916301647629')
  })

  it('Privacy: customers never see the owner\'s phone, email or documents', () => {
    at('/privacy', <Privacy />)
    expect(screen.getByText(/never the\s+owner's phone, email or documents/)).toBeInTheDocument()
    expect(screen.getByText(/an owner closes or hands over the salon first\)\.$/)).toBeInTheDocument()
    expect(screen.getByText('Last updated: 10 December 2026')).toBeInTheDocument()
    expect(screen.getByText(/process data outside India/)).toBeInTheDocument()
  })

  it('Contact gives an email, a phone to tap and the address, and points to More → Write to support', () => {
    at('/contact', <Contact />)
    expect(screen.getAllByRole('link', { name: BUSINESS.email })[0]).toHaveAttribute('href', `mailto:${BUSINESS.email}`)
    // Twice: the phone line and the grievance officer's line
    expect(screen.getAllByRole('link', { name: BUSINESS.phone }).map((a) => a.getAttribute('href'))).toEqual(['tel:+916301647629', 'tel:+916301647629'])
    expect(screen.getByText(new RegExp(BUSINESS.address))).toBeInTheDocument()
    // The full contact address, with its PIN code: Razorpay's website check wants a full address
    expect(BUSINESS.address).toMatch(/G-10, A Block, G\.K\. Habitat Royale, Yapral, Secunderabad, Hyderabad, Telangana 500087/)
    expect(screen.getByText('Write to support')).toBeInTheDocument()
    // The company runs Clozest; the grievance officer is a named person (IT Rules), with his role
    expect(screen.getByText(new RegExp(`^${BUSINESS.operator} \\(Clozest\\)`))).toBeInTheDocument()
    expect(document.body.textContent).toContain('write to Premanshu Jha, Director, at')
    expect(document.body.textContent).toContain('We acknowledge a complaint within 24 hours and resolve it within 15 days.')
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
    // The price and the trial: the same figures, in the Hindi sentence
    const price = hi.priceLine.replace('{price}', '500').replace('{days}', '30')
    expect(price).toMatch(/₹500/)
    expect(screen.getByText(price)).toBeInTheDocument()
    expect(screen.getByText(hi.priceNoGst.replace('{price}', '500'))).toBeInTheDocument()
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
    expect(screen.getByText(te.contactPhone)).toBeInTheDocument()
    // Twice: the phone line and the grievance officer's line
    expect(screen.getAllByRole('link', { name: BUSINESS.phone }).map((a) => a.getAttribute('href'))).toEqual(['tel:+916301647629', 'tel:+916301647629'])
    expect(screen.getAllByRole('link', { name: BUSINESS.email })[0]).toHaveAttribute('href', `mailto:${BUSINESS.email}`)
    expect(screen.getByText(new RegExp(BUSINESS.address))).toBeInTheDocument()
    expect(screen.getByText(words('te', 'help').writeToSupport)).toBeInTheDocument()
    expect(document.body.textContent).toContain(words('te', 'app').tabMore)
    expect(document.body.textContent).toContain('డైరెక్టర్ Premanshu Jha గారికి')
    expect(document.body.textContent).not.toMatch(/Write or call|Grievance officer|Signed in\?/)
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
      'Google Play', 'Razorpay', 'Anthropic']) {
      expect(text).toContain(name)
    }
    expect(text).toMatch(/their mobile number only until the booking is over/)
    expect(text).toMatch(/When a salon is closed, the owner's name, the address, the documents, the photos and video, and the staff's names and photos are removed from Clozest at once/)
    expect(text).toMatch(/locked, encrypted copy of what was removed is kept for one year/)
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
    'in %s, the policy names WhatsApp: who gets the chats (Meta, 360dialog), messages collected, kept without details after deleting',
    async (lang) => {
      const privacy = words(lang, 'privacy')
      expect(privacy.shareWhatsApp).toBeTruthy()
      for (const name of ['Meta (WhatsApp)', '360dialog', 'WhatsApp Business']) expect(privacy.shareWhatsApp).toContain(name)
      expect(privacy.collectWork).toContain('WhatsApp')
      // Latin brand names never take a case ending glued to them
      for (const s of [privacy.shareWhatsApp, privacy.collectWork]) expect(s).not.toMatch(/(Meta|WhatsApp|360dialog|Business)[^\s.,:;)]/)
      await act(async () => {
        await setLanguage(lang)
      })
      at('/privacy', <Privacy />)
      // In the list of who gets data, right after OpenStreetMap
      const item = screen.getByText(privacy.shareWhatsApp)
      expect(item.tagName).toBe('LI')
      expect(item.previousElementSibling).toHaveTextContent(privacy.shareOsm)
      expect(screen.getByText(privacy.collectWork)).toBeInTheDocument()
      const keep = screen.getByText((_, el) => el?.tagName === 'P' && (el.textContent ?? '').startsWith(privacy.keepClose.split('{tab}')[0]))
      expect(keep.textContent).toMatch(/ticket|టికెట్|टिकट|டிக்கெட்|ಟಿಕೆಟ್|टिकिट/)
    },
  )
})
