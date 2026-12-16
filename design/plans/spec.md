# Plans round: design spec (partner app)

Riya (product designer). Drawn from **partner main `ce9edb8`** and **backend main `c52178a`** (both checked with
`git ls-remote` on 16 Dec 2026). Kavya's backend branch `feat/salon-dashboard` (`a47681b`, not on main) is quoted only
where it names plans; it is not a source for what is live. Partner main has **no** Dashboard, no `plans.json`, no
`customers.availableOn` and no lock icon yet: those are on Kavya's partner branch `feat/salon-dashboard`. This design
copies the lock icon's path and her drafts of `plans.grow`, `plans.pro` and `customers.availableOn` (same keys, same
words) so the two branches agree when both are merged.

Files in this folder:
- `all.html`: every screen (37) in English, Telugu and Hindi. Buttons at the top switch 360 / 390 / 412 px and 360 px
  at 130% text.
- `screenshots/<360|390|412|360-130>/<lang>-<nn>.png`: 111 per width (37 screens x 3 languages), 444 in all.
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

Decided by Premanshu on 16 Dec 2026 (~17:50), drawn plainly:
- **D1** The 30-day free trial gives **Clozest Grow**.
- **D2** An upgrade charges the pro-rated difference for the days left **now, rounded down**; the new features start
  today.
- **D4** A downgrade is **not refunded**: the higher plan runs to the next payment date, then the lower price starts.
- **D3 (part)** When the trial ends unpaid, the salon **drops to Start's features and keeps its data**.

Still his (dashed yellow boxes in `all.html`):
- **D3 (rest)** After an unpaid trial, does Start then need ₹499 (drawn: the same as today, pay by the 3rd day or
  customers can't find the salon: screens 05, 06, 07), or does it stay usable for free? If it is free, screen 07
  (hidden) goes, and screens 05 and 06 lose the "pay by" banner.
- **D5** Which of today's reminders and staff hours stay in Start. Section 3 lists what is live today.
- **D6** How to show plan features that aren't built yet (Customer analytics is on Kavya's branch, not main;
  Advanced insights, Loyalty management and Priority support don't exist). Both versions are drawn: **drawing A**
  (screens 01–35) lists his features plainly; **drawing B** (36, 37) adds a "Coming soon" pill to those four.
  Smart reminders and Staff scheduling carry no pill because parts of them are live (section 3, D5).
- **Features live today that his table doesn't name** (offers, walk-ins, ratings, the salon page and share poster,
  Help, closed days, the trade licence alerts; partner `src/features/offers`, `day/WalkIn.tsx`, `ratings`, `share`, `help`;
  backend `shops/service/LicenceExpiryJob.java`): drawn as staying in every plan, pending his OK.
- **D7 The Play Store app opens paying only 15 minutes before the trial ends.** `inAppPayFrom` is the trial's end
  minus `MIN_START_AHEAD` (15 minutes): backend `shops/service/SubscriptionService.java:686`, `:78`. So nearly every
  owner who pays in the app can't pay before the trial ends: he drops to Start's features at once and sees the grace
  banner (screen 05), even if he pays the same day. **Recommendation:** the drop to Start begins only after the 3-day
  grace (when the salon would be hidden today), so a paying app owner never loses Grow for a day. Pending with Premanshu.
- **Policy pages** still say ₹500. Section 4 lists every place; the wording isn't changed here.

How the amount is worked out (D2), as drawn: `(new price − old price) × days left ÷ days in this paid month`,
rounded down to the rupee. Days left counts today and stops the day before the next payment. Days in the paid month
means that month's own length (28 to 31). Example month: paid 29 Nov 2026, next payment 29 Dec 2026 (30 days).

| Change | Today | Days left | Exact | Paid now |
|---|---|---|---|---|
| Grow → Pro | 16 Dec | 13 | (1999 − 999) × 13 ÷ 30 = 433.33 | ₹433 |
| Start → Grow | 16 Dec | 13 | (999 − 499) × 13 ÷ 30 = 216.67 | ₹216 |
| Start → Pro | 16 Dec | 13 | (1999 − 499) × 13 ÷ 30 = 650.00 | ₹650 |
| Grow → Pro, last day | 28 Dec | 1 | 1000 × 1 ÷ 30 = 33.33 | ₹33 |

`build.mjs` checks these four. The screens show it in one plain small line under the amount (screens 11, 13):
"That is ₹1000 a month more, for 13 of this month's 30 days: ₹433.33, rounded down." The line can be dropped without
losing anything: the amount, the days and the date are in the line above it.

**The quote is the backend's, fixed when the checkout opens.** The app shows the amount the backend quotes. If the
owner opens the checkout at 11:58 pm and approves at 12:03 am, he pays the amount he was shown; a new quote is made
only for a new checkout (scenario 37).

## 3. D5: what is live today that "Smart reminders" and "Staff scheduling" (Grow) would cover

All of this works for every salon today. Under his split, it would move to Grow unless he says which part stays in Start.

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
| 05 | Play Store app, trial over | Status card: Start + afterTrialStart (D3); the same Grow pick, pill "Your trial plan"; Google's choice guide and Pay with its price (D7) |
| 06 | Trial ended unpaid (website) | Same as 05 on the website: grace banner, Start + afterTrialStart, Grow picked ("Your trial plan"), "Pay ₹999" |
| 07 | Hidden | Same pick as 05/06 (only if D3 says Start needs ₹499) |
| 08 | AutoPay on, Grow | Plan name, Change plan, What's in Grow, Good to know (with goodChange), locked card at the end |
| 09 | AutoPay on, Pro | No locked card |
| 10 | Change plan, opened | pickOther above the cards; own plan picked, "Your plan" pill, no main button |
| 11 | Upgrade Grow → Pro | ₹433 now, the plain sum line, from 29 Dec ₹1999, one new approval |
| 12 | Downgrade Grow → Start | From 29 Dec, nothing today, no refund, one new approval |
| 13 | Upgrade on the last day | ₹33 |
| 14 | Upgraded today, now back to Grow | From 29 Dec; Pro stays; nothing refunded |
| 15 | Downgrade waiting, upgrades instead | "This also cancels your change to Clozest Start from 29 Dec 2026." |
| 16 | Change during the trial (AutoPay set) | Nothing to pay now; trial goes on |
| 17 | Approval left unfinished | "Nothing changed: you're still on Clozest Grow …"; same pick reopens the same checkout |
| 18 | Declined or failed | Today's failure line + "Nothing changed" |
| 19 | Offline | `error.NETWORK` over the button |
| 20 | An approval in flight from another phone | "A change to Clozest Pro was approved at 4:12 PM on another phone …" |
| 21 | Approved, being checked | plans.changingTo + Check again |
| 22 | Back after leaving mid-approval | plans.changingTo (from the backend) |
| 23 | Upgrade done | "Done: you're on Clozest Pro from today. ₹433 paid now …"; Change plan was replaced in history |
| 24 | Downgrade waiting for its day | "From 29 Dec 2026: Clozest Start, ₹499 a month" row; next ₹499; Change plan stays |
| 25 | Google Play subscriber in the app | Change plan opens Google Play's own sheet (not drawn); no goodChange |
| 26 | Helper or barber | Read-only plan, one owner line: "Only the owner (Ravi Kumar) pays and chooses the plan. …" |
| 27 | You tab | "Clozest Grow · AutoPay on: ₹999 a month, next on 29 Dec 2026" |
| 28 | Today banner, last trial week | "Pick your plan and set up AutoPay …" |
| 29 | A renewal on the new plan failed | Today's `autoPayFailedLong`, Pay ₹999, the plan kept |
| 30 | Paid one month (no AutoPay) | "Set up AutoPay: ₹999 a month" + Change plan |
| 31 | Trial with AutoPay set for Start | Grow until 29 Dec; "From 29 Dec 2026: Clozest Start, ₹499 a month"; next ₹499 |
| 32 | You tab, downgrade waiting | "Clozest Grow until 29 Dec 2026, then Clozest Start: ₹499 a month by AutoPay" |
| 33 | Google Play subscriber on the website | No Change plan; plans.playOnWeb says where |
| 34 | Suspended salon | Today's suspended line; no pay or plan buttons |
| 35 | Paying not set up yet | Today's payingNotReady line; the plans to read only, no radios (as 04) |
| 36 | Drawing B: trial (as 02) | "Coming soon" on Customer analytics, Advanced insights, Loyalty management, Priority support (D6) |
| 37 | Drawing B: AutoPay on Grow (as 08) | The same in What's in Grow and the locked card (D6) |

Rules kept everywhere: one orange button per screen; Change plan is secondary; locked features are one plain card at
the end, owner only, never a pop-up (the look of Kavya's Dashboard `MoreGraphs` card on `feat/salon-dashboard`); no new settings or
steps. Picking a plan → its summary → one button → Razorpay (or Google Play). The plan never appears in the customer
app.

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
| 5 | Trial ends unpaid | Grace banner; Start's features, data kept (D3); pay any plan | 06 | P `subscription.gracePayBy`; D3 |
| 6 | Still unpaid after 3 days | Hidden as today, only if Start needs ₹499 (D3) | 07 | P `subscription.hiddenUntilPaid`, B `application.properties:243-246` |
| 7 | Changes plan mid-month, upgrade | ₹433 now (13 of 30 days, rounded down), new features today, ₹1999 from 29 Dec | 11 | New; D2 |
| 8 | Changes plan mid-month, downgrade | Nothing today; Grow until 29 Dec; ₹499 from then; no refund | 12 | New; D4; P `Refunds.tsx:32` |
| 9 | Upgrades then downgrades the same day | The ₹433 stays paid; Pro until 29 Dec; Grow from then | 14 | New; D4 |
| 10 | Downgrades, then upgrades before the day | Pays Grow → Pro difference; the waiting downgrade is cancelled | 15 | New |
| 11 | Changes plan on the cycle's last day | 1 day left: ₹33 | 13 | New; D2 |
| 12 | Changes on the payment day itself, before the day's charge has landed | Refused for that window (see section 7, no double charge): "wait a few minutes" style line, then a full new month (28–31 days left) once the charge is in | – | New; to confirm with Tanvi (Razorpay) |
| 13 | Upgrade amount would be ₹0 | Can't happen with these prices (smallest: 500 × 1 ÷ 31 = ₹16) | – | `build.mjs` prorate |
| 14 | Changes plan in the trial with AutoPay already set | Nothing to pay now either way; trial goes on; new approval | 16 | New |
| 15 | Every UPI change | One new AutoPay approval with the UPI PIN; the old mandate is cancelled only after the new one is approved | 11, 12, 23, 24 | New (backend order of calls) |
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
| 26 | Play Store subscriber changes plan | Opens Google Play's own sheet; Google shows today's charge and the new price | 25 | P `googlePlayManage`; Google Play's plan change (not ours) |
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
| 43 | Checks the You tab while a downgrade waits | One line with both plans and the next price | 32 | New |
| 44 | Google Play subscriber opens the website | No Change plan; says to use the app or the Play Store | 33 | P `googlePlay` |
| 45 | Salon suspended | No pay or plan buttons, as today | 34 | P `SubscriptionPage.tsx` `suspended` |
| 46 | Paying not set up yet (`paymentsReady` false) | Plans to read only; today's payingNotReady line in place of the button | 35 | P `subscription.payingNotReady` |
| 47 | Live features his table doesn't name (offers, walk-ins, ratings, salon page, Help, closed days, licence alerts) | Stay in every plan, as drawn, pending his OK | – | Section 2 |
| 48 | A screen reader user picks a plan | Hears "Clozest Pro, ₹1999 a month", then the features; after the pick the summary is read (live region) | 10–16 | Section 5 accessibility |

## 7. What the screens need from the backend (for the developers; not decided here)

- `SubscriptionView` gains: `plan` (START/GROW/PRO, the one in effect), `prices` per plan, `trialPlan`, a waiting
  change (`pendingPlan`, waiting for approval), a scheduled change (`scheduledPlan`, `scheduledFrom`), and the
  upgrade quote (amount, days left, days in the month), so the app never works the amount out on its own.
- A plan-change call: a checkout for a **new** mandate each time, with the upgrade amount taken at approval.
  Razorpay can't change the plan of a UPI subscription, so a new mandate per change is the only way.
  - **NEW: the old mandate is cancelled only after the new one is approved and confirmed** (webhook or confirm call).
    Today's code has no such step.
  - **NEW: no double charge near the payment date.** Both mandates must never charge for the same month. From a few
    hours before the old mandate's charge until that charge's result is known, a change is refused (or waits). A new
    mandate's first charge is always the old next-payment date, and the old one is cancelled before that date. If
    both ever charge, the second is refunded at once (and support is told).
  - The same pick reuses the open checkout (`REUSE_FOR`, 1 hour, as today); a different pick cancels it first.
  - A refusal while a change is approved but not yet confirmed (screen 20), with the time it was approved.
  - The quote is stored with the checkout, so a checkout opened before midnight charges what it showed.
- Three Razorpay plans, and **one Google Play in-app product (or base plan) per plan**, three in all. Today there is
  one: `GOOGLE_PLAY_PRODUCT_ID` (B `application.properties:254`), and `inAppProductId` in the view becomes one per plan.
- The backend refuses unknown JSON fields: the backend goes live first (lesson 13).

## 8. Things I'm unsure of

1. **Razorpay**: can a new UPI AutoPay mandate take a one-time "upfront" amount (the upgrade difference) at the same
   approval, with its first monthly charge on the old next-payment date? Not checked against Razorpay's docs. Tanvi
   (integrations) should confirm before this is built. If not, the upgrade may need a separate one-time payment,
   which is a second step.
2. **Google Play**: Google works out its own amount for a plan change (its replacement modes), so a Play subscriber
   may not see exactly our "rounded down" figure. Screen 25 lets Google's sheet show it. Check with Tanvi.
3. **Play Store app with a Razorpay AutoPay**: under user choice billing, a plan change bought in the app may have to
   go through Google's choice screen again. Not drawn as a separate case. Check with Tanvi and Pooja (legal).
4. **Features not built yet** shown as plan features (section 3): Pooja should check this against the
   dark-pattern and e-commerce rules before launch.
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
Hindi are drafts in `strings/`. **Tamil, Kannada and Marathi still need translating.** Placeholders must stay as they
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
- New: `plans.setUpAutoPayPrice`, `plans.comingSoon`, `plans.summaryDownWaiting`, `plans.playOnWeb`,
  `plans.onlyOwner`, `plans.onlyOwnerNamed`.
- Removed: `plans.onlyOwnerChooses`, `plans.onlyOwnerChoosesNamed` (one owner line now).
- Round 3: new `plans.trialPlan` ("Your trial plan", the pill on Grow once the trial has ended, screens 05–07).

Check for clashes: `plans.changePlan` "Change plan" doesn't name any tab or screen in use today.

| Key | English | Telugu (draft) | Hindi (draft) | ta, kn, mr |
|---|---|---|---|---|
| `plans.grow` | Clozest Grow | Clozest Grow | Clozest Grow | on Kavya's branch |
| `plans.pro` | Clozest Pro | Clozest Pro | Clozest Pro | on Kavya's branch |
| `plans.start` | Clozest Start | Clozest Start | Clozest Start | to translate |
| `plans.forStart` | For single-chair and small businesses | ఒక్క కుర్చీ ఉన్నవాళ్లకి, చిన్న బిజినెస్‌లకి | एक कुर्सी वाले और छोटे कारोबार के लिए | to translate |
| `plans.forGrow` | For established salons and parlours | బాగా నడుస్తున్న సెలూన్లు, పార్లర్లకి | जमे हुए सैलून और पार्लर के लिए | to translate |
| `plans.forPro` | For larger and premium businesses | పెద్ద, ప్రీమియం బిజినెస్‌లకి | बड़े और प्रीमियम कारोबार के लिए | to translate |
| `plans.fProfile` | Digital business profile | డిజిటల్ బిజినెస్ ప్రొఫైల్ | डिजिटल बिज़नेस प्रोफ़ाइल | to translate |
| `plans.fCustomers` | Customer database | కస్టమర్ల లిస్ట్ (డేటాబేస్) | ग्राहकों की लिस्ट (डेटाबेस) | to translate |
| `plans.fAppointments` | Online appointments | ఆన్‌లైన్ అపాయింట్‌మెంట్లు | ऑनलाइन अपॉइंटमेंट | to translate |
| `plans.fVisits` | Basic visit history | వచ్చిన రికార్డ్ (బేసిక్) | आने-जाने का बेसिक रिकॉर्ड | to translate |
| `plans.fAllStart` | All of Start, plus: | Startలో ఉన్నవన్నీ, ఇంకా: | Start का सब कुछ, और साथ में: | to translate |
| `plans.fReminders` | Smart reminders | స్మార్ట్ రిమైండర్లు | स्मार्ट रिमाइंडर | to translate |
| `plans.fStaff` | Staff scheduling | స్టాఫ్ షెడ్యూలింగ్ | स्टाफ़ का शेड्यूल | to translate |
| `plans.fAnalytics` | Customer analytics | కస్టమర్ల అనాలిసిస్ | ग्राहकों का एनालिसिस | to translate |
| `plans.fAllGrow` | All of Grow, plus: | Growలో ఉన్నవన్నీ, ఇంకా: | Grow का सब कुछ, और साथ में: | to translate |
| `plans.fInsights` | Advanced insights | అడ్వాన్స్‌డ్ ఇన్‌సైట్స్ | एडवांस्ड इनसाइट्स | to translate |
| `plans.fLoyalty` | Loyalty management | లాయల్టీ మేనేజ్‌మెంట్ | लॉयल्टी मैनेजमेंट | to translate |
| `plans.fSupport` | Priority support | ప్రయారిటీ సపోర్ట్ | प्रायोरिटी सपोर्ट | to translate |
| `plans.choose` | Choose your plan | మీ ప్లాన్ ఎంచుకోండి | अपना प्लान चुनें | to translate |
| `plans.everyPlan` | Every plan takes online bookings, with your barbers' services, hours and leave. Customers don't see your plan. | ప్రతి ప్లాన్‌లో ఆన్‌లైన్ బుకింగ్‌లు వస్తాయి, మీ బార్బర్ల సర్వీసులు, టైమింగ్స్, లీవ్‌లతో సహా. మీ ప్లాన్ కస్టమర్లకు కనిపించదు. | हर प्लान में ऑनलाइन बुकिंग होती है, आपके बार्बरों की सर्विस, समय और छुट्टी के साथ। ग्राहकों को आपका प्लान नहीं दिखता। | to translate |
| `plans.yourPlan` | Your plan | మీ ప్లాన్ | आपका प्लान | to translate |
| `plans.inTrial` | In your free trial | మీ ఫ్రీ ట్రయల్‌లో | आपके फ़्री ट्रायल में | to translate |
| `plans.trialPick` | Pick the plan to pay for after your trial. Until {day} you keep everything in {plan}. | ట్రయల్ తర్వాత ఏ ప్లాన్‌కి కట్టాలో ఎంచుకోండి. {day} వరకు మీకు {plan}లో ఉన్నవన్నీ ఉంటాయి. | ट्रायल के बाद किस प्लान का पेमेंट करना है, वह चुनें। {day} तक आपको {plan} का सब कुछ मिलता रहेगा। | to translate |
| `plans.planLabel` | Plan | ప్లాన్ | प्लान | to translate |
| `plans.fromPrice` | From ₹{price} a month | నెలకు ₹{price} నుండి | ₹{price} महीने से | to translate |
| `plans.summaryNone` | Free for 30 days once our field team approves your salon, then from ₹{price} a month | మా ఫీల్డ్ టీమ్ మీ సెలూన్‌ని అప్రూవ్ చేశాక 30 రోజులు ఫ్రీ, తర్వాత నెలకు ₹{price} నుండి | हमारी फ़ील्ड टीम के सैलून मंज़ूर करने के बाद 30 दिन फ़्री, फिर ₹{price} महीने से | to translate |
| `plans.summaryWithPlan` | {plan} · {summary} | {plan} · {summary} | {plan} · {summary} | to translate |
| `plans.changePlan` | Change plan | ప్లాన్ మార్చండి | प्लान बदलें | to translate |
| `plans.whatsIn` | What's in {plan} | {plan}లో ఏమున్నాయి | {plan} में क्या है | to translate |
| `plans.moreHigher` | More with a bigger plan | పెద్ద ప్లాన్‌లో ఇంకా | बड़े प्लान में और भी | to translate |
| `plans.pickOther` | This is your plan. Pick another to see what changes. | ఇది మీ ప్లాన్. ఇంకోటి ఎంచుకుంటే ఏం మారుతుందో కనిపిస్తుంది. | यह आपका प्लान है। दूसरा चुनें तो दिखेगा कि क्या बदलेगा। | to translate |
| `plans.upTitle` | Upgrade to {plan} today | ఈరోజే {plan}కి అప్‌గ్రేడ్ చేయండి | आज ही {plan} में अपग्रेड करें | to translate |
| `plans.upNow` | one: Pay ₹{amount} now: the difference for the 1 day left until {day}. / other: Pay ₹{amount} now: the difference for the {count} days left until {day}. | one: ఇప్పుడు ₹{amount} కట్టండి: {day} వరకు మిగిలిన 1 రోజు తేడా. / other: ఇప్పుడు ₹{amount} కట్టండి: {day} వరకు మిగిలిన {count} రోజుల తేడా. | one: अभी ₹{amount} दें: {day} तक बचे 1 दिन का फ़र्क। / other: अभी ₹{amount} दें: {day} तक बचे {count} दिनों का फ़र्क। | to translate |
| `plans.upMath` | That is ₹{diff} a month more, for {count} of this month's {cycle} days: ₹{exact}, rounded down. | అంటే నెలకు ₹{diff} ఎక్కువ, ఈ నెల {cycle} రోజుల్లో {count} రోజులకి: ₹{exact}, కింది రూపాయికి. | यानी हर महीने ₹{diff} ज़्यादा, इस महीने के {cycle} में से {count} दिनों के लिए: ₹{exact}, नीचे के पूरे रुपये तक। | to translate |
| `plans.upThen` | From {day}: ₹{price} a month by AutoPay. | {day} నుండి: AutoPayతో నెలకు ₹{price}. | {day} से: AutoPay से ₹{price} महीना। | to translate |
| `plans.newApproval` | Your UPI app asks you to approve a new AutoPay once, with your UPI PIN. Your old AutoPay stops only after the new one is approved. | మీ UPI యాప్ కొత్త AutoPayని ఒకసారి మీ UPI PINతో అప్రూవ్ చేయమని అడుగుతుంది. కొత్తది అప్రూవ్ అయ్యాకే పాత AutoPay ఆగుతుంది. | आपका UPI ऐप एक बार नए AutoPay की मंज़ूरी माँगेगा, आपके UPI PIN से। पुराना AutoPay तभी रुकेगा जब नया मंज़ूर हो जाए। | to translate |
| `plans.upButton` | Upgrade: pay ₹{amount} | అప్‌గ్రేడ్: ₹{amount} కట్టండి | अपग्रेड: ₹{amount} दें | to translate |
| `plans.downTitle` | Change to {plan} from {day} | {day} నుండి {plan}కి మారండి | {day} से {plan} पर जाएँ | to translate |
| `plans.downKeep` | Until then you keep everything in {plan}. Nothing is refunded. | అప్పటి వరకు మీకు {plan}లో ఉన్నవన్నీ ఉంటాయి. రీఫండ్ ఇవ్వము. | तब तक आपको {plan} का सब कुछ मिलता रहेगा। कोई रिफ़ंड नहीं होता। | to translate |
| `plans.downThen` | Nothing is taken today. From {day}: ₹{price} a month by AutoPay. | ఈరోజు ఏమీ కట్ అవదు. {day} నుండి: AutoPayతో నెలకు ₹{price}. | आज कुछ नहीं कटेगा। {day} से: AutoPay से ₹{price} महीना। | to translate |
| `plans.downButton` | Change from {day} | {day} నుండి మార్చండి | {day} से बदलें | to translate |
| `plans.cancelsScheduled` | This also cancels your change to {plan} from {day}. | దీనితో {day} నుండి {plan}కి మారే మార్పు కూడా రద్దవుతుంది. | इससे {day} से {plan} पर जाने का बदलाव भी रद्द हो जाएगा। | to translate |
| `plans.trialSwitchTitle` | Change to {plan} | {plan}కి మారండి | {plan} पर जाएँ | to translate |
| `plans.trialSwitch` | Your free trial goes on as now until {day}. Nothing is taken today; then ₹{price} a month by AutoPay. | మీ ఫ్రీ ట్రయల్ {day} వరకు ఇలాగే ఉంటుంది. ఈరోజు ఏమీ కట్ అవదు; తర్వాత AutoPayతో నెలకు ₹{price}. | आपका फ़्री ट्रायल {day} तक ऐसे ही चलेगा। आज कुछ नहीं कटेगा; फिर AutoPay से ₹{price} महीना। | to translate |
| `plans.trialSwitchButton` | Change to {plan} | {plan}కి మారండి | {plan} पर जाएँ | to translate |
| `plans.nothingChanged` | Nothing changed: you're still on {plan}, and your AutoPay is as before. | ఏమీ మారలేదు: మీరు ఇంకా {plan}లోనే ఉన్నారు, మీ AutoPay ముందులాగే ఉంది. | कुछ नहीं बदला: आप अभी भी {plan} पर हैं, और आपका AutoPay पहले जैसा है। | to translate |
| `plans.changeWaiting` | A change to {plan} was approved at {time} on another phone, and Razorpay is still confirming it. Wait a few minutes, then try again. | {plan}కి మారే మార్పు {time}కి వేరే ఫోన్‌లో అప్రూవ్ అయింది, Razorpay ఇంకా దాన్ని కన్ఫర్మ్ చేస్తోంది. కొన్ని నిమిషాలు ఆగి మళ్లీ ప్రయత్నించండి. | {plan} पर जाने का बदलाव {time} बजे दूसरे फ़ोन से मंज़ूर हुआ है, और Razorpay अभी उसे पक्का कर रहा है। कुछ मिनट रुककर फिर कोशिश करें। | to translate |
| `plans.changingTo` | Changing to {plan}: we're checking your approval with Razorpay. Please don't approve again. | {plan}కి మారుస్తున్నాము: మీ అప్రూవల్‌ని Razorpayతో చెక్ చేస్తున్నాము. దయచేసి మళ్లీ అప్రూవ్ చేయకండి. | {plan} पर जा रहे हैं: हम आपकी मंज़ूरी Razorpay से जाँच रहे हैं। कृपया दोबारा मंज़ूरी न दें। | to translate |
| `plans.upDone` | Done: you're on {plan} from today. ₹{amount} paid now; the next ₹{price} on {day}. Your old AutoPay is stopped. | అయిపోయింది: ఈరోజు నుండి మీరు {plan}లో ఉన్నారు. ఇప్పుడు ₹{amount} కట్టారు; తర్వాతి ₹{price} {day} న. మీ పాత AutoPay ఆగిపోయింది. | हो गया: आज से आप {plan} पर हैं। अभी ₹{amount} दिए; अगले ₹{price} {day} को। आपका पुराना AutoPay रुक गया है। | to translate |
| `plans.downDone` | Done: {plan} from {day}, ₹{price} a month. Until then you keep {current}. Your old AutoPay is stopped. | అయిపోయింది: {day} నుండి {plan}, నెలకు ₹{price}. అప్పటి వరకు మీకు {current} ఉంటుంది. మీ పాత AutoPay ఆగిపోయింది. | हो गया: {day} से {plan}, ₹{price} महीना। तब तक आपको {current} मिलता रहेगा। आपका पुराना AutoPay रुक गया है। | to translate |
| `plans.fromDayLabel` | From {day} | {day} నుండి | {day} से | to translate |
| `plans.planAndPrice` | {plan}, ₹{price} a month | {plan}, నెలకు ₹{price} | {plan}, ₹{price} महीना | to translate |
| `plans.playChange` | Google Play shows the new price, and anything to pay today, before you confirm. | మీరు ఓకే చేసే ముందు Google Play కొత్త ధర, ఈరోజు ఏమైనా కట్టాలంటే అది కూడా చూపిస్తుంది. | पक्का करने से पहले Google Play नई कीमत दिखाता है, और आज कुछ देना हो तो वह भी। | to translate |
| `plans.afterTrialStart` | Until you pay, your salon has the features of {plan}. Nothing is deleted. | మీరు కట్టే వరకు మీ సెలూన్‌కి {plan} ఫీచర్లు ఉంటాయి. ఏదీ డిలీట్ అవదు. | पेमेंट होने तक आपके सैलून में {plan} की सुविधाएँ हैं। कुछ भी डिलीट नहीं होता। | to translate |
| `plans.goodChange` | Change plan any time: a bigger plan starts today, and you pay the difference for the days left; a smaller one starts from your next payment. | ప్లాన్ ఎప్పుడైనా మార్చుకోండి: పెద్ద ప్లాన్ ఈరోజు నుండే, మిగిలిన రోజుల తేడా మాత్రమే కడతారు; చిన్న ప్లాన్ మీ తర్వాతి పేమెంట్ నుండి. | प्लान कभी भी बदलें: बड़ा प्लान आज से शुरू होता है और आप सिर्फ़ बचे दिनों का फ़र्क देते हैं; छोटा प्लान अगले पेमेंट से। | to translate |
| `plans.bannerTrialEnds` | Your free trial ends on {day}. Pick your plan and set up AutoPay (nothing taken before then) so customers can keep booking you. | మీ ఫ్రీ ట్రయల్ {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే మీ ప్లాన్ ఎంచుకుని AutoPay సెట్ చేయండి (అప్పటి వరకు ఏమీ కట్ అవదు). | आपका फ़्री ट्रायल {day} को ख़त्म हो रहा है। अपना प्लान चुनें और AutoPay चालू कर लें (उससे पहले कुछ नहीं कटेगा) ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। | to translate |
| `plans.bannerTrialEndsApp` | Your free trial ends on {day}. From then, pick your plan and pay here so customers can keep booking you. | మీ ఫ్రీ ట్రయల్ {day} న అయిపోతుంది. కస్టమర్లు మీ దగ్గర బుక్ చేస్తూ ఉండాలంటే, అప్పటి నుండి మీ ప్లాన్ ఎంచుకుని ఇక్కడ కట్టండి. | आपका फ़्री ट्रायल {day} को ख़त्म हो रहा है। उसके बाद अपना प्लान चुनकर यहाँ पेमेंट करें ताकि ग्राहक आपके यहाँ बुकिंग करते रहें। | to translate |
| `plans.setUpAutoPayPrice` | Set up AutoPay: ₹{price} a month | AutoPay సెట్ చేయండి: నెలకు ₹{price} | AutoPay चालू करें: ₹{price} महीना | to translate |
| `plans.comingSoon` | Coming soon | త్వరలో వస్తుంది | जल्द आ रहा है | to translate |
| `plans.summaryDownWaiting` | {plan} until {day}, then {next}: ₹{price} a month by AutoPay | {day} వరకు {plan}, తర్వాత {next}: AutoPayతో నెలకు ₹{price} | {day} तक {plan}, फिर {next}: AutoPay से ₹{price} महीना | to translate |
| `plans.playOnWeb` | Your AutoPay is through Google Play. To change your plan, open the Clozest Partner app on your phone, or the Play Store. | మీ AutoPay Google Play ద్వారా ఉంది. ప్లాన్ మార్చడానికి మీ ఫోన్‌లో Clozest Partner యాప్ లేదా Play Store ఓపెన్ చేయండి. | आपका AutoPay Google Play से है। प्लान बदलने के लिए अपने फ़ोन पर Clozest Partner ऐप या Play Store खोलें। | to translate |
| `plans.onlyOwner` | Only the owner pays and chooses the plan. Helpers and barbers pay nothing. | ఓనర్ మాత్రమే కడతారు, ప్లాన్ ఎంచుకుంటారు. హెల్పర్లు, బార్బర్లు ఏమీ కట్టాల్సిన అవసరం లేదు. | पेमेंट और प्लान सिर्फ़ मालिक चुनते हैं। हेल्पर और बार्बर को कुछ नहीं देना। | to translate |
| `plans.onlyOwnerNamed` | Only the owner ({name}) pays and chooses the plan. Helpers and barbers pay nothing. | ఓనర్ ({name}) మాత్రమే కడతారు, ప్లాన్ ఎంచుకుంటారు. హెల్పర్లు, బార్బర్లు ఏమీ కట్టాల్సిన అవసరం లేదు. | पेमेंट और प्लान सिर्फ़ मालिक ({name}) चुनते हैं। हेल्पर और बार्बर को कुछ नहीं देना। | to translate |
| `plans.trialPlan` | Your trial plan | మీ ట్రయల్ ప్లాన్ | आपके ट्रायल का प्लान | to translate |
| `customers.availableOn` | Available on {plan} | {plan} లో ఉంది | {plan} में मिलता है | on Kavya's branch |

65 new keys.
