import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BUSINESS, planPrice } from '../../lib/business'
import { useT } from '../../i18n'
import { LegalPage, policyDate, Section } from './LegalPage'

/** Another company's page: beside the app, never in its place */
const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-link underline">
    {children}
  </a>
)

/** The terms of service for salons: owners, helpers and staff using the partner app. */
export function Terms() {
  const t = useT()
  return (
    <LegalPage path="/terms" title={t('about.termsTitle')} updated={BUSINESS.termsUpdated} englishOnly>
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
        <p>
          The app uses Google Maps. When you use the map,{' '}
          <Out href="https://maps.google.com/help/terms_maps/">Google's terms for Maps</Out> and{' '}
          <Out href="https://policies.google.com/privacy">Google's privacy policy</Out> apply too, as they stand at
          the time.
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
          <li>
            Your salon needs a number customers can call. The owner chooses it, and everyone can see it before they
            book. Without one, your salon takes no new online bookings and isn't in the salon list, as when you pause
            bookings. Bookings already made stay. If your salon was approved before{' '}
            {policyDate(BUSINESS.policiesUpdated, 'en')}, this starts on the day we tell you in the app, at least 7
            days after that date.
          </li>
          <li>
            What you put on your salon's page must be true and kept up to date. Say "Women staff" only for women who
            work there now and said yes to customers seeing "Woman" under their name. Take it off as soon as one of
            them asks, or leaves. If a customer tells us it isn't true, we may hide it while we check, and we ask you.
          </li>
          <li>
            Work photos must show your salon's own work, not copied and not made with AI. Everyone in them must be 18
            or older and have agreed that anyone may see the photo on Clozest. If that person asks you to remove it,
            remove it at once. We may hide or remove a photo at any time, also at once when we are told that it shows
            nudity, a faked picture, someone under 18 or a person who doesn't want it shown.
          </li>
          <li>
            Your price group (Pocket-friendly, Mid-range or Higher-priced) comes from your own list prices for common
            services, compared with price ranges we set. You see them under "Price group", "How?". You get the middle
            group; offers and prices marked "from" don't count. For 7 days after your salon goes live, it follows your
            corrections at once. Later it moves only after new prices have stood for 30 days, or when our team
            corrects it. With too few common services you have none. If it looks wrong, tell us and a person looks.
            Nobody can pay to change it.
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
          <li>
            If a customer writes "I can't find the salon", please answer at once. If nobody answers within 3 minutes,
            a cancel or a missed visit doesn't count for the customer, once in 90 days, and the customer can move the
            booking once to a later time. You can still free the time.
          </li>
          <li>
            If a customer chose a woman, ask the customer before you give the booking to someone customers don't see
            as "Woman". We tell the customer that you said they agreed. If that isn't so, they can cancel without it
            counting as late.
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
            Clozest Grow, Pro and the free trial let you add your own words and pictures to come-back reminders and
            birthday wishes. They are your responsibility: they must be true, lawful and not offensive. Use only your
            own pictures: no film stars and nothing copied. Ask everyone whose face is seen. Show nobody under 18.
            Tick the box if a picture, or part of it, was made with AI, and never show it as your own work. Put no
            phone number, link, price or discount in the words or the picture.
          </li>
          <li>
            An automatic check looks at your own pictures and words before customers see them. Clozest may check,
            refuse or remove any words or picture at any time. If customers tell us that a card or a photo isn't right
            to show, Clozest may hide it until a person has looked. We usually tell you, sometimes only after we have
            looked.
          </li>
          <li>
            <strong>Loyalty.</strong> On Clozest Pro and in the free trial, your salon gives customers a loyalty
            reward: every 6th visit is 50% off, unless the owner changes it or switches it off. In the Salon tab,
            under "Loyalty", the owner can choose from every 4th to every 10th visit, and from 10% to 100% off. The full rule is there too.
            Your salon pays for this discount, not Clozest. When loyalty ends at your salon, for example when you
            leave Pro or the free trial ends, no new visits count. A reward a customer has already earned stays good
            for 30 days, and a booking made with it keeps the discount. If your salon cancels that booking after those
            30 days, the customer can use the reward for 30 more days.
          </li>
          <li>
            You can change plan in the app once your payments are up to date. A bigger plan starts at once; a smaller
            one starts from the next payment date.
          </li>
          <li>
            Grow and Pro have features that Start doesn't. Your plan's name is never shown to customers. The salon
            list is nearest first: your plan, your rating and your price group never change your place in it, and
            nobody can pay to move up.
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
