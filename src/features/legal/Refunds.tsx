import { Link } from 'react-router'
import { BUSINESS, planPrice } from '../../lib/business'
import { useT } from '../../i18n'
import { LegalPage, Section } from './LegalPage'

/** The refund and cancellation policy for the salon subscription (customers pay Clozest nothing). */
export function Refunds() {
  const t = useT()
  return (
    <LegalPage path="/refunds" title={t('about.refundsTitle')} updated={BUSINESS.policiesUpdated} englishOnly>
      <Section title="The monthly subscription">
        <p>
          Customers pay Clozest nothing. Salons pay for one of three plans after a free trial of {BUSINESS.trialDays}{' '}
          days:{' '}
          <strong>
            Clozest Start ₹{planPrice('start')} a month, Clozest Grow ₹{planPrice('grow')} a month or Clozest Pro ₹
            {planPrice('pro')} a month
          </strong>
          , through Razorpay (UPI AutoPay, card or netbanking), or through Google Play in the Play Store app. The month
          is paid at its start.
        </p>
        <p>
          When you set up AutoPay before its first payment day (in the free trial, before a paid month ends, or for a
          plan change), Razorpay takes ₹5 to check your AutoPay and gives it back to you automatically. It is not a
          payment for your plan.
        </p>
      </Section>

      <Section title="Changing plan">
        <ul>
          <li>
            <strong>A bigger plan</strong> starts today. You pay now the difference for the days left until your next
            payment date, worked out by the day and rounded down to the rupee. The app shows the amount before you pay.
            From your next payment date the new plan's price is taken.
          </li>
          <li>
            With <strong>UPI AutoPay or netbanking</strong> this is two steps: first pay the difference, then approve a
            new AutoPay (with your UPI PIN, or in your bank). Your old AutoPay stops only after the new one is approved.
            If you don't approve it, you keep the bigger plan until your next payment date; then your old AutoPay and
            plan go on.
          </li>
          <li>
            If your month was paid without AutoPay, it is the same two steps. If you don't set up the new AutoPay,
            nothing more is taken, and your paid month, on the bigger plan, ends on its date.
          </li>
          <li>
            With a <strong>card</strong>, it is one step: you pay the difference, and your card's AutoPay changes to the
            new price by itself.
          </li>
          <li>
            <strong>A smaller plan</strong> starts from your next payment date. Until then you keep the bigger plan.
            Nothing is refunded.
          </li>
          <li>
            <strong>In the free trial</strong>, once you have set up AutoPay, changing plan adds nothing to pay: the
            trial goes on as before, and the plan you pick is paid when it ends. With UPI or netbanking you approve a
            new AutoPay, with its ₹5 check (above). Without AutoPay, you simply pick the plan when you set it up.
          </li>
          <li>
            A plan change can't start in the last 25 hours before a payment, because your bank has already been told
            the amount; you can change plan again once that payment is in. <strong>In the Play Store app</strong>,
            Google Play works out the amount and shows the new price, and anything to pay today, before you confirm.
          </li>
        </ul>
      </Section>

      <Section title="Cancelling">
        <ul>
          <li>
            Cancel any time: tap Stop AutoPay on the Subscription page in the app, or stop Clozest's AutoPay in your UPI
            app (PhonePe, Google Pay, Paytm…) or with your bank.
          </li>
          <li>You keep the month already paid; nothing more is charged after you cancel.</li>
          <li>The salon keeps taking online bookings until the end of the month already paid.</li>
          <li>Paid through Google Play? Cancel in the Play Store (Subscriptions).</li>
        </ul>
      </Section>

      <Section title="Refunds">
        <p>
          <strong>Subscription payments are not refunded</strong>, including for a month that has already started,
          whether or not the salon took bookings in it. This includes the difference paid for a bigger plan, and the
          rest of a month when you move to a smaller plan.
        </p>
        <p>
          We refund a payment in full, without you asking, if we take two payments for the same month, a difference
          after its plan change was cancelled or replaced, or a payment after your AutoPay was stopped through Clozest,
          your salon was closed or your account was deleted. We start the refund at once; your bank or UPI app shows it
          in a few working days.
        </p>
        <p>Payments through Google Play follow Google Play's own refund rules.</p>
        <p>
          Questions about a payment? Write to <span className="[overflow-wrap:anywhere]">{BUSINESS.email}</span> with
          the salon's name, the date and the amount (see{' '}
          <Link to="/contact" className="text-link underline">
            Contact
          </Link>
          ).
        </p>
      </Section>
    </LegalPage>
  )
}
