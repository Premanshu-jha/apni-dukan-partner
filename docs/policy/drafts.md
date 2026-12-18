# Policy and terms drafts: three plans, walk-in numbers, birthdays, WhatsApp tick and STOP

Pooja (legal and compliance), 17 Dec 2026. **Drafts only.** No live policy file is changed on this branch. Policy
wording is Premanshu's: he approves each line, then an advocate checks it (section 4), then the language reviewer
translates the keys that are shown in every language. I am an AI reviewer, not an advocate; nothing here is legal advice.

**Read from (each head checked with `git ls-remote` on 17 Dec 2026, again at 10:58 after the founder's "pull fresh
main"):** partner `main` `2ca86ba`, customer `main` `8b18d9f`, admin `main` `a1ff709`, backend `main` `1ae0b1b`,
clozest-websites `main` `33c377d`, partner `design/plans` `67cffe5` (`design/plans/spec.md` §1, §2, §4;
`strings/en.json`), partner `design/plan-features` `e48c07c` (`docs/plans/legal-check.md`, unchanged since `57213e6`;
`design/features/strings/en.json`, Riya's walk-in and Customers words).

**Round 2 (17 Dec, after an independent check of `19ce5f6`):** one version of each line, written for what ships (no
"if switched on" texts); Riya's key names; START to resume; netbanking is two steps like UPI; the no-AutoPay and
trial-without-AutoPay cases; "once your payments are up to date"; the missed ₹500 places (1a row 8, 1b); F9, F10.

**Round 3 (17 Dec):** Riya's `8cac6c8` (no salon-side stop button); the founder's 16 Dec decision quoted for
`getOneApp`, F12 for what it leaves out; online customers' numbers as the code shows them (F11); M5 must ship, with
F1's fallback; F2 means removing the switch; Clozest's one WhatsApp number, +91 63016 47629, in the START lines.

**Round 4 (17 Dec), final for approval:** F1–F12 settled (section 5), one version of each line, no fallbacks; Riya's
final tick at `e48c07c` ("visit reminders and birthday wishes", no offers to walk-ins at launch); STOP and START apply
to every salon on the one number; `noSell` unchanged (no birthday offers at launch); Play Store cancel line; the F5
notice drafted; Riya's loyalty terms checked (3.5).

**Round 5 (17 Dec), after checking backend `feat/grow-pro` `7a3cd1c` (PR #112, with #111 `df5d103`):** the monthly
WhatsApp cap in Terms and on the plan screens; online customers' numbers after the booking, and their birthdays, to
the owner only (Nikhil F5b); a paid month that lapses drops to Start too; the trial-restart line and Aman's words in
the F5 notice, with `{release date}`; loyalty terms (12-month reward, lower price per service, salon closing); Aman's
first WhatsApp line and the STOP reply; every WhatsApp template word for word (section 3.6); the booking-screen line
(11a); A12–A16.

**Round 7 (18 Dec), Premanshu's decision of 18 Dec 09:27: the 30-day free trial gives Clozest Pro, not Grow.** The
trial's WhatsApp cap stays 150 a month (a paid Pro month: 300). When a salon leaves Pro (also when its trial ends),
earned loyalty rewards stay usable for 30 days, then end, and no new visits count. Changed: Terms 2.2 (trial line,
Play Store line, cap line), About `priceLine`, Privacy `ownerSees`, the plan screens' cap line, the loyalty terms
(3.5), the F5 notice. Refunds has no trial-plan line and is unchanged. **The backend must match** (`Plan.TRIAL`, the
trial's cap 150 in `SalonFeatures.cap`, loyalty counting in the trial) before these texts ship.

**Round 8 (18 Dec), after the release review and Razorpay's answer on ticket 22411531 (an AutoPay whose first payment
is on a later day takes ₹5 at approval, which Razorpay refunds by itself):** no text says "nothing is taken today" any
more; the ₹5 check is told in Refunds and on the screen before every approve button with a later first payment; the
Refunds page names all four automatic refunds (SAME_MONTH, LATE_DIFFERENCE, AFTER_STOP, SHOP_CLOSED); the customer
walk-in section adds loyalty, "We keep your STOP" and how to have a number removed (`walkIn4`). Checked against the
landed English: partner `feat/policy-plans` `f813ea2` (#97, #98), customer `feat/policy-plans` `2d90a91` (#60),
websites `feat/policy-plans` `a1cc905`. Every line changed in this round is listed, for Lakshmi, in section 10.

**How to read this:** *Before* is the live text, copied from the file named. *After* is the draft. **Law** is what a
gazette text or a regulator's or platform's own page says, with its source; **Recommendation** is my own view.

**The plans, exactly as Premanshu gave them** (spec.md §1, §2 D1–D4, D7): Clozest Start ₹499/month, Clozest Grow
₹999/month, Clozest Pro ₹1,999/month. The 30-day free trial gives Pro (round 7; it gave Grow until 18 Dec), with Grow's WhatsApp cap of 150. Upgrade: the pro-rated difference charged now,
rounded down; the new features start today. UPI upgrade is 2 steps (pay the difference, then approve a new AutoPay; the
old one is cancelled only after the new one is approved); a card updates in one step. Downgrade: not refunded; the
higher plan runs to the next payment date. Trial ends unpaid: the salon drops to Start's features and keeps its data;
Start needs ₹499. Play Store salons drop only after the 3-day grace.

**Policy date:** every page shares `BUSINESS.policiesUpdated` (partner and customer `src/lib/business.ts`), and the
backend's `app.policy.partner-version` / `customer-version` must be the same date (`application.properties:301-302`).
Draft date: **2026-12-17** ("17 December 2026"). If the release goes out on a later day, use that day: never a date
after the day it goes live, never one in the future when written.

---

## 1. Every place "₹500" (the single plan) appears

Searched on the mains above for `₹500`, `500 a month`, `salonPricePerMonth`, `PRICE_RUPEES`, `price-rupees` and
`{price}` (service prices such as "Facial ₹500" and kirana examples are not the plan and are left out).

### 1a. Policy and public pages (drafts in section 2)

| # | Where | What | Draft |
|---|---|---|---|
| 1 | partner `src/lib/business.ts:40` | `salonPricePerMonth: 500` feeds Terms, Refunds and About | 2.1 |
| 2 | partner `src/features/legal/Terms.tsx:49-63` | "The subscription" section | 2.2 |
| 3 | partner `src/features/legal/Refunds.tsx:11-17, 30-34` | "The monthly subscription", "Refunds"; new "Changing plan" | 2.3 |
| 4 | partner `src/features/legal/About.tsx:21, 48, 54` + `src/i18n/<6 langs>/about.json` `priceLine`, `priceNoGst` | Price section | 2.4 |
| 5 | clozest-websites `partner/terms.html`, `partner/refunds.html` (6 languages each) | copies of 2 and 3 | same text as 2.2, 2.3 |
| 6 | clozest-websites `partner/index.html`: `meta description`, `og:description`, `heroS`, `prH` (twice: price band and the bottom bar), `pr2`, `a2` (FAQ), in 6 languages | marketing copy | 2.5 |
| 7 | clozest-websites `customer/index.html`: `pt3h` "₹500 a month" (+ `pt3`), 6 languages | the "for salons" strip | 2.5 |
| 8 | clozest-websites `scripts/content-baseline.json` (the saved copy of every live line: `partner/index.html` texts 703, 1478, 1951-1953, meta 0-1; `partner/terms.html` 18-23; `partner/refunds.html` 124-129; `customer/index.html` 377, `pt3h` translations) | `check_content.py` fails unless the baseline is updated in the same PR, with a note saying the ₹500 lines were replaced on purpose | with 5-7 |

### 1b. Not policy text (for the developers; listed so nothing is missed)

- partner `src/features/legal/legal.test.tsx:51, 86, 151-154` (assert ₹500); `src/features/subscription/Subscription.test.tsx`
  (many `₹500` assertions; the Plan screens replace this screen, design `design/plans`).
- partner `src/api/types.ts:750`, admin `src/api/types.ts:729`, backend `RazorpayGateway.java:36`,
  `PlanCatalog.java:23, 47`, `SubscriptionService.java:49`, `application.properties:232-234, 260` (comments, and the
  old single price `SUBSCRIPTION_PRICE_RUPEES=500`). The ₹500 fallback (`application.properties:260`,
  `PlanCatalog.java:47`, and the older single-price notices in `notices/*.properties`, e.g. `en.properties:103`
  `SHOP_APPROVED.trial`, `:171-185` `SUBSCRIPTION_*`) goes with Arjun's switch removal; the plan texts
  (`en.properties:258-275`, `_PLAN`) name the salon's plan and price and need no change.
- partner `README.md:163, 556, 596, 1660, 1663, 1688`; partner `docs/scenarios.md:483` (section heading "Salon
  subscription (₹500 a month after a 30-day free trial)"); partner
  `android/app/src/main/java/com/clozest/partner/PlayBillingPlugin.java:175` (comment "₹500 a month").
- admin `README.md:677`; backend `README.md:2379` (`GOOGLE_PLAY_PRODUCT_ID` "a ₹500 monthly base plan"), `:2595`
  ("A salon pays ₹500 a month"), `:4095` ("create the ₹500 monthly plan").
- **Leave untouched:** backend `V65__salon_subscriptions.sql` (an applied migration; changing it breaks Flyway's
  checksum).
- The policy date (section header): partner and customer `business.ts`, backend `app.policy.*-version`, and every test
  and e2e that holds `2026-12-11` (partner: `AgreeStep.test.tsx`, `legal.test.tsx`, `openRequests.test.ts`,
  `lib.test.ts`, `seen.test.ts`, `e2e/consent.spec.ts`, `e2e/mockApi.ts`, `e2e/register.spec.ts`; customer: the same
  plus `replied.test.ts`, `status.test.ts`, `e2e/signup-and-book.spec.ts`), and the websites'
  `scripts/check_policy_text.py` run.
- **Customer app and admin:** no plan price anywhere a user sees (customer `legal.test.tsx:47, 110` even checks that no
  customer page names a price). Only the walk-in and birthday texts (section 3) touch the customer app.
- **Not in this workspace:** the Play Store listing, and the three Google Play products' own descriptions. Search them
  for "500" before launch.

**Found on the way (not asked, for Premanshu):** the websites' `partner/terms.html`, `partner/refunds.html`,
`partner/delivery.html` and `customer/terms.html` say "Last updated: 9 December 2026", while the app shows every policy
page with `policiesUpdated` 11 December 2026. The redraw for this release fixes it if all pages take the new date.

---

## 2. Drafts: the three plans

### 2.1 `src/lib/business.ts`

Before:
```ts
  /** The salons' monthly price, in rupees, and the free trial before it */
  salonPricePerMonth: 500,
  trialDays: 30,
```
After (the developer may shape it differently; the numbers and names are Premanshu's):
```ts
  /** The three plans' monthly prices, in rupees (Premanshu, 16 Dec 2026), and the free trial before them, which gives Pro */
  plans: { start: 499, grow: 999, pro: 1999 },
  trialDays: 30,
```
and `policiesUpdated: '2026-12-11'` → `policiesUpdated: '2026-12-17'` (customer `business.ts:43` too).

### 2.2 Terms of service (`Terms.tsx`, English only), section "The subscription"

Before:
> - After a free trial of {trialDays} days from approval, the subscription is ₹{salonPricePerMonth} a month, paid in
>   advance through Razorpay.
> - If a month is not paid within 3 days of its start, the salon is hidden from customers and takes no new online
>   bookings until it pays. Bookings already made stay.
> - Cancelling and refunds follow the refund and cancellation policy.

After:
> - After a free trial of {trialDays} days from approval, the salon pays for one of three plans: **Clozest Start
>   ₹499 a month, Clozest Grow ₹999 a month or Clozest Pro ₹1,999 a month**, paid in advance through Razorpay, or
>   through Google Play in the Play Store app. The free trial gives everything in Clozest Pro, with up to 150
>   WhatsApp messages a month.
> - If the trial ends unpaid, the salon has Clozest Start's features and keeps all its data. Start is not free: it is
>   ₹499 a month. A salon paying in the Play Store app keeps Clozest Grow's features for the 3 days after its trial ends, then
>   has Start's.
> - If a month is not paid within 3 days of its start, the salon is hidden from customers and takes no new online
>   bookings until it pays, and has Clozest Start's features until then, keeping all its data. Bookings already made
>   stay.
> - Clozest Grow and the free trial include up to 150 WhatsApp messages a month to your customers, and a paid month
>   of Clozest Pro up to 300. Once they are used, no more go until the 1st of the next month, and none go by SMS instead. Messages in
>   the Clozest app to customers who use it are not counted. Clozest Start has no WhatsApp messages.
> - You can change plan in the app once your payments are up to date. A bigger plan starts at once; a smaller one
>   starts from the next payment date.
> - Grow and Pro have features that Start doesn't. Your plan is never shown to customers and never changes how they
>   find your salon.
> - Changing plan, cancelling and refunds follow the refund and cancellation policy.

Sources: D1, D3, D7 (spec.md §2); backend `PlanRules.java` javadoc (trial = Grow until round 7, Pro from 18 Dec; unpaid after the trial = Start, data
kept; a Play salon keeps Grow through the grace; hidden = Start; "never shown to customers and never read by search").
The last-but-one line is also the E-Commerce Rules r. 5(4) disclosure of "differentiated treatment" between sellers
(legal-check.md §3.4).

Round 5 sources: the lapsed paid month: backend `PlanRules.java:74` (after the 3-day grace, Start, data kept). The cap:
`SalonFeatures.java:21-22` (Grow 150, Pro 300; the trial has 150, also now that it gives Pro), `docs/grow-pro/api.md` §1.5 (restarts at 00:00
India time on the 1st; messages not sent don't count), `WalkInWhatsApp.java:50-55` (no SMS instead). **Law:** a buyer
is told the quantity of what they pay for (Consumer Protection Act 2019 s. 2(9)(ii), the right to be informed about the
"quantity" of services, as a consumer right, so it binds only if A5 says salons are consumers); leaving a limit out is the risk s. 2(47) (unfair trade practice) covers.

**The plan screens** (design/plans, for Riya; the same facts in fewer words, one line under Grow and Pro):
> Up to 150 WhatsApp messages a month (Pro: 300; the free trial: 150). After that, none until the 1st.

Same page, new line under "Customers and bookings" (legal-check P3):
> - When your plan includes WhatsApp reminders or birthday wishes, you let Clozest send them, naming your salon, to your
>   customers who said yes.

### 2.3 Refund and cancellation policy (`Refunds.tsx`, English only)

**"The monthly subscription"** — Before:
> Customers pay Clozest nothing. Salons pay **₹{salonPricePerMonth} a month** after a free trial of {trialDays} days,
> through Razorpay (UPI AutoPay, card or netbanking). The month is paid at its start.

After:
> Customers pay Clozest nothing. Salons pay for one of three plans after a free trial of {trialDays} days: **Clozest
> Start ₹499 a month, Clozest Grow ₹999 a month or Clozest Pro ₹1,999 a month**, through Razorpay (UPI AutoPay, card
> or netbanking), or through Google Play in the Play Store app. The month is paid at its start.
>
> When you set up AutoPay before its first payment day (in the free trial, before a paid month ends, or for a plan
> change), Razorpay takes ₹5 to check your AutoPay and gives it back to you automatically. It is not a payment for your
> plan.

**New section "Changing plan"** (after "The monthly subscription"):
> - **A bigger plan** starts today. You pay now the difference for the days left until your next payment date, worked
>   out by the day and rounded down to the rupee. The app shows the amount before you pay. From your next payment date
>   the new plan's price is taken.
> - With **UPI AutoPay or netbanking** this is two steps: first pay the difference, then approve a new AutoPay (with
>   your UPI PIN, or in your bank). Your old AutoPay stops only after the new one is approved. If you don't approve it,
>   you keep the bigger plan until your next payment date; then your old AutoPay and plan go on.
> - If your month was paid without AutoPay, it is the same two steps. If you don't set up the new AutoPay, nothing
>   more is taken, and your paid month, on the bigger plan, ends on its date.
> - With a **card**, it is one step: you pay the difference, and your card's AutoPay changes to the new price by itself.
> - **A smaller plan** starts from your next payment date. Until then you keep the bigger plan. Nothing is refunded.
> - **In the free trial**, once you have set up AutoPay, changing plan adds nothing to pay: the trial goes on as
>   before, and the plan you pick is paid when it ends. With UPI or netbanking you approve a new AutoPay, with its ₹5
>   check (above). Without AutoPay, you simply pick the plan when you set it up.
> - A plan change can't start in the last 25 hours before a payment, because your bank has already been told the
>   amount; you can change plan again once that payment is in. **In the Play Store app**, Google Play works out the
>   amount and shows the new price, and anything to pay today, before you confirm.

Sources: D2, D4 (spec.md §2); backend README "Plans" → "Changing plan", and `PlanChanges.java:41-63` (step 1 order,
step 2 new subscription, old one cancelled on `subscription.authenticated`; card changed in place after the difference;
downgrade and trial change: nothing now; 25-hour cutoff `PlanRules.CHANGE_CLOSES_BEFORE`; netbanking takes the same
two steps as UPI, `PlanChanges.java:45`); `PlanRules.java:81-96` (`PLAN_CHANGE_UNPAID`: no change while unpaid;
`PLAN_CHANGE_NEEDS_AUTOPAY`: in the trial without AutoPay, setting it up picks the plan); design strings
`plans.fallbackNote`, `plans.newApproval`, `plans.fallbackLater`, `plans.fallbackLaterNoAutoPay`, `plans.cardUpgrade`,
`plans.downKeep`, `plans.trialSwitch`, `plans.tooClose`, `plans.playChange` (the same promises in the screens' own
words); Google Play charges its own amount (backend README "Google Play": "the ledger takes Google's own order total,
never our formula").

**Law behind the 25-hour line:** RBI, *Digital Payments – E-mandate Framework, 2026* (RBI/DPSS/2026-27/396, 21 Apr
2026), cl. 6(a): the customer is notified "at least 24 hours prior to the actual charge / debit". It covers cards and
UPI (cl. 2) and repeals the 2019 card circular (cl. 11)
([RBI](https://rbi.org.in/Scripts/NotificationUser.aspx?Id=13374&Mode=0)). Cl. 4(b) lets the customer modify or
withdraw a mandate at any time (with AFA, cl. 4(e)), which is why the UPI path needs a new approval with the PIN.

**"Refunds"** — Before:
> **Subscription payments are not refunded**, including for a month that has already started, whether or not the salon
> took bookings in it.

After:
> **Subscription payments are not refunded**, including for a month that has already started, whether or not the salon
> took bookings in it. This includes the difference paid for a bigger plan, and the rest of a month when you move to a
> smaller plan.
>
> We refund a payment in full, without you asking, if we take two payments for the same month, a difference after its
> plan change was cancelled or replaced, or a payment after your AutoPay was stopped through Clozest, your salon was
> closed or your account was deleted. We start the refund at once; your bank or UPI app shows it in a few working days.
>
> Payments through Google Play follow Google Play's own refund rules.

Source for the second paragraph: backend README "Plans" ("Two charges for one month are never kept: the second is
refunded in full at once … so is a difference paid after its change was replaced"); `PlanChanges.java:435, 452, 602`
(`LATE_DIFFERENCE`). Our policy words are promises, and the code already refunds these, so the page must say so.

**"Cancelling"**, one line added at the end (F6):
> - Paid through Google Play? Cancel in the Play Store (Subscriptions).

The rest of "Cancelling" is unchanged.

### 2.4 About (`about.json`, all six languages; `About.tsx` passes the three prices)

| Key | Before | After |
|---|---|---|
| `priceLine` | ₹{price} a month per salon, after a free trial of {days} days. | Clozest Start ₹{start}, Clozest Grow ₹{grow} or Clozest Pro ₹{pro} a month per salon, after a free trial of {days} days with everything in Pro. |
| `priceNoGst` | ₹{price} is the full price: no GST is added. | These are the full prices: no GST is added. |
| `priceChange` (new, after `priceCancel`) | — | Change plan any time: a bigger plan starts today, and you pay the difference for the days left; a smaller one starts from your next payment. |

`priceChange` is the design's `plans.goodChange` word for word (design/plans `strings/en.json`), so the screen and the
page promise the same thing; reuse its reviewed translations. `getOneApp` ("Walk-ins, barbers' shifts and leave, holidays,
services, prices and offers, in one app.") stays. Source: project doc `claude/clozest-what-we-want.md` §0, "Decided
16 Dec 19:30: Offers, walk-ins, ratings and Help stay in every plan. Today's reminders and staff hours stay in every
plan."; services and prices are the basics bookings need, kept in every plan (spec.md §1). Holidays and closed days, the
salon page and share poster, and licence alerts also stay in every plan (F12, settled 17 Dec).

### 2.5 Websites (clozest-websites; marketing copy, for the web designer, same facts)

| Key | Before (en) | After (en) |
|---|---|---|
| partner `meta description` | … in one app. ₹500 a month after 30 days free from approval. | … in one app. From ₹499 a month, after 30 days free from approval. |
| partner `og:description` | … in one app. ₹500 a month, 30 days free. | … in one app. From ₹499 a month, 30 days free. |
| partner `heroS` (last sentence) | ₹500 a month, free for the first 30 days. | Free for the first 30 days with everything in Clozest Pro; then plans from ₹499 a month. (round 8) |
| partner `prH` (price band and bottom bar) | ₹500 a month, after 30 days free | From ₹499 a month, after 30 days free |
| partner `pr2` | ₹500 is the full price: no GST is added. | Start ₹499, Grow ₹999, Pro ₹1,999 a month: the full prices, no GST added. |
| partner `a2` (FAQ) | … Nothing is taken during them. When they end, you pay ₹500 a month in the app: UPI AutoPay, card or netbanking through Razorpay, or Google Play. | The 30 free days start when our field team approves your salon. You pay for your plan only when they end: the plan you pick, ₹499, ₹999 or ₹1,999 a month, in the app: UPI AutoPay, card or netbanking through Razorpay, or Google Play. If you set up AutoPay before then, Razorpay takes ₹5 to check it and gives it back automatically. (round 8) |
| customer `pt3h` | ₹500 a month | From ₹499 a month |

"From ₹499" is true on a public page (Start is ₹499). The app's own notices never say "from" (backend README "Plans" →
"Messages"); they name the salon's plan. `terms.html` and `refunds.html` take 2.2 and 2.3 exactly.

---

## 3. Drafts: walk-in numbers, birthdays, the WhatsApp tick and STOP

Built on legal-check.md §6 (W1–W4, P1–P4, C1–C4) and made simpler, as Premanshu asked: **one line on screen plus the
policy text; no new setting, no second tick, no double opt-in, no "Stop WhatsApp messages" button.** Withdrawal is a
one-word STOP reply, as easy as the one-word yes at the counter (DPDP Act s. 6(4)); START brings the messages back.

### 3.1 The gap that exists today (fix in this release)

**Live wording:** partner `privacy.json` `customers`: "…and their mobile number only until the booking is over…";
partner `auth.json:61` `agreePoint2`: "You see a customer's number only until their booking is over."

**What the code does:** a walk-in's number, typed at the counter, is stored in `walk_in_contacts` and shown to that
salon's owner and helpers on Customers ("Call 98480 12345") for as long as the salon is on Clozest. It is removed only
if the walk-in is cancelled or a no-show (`WalkInContactPurgeJob`), or when the salon closes (moved to the locked
copy). Backend `V118__walk_in_contacts.sql:1-15`; partner README:978-979; backend `application.properties:403`
"(Walk-ins' numbers, typed at the counter, always show.)". So the policy promises something the app doesn't do, and
walk-ins get no notice from Clozest.

**Law:** a notice must give "an itemised description of such personal data" and "the specified purpose" (DPDP Rules
2025 r. 3(a)–(b)); data is erased once the purpose is no longer served (DPDP Act s. 8(7)). These duties bind from about
13–14 May 2027 (r. 1(4); legal-check.md §3.1, advocate point A2). Independently of that date, a policy saying "only
until the booking is over" while the number is kept is a false statement about the service today.

### 3.2 Partner app

**`privacy.json` `customers`** (all six languages) — Before:
> You see a customer's name and booking so you can serve them, and their mobile number only until the booking is over
> (to call them if they are late). Use it only for that, and don't copy it out of the app.

After:
> You see a customer's name and visits so you can serve them, and their mobile number. An online customer's number
> shows on their booking while it is ahead or in progress, and afterwards to the salon's owner only, for as long as
> they have a Clozest account and have visited your salon. An online customer's birthday, if they added it, is also
> shown to the owner only. A
> walk-in's number, if they give it to you, shows until 12 months after their last visit at your salon. Use them only to
> serve your customers, and don't copy them out of the app. Tick WhatsApp only if the customer says yes, and never for
> anyone under 18.

Settled 17 Dec: salons see online customers' numbers (F2; the switch is removed and the numbers always show). The
Customers list reads the number from the customer's account, only for customers with a completed visit at that salon
(backend `CustomerStore.java:145-165`), and a deleted account's number is removed; online numbers keep that rule
(F11). Walk-in numbers are deleted 12 months after the last visit (F1), which needs the M5 delete job in this release.
Round 5: who sees what is the backend's: the day screen shows an online customer's number to the owner and helpers,
never barbers, only while the booking is CONFIRMED or IN_SERVICE (`SalonDayService.java:1520`); Customers shows it
afterwards to the owner only (`SalonCustomers.java:143`). An online customer's birthday: owner only (Nikhil F5b; the
backend still shows it to helpers, `SalonWhatsApp.java:114` `ownerOrHelper`, sent to the backend). Walk-ins' numbers
and birthdays stay with the owner and helpers.

**`privacy.json` `keepClose`** — Before (first sentence):
> When a salon is closed, the owner's name, the address, the documents, the photos and video, and the staff's names and
> photos are removed from Clozest at once.

After:
> When a salon is closed, the owner's name, the address, the documents, the photos and video, the staff's names and
> photos, and walk-ins' numbers and birthdays are removed from Clozest at once.

(True today for numbers: `V118` "ShopRetirement moves the numbers to the locked copy and deletes the rows". The
birthday must go the same way: M10 below.)

**`privacy.json` `keepLocked`** (partner; round 6, **part of his one approval**) — Before:
> As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy of what was removed is kept for one year, out
> of everyone's reach and used only if the law asks for it; then it is erased. Payment records are kept for as long as
> tax law requires.

After:
> As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy of what was removed is kept for one year, out
> of everyone's reach and used only if the law asks for it; then it is erased. Payment records are kept for 8 years,
> as tax and company law require, then erased.

Only the last sentence changes, to the same period as the partner delete page (6.2, "8 years"; law and sources in
6.3: Companies Act 2013 s. 128(5), CGST Act s. 36; our CA confirms). **Revert note:** if Premanshu says no to "8
years", this key goes back to the Before text and the delete page's line goes back to "kept for as long as tax law
requires", together, in the apps (six languages) and on `partner/privacy.html` and `partner/delete-account.html`.

**`privacy.json`, new key `ownerSees`** (under `collectSalon`; the Pro Dashboard's "Each barber", legal-check P2):
> On Clozest Pro and in the free trial, the owner sees each barber's visits and recorded income.

**`privacy.json` `shareWhatsApp`** — Before (first part):
> Meta (WhatsApp), when you message us there: …

After:
> Meta (WhatsApp), when you message us there, and when we send your customers' reminders and birthday wishes for your
> salon: …

(the rest unchanged).

**`auth.json` `agreePoint2`** (partner) — Before:
> Customers see your salon's public details, never your phone, email or documents. You see a customer's number only
> until their booking is over.

After:
> Customers see your salon's public details, never your phone, email or documents. You see the number of a customer
> who books you, or of a walk-in who gives it to you.

**The walk-in form (`day.json`)**, the one line on screen:

| Key | Before | After |
|---|---|---|
| `walkInWaOk` (the tick; replaces live `walkInWhatsappOk`) | Customer is OK with WhatsApp reminders from Clozest for this salon | Customer is 18 or older and OK with WhatsApp messages from Clozest for this salon: visit reminders and birthday wishes. Reply STOP to stop. |
| `walkInWaHint` (replaces live `walkInWhatsappHint`) | Ask them first. Tick only if they say yes. Reminders start later. | Show or read this to the customer. Tick only if they say yes. Never tick for anyone under 18. |
| `walkInBirthday` (new; shown only once the tick is ticked) | — | Birthday (day and month, optional) |

Key names and the After words are Riya's (`design/plan-features` `e48c07c`, `design/features/strings/en.json`), so the
design and the policy use one key set; they match the legal-check drafts W1–W3. The birthday field opens only after
the tick: no tick, no birthday stored. Never pre-ticked (E-Commerce Rules r. 4(9); DPDP s. 6(1) "clear affirmative
action").

**The first WhatsApp to a number** (one line added once, to the first message; the notice for a walk-in, who has no
app; DPDP Rules r. 3(c) asks for a link):
> You get this because you said yes at {salon}.
> See {salon} on Clozest: clozest.in/?from={salonCode}
> Privacy: clozest.in/privacy?lang={lang}#walk-in
> Reply STOP to stop all WhatsApp from Clozest.

(Four lines: each link ends its own line with nothing after it, because some phones take a following full stop into
the address. In section 3.6, `<br>` marks these line breaks.)

Round 5 (Aman; the salon link is the founder's decision): the START line moves to the reply to STOP (3.6), so the
first message stays short and START is told at the moment it is needed. `{lang}` is the template's own language
(en, te, hi, ta, kn, mr), so each language's template carries its own fixed privacy link; `#walk-in` must open the
customer privacy page's walk-in section (`walkInTitle`). Every template, word for word: section 3.6.

### 3.3 Customer app (`privacy.json`, all six languages, and the website's `customer/privacy.html`)

**`why2`** — Before:
> To let the salon you book see your name and booking, and your mobile number until the booking is over (to call you if
> you are late).

After:
> To let the salons you book see your name, your bookings and your mobile number, so they can serve you and call you
> about your visits. After a visit, only the salon's owner sees your number, while you have a Clozest account.

**Customer `auth.json` `agreePoint2`** — Before:
> The salon you book sees your name, and your number only until the booking is over.

After:
> The salons you book see your name and your number.

**The booking screen** (customer app, new key; the one line the backend's comment at `application.properties:400-404`
asks for): "The salon sees your name and number." (11a: this is the line. Backend #111's go-live checklist quotes
"Your number is shared with the salon you book."; the customer app uses the line here.)

The partner and customer policies, both agreements and this line change together (backend comment, same place).

**New key `collectBirthday`** (after `collectBookings`):
> Birthday: the day and month only, if you add it, for birthday wishes from salons you visited in the last 12 months.
> Only the owner of each of those salons sees it.

**`noSell`** — Before:
> We do not sell your data and do not use it for advertising.

After: **no change.** The fix was needed only for birthday offers, and at launch there are none: a birthday wish is a
plain greeting with no offer or discount (Riya's `design/features/spec.md` at e48c07c, lines 63 and 67: "No birthday
discount", "No offers and no loyalty line go to walk-ins on WhatsApp at launch"). Plainly:
- **App customers:** the wish is a greeting in the Clozest app, naming the salon (`customers.birthdayOnline`). With no
  offer it is not advertising, so "do not use it for advertising" stays true.
- **Walk-ins:** the wish goes on WhatsApp. Meta bills birthday greetings in its "marketing" category (legal-check.md
  §3.2). That is Meta's billing category, not advertising in this policy's sense, and the walk-in's yes covers it.
- If wishes ever carry an offer or any promotional line, `noSell` changes in that release to: "We do not sell your
  data. We don't use it for advertising, except the birthday wishes and offers from salons that you choose to get."

**`keepDelete`** — Before (first sentence):
> When you delete your account ({tab} → {delete}), your name, number, email and saved addresses are removed from
> Clozest at once.

After:
> When you delete your account ({tab} → {delete}), your name, number, email, birthday and saved addresses are removed
> from Clozest at once.

**New section for walk-ins** (title key `walkInTitle`, then `walkIn1`–`walkIn4`; round 8 changed `walkIn1` and `walkIn3` and added `walkIn4`):
> **If you give your number at a salon**
> - When you visit a salon that uses Clozest without booking, the salon may type your name and mobile number into
>   Clozest to keep a record of your visits (and count them for the salon's loyalty reward, if it has one). Only that
>   salon sees them. They are kept until 12 months after your last visit at that salon.

> - If you say yes at the salon, and you are 18 or older, Clozest sends you WhatsApp messages for that salon: visit
>   reminders and birthday wishes. They pass through Meta (WhatsApp) and our WhatsApp provider (360dialog), and Meta
>   may process them outside India.
> - They all come from one Clozest number, +91 63016 47629. Reply STOP to stop all WhatsApp messages from Clozest, for
>   every salon. We then also delete the birthdays salons hold for your number. We keep your STOP so it goes on working.
>   To get messages again from the salons you said yes to, send START to +91 63016 47629.
> - To have a salon's record of your number removed, write to us or WhatsApp +91 63016 47629.

The rights section
(write to us; complain to the Data Protection Board) already applies to walk-ins and stays as it is.

**The birthday field in the profile** (customer `profile.json`, new keys; the one line on screen):
- Label: "Birthday (day and month, optional)"
- Line under it: "The owners of salons you visited in the last 12 months see it and can wish you on the day. Remove it
  any time."

Which salons see it (Grow and Pro salons with a completed visit in the last 12 months) is Fatima's D8 in the features
proposal, confirmed 17 Dec (F8); within those salons, the owner only (Nikhil F5b, round 5). Removing the field is the withdrawal (DPDP s. 6(4)).

### 3.5 Riya's loyalty terms line (checked, not drafted here)

`loyalty.terms` at `e48c07c`: "Every {every}th visit {percent}% off at this salon. A visit counts once it is done, one a
day. Visits count for 12 months after your last visit. Not with other offers: you get the better one. If this reward
ends at the salon, a reward you've earned stays for 30 days." It matches legal-check C3 and the policy drafts here:
it names no plan (customers never see a salon's plan, `PlanRules.java` javadoc), it is shown before any visit counts,
and the lapse and the end are stated up front (CPA 2019 s. 2(47); legal-check.md §3.4). Nothing in these drafts
promises more than it. The 30-day honour period and 12-month lapse are still advocate point A6.

**Round 5: the line changes** (checked against backend `7a3cd1c`; Riya puts it in `loyalty.terms`):

Before (`e48c07c`):
> Every {every}th visit {percent}% off at this salon. A visit counts once it is done, one a day. Visits count for 12
> months after your last visit. Not with other offers: you get the better one. If this reward ends at the salon, a
> reward you've earned stays for 30 days.

After:
> Every {every}th visit {percent}% off at this salon. A visit counts once it is done, one a day. Visits, and a reward
> you've earned, count for 12 months after your last visit. With an offer, each service gets the lower price, and
> the reward is used when it lowers any service. If this reward ends at the salon, a reward you've earned stays for
> 30 days, then ends, and no new visits count. If the salon closes on Clozest, its rewards end.

Why each change (the code is what the customer gets, so the terms say it):
- An earned reward not used is deleted after 12 months with no visit (`LoyaltyStore.java:305-328`, the `EARNED` rows).
- Each service takes the lower of the offer price and the reward price; the reward is used when it makes at least one
  chosen service cheaper, else kept (`Loyalty.java:30-59`; `docs/grow-pro/api.md` §4.3). "You get the better one"
  suggested one choice for the whole visit.
- A closed salon's counted visits and unused rewards are deleted at once (`LoyaltyStore.java` `retire`, M10), so the
  30-day honour can't apply.

**Law:** Consumer Protection Act 2019 s. 2(47) (unfair trade practice, which covers misleading statements about a
service). **Recommendation:** a condition that takes away what was earned is told up front. Advocate point A16.

### 3.6 WhatsApp templates for Meta, word for word (English; Lakshmi adds the other five)

For whoever submits them in 360dialog / Meta. Each kind has two forms: the usual one, and the **first** one (`KIND_FIRST`
in `app.whatsapp.walk-in.templates`), sent once to a number that never got a message from Clozest: the same words,
with the first-message line in place of the last sentence. Values in braces are filled by the backend, in this order
(`WhatsAppTemplates.java` `Kind`). Category as in Riya's spec (design/plan-features `7479d12` §9.2).

| Kind | Category | Usual form | First form |
|---|---|---|---|
| T1 `REMINDER` (salon, time, barber) | Utility | Reminder: your time at {salon} is today at {time}, with {barber}. Reply STOP to stop messages. | Reminder: your time at {salon} is today at {time}, with {barber}. You get this because you said yes at {salon}.<br>See {salon} on Clozest: clozest.in/?from={salonCode}<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| T2 `COME_BACK` (service, salon) | Marketing | Time for your next {service} at {salon}? Reply STOP to stop messages. | Time for your next {service} at {salon}? You get this because you said yes at {salon}.<br>See {salon} on Clozest: clozest.in/?from={salonCode}<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| T3 `BIRTHDAY` (name, salon) | Marketing | Happy birthday, {name}! Wishes from {salon}, on Clozest. Reply STOP to stop messages. | Happy birthday, {name}! Wishes from {salon}, on Clozest. You get this because you said yes at {salon}.<br>See {salon} on Clozest: clozest.in/?from={salonCode}<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| T3 `BIRTHDAY_NO_NAME` (salon) | Marketing | Happy birthday! Wishes from {salon}, on Clozest. Reply STOP to stop messages. | Happy birthday! Wishes from {salon}, on Clozest. You get this because you said yes at {salon}.<br>See {salon} on Clozest: clozest.in/?from={salonCode}<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| T4 `STARTED` (none) | Utility | You'll get WhatsApp messages from Clozest again. Reply STOP to stop messages. | You'll get WhatsApp messages from Clozest again.<br>Privacy: clozest.in/privacy?lang=en#walk-in<br>Reply STOP to stop all WhatsApp from Clozest. |
| T5 `STOPPED`, the reply to STOP (none; new) | Utility | Done. You won't get WhatsApp messages from Clozest any more. To get them again, send START to this number. | — (never a first message: the number wrote to us) |

Notes:
- T4's first form names no salon: it goes only if a number sent STOP and START before any message reached it.
- T5 is a reply within the 24 hours after the person wrote, so it may go as a plain message; a template is the safe
  choice and works either way. **For the backend:** it sends no reply to STOP today (`TicketService.java:738-749`;
  Riya's spec said none) and has no `{salonCode}` value in the first forms (`WalkInWhatsApp.java:128, 246`,
  `BirthdayJob.java:128-129`); both are new work. The backend sends T5 once per STOP that starts an opt-out, and never
  counts it against a salon's month (it is no salon's message).
- `{salonCode}`: the value `?from=` takes on clozest.in, as the customer site reads it (the founder's decision; the
  customer team names the exact value). Meta allows a variable in the body; if review refuses a link with a variable
  in the body, a URL button with a dynamic suffix carries the same link. Check Meta's current template rules when
  submitting.
- Nothing in a template may offer a discount or name loyalty (no offers to walk-ins at launch; `noSell`, F3).
- These words and the policy's (3.2, 3.3) change together.

### 3.4 Must-dos for the developers (M1–M9 from legal-check.md, updated)

| # | Must-do | Change since 16 Dec |
|---|---|---|
| M1 | Partner policy, partner agreement and customer policy change in the same release as the features, with the new date; search tests and e2e for the old wording and date | drafts above |
| M2 | The tick stores the version of its words (sent by the app); ticks under the old words cover visit reminders only | unchanged |
| M3 | The tick confirms 18 or older | unchanged, now inside the one line |
| M4 | STOP from the new sending number goes into `whatsapp_opt_outs`; every send checks it just before sending; STOP deletes that number's walk-in birthdays; an untick at a later walk-in is a no (already true, `CustomerStore.java:417-423`, `whatsAppYes`); START from the number removes its opt-out | **simpler:** no salon "Stop WhatsApp messages" button (Riya dropped it in `8cac6c8`; only `customers.waStopped` remains) |
| M5 | **Must ship in this release:** a delete job, so a walk-in's number, tick and birthday go 12 months after their last visit at that salon. It doesn't exist today (`WalkInContactPurgeJob` deletes only cancelled or no-show walk-ins). The policy text depends on it | F1 |
| M6 | Convert numbers to one format before checking STOP (10 digits vs `91…`) | unchanged |
| M7 | No SMS fallback for birthday wishes or come-back nudges (TCCCPR) | unchanged |
| M8 | 360dialog's and Meta's data-processing terms on file (DPDP s. 8(2)) | unchanged |
| M9 | No stated support time until measured; the 15 days is "our promise" | unchanged |
| M10 (new) | The walk-in birthday goes with the number: deleted with a cancelled or no-show walk-in, moved to the locked copy when the salon closes, deleted on STOP | new |
| M11 (new) | A walk-in who writes to us to remove their data: support needs a way to delete one number's walk-in rows (no screen for it today; `V118` deletes only cancelled or no-show walk-ins) | new |
| M12 (round 5) | The reply to STOP (T5, 3.6) and `{salonCode}` in the first forms; an online customer's birthday to the owner only; a walk-in's name goes with its number (12 months, support's delete, salon closed); the rows that still hold a number after those deletes (wishes sent, sent messages) go too; new yeses only under the 17 Dec words; STOP counted before the hourly limit, and support's "Don't WhatsApp" deletes birthdays as STOP does | backend `7a3cd1c` check (sent to the backend) |

---

## 4. Where a real advocate must look

Still open from legal-check.md §7: **A1** Clozest's role (Data Fiduciary, alone or jointly) for walk-ins' numbers,
ticks and birthdays typed by salons; **A2** the DPDP commencement date in the e-gazette, and until then IT Act s. 43A
and the SPDI Rules 2011; **A3** whether a spoken yes recorded by the barber's tick is enough proof (s. 6(10)), and
whether one tick for reminders plus birthday wishes is "specific" enough; **A4** children's names already
typed as walk-ins (s. 9, r. 10); **A5** whether a salon buying Clozest is a "consumer" (CPA 2019 s. 2(7)), and what a
broken "priority" promise exposes us to; **A6** the loyalty honour period and lapse; **A7** whether E-Commerce Rules
r. 4(5) grievance duties apply to the customer app.

New for this release:
- **A8 Existing salons.** Salons approved before launch were told "then ₹500 a month" (backend `SHOP_APPROVED.trial`)
  and accepted Terms saying "₹500 a month". Is an in-app notice under the Terms' "Changes" clause ("important changes
  are told in the app") enough to move them to the three plans? My reading: low risk, because Start (₹499) costs less
  than ₹500 and every live feature stays in every plan (D5), so no salon pays more for what it was promised. It is
  still a change to a contract they accepted.
- **A9 No refund on a downgrade or an upgrade's difference.** Fair as a disclosed term for a business buyer (if A5
  says salons are not consumers). If they are consumers, check it against "unfair contract" (CPA 2019 s. 2(46)) and the
  Dark Patterns Guidelines 2023 (drip pricing, subscription trap; source in legal-check.md §3.4).
- **A10 The "advertising" wording** in the customer policy (3.3 `noSell`): that a plain birthday greeting naming the
  salon is not advertising (my reading: it isn't, without an offer).
- **A11 Google Play.** Whether "Google Play's own refund rules" is enough disclosure for Play Store payments, given
  that Google's upgrade amount may differ from our pro-rated rule (Google charges its own).
- **A12 A capped WhatsApp feature in a paid plan.** Grow and Pro include WhatsApp messages with a monthly cap (2.2),
  sent through Meta and 360dialog. If a salon is a "consumer" (A5), is the cap told clearly enough, and what does an
  outage at Meta or 360dialog expose us to, given "deficiency" in a service (Consumer Protection Act 2019 s. 2(11))?
  Account setups (360dialog templates approved) are done before the release goes live, so Grow is never sold without
  WhatsApp (founder's plan, 17 Dec).
- **A13 The language of the notice.** Walk-in messages, and the first message with the notice line, go in the
  language of whoever ticked (the barber's app language), not one the walk-in chose. DPDP Act s. 5(3): the Data
  Principal gets "the option to access the contents of the notice … in English or any language specified in the
  Eighth Schedule". Is a privacy link with a language switch enough?
- **A14 Kept with no end date.** The STOP list (so a STOP keeps working) and the record of who got the first message
  with the notice. Is that a purpose still served (DPDP Act s. 8(7)), and must the policy say "we keep your STOP"?
- **A15 A walk-in's name in a salon's visit history.** It is personal data (DPDP Act s. 2(t)). The backend is being
  changed to remove it with the number (12 months, support's delete, salon closed), as the policy says; the advocate
  confirms nothing less would do, and whether the rights in s. 12 reach visit records kept by a salon.
- **A16 Loyalty conditions.** An earned reward lapsing 12 months after the last visit, and ending when the salon
  closes (3.5), against "a reward you've earned stays for 30 days". Fair and clear enough for consumers (CPA 2019
  s. 2(47), s. 2(46))?
- **For our CA (not an advocate):** "no GST is added" stays true only while Clozest is not GST-registered; check the
  registration threshold (CGST Act s. 22) as revenue grows across the three plans.

---

## 5. Settled (17 Dec, on these recommendations; the founder approves the final wording once, then the advocate)

| # | Settled | Where in the drafts |
|---|---|---|
| F1 | Walk-in numbers, ticks and birthdays are deleted 12 months after the last visit at that salon | 3.2 `customers`, 3.3 walk-in section; build job M5 (must ship) |
| F2 | Salons see the numbers of online customers who book them; `CUSTOMERS_SHOW_PHONES` is removed, the numbers always show; partner and customer texts change in the same release (`application.properties:400-404`) | 3.2 `customers`, `agreePoint2`; 3.3 `why2`, customer `agreePoint2`, booking-screen line |
| F3 | The advertising line: at launch birthday wishes carry no offer, so `noSell` stays as it is (3.3); the "except" wording is ready for the day offers are added | 3.3 `noSell` |
| F4 | "₹1,999" on policy and website pages | 2.2–2.5 |
| F5 | One in-app notice to every salon at launch, with the new policy date (draft below) | below |
| F6 | The Play Store cancel line in Refunds | 2.3 "Cancelling" |
| F7 | "18 or older" stays in the walk-in tick (DPDP s. 9(1): a child's data needs a parent's consent) | 3.2 tick |
| F8 | D8 confirmed: Grow and Pro salons with a completed visit in the last 12 months see an app user's birthday | 3.3 profile line |
| F9 | "Hidden after 3 days unpaid" is always on at launch; `SUBSCRIPTIONS_ENFORCED` (`application.properties:246`) is removed | 2.2 (Terms line unchanged, now always true) |
| F10 | The approval message `SHOP_APPROVED.trialPlan`: **changed in round 7** (the trial gives Pro), see below | below |
| F11 | Online customers' numbers keep today's rule (while they have an account and a visit at that salon) | 3.2 `customers` |
| F12 | Holidays and closed days, the salon page and share poster, and licence alerts stay in every plan | 2.4 `getOneApp` |
| F13 | The monthly WhatsApp cap is told in Terms and on the plan screens | 2.2 |
| F14 | After the booking, an online customer's number and birthday: the owner only (Nikhil F5b) | 3.2 `customers`, 3.3 `why2`, `collectBirthday`, profile line |
| F15 | The first WhatsApp ends with "Reply STOP to stop all WhatsApp from Clozest."; START is told in the reply to STOP; the first message links the salon on clozest.in (founder) | 3.2, 3.6 |
| F16 | WhatsApp accounts and templates are set up before the release goes live (founder's plan): no "coming soon" | A12 |

**F10, round 7: the approval message `SHOP_APPROVED.trialPlan`** (backend `notices/*.properties`; Rahul, Lakshmi).
Before ("{plan}" is Grow, the plan named after the trial):
> Your free trial runs until {day}; then {plan}, ₹{price} a month. Nothing to pay now.

After:
> Your free trial, with everything in Clozest Pro, runs until {day}. Before then, pick your plan in Subscription:
> Clozest Start ₹{start}, Clozest Grow ₹{grow} or Clozest Pro ₹{pro} a month. Nothing to pay now.

Why: with the trial on Pro, "then Clozest Grow, ₹999 a month" reads as a step down that happens by itself and a price
that is taken by itself. Neither is true: nothing is charged without the salon setting up a payment, and a trial that
ends unpaid drops to Start (Terms 2.2). The new words name the trial's plan and leave the choice to the salon. The
prices come from the plan catalogue, formatted with Indian grouping (₹1,999), as the other notices do (the message is
prefixed with a space, as today's `trialPlan`).

**Walk-in offers:** none at launch (Riya's spec, e48c07c). If the founder later says yes to offer messages to walk-ins,
"and offers" goes back into the tick (`walkInWaOk`), the customer policy's walk-in section and `noSell` in the same
release, and old yeses don't cover offers (M2).

**F5, the in-app notice to salons** (draft; one notice, once, at launch):
Round 6 (18 Dec), **one text for every salon told** (in a trial or in a paid month), replacing round 5's, which
said "Your free trial…" and so was untrue for a salon in a paid month:
> **New plans.** Clozest now has three plans: Clozest Start ₹499, Clozest Grow ₹999 and Clozest Pro ₹1,999 a month.
> Your salon has everything in Clozest Pro, at no extra cost, for at least 30 days from {release date}, with up to 150
> WhatsApp messages a month. See what each plan gives and pick yours in Subscription before then. Our terms, refund policy and privacy policy changed on
> {release date}: [read them].

Why one text is true for both (backend `e42a052`): at the first start with payments set up, every salon's trial end
moves to 30 days from then if that is later (`SubscriptionStore.java:33-36, 489-497`, `trialsFrom`), and a salon
whose paid month ends before the new trial end counts as in the trial again (`PlanRules.inTrial`), so it has the trial's plan (Pro since round 7); a
paid month that runs later keeps the trial's plan too, because pre-release payments carry no plan
(`PlanRules` javadoc: "a row without a plan counts as the trial's"). "At no extra cost": nothing more is charged for
those days. **Three conditions for Rahul:**
- Send it only after the trials have actually moved: once `subscription_enforcement` has its row
  (`SubscriptionService.beginEnforcement`), not just once `release_marks` exists. Today `PlanLaunchStore.due`
  (`PlanLaunchStore.java:28-36`) doesn't check that, so on a server without payments set up the notice would promise
  30 days that weren't given.
- `{release date}` is that moment's India date, the same as `policiesUpdated` and `app.policy.*-version`; if
  `RELEASE_DATE` differs, the notice and the pages disagree.
- It assumes no salon still has a running ₹500 AutoPay (backend #111's go-live check). If one does, support calls that
  salon; the text isn't changed for it.

- `{release date}` is the day the release goes live, written as the app writes days ("17 December 2026"), the same day
  as `policiesUpdated` and `app.policy.*-version` (never a later or future day; lessons §6).
- The trial line is the backend's rule: the first server start with payments set up counts every salon's trial from
  that moment if that ends later than its own (`SubscriptionService.java:232-250`; README "When hiding starts"). "At
  least" is exact: a salon approved in the last 30 days keeps its own, later end. The release must go live on the day
  payments are set up, or the date in the notice is wrong.
- "[read them]" opens the Terms page; the refund and privacy pages are linked from it.

---

## 6. Drafts: the account-deletion web pages Google requires (for his one approval)

Asked for by Karthik's Play launch plan (partner `docs/play-launch` `59cf566`, `docs/play/launch.md` §6c, G2). Meera
builds `clozest.in/delete-account` and `partner.clozest.in/delete-account` from these words; the URL then goes in
Data safety › Data deletion. English here; Lakshmi translates after his approval. Every "what goes" line reuses the
privacy drafts above (3.2, 3.3) and the live `keepClose`, `keepDelete`, `keepLocked`, `keepLog` (partner `main`
`2ca86ba`, customer `main` `8b18d9f`), so the page never promises more or less than the policy.

**Google's rules for the page** ([answer/13327111](https://support.google.com/googleplay/android-developer/answer/13327111)):
it names the app or developer as on the store listing; the user can ask for deletion from the page itself (a link,
a customer service email or a form), without being sent back to the app; steps needed first (such as cancelling a
subscription) are clearly set out; and data kept for security, fraud prevention or legal reasons is told, with how
long.

### 6.1 Customer page (`clozest.in/delete-account`)

> **Delete your Clozest account**
>
> This page is for the Clozest app (by Clozest Network Private Limited).
>
> **In the app (at once):** You → Delete my account. We send a code to your phone; enter it, and your account is
> deleted. Your upcoming bookings are cancelled.
>
> If a booking is about to start or is going on, you can delete after it. While online booking is paused for you after
> 3 missed or late-cancelled bookings, you can delete once the pause ends.
>
> **Without the app:** write to support@clozest.in from the email on your account, or send a WhatsApp message or call
> +91 63016 47629 from your account's number, and say "Delete my Clozest account". If we can't tell that it is you,
> we send a code to your account's number first. We delete it within 15 days and tell you when it is done.
>
> **What is deleted at once:** your name, number, email, birthday and saved addresses, the comments of your ratings,
> and your loyalty visits and rewards not yet used.
>
> **What stays, and for how long:**
> - Your past bookings stay without your name, number or email, for the salons' records. Your ratings' stars stay in
>   the salons' totals, without your name.
> - Your support messages stay on their ticket without your name, number or email.
> - As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy of what was deleted is kept for one year,
>   out of everyone's reach and used only if the law asks for it; then it is erased.
> - The security log (sign-ins and the device's network address) is kept for one year, then erased.
>
> **Only your birthday:** you can remove it any time in the app's profile, or ask us as above, without deleting your
> account.
>
> Our privacy policy: clozest.in/privacy

### 6.2 Partner page (`partner.clozest.in/delete-account`)

> **Delete your Clozest Partner account**
>
> This page is for the Clozest Partner app (by Clozest Network Private Limited), for salon owners, helpers and barbers.
>
> **First, if you own a salon:** close it or hand it over. Under You, the app says "To delete your account, close or
> hand over your shop first.", with the links to do it. Closing stops your AutoPay
> at Razorpay and stops a Google Play subscription renewing. Days already paid are not refunded (refund policy). If
> you can't use the app, ask us as below and we close the salon for you first.
>
> **In the app (at once):** You → Delete my account. We send a code to your phone; enter it, and your account is
> deleted. Bookings you made as a customer are cancelled.
>
> If a booking is about to start or is going on, you can delete after it. While online booking is paused for you after
> 3 missed or late-cancelled bookings, you can delete once the pause ends.
>
> **Without the app:** write to support@clozest.in from the email on your account, or send a WhatsApp message or call
> +91 63016 47629 from your account's number, and say "Delete my Clozest Partner account". If we can't tell that it
> is you, we send a code to your account's number first. We delete it within 15 days and tell you when it is done.
>
> **What is deleted at once:** your name, number and email. When a salon is closed: the owner's name, the address, the
> documents, the photos and video, the staff's names and photos, and walk-ins' numbers and birthdays.
>
> **What stays, and for how long:**
> - The salon's name, area, city and pincode stay, so customers' past bookings still show where they were.
> - Your support messages stay on their ticket without your name, number or email.
> - Payment records (amounts, dates, plan and payment ids; never card numbers or UPI PINs) are kept for as long as
>   tax and company law require: 8 years.
> - As the law requires (DPDP Rules, rule 8(3)), a locked, encrypted copy of what was deleted is kept for one year,
>   out of everyone's reach and used only if the law asks for it; then it is erased.
> - The security log (sign-ins and the device's network address) is kept for one year, then erased.
>
> **A helper or barber:** deleting your account takes you off the salon; the salon's own records stay.
>
> Our privacy policy: partner.clozest.in/privacy

### 6.3 Sources, law, and what must be built first

- When deleting is refused: backend README "Deleting an account" (409 `BOOKING_SOON`: a booking starts within the
  hour or is in progress; 409 `BOOKING_BLOCKED`: online booking is blocked). An owner sees `profile.deleteFirst*`
  under You instead of the button (partner `roles.ts` `deleteAccount: !owner`, `Profile.tsx:284-292`).
- "We send a code to your account's number first": being built for hand-made and phone tickets (Kiran,
  `fix/recheck-kiran`); the page goes live only with it.
- The app's own words: partner and customer `profile.json` `deleteMyAccount`, `deleteWarning*` (mains above): "You",
  "Delete my account", upcoming bookings cancelled. Meera takes them from the i18n files, not retyped (lessons §2).
- Deleted at once: partner `keepClose`, customer `keepDelete` (live) with the drafts' birthday (3.3); backend README
  "What an account deletion takes" (`AuthService.deleteAccount` and its listeners: places, rating comments, helpdesk
  names); loyalty `LoyaltyStore.forget` (visits and unused rewards). Ratings' stars stay: backend README ("its stars
  stay in the totals"). Closing: README "Closing or handing over" (AutoPay cancelled at Razorpay; Google Play "stops
  renewing"); `ShopRetirement` (name, area, city, pincode stay).
- **"8 years"** (recommendation, a change from the live "as long as tax law requires"): a company keeps its books of
  account for eight financial years (Companies Act 2013 s. 128(5)); GST records, once registered, 72 months from the
  annual return's due date (CGST Act s. 36). Google asks for the period, so the page names it. If the founder takes
  this, the partner `keepLocked` last sentence changes to the same words in the same release; our CA confirms.
- **"Within 15 days"**: the same as our support promise (M9: "the 15 days is our promise"); DPDP Rules r. 14(3) lets
  us publish "a reasonable period not exceeding ninety days" for grievances, so 15 is inside it. Recommendation, not law.
- **Proving it's you** (recommendation): the account's email or number, else a code to the number, as the app's own
  delete needs a code (`POST /me/delete-code`). A request from anyone else is not acted on.
- **M13 (must be built before the URL goes in Data safety):** support has **no way today** to delete an account or
  close a salon for someone who asks without the app (no admin endpoint: `AuthController.java:188` is the user's own;
  `ShopAdminController` has reject and suspend only). Backend and admin: a support action that closes the salon and
  deletes the account on a verified request, logged like M11 (who, when; never the number). Until it exists, the page's
  "without the app" route would be a promise we can't keep.

---

## 7. Notes: Karthik's Data safety answers (`launch.md` §6b), checked

Google's definitions ([answer/10787469](https://support.google.com/googleplay/android-developer/answer/10787469)):
"collect" is data sent off the device by the app; service providers acting for us, user-initiated transfers and
transfers required by law are not "sharing".

- **His open question 1: yes, declare them.** Walk-ins' names, numbers and birthdays that salons type in leave the
  device through our app, so they are collected. Partner app: Personal info › Name (add "walk-ins' names typed by the
  salon"), Phone number (add "walk-ins' numbers, optional"), Other info (add "birthday, day and month, optional");
  purposes App functionality (and the WhatsApp reminders and wishes are part of that functionality, not
  "Advertising or marketing", since there are no offers at launch, 3.3 `noSell`). **Recommendation.**
- **His open question 2: agreed.** A salon's public details shown to customers are published by the owner's own
  action: not sharing.
- **Customer app, add:** Personal info › Other info: birthday (optional, App functionality). Precise and approximate
  location (he has them). The customer's name and number seen by the salon they book: a user-initiated transfer the
  booking screen tells them about ("The salon sees your name and number."), so "Shared: none" stays true.
- **Shared: none, both apps:** agreed. Meta and 360dialog (WhatsApp to walk-ins), Razorpay, Google (maps, Play),
  Firebase and our hosting act for us (service providers); the processing terms on file are M8.
- **Encrypted in transit: yes; deletion: yes** only once section 6's pages and M13 exist.
- **Check before submitting:** the security log keeps the network address. If Google's form treats an IP address as
  approximate location in our use, it is declared there; we use it for security only (Fraud prevention, security and
  compliance). His "Device or other IDs" row already names it; keep it there unless the form says otherwise.
- **Purchase history** for the partner app's subscription: agreed (Razorpay or Google Play; never card or UPI details).

---

## 8. Notes: GST and Google Play prices (`launch.md` §8)

**Law and Google's rules** (Google, *Understanding Google Play's tax*,
[answer/138000](https://support.google.com/googleplay/android-developer/answer/138000)):
- India is on Google's list of **tax-inclusive** countries: "prices shown to buyers on search and detail pages must
  equal the amount paid at the time of payment."
- For a developer **located outside** India, Google charges and remits GST. For a developer **located in India** (us),
  Google says: "it is your responsibility to determine whether you need to obtain a Goods and Services Tax
  Identification Number (GSTIN) and to determine any applicable tax", and Google, as a marketplace intermediary,
  deducts "withholding tax and GST TCS (Tax Collection at Source), if any" from what it pays us. It also says we are
  responsible for any tax on Google's own service fee.

**So, what a salon pays in the Play app:** exactly the India price we enter, if no tax rate is set for India in
our Play Console payments profile. Google adds no GST for an Indian developer. Karthik's "Google enters prices
tax-exclusive and taxes are applied automatically" is Google's rule for other set-ups; for us the check is:
- enter ₹499, ₹999 and ₹1,999 as the India prices, with no Indian tax rate set (Clozest has no GSTIN), and confirm on
  the price page that the buyer's price is ₹499, ₹999 and ₹1,999;
- then "These are the full prices: no GST is added" (About, website, store listing) is true in the Play app too, and
  the listing needs no other words.
- Our income is less than the price: Google keeps its service fee, and deducts TCS and income-tax withholding (if any)
  before paying us. That is our cost, not the salon's, and the policy says nothing about it.

**When our CA is needed (before the first Play sale, not after):**
1. Whether selling through Google Play (an "e-commerce operator") makes GST registration compulsory for us (CGST Act
   s. 24), or whether the exemption for service suppliers under the threshold applies (CGST Act s. 22, ₹20 lakh for
   services in Telangana); my reading is the exemption applies, but it is for the CA.
2. What Google deducts (GST TCS, CGST Act s. 52; income-tax withholding on e-commerce sales) and how we get it back
   without a GSTIN.
3. Tax on Google's service fee charged to us.
4. **The day we register for GST:** "no GST is added" stops being true. Either the prices stay ₹499/₹999/₹1,999
   including GST (we absorb 18%) or GST is added on top (₹589/₹1,179/₹2,359); that is the founder's choice then, and
   About, the websites, Terms, the store listing and the Play and Razorpay prices change in the same release. Already
   noted for the CA in section 4.

---

## 9. Notes: Kavya's plan-card lines (partner #92, `feat/plan-explain` `9d04ff6`), checked against backend `e075c0a`

Product words, not policy, but they are promises to a buyer, so they must not say more than the code does
(Consumer Protection Act 2019 s. 2(47)). They ship as they are except for the three fixes below.

| Key | Shipped English | Fix | Why (code) |
|---|---|---|---|
| `fRemindersHow` | Come-back reminders timed to each customer's own visits | Come-back reminders timed to each customer's own gap between visits, once they have come 3 times | The own gap needs 3 or more visit days; until then the services' days are used (`docs/grow-pro/api.md` §2) |
| `fRemindersHowWa` | WhatsApp reminders and birthday wishes to walk-ins who say yes, timed to each customer | Come-back reminders timed to each customer's own gap once they have come 3 times, and WhatsApp reminders and birthday wishes to walk-ins who say yes | The same 3-visit condition; a birthday wish is on the day, not timed to visits |
| `fSupportHow` | We reply to Pro salons first, and call you back when you ask | We answer Pro salons first, and the owner can ask us to call back | Pro tickets come first in support's list (`TicketStore.java:902`); only the owner may ask for a call-back (`CallbackService`, 403 `OWNER_ONLY`), and outside 10 AM to 7 PM we call after 10 AM. No time is promised (M9) |

Fine as shipped: `fProfileHow`, `fCustomersHow`, `fAppointmentsHow`, `fVisitsHow`, `fStaffHow`, `fAnalyticsHow`,
`fInsightsHow` (income, offer results and the Monday summary are Pro: `SalonDashboard.java:236, 276`, api.md §5),
`fLoyaltyHow` ("50% off to start" is the default the owner can change, api.md §4), `fEveryPlan` (F12),
`fWhatsAppCaps` (shown only while WhatsApp is live and the caps are as the backend sends them, `PlanParts.tsx:55`;
`waNotLive` "WhatsApp messages aren't on yet." otherwise), `loyalty.afterPro` (`Loyalty.HONOUR`, 30 days), `inTrial`,
`trialPick` (`Plan.TRIAL = PRO`, `Plan.java:19`; the trial's cap 150, `:22`).

**The plan picker after the trial** (decided: no plan preselected, Pay disabled until the owner picks, an "In your
free trial" pill on Pro). Fine under the Guidelines for Prevention and Regulation of Dark Patterns, 2023 (CCPA): no
preselection avoids "basket sneaking" and "interface interference"; the pill states a fact (the trial's plan), not a
deadline, so it isn't "false urgency"; full prices show before paying ("drip pricing"), and nothing is charged until
the owner sets up a payment ("subscription trap", "SaaS billing"). Keep the three plans equal in size and emphasis
apart from the pill, and never name Pro "recommended" in the picker. (The Guidelines protect consumers: if salons
aren't consumers, A5, they still set a good standard.)

---

## 10. Round 8 (18 Dec): every English text changed, for Lakshmi

Pooja. The English as landed and checked character by character (partner `f813ea2`, customer `2d90a91`, websites
`a1cc905`), except where a fix is named. Refunds and Terms are English only; everything else is translated into te, hi,
ta, kn and mr. **Until those land, the five languages still show the old lines**, and the old `approveOnce`,
`autoPayOnFirst`, `downThen`, `trialSwitch` and the banners still say "nothing is taken today" in those languages:
the release waits for them.

### 10.1 Policy pages

| Where | Text (After) |
|---|---|
| Refunds "The monthly subscription", 2nd paragraph (new) | When you set up AutoPay before its first payment day (in the free trial, before a paid month ends, or for a plan change), Razorpay takes ₹5 to check your AutoPay and gives it back to you automatically. It is not a payment for your plan. |
| Refunds "Changing plan", the free-trial line | In the free trial, once you have set up AutoPay, changing plan adds nothing to pay: the trial goes on as before, and the plan you pick is paid when it ends. With UPI or netbanking you approve a new AutoPay, with its ₹5 check (above). Without AutoPay, you simply pick the plan when you set it up. |
| Refunds "Refunds", 2nd paragraph | We refund a payment in full, without you asking, if we take two payments for the same month, a difference after its plan change was cancelled or replaced, or a payment after your AutoPay was stopped through Clozest, your salon was closed or your account was deleted. We start the refund at once; your bank or UPI app shows it in a few working days. |
| Customer privacy `walkIn1` | When you visit a salon that uses Clozest without booking, the salon may type your name and mobile number into Clozest to keep a record of your visits (and count them for the salon's loyalty reward, if it has one). Only that salon sees them. They are kept until 12 months after your last visit at that salon. |
| Customer privacy `walkIn3` | They all come from one Clozest number, +91 63016 47629. Reply STOP to stop all WhatsApp messages from Clozest, for every salon. We then also delete the birthdays salons hold for your number. We keep your STOP so it goes on working. To get messages again from the salons you said yes to, send START to +91 63016 47629. |
| Customer privacy `walkIn4` (new, its own bullet after `walkIn3`) | To have a salon's record of your number removed, write to us or WhatsApp +91 63016 47629. |

Unchanged in round 8: Terms; partner privacy (`keepLocked` keeps "…for 8 years, as tax and company law require, then
erased."; the website must say the same); the delete-account pages.

### 10.2 Partner app keys (`src/i18n/en`)

| Key | After |
|---|---|
| `subscription.approveOnce` | Approve once with your UPI PIN. Razorpay takes ₹5 to check your AutoPay and gives it back automatically. Your first ₹{price} is on {day}, then every month. |
| `subscription.autoPayOnFirst` | AutoPay is on. The ₹5 Razorpay took to check it comes back to you automatically. Your first ₹{price} is on {day}, then each month. |
| `subscription.bannerTrialEnds` | Your free trial ends on {day}. Set up AutoPay (₹{price} a month, first taken on {day}) so customers can keep booking you. |
| `subscription.bannerPaidEnds` | Your paid month ends on {day}. Set up AutoPay (₹{price} a month, first taken on {day}) so customers can keep booking you. |
| `subscription.goodNoRefund` | Payments aren't refunded, except one we shouldn't have taken: that comes back in full by itself. |
| `subscription.inAppNotOpen` | Paying in this app isn't open yet. We'll tell you when it is. |
| `subscription.playRetryingPaid` (new) | Google Play couldn't take your last payment and is trying again. Your salon is paid until {day}. Check your payment method in the Play Store, or pay another way below. |
| `subscription.playRetrying` (new) | Google Play couldn't take your last payment and is trying again. Check your payment method in the Play Store, or pay another way below. |
| `subscription.bannerPlayRetrying` (new) | Google Play couldn't take your last payment. Check your payment method in the Play Store, or pay another way. |
| `plans.bannerTrialEnds` | Your free trial ends on {day}. Pick your plan and set up AutoPay (first payment on {day}) so customers can keep booking you. |
| `plans.downThen` | From {day}: ₹{price} a month by AutoPay. |
| `plans.trialSwitch` | Your free trial goes on as now until {day}; then ₹{price} a month by AutoPay. |
| `plans.newApproval` | Your UPI app asks you to approve a new AutoPay once, with your UPI PIN. Your old AutoPay stops only after the new one is approved. Razorpay takes ₹5 to check it and gives it back automatically. |
| `plans.approveNext` | Approve the new AutoPay on the next screen. Razorpay takes ₹5 to check it and gives it back automatically. |
| `plans.approvedTooLate` | Your AutoPay approval came after {time} on {deadline}, too close to the next payment, so we cancelled it: it won't take any payment, and the ₹5 check comes back to you automatically. {plan} stays until {day}; you can upgrade again from {after}. |
| `plans.noGst` (new) | Prices are the full amount: no GST is added. |
| `loyalty.customersSee` | The rule for your customers |
| `day.walkInPhoneHint` (new) | Ask before you type it. Clozest keeps it for your salon until 12 months after their last visit (clozest.in/privacy#walk-in). |

The three Play texts ship only if a Play test shows that "pay another way below" works in the Play Store app while
Google is retrying (Google may refuse a second purchase of a subscription it still holds). If it doesn't, the app's
words end at "…in the Play Store." and only the website keeps "or pay another way below".

### 10.3 Websites (`clozest-websites`)

| Where | After |
|---|---|
| partner `heroS` (last sentence) | Free for the first 30 days with everything in Clozest Pro; then plans from ₹499 a month. |
| partner `a2` | as 2.5 (round 8) |
| partner `pr9`, `subscription.html` (the same line) | Payments aren't refunded, except one we shouldn't have taken: that comes back in full by itself. |
| partner `pr7`, `subscription.html` (the same line) | **Fix, back to the app's `goodStop`:** To stop AutoPay: in your UPI app (PhonePe, Google Pay, Paytm…) open AutoPay and cancel Clozest. Paid by card or netbanking? Ask us and we'll stop it. You keep the month already paid; nothing more is taken. ("Stop AutoPay any time in Subscription in the app." is not true until the app's Stop AutoPay ships; then the app's own words are copied.) |
| partner `refunds.html` | 10.1, in all six blocks |
| customer `privacy.html` walk-in section | 10.1: `walkIn4` as its own bullet after `walkIn3`, not inside `walkIn1` |
| partner `privacy.html` `keepLocked` | **Fix:** keep "…for 8 years, as tax and company law require, then erased." as the app says (backend to-do: the deletion job, before the first records turn 8) |

### 10.4 Backend notices (Arjun's legal round; not landed when this was written)

| Key | After |
|---|---|
| `SUBSCRIPTION_ENDING.body` | Set up AutoPay ({price}) in Clozest so customers can keep booking you. Your first payment is on {day}. |
| `SUBSCRIPTION_ENDING_PICK.body` | Pick your plan and set up AutoPay in Clozest so customers can keep booking you. Your first payment is on {day}. |

(and the English fallbacks in `SubscriptionNoticeJob.java` with them).

