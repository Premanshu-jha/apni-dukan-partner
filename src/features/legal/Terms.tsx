import { Link } from 'react-router'
import { BUSINESS, planPrice } from '../../lib/business'
import { useT } from '../../i18n'
import { LegalPage, Section } from './LegalPage'

/** The terms of service for salons: owners, helpers and staff using the partner app. */
export function Terms() {
  const t = useT()
  return (
    <LegalPage path="/terms" title={t('about.termsTitle')} updated={BUSINESS.policiesUpdated} englishOnly>
      <p className="text-sm text-muted">
        These terms are an agreement between you and {BUSINESS.operator} (CIN {BUSINESS.cin}, registered
        office: {BUSINESS.registeredOffice}), which runs {BUSINESS.brand} (the partner app at {BUSINESS.website}{' '}
        and the customer app at {BUSINESS.customerSite}). By using the partner app you accept them.
      </p>

      <Section title="The service">
        <p>
          {BUSINESS.brand} lets customers near your salon find it and book a time, and lets you manage bookings,
          walk-ins, staff, hours, services and offers. Your salon provides the haircut or other service and is
          responsible for it, its price and its quality.
        </p>
      </Section>

      <Section title="Your account and your salon">
        <ul>
          <li>You sign in with your own mobile number, and keep your phone and codes safe.</li>
          <li>You must be 18 or over to register a salon.</li>
          <li>
            A salon goes live only after a person at Clozest checks its photos and video and approves it. The details,
            photos, video and any documents you give must be true and your salon's own.
          </li>
          <li>
            Once it is approved, your salon has a page on clozest.in that anyone with the link can open. It shows your
            salon&apos;s public details, as the privacy policy says.
          </li>
          <li>
            The owner decides who helps run the salon in the app (helpers and staff) and is responsible for what they
            do in it.
          </li>
        </ul>
      </Section>

      <Section title="Customers and bookings">
        <ul>
          <li>Customers book for free and pay you at the salon. {BUSINESS.brand} takes no payment from them.</li>
          <li>Keep your hours, services and prices up to date, and honour the bookings you accept.</li>
          <li>Use customers' names and booking details only to serve their bookings.</li>
          <li>
            You let Clozest send a WhatsApp thank-you automatically, naming your salon, to walk-ins who said yes. When
            your plan includes come-back reminders and birthday wishes, Clozest sends them in the Clozest app to your
            customers who use it. Messages about your offers go in the Clozest app between 9 AM and 9 PM, at most one a
            week to each customer. Customers can stop your salon&apos;s messages, and we don&apos;t tell you who.
          </li>
        </ul>
      </Section>

      <Section title="The subscription">
        <ul>
          <li>
            After a free trial of {BUSINESS.trialDays} days from approval, the salon pays for one of three plans:{' '}
            <strong>
              Clozest Start ₹{planPrice('start')} a month, Clozest Grow ₹{planPrice('grow')} a month or Clozest Pro ₹
              {planPrice('pro')} a month
            </strong>
            , paid in advance through Razorpay, or through Google Play in the Play Store app. The free trial gives
            everything in Clozest Pro.
          </li>
          <li>
            If the trial ends unpaid, the salon has Clozest Start's features and keeps all its data. Start is not free:
            it is ₹{planPrice('start')} a month. A salon paying in the Play Store app keeps Clozest Grow's features for
            the 3 days after its trial ends, then has Start's.
          </li>
          <li>
            If a month is not paid within 3 days of its start, the salon is hidden from customers and takes no new
            online bookings until it pays, and has Clozest Start's features until then, keeping all its data. Bookings
            already made stay.
          </li>
          <li>
            Every plan, and the free trial, includes one WhatsApp thank-you to each new walk-in who says yes, sent once
            from Clozest's number, naming your salon, with a link to your salon's page on clozest.in. It doesn't go to
            customers who use the Clozest app, and none goes by SMS instead. On a busy day it may go the next day, and
            Clozest can't promise every one is delivered. Come-back reminders and birthday wishes come with Clozest
            Grow and Pro, in the Clozest app.
          </li>
          <li>
            Tick the WhatsApp box only when the customer has said yes to the question shown in the app, never for
            anyone under 18, and type only the customer's own number, as they give it. Clozest may hold or stop your
            salon's WhatsApp thank-yous if the ticks look wrong.
          </li>
          <li>
            Clozest Grow, Pro and the free trial let you add your own words, pictures and one social media link to
            come-back reminders and birthday wishes, and Clozest Pro and the free trial also to an ad for your salon.
            They are your responsibility: they must be true, lawful and not
            offensive. Use only your own pictures: no film stars and nothing copied. Ask everyone whose face is seen,
            and a parent if they are under 18. Tick the box if a picture, or part of it, was made with AI, and never
            show it as your own work. Put no phone number, link, price or discount in the words or the picture: use
            &quot;Show my number&quot;, the link row and Offers.
          </li>
          <li>
            Link only to your own page. You are responsible for what it shows, now and later, songs and people&apos;s
            faces included. An automatic check looks at your own pictures and words before customers see them. Clozest
            may check, refuse or remove any words, picture or link at any time. If customers tell us that a card or an ad
            isn&apos;t right to show, Clozest may hide it until a person has looked. You can see this on the card,
            and we usually send you a message too.
          </li>
          <li>
            <strong>Your ad.</strong> Clozest Pro and the free trial include &quot;Featured nearby&quot;: an ad for your
            salon in the Clozest app, marked &quot;Ad&quot;, for people within 2 km who haven&apos;t booked or saved
            your salon on Clozest. Salons take turns, and nobody can pay to be shown more. If your salon is first or
            second in a person&apos;s list, that person gets your ad on Home only when no other ad is near. It
            isn&apos;t shown while your bookings are paused, and not on Home while you have no free time in the coming
            days. Clozest doesn&apos;t promise how many people see it or book. The prices in it come from your price
            list: honour them. Your customers can also see other salons&apos; ads, but never on your page.
          </li>
          <li>
            You can change plan in the app once your payments are up to date. A bigger plan starts at once; a smaller
            one starts from the next payment date.
          </li>
          <li>
            Grow and Pro have features that Start doesn't. Your plan's name is never shown to customers, and your plan
            never changes your place in the salon list.
          </li>
          <li>
            Changing plan, cancelling and refunds follow the{' '}
            <Link to="/refunds" className="text-link underline">
              refund and cancellation policy
            </Link>
            .
          </li>
        </ul>
      </Section>

      <Section title="Fair use">
        <p>
          Don't misuse {BUSINESS.brand}: no fake salons, bookings or details, harassment of customers, or attempts to
          break or overload the service. We can suspend salons or accounts that do.
        </p>
      </Section>

      <Section title="Liability">
        <p>
          {BUSINESS.brand} is provided as it is. As far as the law allows, {BUSINESS.operator} is not liable for losses
          from the service being unavailable for a while, and its liability to a salon is limited to the subscription
          paid in the last month.
        </p>
      </Section>

      <Section title="Law and disputes">
        <p>
          These terms follow the laws of India. Disputes go to the courts of Hyderabad, Telangana. Write to us first (
          <Link to="/contact" className="text-link underline">
            Contact
          </Link>
          ); most things can be sorted out quickly.
        </p>
      </Section>

      <Section title="Changes">
        <p>When these terms change, the date at the top changes, and important changes are told in the app.</p>
      </Section>
    </LegalPage>
  )
}
