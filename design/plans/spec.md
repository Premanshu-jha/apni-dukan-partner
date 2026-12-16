# Plans round: design spec (partner app)

Riya (product designer). Drawn from **partner main `ce9edb8`** and **backend main `c52178a`** (both checked with
`git ls-remote` on 16 Dec 2026). Kavya's backend branch `feat/salon-dashboard` (`a47681b`, not on main) is quoted only
where it names plans; it is not a source for what is live. Partner main has **no** Dashboard, no `plans.json`, no
`customers.availableOn` and no lock icon yet: those are on Kavya's partner branch `feat/salon-dashboard`. This design
copies the lock icon's path and her drafts of `plans.grow`, `plans.pro` and `customers.availableOn` (same keys, same
words) so the two branches agree when both are merged.

Files in this folder:
- `all.html`: every screen (49) in English, Telugu and Hindi. Buttons at the top switch 360 / 390 / 412 px and 360 px
  at 130% text.
- `screenshots/<360|390|412|360-130>/<lang>-<nn>.png`: 147 per width (49 screens x 3 languages), 588 in all.
- `build.mjs`: builds both. Every app word is looked up from `src/i18n/<lang>/*.json` or, for this round's new words,
  `strings/<lang>.json`; an unknown key, a new key clashing with an existing one, a key missing in a language or an
  unfilled `{placeholder}` stops the build. Classes are the app's own (`src/components/ui.tsx`), compiled with the
  app's `src/index.css` theme. The script also fails if anything sticks out of a phone frame. Rebuild:
  `PLANS_TOOLS=<folder with tailwindcss@4, @tailwindcss/cli@4, playwright-core, @fontsource/poppins,
  @fontsource/noto-sans-telugu, @fontsource/noto-sans-devanagari> node design/plans/build.mjs`
- `strings/en.json`, `strings/te.json`, `strings/hi.json`: the new words (section 6).

## 1. The plans (exactly as Premanshu gave them)

| | Clozest Start | Clozest Grow | Clozest Pro |
|---|---|---|---|
| Price | ₹499/month | ₹999/month | ₹1,999/month |
| For | Single-chair and small businesses | Established salons and parlours | Larger and premium businesses |
| Includes | Digital business profile, customer database, online appointments, basic visit history | All Start + smart reminders, staff scheduling, customer analytics | All Grow + advanced insights, loyalty management, priority support |

All three launch together and replace the single ₹500 plan. No barber limit on any plan. Every plan keeps the basics
bookings need (barbers' services, weekly hours, leave). The plan is never shown to customers and never changes search
order. Prices are printed the app's way, ungrouped (`₹1999`; `src/features/subscription/SubscriptionPage.tsx`
"Printed as it is"); see section 8.

## 2. Decisions

Decided by Premanshu on 16 Dec 2026 (~17:50 and ~19:30), all drawn plainly (no pending marks left in `all.html`):
- **D1** The 30-day free trial gives **Clozest Grow**.
- **D2** An upgrade charges the pro-rated difference for the days left **now, rounded down**; the new features start
  today.
- **D3** When the trial ends unpaid, the salon **drops to Start's features and keeps its data**. **Start costs ₹499**
  (there is no free Start), so after the 3-day grace an unpaid salon is hidden as today (screen 07 stays).
- **D4** A downgrade is **not refunded**: the higher plan runs to the next payment date, then the lower price starts.
- **D5** **Today's reminders and staff hours stay in every plan** (section 3 lists them). Grow's "Smart reminders" and
  "Staff scheduling" are **new extras**, being defined by Fatima (data analyst), birthday wishes included. When they
  are defined, What's in Grow and the locked card may need a line each; nothing on these screens changes before that.
- **D6** **Every listed feature is built before launch.** No "Coming soon" (drawing B is gone), and Pro launches with
  Start and Grow.
- **D7** The Play Store app opens paying only 15 minutes before the trial ends (`inAppPayFrom` = the trial's end
  minus `MIN_START_AHEAD`, backend `shops/service/SubscriptionService.java:686`, `:78`). So **Play Store app salons drop
  to Start only after the 3-day grace**: during the grace they keep Grow (screen 05), and after it they are on Start
  and hidden until they pay (07). Website salons drop to Start when the trial ends (06).
- **Offers, walk-ins, ratings and Help stay in every plan.** The other live features his table doesn't name (the salon
  page and share poster, closed days, trade licence alerts; partner `src/features/offers`, `day/WalkIn.tsx`,
  `ratings`, `share`, `help`; backend `shops/service/LicenceExpiryJob.java`) are drawn the same way, in every plan:
  my assumption from the same rule, to confirm.

Still open, not on these screens:
- **Policy pages** still say ₹500. Section 4 lists every place; the wording isn't changed here.

How the amount is worked out (D2), as drawn: `(new price − old price) × days left ÷ days in this paid month`,
rounded down to the rupee. Days left counts today and stops the day before the next payment. Days in the paid month
means that month's own length (28 to 31). Example month: paid 29 Nov 2026, next payment 29 Dec 2026 (30 days).

| Change | Today | Days left | Exact | Paid now |
|---|---|---|---|---|
| Grow → Pro | 16 Dec | 13 | (1999 − 999) × 13 ÷ 30 = 433.33 | ₹433 |
| Start → Grow | 16 Dec | 13 | (999 − 499) × 13 ÷ 30 = 216.67 | ₹216 |
| Start → Pro | 16 Dec | 13 | (1999 − 499) × 13 ÷ 30 = 650.00 | ₹650 |
| Grow → Pro, 1 day left (before the cutoff) | 28 Dec | 1 | 1000 × 1 ÷ 30 = 33.33 | ₹33 |

`build.mjs` checks these four. The screens show it in one plain small line under the amount (screens 11, 13):
"That is ₹1000 a month more, for 13 of this month's 30 days: ₹433.33, rounded down." The line can be dropped without
losing anything: the amount, the days and the date are in the line above it.

**The quote is the backend's, fixed when the checkout opens.** The app shows the amount the backend quotes. If the
owner opens the checkout at 11:58 pm and approves at 12:03 am, he pays the amount he was shown; a new quote is made
only for a new checkout (scenario 37).

## 3. D5: what is live today (stays in every plan)

All of this works for every salon today, and **stays in every plan** (D5, decided 16 Dec). Grow's "Smart reminders"
and "Staff scheduling" are new extras on top, being defined by Fatima (data analyst).

**Reminders (live today)**
1. **The customer's booking reminder, 1 hour before**, only for bookings made more than 75 minutes ahead. Backend
   `src/main/java/in/apnidukan/salon/service/SalonNotices.java:57` (`REMINDER_BEFORE` 60 min), `:59`
   (`REMINDER_ONLY_IF_BOOKED_AHEAD` 75 min), `:104`, `:528`, `:560` (the `BOOKING_REMINDER` notice).
2. **Come-back reminders**: the salon sets, per service, the days after a visit when the customer is reminded to come
   back. Partner `src/features/setup/Services.tsx:258` (`setup.returnLabel` "Remind customers to come back after
   (days)", `setup.returnHint`). Registration has it too (`register.servicesIntro`, `register.rowComeBackProblem`).
   Backend `salon/domain/ServiceDetails.java:9` (`returnAfterDays` 1–180, 0 = never),
   `salon/repo/VisitFollowUpStore.java:32` (`REMIND_AT`). Customers can switch them off
   (`salon/service/BookingService.java:493-512`, `comeBackReminders`).
3. **"Tell me if an earlier slot opens"**: a customer's alert when a booking before theirs is cancelled or moved.
   Backend `salon/service/EarlierSlotAlerts.java:42`. Customer-side, but sent for every salon.
4. **Walk-in WhatsApp consent**: the "Customer is OK with WhatsApp reminders" tick on a walk-in. Nothing is sent yet
   ("Reminders start later."). Partner `src/features/day/WalkIn.tsx:379`, `src/i18n/en/day.json:189-190`.
5. Not reminders, but sent after visits: the rating request 10 minutes after a visit
   (`VisitFollowUpStore.java:24`, `PROMPT_DELAY`).

If reminders 1 to 3 go to Grow, a Start salon's **customers** stop getting reminders. That doesn't show the plan to
customers, but it does make the booking experience differ by plan.

**Staff scheduling (live today)**
1. **Each barber's weekly hours**, with up to two shifts a day, inside the salon's opening hours. Partner
   `src/features/setup/StaffDetail.tsx:408` (`setup.weeklyHours`, `setup.addSecondShift`, `setup.copyMonday`).
   Backend `salon/api/SalonController.java:169` (`PUT /staff/{id}/hours`), salon hours `:83`, `:93`.
2. **Breaks and leave** on the day board (owner and helper; a barber's own breaks are today or tomorrow, up to 4 hours a
   day; leave up to 30 days at a time). Partner `src/features/day/TimeOff.tsx`, `src/i18n/en/day.json:35-36, 238-262`.
   Backend `salon/api/SalonDayController.java:223-238` (`/staff/{id}/blocks`), `salon/service/SalonDayService.java:104`
   (`MAX_OWN_BREAK`), `:109` (`MAX_LEAVE`).
3. **"Working here" on/off** for a barber who comes and goes, and the barbers' own sign-ins (invite).
   `src/i18n/en/setup.json:149-150`, `:155-158`.
4. **Salon closed days and festival holidays**: `src/i18n/en/setup.json:13-15, 72-74`.

Bookings need 1 to 3: without a barber's hours or leave there is nothing to book (the brief already keeps "barbers'
services, weekly hours, leave" in every plan). So "Staff scheduling" in Grow must mean something beyond these, and
nothing beyond these exists in the code today. The About page also promises them to every salon:
`src/i18n/en/about.json:8` "Walk-ins, barbers' shifts and leave, holidays, services, prices and offers, in one app."

**Not built yet** (named in his plans; showing them as plan features promises things the code doesn't do yet):
smart reminders beyond 1 to 3, staff scheduling beyond 1 to 4, loyalty management, priority support, advanced
insights. Customer analytics is Kavya's Dashboard (not on main in either repo: partner and backend `feat/salon-dashboard`,
off by default). Her split there: Start = Visits, Busy hours; Grow adds Your
customers, Due this week, Who comes back; Pro adds Recorded income, Best services, Each barber
(partner `feat/salon-dashboard` `src/features/dashboard/Dashboard.tsx`, `MoreGraphs`; backend `a47681b`
`salon/domain/SalonPlan.java`).

## 4. Where "₹500" still appears (wording not changed here)

Policy and public pages (partner `ce9edb8`):
- `src/lib/business.ts:40`: `salonPricePerMonth: 500`. This feeds the three pages below.
- `src/features/legal/Refunds.tsx:13`: "Salons pay **₹{salonPricePerMonth} a month** after a free trial of …"
- `src/features/legal/Terms.tsx:51-52`: "After a free trial of {trialDays} days from approval, the subscription is
  ₹{salonPricePerMonth} a month, paid in advance through Razorpay."
- `src/features/legal/About.tsx:21, 48, 54` with `src/i18n/<lang>/about.json:11` (`priceLine` "₹{price} a month per
  salon, after a free trial of {days} days.") and `:15` (`priceNoGst` "₹{price} is the full price: no GST is added.").
  The same keys exist in all six languages.
- Tests that assert ₹500: `src/features/legal/legal.test.tsx:51, 86, 151-154`.
- A code comment: `src/api/types.ts:682`.

Related policy lines that bear on plan changes (not reworded): `Refunds.tsx:32` "Subscription payments are not
refunded, including for a month that has already started" (fits D4 and the upgrade difference);
`Refunds.tsx:19-25` (cancelling); `Terms.tsx:55` (hidden after 3 days unpaid; see D3).

Backend `c52178a`:
- `shops/service/SubscriptionService.java:70` `PRICE_RUPEES = 500` (one price for everyone), used in the Razorpay
  description `:316`, the notices `:426-436`, `:510-515`, the view `:669`, `:684`.
- `src/main/resources/application.properties:232, 234`: comments; `RAZORPAY_PLAN_ID` is one ₹500 Razorpay plan
  (`:239`). Three plans means three Razorpay plan ids (and three Google Play products, `:254`).
- The owner's notices take `{price}` (`src/main/resources/notices/*.properties:170-179`), so they follow the plan
  once the backend passes its price.

Not checked: the customer app, the clozest.in and partner.clozest.in websites, and the Play Store listing (not in this
workspace). They should be searched for "500" before launch.

## 5. Screens (all.html, same ids as the screenshots)

| # | Screen | What it does |
|---|---|---|
| 01 | Subscription, before approval | Three plans to read (no radios), "From ₹499 a month" |
| 02 | Free trial (website) | trialPick above the cards; radios, Grow preselected with "In your free trial"; "Set up AutoPay: ₹999 a month" |
| 03 | Same, Start picked | Only the radio and the prices in and under the button change |
| 04 | Free trial, Play Store app | Plans to read only (no radios); "You can pay here from {day}" (as today) |
| 05 | Play Store app, trial over (grace) | Status card: still Grow during the 3-day grace (D7); the same Grow pick, pill "Your trial plan"; Google's choice guide and Pay with its price |
| 06 | Trial ended unpaid (website) | Grace banner; status card Start + afterTrialStart (D3); Grow picked ("Your trial plan"), "Pay ₹999" |
| 07 | Hidden, after the 3-day grace | Website and app alike: on Start, hidden until paid (D3: Start costs ₹499); same pick as 05/06 |
| 08 | AutoPay on, Grow | Plan name, Change plan, What's in Grow, Good to know (with goodChange), locked card at the end |
| 09 | AutoPay on, Pro | No locked card |
| 10 | Change plan, opened | pickOther above the cards; own plan picked, "Your plan" pill, no main button |
| 11 | Upgrade Grow → Pro (UPI, step 1 of 2) | ₹433, the plain sum line, from 29 Dec ₹1999; "Two steps …"; "Step 1 of 2: pay ₹433" |
| 12 | Downgrade Grow → Start | From 29 Dec, nothing today, no refund, one new approval |
| 13 | Upgrade with 1 day left | 28 Dec, before the cutoff: "Step 1 of 2: pay ₹33" |
| 14 | Upgraded today, now back to Grow | From 29 Dec; Pro stays; nothing refunded |
| 15 | Downgrade waiting, upgrades instead | "This also cancels your change to Clozest Start from 29 Dec 2026."; step 1 of 2 |
| 16 | Change during the trial (AutoPay set) | Nothing to pay now; trial goes on |
| 17 | Approval left unfinished | "Nothing changed: you're still on Clozest Grow …"; same pick reopens the same checkout |
| 18 | Declined or failed | Today's failure line + "Nothing changed" |
| 19 | Offline | `error.NETWORK` over the button |
| 20 | An approval in flight from another phone | "A change to Clozest Pro was approved at 4:12 PM on another phone …" |
| 21 | Approved, being checked | plans.changingTo + Check again |
| 22 | Back after leaving mid-approval | plans.changingTo (from the backend) |
| 23 | Upgrade done | "Done: you're on Clozest Pro from today. ₹433 paid now …"; Change plan was replaced in history |
| 24 | Downgrade waiting for its day | "From 29 Dec 2026: Clozest Start, ₹499 a month" row; next ₹499; Change plan stays |
| 25 | Google Play subscriber in the app | Change plan opens Google Play's own sheet (not drawn); Google shows the amount, never our figure; no goodChange |
| 26 | Helper or barber | Read-only plan, one owner line: "Only the owner (Ravi Kumar) pays and chooses the plan. …" |
| 27 | You tab | "Clozest Grow · AutoPay on: ₹999 a month, next on 29 Dec 2026" |
| 28 | Today banner, last trial week | "Pick your plan and set up AutoPay …" |
| 29 | A renewal on the new plan failed | Today's `autoPayFailedLong`, Pay ₹999, the plan kept |
| 30 | Paid one month (no AutoPay) | "Set up AutoPay: ₹999 a month" + Change plan (an upgrade is two steps: 37p) |
| 31 | Trial with AutoPay set for Start | Grow until 29 Dec; "From 29 Dec 2026: Clozest Start, ₹499 a month"; next ₹499 |
| 31b | Trial with AutoPay set for Pro | Still Grow until 29 Dec (the trial is Grow); "From 29 Dec 2026: Clozest Pro, ₹1999 a month"; next ₹1999; the locked card still lists Pro |
| 32 | You tab, downgrade waiting | "Clozest Grow until 29 Dec 2026, then Clozest Start: ₹499 a month by AutoPay" |
| 33 | Google Play subscriber on the website | No Change plan; plans.playOnWeb says where |
| 34 | Suspended salon | Today's suspended line; no pay or plan buttons |
| 35 | Paying not set up yet | Today's payingNotReady line; the plans to read only, no radios (as 04) |
| 36 | Card subscriber, upgrade in one step | "Upgrade: pay ₹433" opens our own one-off checkout (an ordinary payment sheet); then the backend updates the card AutoPay. `plans.cardUpgrade`, no UPI lines |
| 37 | UPI step 2 of 2 | "₹433 paid: you're on Clozest Pro from today …"; "Step 2 of 2: set up AutoPay: ₹1999 a month"; what happens if left undone |
| 38 | Within ~25 hours of the next charge | No change starts; "You can change your plan after that payment, from 30 Dec 2026." |
| 39 | Card subscriber, downgrade | From 29 Dec; the card line in place of the UPI approval line; no UPI lines |
| 16c | During the trial, card AutoPay | As 16 with the neutral line "Approve the new AutoPay on the next screen." (no UPI PIN) |
| 20b | Step 1 paid on another phone | "₹433 was paid for Clozest Pro at 4:12 PM on another phone. Finish step 2 …" + Step 2 button and deadline |
| 36d | Card upgrade done | "Done: you're on Clozest Pro from today. ₹433 paid now; your card's AutoPay now takes ₹1999 from 29 Dec 2026." |
| 37 (updated) | UPI step 2 of 2 | Adds "Approve by 9:00 AM on 28 Dec 2026." (the backend's deadline); the paid box is `role="status"` |
| 37p | Step 2 for a paid month without AutoPay | As 37 with "If you don't, nothing more is taken; your paid month ends on 29 Dec 2026." |
| 37w | Subscription, step 1 paid, step 2 waiting | Banner "₹433 paid. One more step: approve the new AutoPay to stay on Clozest Pro from 29 Dec 2026." + deadline + Step 2 button |
| 37t | Step 2 approval came too late | Says it wasn't used and took nothing; Pro until 29 Dec, Grow from then; upgrade again from 30 Dec |
| 38p | Past the cutoff after step 1 was paid | "₹433 paid: Clozest Pro until 29 Dec 2026, then Clozest Grow at ₹999 a month. You can upgrade again from 30 Dec 2026." |
| 38q | Same, paid month without AutoPay | "₹433 paid: Clozest Pro until 29 Dec 2026, when your paid month ends. Nothing more is taken." |
| 39d | Card downgrade done | "Done: Clozest Start from 29 Dec 2026. Your card's AutoPay now takes ₹499 from 29 Dec 2026. …" |

Rules kept everywhere: one orange button per screen; Change plan is secondary; locked features are one plain card at
the end, owner only, never a pop-up (the look of Kavya's Dashboard `MoreGraphs` card on `feat/salon-dashboard`); no new settings or
steps. Picking a plan → its summary → one button → Razorpay (or Google Play). The plan never appears in the customer
app.

For the build:
- **The status card names the plan the backend sends** (`plan` in the view), never one worked out from the platform
  or the price.
- Every result banner shown after a payment sheet closes (Done, step 1 paid, too late) has `role="status"`, so it is
  read out once without moving the focus.

For the build (accessibility):
- One shared radio component (`PlanChoice`, the look of `OpenRequestPicker.tsx:167-184`) for both the trial and
  Change plan. **The three radios of a group share one `name`**, so they form one group (one picked, arrow keys move
  between them). The radio's accessible name is the plan's name and price (`aria-labelledby`); the "for" line and the
  features are its description (`aria-describedby`).
- After a pick on Change plan, the summary under the cards is a polite live region and is scrolled into view
  (`scrollIntoView({ block: 'nearest' })`; no smooth scroll under reduced motion).
- Buttons are at least 48 px (`min-h-12`), including the locked card's Change plan link.
- The You tab's subscription row has no `aria-label` over it (today `Profile.tsx:333` sets one; drop it so the
  screen reader reads the plan and the summary).
- Done (23, 24) replaces the Change plan screen in history (`navigate(..., { replace: true })`), so Back never
  returns to a finished change.

Every `{price}` string, and the plan whose price fills it:

| String (existing) | Filled with |
|---|---|
| `subscription.approveOnce`, `plans.setUpAutoPayPrice` | the plan picked in the radios (trial, PAID) |
| `subscription.payPrice`, `payNowThenMonthly`, `payNowThenMonthlyApp`, `inAppChoiceGuide` | the plan picked |
| `subscription.autoPayNothingToDoNext`, `summaryAutoPayNext`, `summaryAutoPay` | the plan of the **next** charge (a waiting downgrade: the lower plan) |
| `subscription.autoPayOnFirst`, `autoPayOnNow` | the plan just set up |
| `subscription.priceAMonth` (status card) | the plan in effect |
| `subscription.summaryGrace*Pay`, `summaryHiddenPay`, `bannerEndedPay` | the trial plan (Grow), as the radios preselect |
| `subscription.bannerTrialEnds`, `bannerPaidEnds`, `bannerTrialEndsApp`, `bannerPaidEndsApp` | replaced by `plans.bannerTrialEnds` / `plans.bannerTrialEndsApp` (no price); `bannerPaidEnds*`: the plan paid for |
| `subscription.summaryNone` | replaced by `plans.summaryNone` ("from ₹499") |
| Backend notices `SUBSCRIPTION_*` `{price}` | the plan charged (B `notices/*.properties:170-179`) |

## 6. Scenario table (what an owner will obviously try)

Source: P = partner `ce9edb8`, B = backend `c52178a`. "New" means it needs building (section 7).

| # | Scenario | What the screen does | Screen | Source / basis |
|---|---|---|---|---|
| 1 | Opens Subscription before approval | Plans to read, nothing to pay; trial starts at approval | 01 | P `SubscriptionPage.tsx` NONE branch, `subscription.nothingToPayYet` |
| 2 | In the trial, wants to see the plans | Radios, Grow preselected (D1), "In your free trial" pill | 02 | New; P `OpenRequestPicker.tsx:166-184` radio card |
| 3 | In the trial, picks Start to pay less later | Button price ₹499; the trial keeps Grow until its end | 03 | New; P `subscription.approveOnce` with the picked price |
| 4 | Trial in the Play Store app, paying not open yet | Plans to read only; "You can pay here from {day}"; the pick comes when paying opens | 04 | P `SubscriptionPage.tsx` `inAppFrom` branch |
| 5 | Trial ends unpaid | Website: grace banner; Start's features, data kept (D3); pay any plan. Play Store app: keeps Grow through the grace (D7) | 05, 06 | P `subscription.gracePayBy`; D3, D7 |
| 6 | Still unpaid after 3 days | On Start and hidden as today until he pays any plan (D3: Start costs ₹499) | 07 | P `subscription.hiddenUntilPaid`, B `application.properties:243-246` |
| 7 | Changes plan mid-month, upgrade | UPI: two steps, ₹433 (13 of 30 days, rounded down) paid once, new features today, then the new AutoPay for ₹1999 from 29 Dec. Card: one step | 11, 37, 36 | New; D2 |
| 8 | Changes plan mid-month, downgrade | Nothing today; Grow until 29 Dec; ₹499 from then; no refund | 12 | New; D4; P `Refunds.tsx:32` |
| 9 | Upgrades then downgrades the same day | The ₹433 stays paid; Pro until 29 Dec; Grow from then | 14 | New; D4 |
| 10 | Downgrades, then upgrades before the day | Pays Grow → Pro difference; the waiting downgrade is cancelled | 15 | New |
| 11 | Changes plan with 1 day left, before the cutoff | ₹33 (1 of 30 days). The cutoff is about 25 hours before the **time of day** the charge runs, so early on the day before is still open | 13 | New; D2; backend PR #109 (`c7b50cb`) |
| 12 | Changes within about 25 hours of the next charge (any direction) | No change starts: the bank's pre-debit notice for the old amount has gone. "You can change your plan after that payment, from 30 Dec 2026." Then a full new month (28–31 days left) | 38 | New; Tanvi (`claude/plans-payments-research.md`) |
| 13 | Upgrade amount would be ₹0 | Can't happen with these prices (smallest: 500 × 1 ÷ 31 = ₹16) | – | `build.mjs` prorate |
| 14 | Changes plan in the trial with AutoPay already set | Nothing to pay now either way; trial goes on; new approval | 16 | New |
| 15 | Every UPI change | One new AutoPay approval with the UPI PIN (an upgrade first pays the difference once); the old mandate is cancelled only after the new one is approved. A card change has no new approval (36, 39) | 11, 12, 23, 24 | New (backend order of calls) |
| 16 | Closes Razorpay / leaves the UPI app without approving | "Nothing changed: you're still on Clozest Grow, and your AutoPay is as before."; same choice kept. Tapping again with the **same** pick reopens the same checkout (as today, for 1 hour); a **different** pick cancels it and makes a new one | 17 | P `CheckoutStopped` CLOSED; B `SubscriptionService.java:76` `REUSE_FOR`, `:710` |
| 17 | Declines in the UPI app / payment fails | Today's `failedMoneyTaken` + "Nothing changed"; try again | 18 | P `SubscriptionPage.tsx` FAILED branch |
| 18 | Presses Back mid-approval | Razorpay's sheet closes (CLOSED): as 16. If he had approved, coming back shows "Changing to …" read from the backend | 17, 22 | P `here.current` guard; new backend field |
| 19 | Approved; the network drops before we hear | plans.changingTo ("Changing to Clozest Pro: we're checking your approval …") + Check again | 21 | P `confirm()` |
| 20 | Leaves the page right after approving | On return the waiting change shows; Change plan isn't offered twice | 22 | New backend field (section 7) |
| 21 | Another phone already **approved** a change that Razorpay hasn't confirmed | Refused, with the time it was approved: "A change to Clozest Pro was approved at 4:12 PM on another phone …". An unapproved checkout on another phone is not refused: as 16 | 20 | New error code; B `CREATING_FOR` `:74` for two taps at once |
| 22 | Offline when tapping the button | `error.NETWORK`; the plans still show from the loaded page; nothing changed | 19 | P `src/i18n/en/error.json:2` |
| 23 | Upgrade confirmed | "Done: you're on Clozest Pro from today. ₹433 paid now; the next ₹1999 on 29 Dec 2026. Your old AutoPay is stopped." | 23 | New |
| 24 | Downgrade confirmed | Done banner + "From 29 Dec 2026" row; Grow stays until then | 24 | New |
| 25 | Wants to undo a waiting downgrade | Change plan → pick Grow: one more approval (no special Undo button) | 24 → 10 | New; keeps it simple |
| 26 | Play Store subscriber changes plan | Opens Google Play's own sheet. Upgrade: Google charges its own pro-rated amount at once (CHARGE_PRORATED_PRICE); downgrade: from the renewal (DEFERRED). Our screen never shows a figure | 25 | P `googlePlayManage`; Google Play's plan change (not ours) |
| 27 | Play Store subscriber reads "No refund" | Same Good to know with the Play stop line | 25 | P `goodStopGooglePlay` |
| 28 | A helper or barber opens Subscription | Read-only plan; one line: "Only the owner (Ravi Kumar) pays and chooses the plan. Helpers and barbers pay nothing."; no locked card | 26 | New line (replaces `subscription.onlyOwnerPaysNamed` there) |
| 29 | Owner on Grow looks for more | One plain locked card at the end: "Available on Clozest Pro …" + Change plan | 08, 24, 25, 29 | Kavya's `MoreGraphs` look (`feat/salon-dashboard`) |
| 30 | Owner on Pro | No locked card | 09, 23 | – |
| 31 | Owner checks the plan from the You tab | "Clozest Grow · AutoPay on: ₹999 a month, next on 29 Dec 2026" | 27 | P `Profile.tsx:326-345` |
| 32 | Last week of the trial on Today | Banner asks to pick a plan and set up AutoPay | 28 | P `SubscriptionBanner.tsx` |
| 33 | Dashboard on Start (Kavya's branch) | Her locked card's See plans opens Subscription, where the radios now are | – | partner `feat/salon-dashboard` `MoreGraphs` |
| 34 | AutoPay renewal fails after a change | As today (`autoPayFailedLong`), Pay at the plan's own price, plan kept | 29 | P `SubscriptionPage.tsx` |
| 35 | Telugu or Hindi at 360 px and 130% text | Everything wraps, nothing sticks out (checked by `build.mjs`) | all | screenshots/360-130 |
| 36 | A customer looks at the salon | No plan shown anywhere; search order unchanged | – | Rule from the brief; nothing in the customer app changes |
| 37 | Opens the upgrade checkout at 11:58 pm, approves at 12:03 am | Pays the quote he was shown (13 days); the quote is fixed when the checkout opens | 11 | New (backend stores the quote with the checkout) |
| 38 | A second downgrade while one waits (Pro → Grow waiting, then picks Start) | The new one replaces the waiting one (one more approval); the pills show only the newest "From" | 15, 24 | New |
| 39 | Done, then Back | Goes to where he came from, not to Change plan (replace) | 23, 24 | New |
| 40 | Tries to change plan while AutoPay failed (unpaid month) | No Change plan until the month is paid; Pay at the plan's price | 29 | New; keeps the money question first |
| 41 | Paid one month by card (no AutoPay) | Set up AutoPay with the plan's price; Change plan as with AutoPay | 30 | P `SubscriptionPage.tsx` `later` branch |
| 42 | Trial with AutoPay set for Start | Grow until the trial ends, then Start ₹499; "From" row | 31 | New |
| 42b | Trial with AutoPay set for Pro | Pro only from the trial's end (the trial is Grow); the first ₹1999 on 29 Dec | 31b | Backend PR #109 (Arjun) |
| 43 | Checks the You tab while a downgrade waits | One line with both plans and the next price | 32 | New |
| 44 | Google Play subscriber opens the website | No Change plan; says to use the app or the Play Store | 33 | P `googlePlay` |
| 45 | Salon suspended | No pay or plan buttons, as today | 34 | P `SubscriptionPage.tsx` `suspended` |
| 46 | Paying not set up yet (`paymentsReady` false) | Plans to read only; today's payingNotReady line in place of the button | 35 | P `subscription.payingNotReady` |
| 47 | Live features his table doesn't name (offers, walk-ins, ratings, Help; also salon page, closed days, licence alerts) | Stay in every plan (offers, walk-ins, ratings, Help decided; the rest by the same rule) | – | Section 2 |
| 49 | UPI upgrade (the main path) | Two steps: one-off payment of the difference (Pro starts today), then the new AutoPay approval. Razorpay's help: add-ons aren't available on UPI subscriptions, only cards | 11, 37 | New; ticket #22411531 still open |
| 53 | Card subscriber changes plan | One step for the owner. Upgrade: the difference through our own one-off checkout, then the backend updates the card AutoPay. Downgrade: the card AutoPay is updated from the next payment. No new AutoPay, no UPI lines | 36, 39 | New; Razorpay add-ons (cards) |
| 54 | Card change done | Says the card's AutoPay now takes the new price from the day; never "old AutoPay stopped" | 36d, 39d | New |
| 55 | Leaves after step 1, comes back later | Subscription shows step 1 paid and Step 2 with its deadline (status PAID waiting, from the backend) | 37w | New backend state (Arjun) |
| 56 | Step 1 paid on another phone | No second step 1; Step 2 continues it here | 20b | New |
| 57 | Step 2 deadline | 37 and 37w show "Approve by {time} on {day}", sent by the backend (about 25 hours before the next charge) | 37, 37w | New (Arjun) |
| 58 | Approves step 2 after the deadline | The new AutoPay isn't used (cancelled; it took nothing); Pro until 29 Dec, then Grow by the old AutoPay; upgrade again after that charge | 37t | New |
| 59 | Step 1 paid, the cutoff passes | Change plan says Pro until 29 Dec, then Grow; upgrade again from 30 Dec | 38p | New |
| 59b | Same, on a paid month without AutoPay | No old AutoPay to fall back on: Pro until the paid month ends on 29 Dec; nothing more is taken | 38q | New |
| 60 | Starts an upgrade within about 1 hour of the cutoff | No two-step upgrade starts (there wouldn't be time for step 2); screen 38's words | 38 | New rule |
| 61 | Paid month without AutoPay, leaves step 2 undone | Nothing more is taken; the month ends on 29 Dec | 37p | New |
| 62 | AutoPay failed, looks for more | The locked card has no Change plan and Good to know no plan-change line until the month is paid | 29 | New |
| 63 | Trial with AutoPay set for Pro | The locked card says "Comes with your Clozest Pro from 29 Dec 2026", no Change plan | 31b | New |
| 64 | Card AutoPay that the backend must replace by a new one, or a card trial change | Neutral words: "Approve the new AutoPay on the next screen." | 16c | New |
| 50 | UPI: pays step 1, never does step 2 | Pro stays until 29 Dec; the old AutoPay charges ₹999 on 29 Dec and the salon is back on Grow from then; step 2 stays offered until about 25 hours before the charge | 37 | New |
| 51 | Chose Razorpay inside the Play Store app, changes plan in the app | Change plan as on the website (Razorpay), without Google's choice screen again | 11 | Tanvi |
| 52 | Set up AutoPay on the website, changes plan in the app | Goes to the website flow (Razorpay), not Google Play | 11 | Tanvi |
| 48 | A screen reader user picks a plan | Hears "Clozest Pro, ₹1999 a month", then the features; after the pick the summary is read (live region) | 10–16 | Section 5 accessibility |

## 7. What the screens need from the backend (for the developers; not decided here)

- `SubscriptionView` gains: `plan` (START/GROW/PRO, the one in effect), `prices` per plan, `trialPlan`, a waiting
  change (`pendingPlan`, waiting for approval), a scheduled change (`scheduledPlan`, `scheduledFrom`), and the
  upgrade quote (amount, days left, days in the month), so the app never works the amount out on its own.
- A plan-change call: a checkout for a **new** mandate each time, with the upgrade amount taken at approval.
  Razorpay can't change the plan of a UPI subscription, so a new mandate per change is the only way.
  - **NEW: the old mandate is cancelled only after the new one is approved and confirmed** (webhook or confirm call).
    Today's code has no such step.
  - **NEW: no double charge near the payment date.** Both mandates must never charge for the same month. **From about
    25 hours before the old mandate's next charge** (its pre-debit notice has gone) until that charge's result is
    known, no change starts (screen 38); it opens again after the charge, as a full new month. A new mandate's first
    charge is always the old next-payment date, and the old one is cancelled before that date. If both ever charge,
    the second is refunded at once (and support is told).
  - **UPI, the main path: two steps** (screens 11, 13, 15, 17–20, then 37). Razorpay's own help says add-ons aren't
    available on UPI subscriptions, only on cards, so the difference can't ride on the new mandate. Step 1: a one-off
    payment of the difference (an ordinary Razorpay order: UPI, card or netbanking); the new plan starts when it is
    confirmed. Step 2: the new AutoPay approval, first charge on the old next-payment date; the old mandate is
    cancelled only after it is approved. If step 2 isn't done, the old mandate charges as before and the plan goes back
    from that date (scenario 50). Downgrades and trial changes have nothing to pay now, so they stay one approval.
  - **Cards: one step for the owner** (screens 36, 39). As built (Arjun, backend PR #109, `c7b50cb`): an upgrade takes
    the difference through **our own one-off checkout** (an ordinary payment sheet: card, UPI or netbanking), then the
    backend updates the card AutoPay to the new price; a downgrade updates the card AutoPay from the next payment. No
    new AutoPay to approve, so card screens never show the UPI-only lines (`plans.newApproval`, `plans.fallbackNote`,
    `subscription.nextScreenEnglish`). They show `plans.cardUpgrade` (36) or `plans.cardUpdate` (39).
  - **The ~25-hour cutoff** counts back from the **time of day** the next charge runs, not from midnight: with the
    charge at a given time on 29 Dec, a change can still start on 28 Dec until about 25 hours before it (1 day left,
    ₹33, screen 13); after that, screen 38.
  - **Open:** Razorpay ticket #22411531 asks whether an upfront amount at a **new** subscription's first approval
    behaves differently on UPI. If it does, UPI goes back to one approval: screens 11–15 swap "Step 1 of 2: pay ₹…"
    for "Upgrade: pay ₹…" and the two-step line for `plans.newApproval`, and screen 37 drops out. Nothing else changes.
  - The same pick reuses the open checkout (`REUSE_FOR`, 1 hour, as today); a different pick cancels it first.
  - A refusal while a change is approved but not yet confirmed (screen 20), with the time it was approved.
  - **Step 2 deadline (NEW, Arjun):** the view sends the waiting state after step 1 (status PAID, waiting for step 2)
    and step 2's deadline (about 25 hours before the next charge). The app shows it as "Approve by {time} on {day}".
  - **Don't start a two-step upgrade with under about 1 hour to the cutoff**: screen 38 instead.
  - **An approval after the deadline isn't used:** the backend cancels that new mandate (it charged nothing), keeps the
    old one, and the view says so once (37t).
  - **Cards:** if the backend ever has to replace a card AutoPay with a new one (or for a trial change), the screen
    uses the neutral `plans.approveNext`, never the UPI lines.
  - The quote is stored with the checkout, so a checkout opened before midnight charges what it showed.
- Google Play: upgrades with `CHARGE_PRORATED_PRICE` (Google charges its own amount at once), downgrades with
  `DEFERRED` (from the renewal). The app never shows our figure for a Play subscriber (screen 25).
- In the Play Store app: a salon that chose Razorpay there changes plan without Google's choice screen again; a salon
  whose AutoPay was set up on the website changes plan through the website flow (Razorpay).
- **For the app build:** the backend knows a request comes from the Play Store app only when the app sends
  `?app=play` (backend PR #109). Every Subscription and Change plan call from the Play Store app must send it, or
  the backend treats it as the website (no Google Play options, no D7 grace rule for the app).
- Three Razorpay plans, and **three separate Google Play products**, one per plan. Today there is
  one: `GOOGLE_PLAY_PRODUCT_ID` (B `application.properties:254`), and `inAppProductId` in the view becomes one per plan.
- The backend refuses unknown JSON fields: the backend goes live first (lesson 13).

## 8. Things I'm unsure of

1. **Razorpay, one approval or two.** UPI subscriptions can't be updated, so every UPI change is cancel-and-create.
   Razorpay's help says add-ons aren't available on UPI subscriptions, so a UPI upgrade is two steps (the main path),
   and a card subscription is updated in one step. Ticket #22411531 is still open on whether an upfront amount at a
   new subscription's first approval behaves differently; if it does, UPI switches back to one approval (section 7).
   Source: Tanvi (integrations consultant), `claude/plans-payments-research.md` (I couldn't open it here; I worked
   from the summary).
2. **Google Play**: answered. Upgrades `CHARGE_PRORATED_PRICE`, downgrades `DEFERRED`; Google's own amount, so Play
   screens say Google shows it (25). Three separate products.
3. **Play Store app with Razorpay**: answered. No second choice screen for a salon that chose Razorpay in the app; a
   website AutoPay changes plan through the website flow.
4. **Every listed feature must exist at launch** (D6). Until then the plan cards would promise features the code
   doesn't have, so the plans must not go live before they are built (Pooja's check, at launch).
5. **₹1,999 vs ₹1999**: the app prints numbers ungrouped. His table writes ₹1,999. The price is the same; only the
   printing differs. Kept the app's rule.
6. **Grace screens (05, 06, 07)**: the status card names Start with "Until you pay, your salon has the features of
   Clozest Start. Nothing is deleted." in place of a price, while the radios keep Grow picked ("In your free trial")
   ("Your trial plan") and the button carries ₹999. Ananya reviewed this and accepted it.
7. **Wording drafts**: "All of Start, plus:" renders his "All Start +". The Hindi and Telugu are my drafts.
8. The tab screens (27, 28) draw only the content: the top bar and the tab bar are left out.
9. The fonts in the screenshots are Noto Sans Telugu and Devanagari, standing in for the phone's own fonts.

## 9. New strings for Lakshmi (language reviewer)

All in `plans` (a new `src/i18n/<lang>/plans.json`; main has none), plus `customers.availableOn`. `plans.grow`,
`plans.pro` and `customers.availableOn` are Kavya's drafts on `feat/salon-dashboard` (her commit notes them as "not
reviewed yet"), copied word for word so the branches don't clash. English, Telugu and
Hindi are in `strings/`, reviewed by Lakshmi (`fec41ab`), who also wrote Tamil, Kannada and Marathi
(`strings/ta.json`, `kn.json`, `mr.json`). The 72 keys of `79e11fd` are final in all six languages (Lakshmi); `plans.cardUpdate` no longer has the bank sentence. Round 8's ten keys are final too (`f469d7a`). **New since then: `plans.step1PaidTooCloseNoAutoPay`** (round 9).
`plans.upNow` `one` can no longer appear (no change starts in the last ~25 hours); it stays as a harmless plural. Placeholders must stay as they
are. `upNow` is a plural (`one` / `other`, with `{count}`).

Existing keys reused unchanged (already reviewed): `subscription.*` (title, priceAMonth, forYourSalon, now,
freeTrialLabel, untilDay, paidUntilLabel, stateTrial, stateAutoPay, stateNotPaidPayBy, stateHidden, setUpAutoPay,
approveOnce, payPrice, payNowThenMonthly, payNowThenMonthlyApp, inAppFrom, inAppChoiceGuide, nextScreenEnglish,
checking, checkAgain, failedMoneyTaken, paymentFailed, autoPayNothingToDoNext, googlePlayManage,
googlePlayManageButton, gracePayBy, endedTrial, hiddenUntilPaid, freeOnceApproved, nothingToPayYet,
suspendedBefore, suspendedLink, suspendedAfter, payingNotReady, goodToKnow, goodFree, goodTold, goodStop, goodStopGooglePlay, goodNoRefund, refundPolicy, terms,
askUs, summaryAutoPayNext, autoPayFailedLong, statePaid), `day.clockPm` (the time in screen 20), `error.NETWORK`, `profile.title`, `profile.subscription`, `profile.open`,
`help.button`, `common.back`.

**Changed after Ananya's review (round 2), for Lakshmi:**
- Changed wording: `plans.goodChange` (now says an upgrade pays the difference for the days left), `plans.upMath`
  (plainer; placeholders now `{diff}`, `{count}`, `{cycle}`, `{exact}`), `plans.changeWaiting` (an approval in flight
  on another phone, with `{time}`).
- New: `plans.setUpAutoPayPrice`, `plans.summaryDownWaiting`, `plans.playOnWeb`,
  `plans.onlyOwner`, `plans.onlyOwnerNamed`.
- Removed: `plans.onlyOwnerChooses`, `plans.onlyOwnerChoosesNamed` (one owner line now).
- Round 4 (his 19:30 decisions): removed `plans.comingSoon` (no "Coming soon", D6).
- Round 9: new `plans.step1PaidTooCloseNoAutoPay` (screen 38q; en, te, hi drafts; ta, kn, mr to write).
- Round 8 (Ananya's final check): new `plans.upDoneCard`, `plans.downDoneCard`, `plans.step2Waiting`,
  `plans.approveBy`, `plans.step1PaidTooClose`, `plans.approvedTooLate`, `plans.fallbackLaterNoAutoPay`,
  `plans.paidOtherPhone`, `plans.comesWithFrom`, `plans.approveNext` (en, te, hi drafts; ta, kn, mr to write). No
  existing key changed.
- Round 7 (Arjun's backend): new `plans.cardUpgrade` (screen 36: pay the difference in an ordinary checkout, then
  the card AutoPay changes by itself). `plans.cardUpdate` keeps its words and is now used only for the card downgrade
  (39). No other key changed.
- Round 6 (UPI two steps, cards one step): new `plans.cardUpdate`. No key changed meaning: `plans.fallback*` are
  now the main UPI upgrade words (shown on more screens: 11, 13, 15, 17–20), and `plans.fallbackNote` now appears inside
  the upgrade summary instead of `plans.newApproval`.
- Round 5 (Tanvi's answers): new `plans.fallbackNote`, `plans.fallbackStep1`, `plans.fallbackPaid`,
  `plans.fallbackStep2`, `plans.fallbackLater`, `plans.tooClose`.
- Round 3: new `plans.trialPlan` ("Your trial plan", the pill on Grow once the trial has ended, screens 05–07).

Check for clashes: `plans.changePlan` "Change plan" doesn't name any tab or screen in use today.

| Key | English | Telugu | Hindi | ta, kn, mr |
|---|---|---|---|---|
| `plans.grow` | Clozest Grow | Clozest Grow | Clozest Grow | written (Lakshmi) |
| `plans.pro` | Clozest Pro | Clozest Pro | Clozest Pro | written (Lakshmi) |
| `plans.start` | Clozest Start | Clozest Start | Clozest Start | written (Lakshmi) |
| `plans.forStart` | For single-chair and small businesses | ఒక్క కుర్చీ ఉన్నవాళ్లకి, చిన్న బిజినెస్‌లకి | एक कुर्सी वाले और छोटे कारोबार के लिए | written (Lakshmi) |
| `plans.forGrow` | For established salons and parlours | బాగా నడుస్తున్న సెలూన్లు, పార్లర్లకి | जमे हुए सैलून और पार्लर के लिए | written (Lakshmi) |
| `plans.forPro` | For larger and premium businesses | పెద్ద, ప్రీమియం బిజినెస్‌లకి | बड़े और प्रीमियम कारोबार के लिए | written (Lakshmi) |
| `plans.fProfile` | Digital business profile | డిజిటల్ బిజినెస్ పేజీ | डिजिटल बिज़नेस पेज | written (Lakshmi) |
| `plans.fCustomers` | Customer database | కస్టమర్ల లిస్ట్ (డేటాబేస్) | ग्राहकों की लिस्ट (डेटाबेस) | written (Lakshmi) |
| `plans.fAppointments` | Online appointments | ఆన్‌లైన్ అపాయింట్‌మెంట్లు | ऑनलाइन अपॉइंटमेंट | written (Lakshmi) |
| `plans.fVisits` | Basic visit history | కస్టమర్లు వచ్చిన బేసిక్ రికార్డ్ | ग्राहकों के आने का बेसिक रिकॉर्ड | written (Lakshmi) |
| `plans.fAllStart` | All of Start, plus: | Startలో ఉన్నవన్నీ, ఇంకా: | Start का सब कुछ, और साथ में: | written (Lakshmi) |
| `plans.fReminders` | Smart reminders | స్మార్ట్ రిమైండర్లు | स्मार्ट रिमाइंडर | written (Lakshmi) |
| `plans.fStaff` | Staff scheduling | స్టాఫ్ షెడ్యూలింగ్ | स्टाफ़ का शेड्यूल | written (Lakshmi) |
| `plans.fAnalytics` | Customer analytics | కస్టమర్ల అనాలిసిస్ | ग्राहकों का एनालिसिस | written (Lakshmi) |
| `plans.fAllGrow` | All of Grow, plus: | Growలో ఉన్నవన్నీ, ఇంకా: | Grow का सब कुछ, और साथ में: | written (Lakshmi) |
| `plans.fInsights` | Advanced insights | అడ్వాన్స్‌డ్ ఇన్‌సైట్స్ | एडवांस्ड इनसाइट्स | written (Lakshmi) |
| `plans.fLoyalty` | Loyalty management | లాయల్టీ మేనేజ్‌మెంట్ | लॉयल्टी मैनेजमेंट | written (Lakshmi) |
| `plans.fSupport` | Priority support | ప్రయారిటీ సపోర్ట్ | प्रायोरिटी सपोर्ट | written (Lakshmi) |
| `plans.choose` | Choose your plan | మీ ప్లాన్ ఎంచుకోండి | अपना प्लान चुनें | written (Lakshmi) |
| `plans.everyPlan` | Every plan takes online bookings, with your barbers' services, hours and leave. Customers don't see your plan. | ప్రతి ప్లాన్‌లో ఆన్‌లైన్ బుకింగ్‌లు వస్తాయి, మీ బార్బర్ల సర్వీస్‌లు, టైమింగ్స్, సెలవులతో సహా. మీ ప్లాన్ కస్టమర్లకు కనిపించదు. | हर प्लान में ऑनलाइन बुकिंग होती है, आपके बार्बरों की सर्विस, समय और छुट्टी के साथ। ग्राहकों को आपका प्लान नहीं दिखता। | written (Lakshmi) |
| `plans.yourPlan` | Your plan | మీ ప్లాన్ | आपका प्लान | written (Lakshmi) |
| `plans.inTrial` | In your free trial | మీ ఫ్రీ ట్రయల్‌లో | आपके फ़्री ट्रायल में | written (Lakshmi) |
| `plans.trialPick` | Pick the plan to pay for after your trial. Until {day} you keep everything in {plan}. | ట్రయల్ తర్వాత ఏ ప్లాన్‌కి కట్టాలో ఎంచుకోండి. {day} వరకు మీకు {plan} లో ఉన్నవన్నీ ఉంటాయి. | ट्रायल के बाद किस प्लान का पेमेंट करना है, वह चुनें। {day} तक आपको {plan} का सब कुछ मिलता रहेगा। | written (Lakshmi) |
| `plans.planLabel` | Plan | ప్లాన్ | प्लान | written (Lakshmi) |
| `plans.fromPrice` | From ₹{price} a month | నెలకు ₹{price} నుండి | ₹{price} महीना से शुरू | written (Lakshmi) |
| `plans.summaryNone` | Free for 30 days once our field team approves your salon, then from ₹{price} a month | మా ఫీల్డ్ టీమ్ మీ సెలూన్‌ని అప్రూవ్ చేశాక 30 రోజులు ఫ్రీ, తర్వాత నెలకు ₹{price} నుండి | हमारी फ़ील्ड टीम के आपका सैलून मंज़ूर करने के बाद 30 दिन फ़्री, फिर ₹{price} महीना से शुरू | written (Lakshmi) |
| `plans.summaryWithPlan` | {plan} · {summary} | {plan} · {summary} | {plan} · {summary} | written (Lakshmi) |
| `plans.changePlan` | Change plan | ప్లాన్ మార్చండి | प्लान बदलें | written (Lakshmi) |
| `plans.whatsIn` | What's in {plan} | {plan} లో ఏమున్నాయి | {plan} में क्या है | written (Lakshmi) |
| `plans.moreHigher` | More with a bigger plan | పెద్ద ప్లాన్‌లో ఇంకా ఎక్కువ | बड़े प्लान में और भी | written (Lakshmi) |
| `plans.pickOther` | This is your plan. Pick another to see what changes. | ఇది మీ ప్లాన్. ఇంకోటి ఎంచుకుంటే ఏం మారుతుందో కనిపిస్తుంది. | यह आपका प्लान है। दूसरा चुनें तो दिखेगा कि क्या बदलेगा। | written (Lakshmi) |
| `plans.upTitle` | Upgrade to {plan} today | ఈరోజే {plan} కి అప్‌గ్రేడ్ చేయండి | आज ही {plan} पर अपग्रेड करें | written (Lakshmi) |
| `plans.upNow` | one: Pay ₹{amount} now: the difference for the 1 day left until {day}. / other: Pay ₹{amount} now: the difference for the {count} days left until {day}. | one: ఇప్పుడు ₹{amount} కట్టండి: {day} వరకు మిగిలిన 1 రోజుకి తేడా. / other: ఇప్పుడు ₹{amount} కట్టండి: {day} వరకు మిగిలిన {count} రోజులకి తేడా. | one: अभी ₹{amount} दें: {day} तक बचे 1 दिन का फ़र्क। / other: अभी ₹{amount} दें: {day} तक बचे {count} दिनों का फ़र्क। | written (Lakshmi) |
| `plans.upMath` | That is ₹{diff} a month more, for {count} of this month's {cycle} days: ₹{exact}, rounded down. | అంటే నెలకు ₹{diff} ఎక్కువ, ఈ నెల {cycle} రోజుల్లో {count} రోజులకి: ₹{exact}, పైసలు వదిలేసి. | यानी हर महीने ₹{diff} ज़्यादा, इस महीने के {cycle} दिनों में से {count} दिनों के लिए: ₹{exact}, पैसे छोड़कर। | written (Lakshmi) |
| `plans.upThen` | From {day}: ₹{price} a month by AutoPay. | {day} నుండి: AutoPay ద్వారా నెలకు ₹{price}. | {day} से: AutoPay से ₹{price} महीना। | written (Lakshmi) |
| `plans.newApproval` | Your UPI app asks you to approve a new AutoPay once, with your UPI PIN. Your old AutoPay stops only after the new one is approved. | మీ UPI యాప్ కొత్త AutoPayని ఒకసారి మీ UPI PINతో అప్రూవ్ చేయమని అడుగుతుంది. కొత్తది అప్రూవ్ అయ్యాకే పాత AutoPay ఆగుతుంది. | आपका UPI ऐप एक बार नए AutoPay की मंज़ूरी माँगेगा, आपके UPI PIN से। पुराना AutoPay तभी रुकेगा जब नया मंज़ूर हो जाए। | written (Lakshmi) |
| `plans.upButton` | Upgrade: pay ₹{amount} | అప్‌గ్రేడ్: ₹{amount} కట్టండి | अपग्रेड: ₹{amount} दें | written (Lakshmi) |
| `plans.downTitle` | Change to {plan} from {day} | {day} నుండి {plan} కి మారండి | {day} से {plan} पर जाएँ | written (Lakshmi) |
| `plans.downKeep` | Until then you keep everything in {plan}. Nothing is refunded. | అప్పటి వరకు మీకు {plan} లో ఉన్నవన్నీ ఉంటాయి. కట్టిన డబ్బు రీఫండ్ ఇవ్వము. | तब तक आपको {plan} का सब कुछ मिलता रहेगा। पेमेंट का रिफ़ंड नहीं होता। | written (Lakshmi) |
| `plans.downThen` | Nothing is taken today. From {day}: ₹{price} a month by AutoPay. | ఈరోజు ఏమీ కట్ అవదు. {day} నుండి: AutoPay ద్వారా నెలకు ₹{price}. | आज कुछ नहीं कटेगा। {day} से: AutoPay से ₹{price} महीना। | written (Lakshmi) |
| `plans.downButton` | Change from {day} | {day} నుండి మార్చండి | {day} से बदलें | written (Lakshmi) |
| `plans.cancelsScheduled` | This also cancels your change to {plan} from {day}. | దీనితో {day} నుండి {plan} కి మారే మార్పు కూడా రద్దవుతుంది. | इससे {day} से {plan} पर जाने का बदलाव भी रद्द हो जाएगा। | written (Lakshmi) |
| `plans.trialSwitchTitle` | Change to {plan} | {plan} కి మారండి | {plan} पर जाएँ | written (Lakshmi) |
| `plans.trialSwitch` | Your free trial goes on as now until {day}. Nothing is taken today; then ₹{price} a month by AutoPay. | మీ ఫ్రీ ట్రయల్ {day} వరకు ఇలాగే ఉంటుంది. ఈరోజు ఏమీ కట్ అవదు; తర్వాత AutoPay ద్వారా నెలకు ₹{price}. | आपका फ़्री ट्रायल {day} तक ऐसे ही चलेगा। आज कुछ नहीं कटेगा; फिर AutoPay से ₹{price} महीना। | written (Lakshmi) |
| `plans.trialSwitchButton` | Change to {plan} | {plan} కి మారండి | {plan} पर जाएँ | written (Lakshmi) |
| `plans.nothingChanged` | Nothing changed: you're still on {plan}, and your AutoPay is as before. | ఏమీ మారలేదు: మీరు ఇంకా {plan} లోనే ఉన్నారు, మీ AutoPay ముందులాగే ఉంది. | कुछ नहीं बदला: आप अभी भी {plan} पर हैं, और आपका AutoPay पहले जैसा है। | written (Lakshmi) |
| `plans.changeWaiting` | A change to {plan} was made at {time} on another phone, and Razorpay is still confirming it. Wait a few minutes, then try again. | {plan} కి మారే మార్పు {time} కి ఇంకో ఫోన్‌లో జరిగింది, Razorpay ఇంకా దాన్ని కన్ఫర్మ్ చేస్తోంది. కొన్ని నిమిషాలు ఆగి మళ్లీ ప్రయత్నించండి. | {plan} पर जाने का बदलाव {time} पर दूसरे फ़ोन से किया गया है, और Razorpay अभी उसे पक्का कर रहा है। कुछ मिनट रुककर फिर कोशिश करें। | written (Lakshmi) |
| `plans.changingTo` | Changing to {plan}: we're checking your approval with Razorpay. Please don't approve again. | {plan} కి మారుస్తున్నాము: మీ అప్రూవల్‌ని Razorpayతో చెక్ చేస్తున్నాము. దయచేసి మళ్లీ అప్రూవ్ చేయకండి. | {plan} पर जा रहे हैं: हम आपकी मंज़ूरी Razorpay से जाँच रहे हैं। कृपया दोबारा मंज़ूरी न दें। | written (Lakshmi) |
| `plans.upDone` | Done: you're on {plan} from today. ₹{amount} paid now; the next ₹{price} on {day}. Your old AutoPay is stopped. | అయిపోయింది: ఈరోజు నుండి మీరు {plan} లో ఉన్నారు. ఇప్పుడు ₹{amount} కట్టారు; తర్వాతి ₹{price} {day} న. మీ పాత AutoPay ఆగిపోయింది. | हो गया: आज से आप {plan} पर हैं। अभी ₹{amount} दिए; अगले ₹{price} {day} को। आपका पुराना AutoPay रुक गया है। | written (Lakshmi) |
| `plans.downDone` | Done: {plan} from {day}, ₹{price} a month. Until then you keep {current}. Your old AutoPay is stopped. | అయిపోయింది: {day} నుండి {plan}, నెలకు ₹{price}. అప్పటి వరకు మీకు {current} ఉంటుంది. మీ పాత AutoPay ఆగిపోయింది. | हो गया: {day} से {plan}, ₹{price} महीना। तब तक आपको {current} मिलता रहेगा। आपका पुराना AutoPay रुक गया है। | written (Lakshmi) |
| `plans.fromDayLabel` | From {day} | {day} నుండి | {day} से | written (Lakshmi) |
| `plans.planAndPrice` | {plan}, ₹{price} a month | {plan}, నెలకు ₹{price} | {plan}, ₹{price} महीना | written (Lakshmi) |
| `plans.playChange` | Google Play shows the new price, and anything to pay today, before you confirm. | మీరు ఓకే చేసే ముందు Google Play కొత్త ధర, ఈరోజు ఏమైనా కట్టాలంటే అది కూడా చూపిస్తుంది. | पक्का करने से पहले Google Play नई कीमत दिखाता है, और आज कुछ देना हो तो वह भी। | written (Lakshmi) |
| `plans.afterTrialStart` | Until you pay, your salon has the features of {plan}. Nothing is deleted. | మీరు కట్టే వరకు మీ సెలూన్‌కి {plan} ఫీచర్లు ఉంటాయి. ఏదీ డిలీట్ అవదు. | पेमेंट होने तक आपके सैलून में {plan} की सुविधाएँ हैं। कुछ भी डिलीट नहीं होता। | written (Lakshmi) |
| `plans.goodChange` | Change plan any time: a bigger plan starts today, and you pay the difference for the days left; a smaller one starts from your next payment. | ప్లాన్ ఎప్పుడైనా మార్చుకోండి: పెద్ద ప్లాన్ ఈరోజే మొదలవుతుంది, మిగిలిన రోజులకి తేడా కడతారు; చిన్న ప్లాన్ మీ తర్వాతి పేమెంట్ నుండి. | प्लान कभी भी बदलें: बड़ा प्लान आज से शुरू होता है और आप बचे दिनों का फ़र्क देते हैं; छोटा प्लान अगले पेमेंट से। | written (Lakshmi) |
| `plans.bannerTrialEnds` | Your free trial ends on {day}. Pick your plan and set up AutoPay (nothing taken before then) so customers can keep booking you. | మీ ఫ్రీ ట్రయల్ {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే మీ ప్లాన్ ఎంచుకుని AutoPay సెట్ చేయండి (అప్పటి వరకు ఏమీ కట్ అవదు). | आपका फ़्री ट्रायल {day} को ख़त्म हो रहा है। अपना प्लान चुनें और AutoPay चालू कर लें (उससे पहले कुछ नहीं कटेगा) ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। | written (Lakshmi) |
| `plans.bannerTrialEndsApp` | Your free trial ends on {day}. From then, pick your plan and pay here so customers can keep booking you. | మీ ఫ్రీ ట్రయల్ {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే, అప్పటి నుండి మీ ప్లాన్ ఎంచుకుని ఇక్కడ కట్టండి. | आपका फ़्री ट्रायल {day} को ख़त्म हो रहा है। उसके बाद अपना प्लान चुनकर यहाँ पेमेंट करें ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। | written (Lakshmi) |
| `plans.setUpAutoPayPrice` | Set up AutoPay: ₹{price} a month | AutoPay సెట్ చేయండి: నెలకు ₹{price} | AutoPay चालू करें: ₹{price} महीना | written (Lakshmi) |
| `plans.summaryDownWaiting` | {plan} until {day}, then {next}: ₹{price} a month by AutoPay | {day} వరకు {plan}, తర్వాత {next}: AutoPay ద్వారా నెలకు ₹{price} | {day} तक {plan}, फिर {next}: AutoPay से ₹{price} महीना | written (Lakshmi) |
| `plans.playOnWeb` | Your AutoPay is through Google Play. To change your plan, open the Clozest Partner app on your phone, or the Play Store. | మీ AutoPay Google Play ద్వారా ఉంది. ప్లాన్ మార్చడానికి మీ ఫోన్‌లో Clozest Partner యాప్ లేదా Play Store ఓపెన్ చేయండి. | आपका AutoPay Google Play से है। प्लान बदलने के लिए अपने फ़ोन पर Clozest Partner ऐप या Play Store खोलें। | written (Lakshmi) |
| `plans.onlyOwner` | Only the owner pays and chooses the plan. Helpers and barbers pay nothing. | ఓనర్ మాత్రమే కడతారు, ప్లాన్ ఎంచుకుంటారు. హెల్పర్లు, బార్బర్లు ఏమీ కట్టాల్సిన అవసరం లేదు. | सिर्फ़ मालिक पेमेंट करते हैं और प्लान चुनते हैं। हेल्पर और बार्बर को कुछ नहीं देना। | written (Lakshmi) |
| `plans.onlyOwnerNamed` | Only the owner ({name}) pays and chooses the plan. Helpers and barbers pay nothing. | ఓనర్ ({name}) మాత్రమే కడతారు, ప్లాన్ ఎంచుకుంటారు. హెల్పర్లు, బార్బర్లు ఏమీ కట్టాల్సిన అవసరం లేదు. | सिर्फ़ मालिक ({name}) पेमेंट करते हैं और प्लान चुनते हैं। हेल्पर और बार्बर को कुछ नहीं देना। | written (Lakshmi) |
| `plans.trialPlan` | Your trial plan | మీ ట్రయల్ ప్లాన్ | आपका ट्रायल वाला प्लान | written (Lakshmi) |
| `plans.fallbackNote` | Two steps: first pay the difference now, then approve the new AutoPay with your UPI PIN. | రెండు స్టెప్‌లు: ముందు ఇప్పుడు తేడా కట్టండి, తర్వాత మీ UPI PINతో కొత్త AutoPayని అప్రూవ్ చేయండి. | दो कदम: पहले अभी फ़र्क का पेमेंट करें, फिर अपने UPI PIN से नए AutoPay को मंज़ूरी दें। | written (Lakshmi) |
| `plans.fallbackStep1` | Step 1 of 2: pay ₹{amount} | స్టెప్ 1/2: ₹{amount} కట్టండి | कदम 1/2: ₹{amount} दें | written (Lakshmi) |
| `plans.fallbackPaid` | ₹{amount} paid: you're on {plan} from today. One more step: approve the new AutoPay to stay on {plan} from {day}. | ₹{amount} కట్టారు: ఈరోజు నుండి మీరు {plan} లో ఉన్నారు. ఇంకో స్టెప్: {day} నుండి కూడా {plan} లో ఉండాలంటే కొత్త AutoPayని అప్రూవ్ చేయండి. | ₹{amount} मिल गए: आज से आप {plan} पर हैं। एक कदम और: {day} से भी {plan} पर रहने के लिए नए AutoPay को मंज़ूरी दें। | written (Lakshmi) |
| `plans.fallbackStep2` | Step 2 of 2: set up AutoPay: ₹{price} a month | స్టెప్ 2/2: AutoPay సెట్ చేయండి: నెలకు ₹{price} | कदम 2/2: AutoPay चालू करें: ₹{price} महीना | written (Lakshmi) |
| `plans.fallbackLater` | If you don't, your old AutoPay goes on at ₹{oldPrice} a month, and you're back on {oldPlan} from {day}. | చేయకపోతే, మీ పాత AutoPay నెలకు ₹{oldPrice} తో కొనసాగుతుంది, {day} నుండి మీరు మళ్లీ {oldPlan} లో ఉంటారు. | अगर नहीं किया, तो आपका पुराना AutoPay ₹{oldPrice} महीने के हिसाब से चलता रहेगा, और {day} से आप फिर {oldPlan} पर होंगे। | written (Lakshmi) |
| `plans.tooClose` | Your next ₹{price} is taken on {day}, so a plan change can't start now. You can change your plan after that payment, from {after}. | మీ తర్వాతి ₹{price} {day} న కట్ అవుతుంది, అందుకే ఇప్పుడు ప్లాన్ మార్చలేరు. ఆ పేమెంట్ తర్వాత, {after} నుండి ప్లాన్ మార్చుకోవచ్చు. | आपके अगले ₹{price} {day} को कटेंगे, इसलिए अभी प्लान नहीं बदल सकते। उस पेमेंट के बाद, {after} से, आप प्लान बदल सकते हैं। | written (Lakshmi) |
| `plans.cardUpdate` | Your card's AutoPay changes to the new price: there is no new AutoPay to approve. | మీ కార్డ్ AutoPay కొత్త ధరకు మారుతుంది: కొత్త AutoPay అప్రూవ్ చేయాల్సిన అవసరం లేదు. | आपके कार्ड का AutoPay नई कीमत पर बदल जाएगा: कोई नया AutoPay मंज़ूर नहीं करना है। | written (Lakshmi) |
| `plans.cardUpgrade` | You pay the difference on the next screen, like any payment (card, UPI or netbanking). Then your card's AutoPay changes to the new price by itself: nothing new to set up. | తేడాని తర్వాతి స్క్రీన్‌లో మామూలు పేమెంట్‌లాగే కట్టండి (కార్డ్, UPI లేదా నెట్‌బ్యాంకింగ్). ఆ తర్వాత మీ కార్డ్ AutoPay దానంతట అదే కొత్త ధరకు మారుతుంది: కొత్తగా ఏమీ సెట్ చేయాల్సిన అవసరం లేదు. | फ़र्क का पेमेंट अगली स्क्रीन पर करें, किसी भी आम पेमेंट की तरह (कार्ड, UPI या नेटबैंकिंग)। फिर आपके कार्ड का AutoPay अपने-आप नई कीमत पर बदल जाएगा: कुछ नया चालू नहीं करना। | written (Lakshmi) |
| `plans.upDoneCard` | Done: you're on {plan} from today. ₹{amount} paid now; your card's AutoPay now takes ₹{price} from {day}. | అయిపోయింది: ఈరోజు నుండి మీరు {plan} లో ఉన్నారు. ఇప్పుడు ₹{amount} కట్టారు; ఇక మీ కార్డ్ AutoPay {day} నుండి ₹{price} తీసుకుంటుంది. | हो गया: आज से आप {plan} पर हैं। अभी ₹{amount} दिए; अब आपके कार्ड का AutoPay {day} से ₹{price} लेगा। | written (Lakshmi) |
| `plans.downDoneCard` | Done: {plan} from {day}; your card's AutoPay takes ₹{price} from then. Until then you keep {current}. | అయిపోయింది: {day} నుండి {plan}; అప్పటి నుండి మీ కార్డ్ AutoPay ₹{price} తీసుకుంటుంది. అప్పటి వరకు మీకు {current} ఉంటుంది. | हो गया: {day} से {plan}; तब से आपके कार्ड का AutoPay ₹{price} लेगा। तब तक आपको {current} मिलता रहेगा। | written (Lakshmi) |
| `plans.step2Waiting` | ₹{amount} paid. One more step: approve the new AutoPay to stay on {plan} from {day}. | ₹{amount} కట్టారు. ఇంకో స్టెప్: {day} నుండి కూడా {plan} లో ఉండాలంటే కొత్త AutoPayని అప్రూవ్ చేయండి. | ₹{amount} मिल गए। एक कदम और: {day} से भी {plan} पर रहने के लिए नए AutoPay को मंज़ूरी दें। | written (Lakshmi) |
| `plans.approveBy` | Approve by {time} on {day}. | {day} న {time} లోపు అప్రూవ్ చేయండి. | {day} को {time} तक मंज़ूरी दें। | written (Lakshmi) |
| `plans.step1PaidTooClose` | ₹{amount} paid: {plan} until {day}, then {oldPlan} at ₹{oldPrice} a month. You can upgrade again from {after}. | ₹{amount} కట్టారు: {day} వరకు {plan}, తర్వాత నెలకు ₹{oldPrice} తో {oldPlan}. మీరు {after} నుండి మళ్లీ అప్‌గ్రేడ్ చేయవచ్చు. | ₹{amount} मिल गए: {day} तक {plan}, फिर {oldPlan} ₹{oldPrice} महीना। आप {after} से फिर अपग्रेड कर सकते हैं। | written (Lakshmi) |
| `plans.approvedTooLate` | Your AutoPay approval came after {time} on {deadline}, too close to the next payment, so we cancelled it: it won't take any payment. {plan} stays until {day}; you can upgrade again from {after}. | మీ AutoPay అప్రూవల్ {deadline} న {time} తర్వాత వచ్చింది, తర్వాతి పేమెంట్‌కి చాలా దగ్గరగా, అందుకే దాన్ని రద్దు చేశాము: దానితో ఏ పేమెంట్ కట్ అవదు. {day} వరకు {plan} ఉంటుంది; మీరు {after} నుండి మళ్లీ అప్‌గ్రేడ్ చేయవచ్చు. | आपकी AutoPay मंज़ूरी {deadline} को {time} के बाद आई, अगले पेमेंट के बहुत क़रीब, इसलिए हमने उसे रद्द कर दिया: उससे कोई पेमेंट नहीं कटेगा। {day} तक {plan} रहेगा; आप {after} से फिर अपग्रेड कर सकते हैं। | written (Lakshmi) |
| `plans.fallbackLaterNoAutoPay` | If you don't, nothing more is taken; your paid month ends on {day}. | చేయకపోతే, ఇంకేమీ కట్ అవదు; మీరు కట్టిన నెల {day} న అయిపోతుంది. | अगर नहीं किया, तो आगे कुछ नहीं कटेगा; आपका पेमेंट वाला महीना {day} को ख़त्म होगा। | written (Lakshmi) |
| `plans.paidOtherPhone` | ₹{amount} was paid for {plan} at {time} on another phone. Finish step 2 to stay on {plan}. | {plan} కోసం ₹{amount} {time} కి ఇంకో ఫోన్‌లో కట్టారు. {plan} లో కొనసాగడానికి స్టెప్ 2 పూర్తి చేయండి. | {plan} के लिए ₹{amount} {time} पर दूसरे फ़ोन से दिए गए। {plan} पर बने रहने के लिए कदम 2 पूरा करें। | written (Lakshmi) |
| `plans.comesWithFrom` | Comes with your {plan} from {day} | {day} నుండి మీ {plan} తో వస్తుంది | {day} से आपके {plan} के साथ मिलेगा | written (Lakshmi) |
| `plans.approveNext` | Approve the new AutoPay on the next screen. | తర్వాతి స్క్రీన్‌లో కొత్త AutoPayని అప్రూవ్ చేయండి. | अगली स्क्रीन पर नए AutoPay को मंज़ूरी दें। | written (Lakshmi) |
| `plans.step1PaidTooCloseNoAutoPay` | ₹{amount} paid: {plan} until {day}, when your paid month ends. Nothing more is taken. | ₹{amount} వచ్చింది: {day} వరకు {plan}, ఆ రోజు మీరు కట్టిన నెల అయిపోతుంది. ఇంకేమీ కట్ అవదు. | ₹{amount} मिल गए: {day} तक {plan}, उसी दिन आपका पेमेंट वाला महीना ख़त्म होगा। आगे कुछ नहीं कटेगा। | to write |
| `customers.availableOn` | Available on {plan} | {plan} లో ఉంది | {plan} में मिलता है | written (Lakshmi) |

83 new keys.
