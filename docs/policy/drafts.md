# Policy and terms drafts: three plans, walk-in numbers, birthdays, WhatsApp tick and STOP

Pooja (legal and compliance), 17 Dec 2026. **Drafts only.** No live policy file is changed on this branch. Policy
wording is Premanshu's: he approves each line, then an advocate checks it (section 4), then the language reviewer
translates the keys that are shown in every language. I am an AI reviewer, not an advocate; nothing here is legal advice.

**Read from (each head checked with `git ls-remote` on 17 Dec 2026, again at 10:58 after the founder's "pull fresh
main"):** partner `main` `2ca86ba`, customer `main` `8b18d9f`, admin `main` `a1ff709`, backend `main` `1ae0b1b`,
clozest-websites `main` `33c377d`, partner `design/plans` `67cffe5` (`design/plans/spec.md` §1, §2, §4;
`strings/en.json`), partner `design/plan-features` `6367f51` (`docs/plans/legal-check.md`, unchanged since `57213e6`).

**How to read this:** *Before* is the live text, copied from the file named. *After* is the draft. **Law** is what a
gazette text or a regulator's or platform's own page says, with its source; **Recommendation** is my own view.

**The plans, exactly as Premanshu gave them** (spec.md §1, §2 D1–D4, D7): Clozest Start ₹499/month, Clozest Grow
₹999/month, Clozest Pro ₹1,999/month. The 30-day free trial gives Grow. Upgrade: the pro-rated difference charged now,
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

### 1b. Not policy text (for the developers; listed so nothing is missed)

- partner `src/features/legal/legal.test.tsx:51, 86, 151-154` (assert ₹500); `src/features/subscription/Subscription.test.tsx`
  (many `₹500` assertions; the Plan screens replace this screen, design `design/plans`).
- partner `src/api/types.ts:750`, admin `src/api/types.ts:729`, backend `RazorpayGateway.java:36`,
  `PlanCatalog.java:23`, `SubscriptionService.java:49`, `application.properties:232-234, 260` (comments and the
  plans-off fallback `SUBSCRIPTION_PRICE_RUPEES=500`; with `PLANS_ENABLED=true` nothing is sold at ₹500, backend README
  "Plans").
- backend `notices/*.properties` `SHOP_APPROVED.trial`, `SUBSCRIPTION_*` take `{price}`; with the plans on, the `_PLAN`
  texts name the salon's plan and price (`en.properties:258-275`). No change needed.
- partner `README.md:163, 556, 596, 1660, 1663, 1688`.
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
  /** The three plans' monthly prices, in rupees (Premanshu, 16 Dec 2026), and the free trial before them, which gives Grow */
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
>   through Google Play in the Play Store app. The free trial gives everything in Clozest Grow.
> - If the trial ends unpaid, the salon has Clozest Start's features and keeps all its data. Start is not free: it is
>   ₹499 a month. A salon paying in the Play Store app keeps Grow's features for the 3 days after its trial ends, then
>   has Start's.
> - If a month is not paid within 3 days of its start, the salon is hidden from customers and takes no new online
>   bookings until it pays. Bookings already made stay.
> - You can change plan in the app. A bigger plan starts at once; a smaller one starts from the next payment date.
> - Grow and Pro have features that Start doesn't. Your plan is never shown to customers and never changes how they
>   find your salon.
> - Changing plan, cancelling and refunds follow the refund and cancellation policy.

Sources: D1, D3, D7 (spec.md §2); backend `PlanRules.java` javadoc (trial = Grow; unpaid after the trial = Start, data
kept; a Play salon keeps Grow through the grace; hidden = Start; "never shown to customers and never read by search").
The last-but-one line is also the E-Commerce Rules r. 5(4) disclosure of "differentiated treatment" between sellers
(legal-check.md §3.4).

Same page, new line under "Customers and bookings" (only once WhatsApp to customers is switched on; legal-check P3):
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

**New section "Changing plan"** (after "The monthly subscription"):
> - **A bigger plan** starts today. You pay now the difference for the days left until your next payment date, worked
>   out by the day and rounded down to the rupee. The app shows the amount before you pay. From your next payment date
>   the new plan's price is taken.
> - With **UPI AutoPay** this is two steps: first pay the difference, then approve a new AutoPay with your UPI PIN.
>   Your old AutoPay stops only after the new one is approved. If you don't approve it, you keep the bigger plan until
>   your next payment date; then your old AutoPay and plan go on.
> - With a **card**, it is one step: you pay the difference, and your card's AutoPay changes to the new price by itself.
> - **A smaller plan** starts from your next payment date. Until then you keep the bigger plan. Nothing is refunded.
> - **In the free trial**, changing plan costs nothing: the trial goes on as before, and the plan you pick is paid
>   when it ends.
> - A plan change can't start in the last 25 hours before a payment, because your bank has already been told the
>   amount. You can change plan again once that payment is in.
> - **In the Play Store app**, Google Play shows the new price, and anything to pay today, before you confirm. Google
>   Play works out that amount.

Sources: D2, D4 (spec.md §2); backend README "Plans" → "Changing plan", and `PlanChanges.java:41-63` (step 1 order,
step 2 new subscription, old one cancelled on `subscription.authenticated`; card changed in place after the difference;
downgrade and trial change: nothing now; 25-hour cutoff `PlanRules.CHANGE_CLOSES_BEFORE`); design strings
`plans.fallbackNote`, `plans.newApproval`, `plans.fallbackLater`, `plans.cardUpgrade`, `plans.downKeep`,
`plans.trialSwitch`, `plans.tooClose`, `plans.playChange` (the same promises in the screens' own words); Google Play
charges its own amount (`application.properties`, comment above `app.plans.enabled`; README "Google Play": "the ledger
takes Google's own order total, never our formula").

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
> If we ever take two payments for the same month, or a difference after its plan change was cancelled or replaced, we
> refund it in full at once, without you asking.
>
> Payments through Google Play follow Google Play's own refund rules.

Source for the second paragraph: backend README "Plans" ("Two charges for one month are never kept: the second is
refunded in full at once … so is a difference paid after its change was replaced"); `PlanChanges.java:435, 452, 602`
(`LATE_DIFFERENCE`). Our policy words are promises, and the code already refunds these, so the page must say so.

"Cancelling" is unchanged (but see section 5, F6).

### 2.4 About (`about.json`, all six languages; `About.tsx` passes the three prices)

| Key | Before | After |
|---|---|---|
| `priceLine` | ₹{price} a month per salon, after a free trial of {days} days. | Clozest Start ₹{start}, Clozest Grow ₹{grow} or Clozest Pro ₹{pro} a month per salon, after a free trial of {days} days with everything in Grow. |
| `priceNoGst` | ₹{price} is the full price: no GST is added. | These are the full prices: no GST is added. |
| `priceChange` (new, after `priceCancel`) | — | Change plan any time: a bigger plan starts today, and you pay the difference for the days left; a smaller one starts from your next payment. |

`priceChange` is the design's `plans.goodChange` word for word (design/plans `strings/en.json`), so the screen and the
page promise the same thing; reuse its reviewed translations. `getOneApp` stays: every live feature stays in every
plan (D5).

### 2.5 Websites (clozest-websites; marketing copy, for the web designer, same facts)

| Key | Before (en) | After (en) |
|---|---|---|
| partner `meta description` | … in one app. ₹500 a month after 30 days free from approval. | … in one app. From ₹499 a month, after 30 days free from approval. |
| partner `og:description` | … in one app. ₹500 a month, 30 days free. | … in one app. From ₹499 a month, 30 days free. |
| partner `heroS` (last sentence) | ₹500 a month, free for the first 30 days. | From ₹499 a month, free for the first 30 days. |
| partner `prH` (price band and bottom bar) | ₹500 a month, after 30 days free | From ₹499 a month, after 30 days free |
| partner `pr2` | ₹500 is the full price: no GST is added. | Start ₹499, Grow ₹999, Pro ₹1,999 a month: the full prices, no GST added. |
| partner `a2` (FAQ) | … When they end, you pay ₹500 a month in the app: UPI AutoPay, card or netbanking through Razorpay, or Google Play. | … When they end, you pay for the plan you pick, ₹499, ₹999 or ₹1,999 a month, in the app: UPI AutoPay, card or netbanking through Razorpay, or Google Play. |
| customer `pt3h` | ₹500 a month | From ₹499 a month |

"From ₹499" is true on a public page (Start is ₹499). The app's own notices never say "from" (backend README "Plans" →
"Messages"); they name the salon's plan. `terms.html` and `refunds.html` take 2.2 and 2.3 exactly.

---

## 3. Drafts: walk-in numbers, birthdays, the WhatsApp tick and STOP

Built on legal-check.md §6 (W1–W4, P1–P4, C1–C4) and made simpler, as Premanshu asked: **one line on screen plus the
policy text; no new setting, no second tick, no double opt-in, no "Stop WhatsApp messages" button.** Withdrawal is a
one-word STOP reply, as easy as the one-word yes at the counter (DPDP Act s. 6(4)).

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
> You see a customer's name and visits so you can serve them. You also see the mobile number of a walk-in who gives it
> to you, for as long as your salon is on Clozest, and an online customer's number only until their booking is over
> (to call them if they are late). Use them only to serve your customers, and don't copy them out of the app. Tick
> WhatsApp only if the customer says yes, and never for anyone under 18.

If `CUSTOMERS_SHOW_PHONES` goes on in the same release (section 5, F2), replace "and an online customer's number only
until their booking is over (to call them if they are late)" with "and the number of an online customer who books
you".

If Premanshu picks the 12-month rule (F1), replace "for as long as your salon is on Clozest" with "until 12 months
after their last visit at your salon".

**`privacy.json` `keepClose`** — Before (first sentence):
> When a salon is closed, the owner's name, the address, the documents, the photos and video, and the staff's names and
> photos are removed from Clozest at once.

After:
> When a salon is closed, the owner's name, the address, the documents, the photos and video, the staff's names and
> photos, and walk-ins' numbers and birthdays are removed from Clozest at once.

(True today for numbers: `V118` "ShopRetirement moves the numbers to the locked copy and deletes the rows". The
birthday must go the same way: M10 below.)

**`privacy.json`, new key `ownerSees`** (under `collectSalon`; the Pro Dashboard's "Each barber", legal-check P2):
> On Clozest Pro, the owner sees each barber's visits and recorded income.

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
> Customers see your salon's public details, never your phone, email or documents. You see a walk-in's number if they
> give it to you, and an online customer's number only until their booking is over.

(With F2 on: "…and the number of an online customer who books you.")

**The walk-in form (`day.json`)**, the one line on screen:

| Key | Before | After |
|---|---|---|
| `walkInWhatsappOk` (the tick) | Customer is OK with WhatsApp reminders from Clozest for this salon | Customer is 18 or older and OK with WhatsApp messages from Clozest for this salon: visit reminders, birthday wishes and offers. Reply STOP to stop. |
| `walkInWhatsappHint` | Ask them first. Tick only if they say yes. Reminders start later. | Read this to the customer. Tick only if they say yes. |
| `walkInBirthday` (new; shown only once the tick is ticked) | — | Birthday (day and month, optional) |

Keep "Reminders start later." in the hint until WhatsApp sending is really on. The birthday field opens only after the
tick: no tick, no birthday stored. Never pre-ticked (E-Commerce Rules r. 4(9); DPDP s. 6(1) "clear affirmative
action").

**The first WhatsApp to a number** (one line added once, to the first message; the notice for a walk-in, who has no
app; DPDP Rules r. 3(c) asks for a link):
> You get this because you said yes at {salon}. Privacy: {customer privacy link}. Reply STOP to stop all WhatsApp from
> Clozest.

### 3.3 Customer app (`privacy.json`, all six languages, and the website's `customer/privacy.html`)

**New key `collectBirthday`** (after `collectBookings`):
> Birthday: the day and month only, if you add it, for birthday wishes and offers from salons you visited in the last
> 12 months.

**`noSell`** — Before:
> We do not sell your data and do not use it for advertising.

After:
> We do not sell your data. We don't use it for advertising, except the birthday wishes and offers from salons that you
> choose to get.

(Needed: a birthday offer is promotional, and Meta counts it as marketing (legal-check.md §3.2). Left as it is, "do not
use it for advertising" would make the policy untrue. Section 5, F3.)

**`keepDelete`** — Before (first sentence):
> When you delete your account ({tab} → {delete}), your name, number, email and saved addresses are removed from
> Clozest at once.

After:
> When you delete your account ({tab} → {delete}), your name, number, email, birthday and saved addresses are removed
> from Clozest at once.

**New section for walk-ins** (title key `walkInTitle`, then `walkIn1`–`walkIn3`):
> **If you give your number at a salon**
> - When you visit a salon that uses Clozest without booking, the salon may type your name and mobile number into
>   Clozest to keep a record of your visits. Only that salon sees them. They are kept for as long as the salon is on
>   Clozest.
> - If you say yes at the salon, and you are 18 or older, Clozest sends you WhatsApp messages for that salon: visit
>   reminders, birthday wishes and offers. They pass through Meta (WhatsApp) and our WhatsApp provider (360dialog), and
>   Meta may process them outside India.
> - Reply STOP to stop all WhatsApp messages from Clozest. We then also delete the birthday we hold for your number.

(F1: with the 12-month rule, "They are kept until 12 months after your last visit at that salon.") The rights section
(write to us; complain to the Data Protection Board) already applies to walk-ins and stays as it is.

**The birthday field in the profile** (customer `profile.json`, new keys; the one line on screen):
- Label: "Birthday (day and month, optional)"
- Line under it: "Salons you visited in the last 12 months see it and can wish you on the day, with an offer if they
  have one. Remove it any time."

Which salons see it (Grow and Pro salons with a completed visit in the last 12 months) is Fatima's D8 in the features
proposal, not yet confirmed by Premanshu (F8). Removing the field is the withdrawal (DPDP s. 6(4)).

### 3.4 Must-dos for the developers (M1–M9 from legal-check.md, updated)

| # | Must-do | Change since 16 Dec |
|---|---|---|
| M1 | Partner policy, partner agreement and customer policy change in the same release as the features, with the new date; search tests and e2e for the old wording and date | drafts above |
| M2 | The tick stores the version of its words (sent by the app); ticks under the old words cover visit reminders only | unchanged |
| M3 | The tick confirms 18 or older | unchanged, now inside the one line |
| M4 | STOP from the new sending number goes into `whatsapp_opt_outs`; every send checks it just before sending; STOP deletes that number's walk-in birthdays; an untick at a later walk-in is a no (already true, `CustomerStore.java:344-347`) | **simpler:** no salon "Stop WhatsApp messages" button |
| M5 | How long walk-in numbers, ticks and birthdays are kept | now F1 |
| M6 | Convert numbers to one format before checking STOP (10 digits vs `91…`) | unchanged |
| M7 | No SMS fallback for birthday wishes or come-back nudges (TCCCPR) | unchanged |
| M8 | 360dialog's and Meta's data-processing terms on file (DPDP s. 8(2)) | unchanged |
| M9 | No stated support time until measured; the 15 days is "our promise" | unchanged |
| M10 (new) | The walk-in birthday goes with the number: deleted with a cancelled or no-show walk-in, moved to the locked copy when the salon closes, deleted on STOP | new |
| M11 (new) | A walk-in who writes to us to remove their data: support needs a way to delete one number's walk-in rows (no screen for it today; `V118` deletes only cancelled or no-show walk-ins) | new |

---

## 4. Where a real advocate must look

Still open from legal-check.md §7: **A1** Clozest's role (Data Fiduciary, alone or jointly) for walk-ins' numbers,
ticks and birthdays typed by salons; **A2** the DPDP commencement date in the e-gazette, and until then IT Act s. 43A
and the SPDI Rules 2011; **A3** whether a spoken yes recorded by the barber's tick is enough proof (s. 6(10)), and
whether one tick for reminders plus birthday wishes and offers is "specific" enough; **A4** children's names already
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
- **A10 The "advertising" wording** in the customer policy (3.3 `noSell`) once birthday offers are sent.
- **A11 Google Play.** Whether "Google Play's own refund rules" is enough disclosure for Play Store payments, given
  that Google's upgrade amount may differ from our pro-rated rule (Google charges its own).
- **For our CA (not an advocate):** "no GST is added" stays true only while Clozest is not GST-registered; check the
  registration threshold (CGST Act s. 22) as revenue grows across the three plans.

---

## 5. Only Premanshu can decide (with my recommendation)

| # | Decision | Recommendation |
|---|---|---|
| F1 | How long a walk-in's number, tick and birthday are kept: (a) "for as long as your salon is on Clozest" (true today, nothing to build) or (b) "until 12 months after their last visit at your salon" (needs a small delete job) | **(b)**, built in this release: one sentence either way, it matches the 12-month birthday rule, and DPDP s. 8(7) needs an end date. If it can't be built in time, ship **(a)**, which is true, and add (b) before May 2027 |
| F2 | Does `CUSTOMERS_SHOW_PHONES` (online customers' numbers shown to the salons they book) go on in this release? | Only if the customer app's booking-screen line ships with it; the drafts carry both versions |
| F3 | Customer policy: change "do not use it for advertising" (3.3) | **Yes**, as drafted; otherwise the birthday offers make the policy untrue |
| F4 | Price format on policy pages: "₹1,999" (as you gave it) or "₹1999" (as the app prints it, spec.md §1) | **₹1,999** on policy and website pages (easier to read); the screens can stay as designed |
| F5 | Tell existing salons about the three plans with one in-app notice and the new policy date (the Terms promise it) | **Yes**, one notice at launch (A8) |
| F6 | Refunds "Cancelling" names only UPI AutoPay and "write to us", not stopping in the Play Store (found, not asked) | Add one line: "Paid through Google Play? Cancel in the Play Store (Subscriptions)." |
| F7 | "18 or older" inside the walk-in tick | **Keep**: no extra step, and without it a birthday offer to a child is targeted advertising directed at a child (DPDP s. 9(3)) |
| F8 | Who sees an app user's birthday: Fatima's D8, Grow and Pro salons with a completed visit in the last 12 months | Confirm D8 as it is; the field's line already says it |
