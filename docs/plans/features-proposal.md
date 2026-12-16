# What each new plan feature IS: the simplest version a barber pays for

Fatima (data analyst), 16 Dec 2026. For Riya (product designer), who draws the screens from this next.

**Read from:** backend `main` `c52178a`, partner `main` `ce9edb8`, partner `feat/salon-dashboard` `9fe2342`
(`docs/dashboard/spec.md`), backend `feat/salon-plans` `3c9682d` (PR #109: `PlanRules`, `SalonPlanStore`, V120).
**Not read:** the customer app, the admin website. Anything about their screens below is a proposal, not a fact.

Each claim about today's app gives its source in brackets. **[A]** marks an assumption or my own judgment. I had no
production numbers, so the ranking is judgment, not measurement.

## 0. Premanshu's plans (16 Dec), as given

- **Start ₹499:** digital business profile, customer database, online appointments, basic visit history.
- **Grow ₹999:** all of Start, plus smart reminders, staff scheduling and customer analytics.
- **Pro ₹1,999:** all of Grow, plus advanced insights, loyalty management and priority support.
- Nothing is "Coming soon". Every listed feature is fully built at launch.

**Live today. Stays in every plan, untouched by anything below:**
- the 1-hour booking reminder, only for bookings made more than 75 minutes ahead (`SalonNotices.REMINDER_BEFORE`, `REMINDER_ONLY_IF_BOOKED_AHEAD`);
- come-back reminders per service, at 10:00 India time, `return_after_days` after the visit (`VisitFollowUpJob`, V34);
- "tell me if an earlier slot opens" (`EarlierSlotAlerts`, V33);
- barbers' weekly hours, breaks and leave (`staff_hours`, BLOCK rows `BREAK`/`LEAVE`, `SalonDayService.MAX_LEAVE` 30 days);
- offers, walk-ins, ratings, Help, and the morning and evening day summaries (`SalonDaySummaryJob`, V100).

**Already designed elsewhere:** customer analytics (Grow) and the income graphs (Pro) are the owner Dashboard
(backend #108, partner #81/#108, not merged; `docs/dashboard/spec.md` §1). This file adds no graph to it, apart
from the two small cards in 1.1 and 4.1.

**Facts from the code that matter for every feature:**
- The 30-day free trial gives **Grow** (`PlanRules.inTrial`, `inEffect`). Every Grow feature, WhatsApp included, runs for trial salons, and Clozest pays for those messages.
- An unpaid salon falls to Start, and its data is kept (`PlanRules` javadoc). Each feature below says what stops and what stays.
- The plan is never shown to customers (`PlanRules` javadoc). A customer never sees "this salon is on Pro". They only see the feature or its absence.
- Nothing sends WhatsApp to customers today. WhatsApp is wired only for support tickets, from Clozest's support number, and is off until `WHATSAPP_ENABLED=true` (V106, README "Support tickets on WhatsApp").
- `notification_jobs.user_id` is NOT NULL, with channels `PUSH` and `SMS` only (V4). A walk-in has no account, so a WhatsApp to a walk-in needs its own send queue. `ticket_whatsapp` (V106) is the pattern to copy.
- The walk-in tick exists (`walk_in_contacts.whatsapp_ok`, `_at`, `_by`, V118). Only the latest row for a salon and number counts (`CustomerStore.whatsAppYes`), and a yes can't be taken back in the app yet (README §Customers). Its words: "Customer is OK with WhatsApp reminders from Clozest for this salon" / "Ask them first. Tick only if they say yes. Reminders start later." (`day.json` `walkInWhatsappOk`, `walkInWhatsappHint`).
- Who one customer is: an online account; a walk-in's typed number; or else the typed name, so two Rajus look like one (`CustomerStore` javadoc).
- Clozest is for adults only. The consent asks "18 or older" (README §Privacy). Walk-ins never pass through that check.

### WhatsApp cost per message (India, sources disagree, check on 17 Dec)

| Category (Meta) | Per delivered message, before 18% GST | Used by |
|---|---|---|
| Marketing | ₹0.86 (MyOperator, 2026) to ₹1.09 (AiSensy, Jan 2026) | birthday wish, come-back nudge |
| Utility | ₹0.115 (MyOperator) to ₹0.145 (AiSensy) | the reminder of a walk-in's kept time |

- Meta's template guidelines put birthday and holiday greetings under **marketing**. A template with mixed content (a reminder plus an offer) is marketing too (developers.facebook.com, template guidelines).
- "Time for your next haircut?" persuades, so I treat it as marketing **[A: Meta decides when the template is submitted]**.
- Meta's own pricing page says eligible Indian accounts must move to INR billing by 31 Dec 2026. Read the exact INR rate in the 360dialog or Meta dashboard during the 17 Dec setup and replace this range. 360dialog's own monthly fee comes on top (not checked).

**What a Grow salon might cost per month [A, all numbers made up to size it]:**
- The salon: 400 visits a month, half of them walk-ins; 40% of walk-ins give a number and tick yes, so about 80 walk-in customers.
- About 80 come-back nudges and about 5 WhatsApp birthday wishes a month: 85 × ₹0.86–1.09 × 1.18 ≈ **₹85–110 a month**, about 10% of ₹999.
- App notifications cost nothing per message.

---

## 1. Smart reminders (Grow)

Three parts. Each one adds to today's reminders; none replaces them.

### 1.1 Birthday wishes (Premanshu asked for this)

**What the owner sees:** "Birthdays this week: Ravi (Thu), Salma (Sat)." Clozest wishes them on the day, with your
birthday offer if you set one.

**How it works:**

1. **Asking for it:**
   - Day and month only, never the year, and always optional.
   - **App customer:** one optional field in the customer app's profile, "Birthday (day and month)", with one line under it: "Salons you visit can wish you on the day. Remove it any time." **[A: the customer app wasn't read]**
   - **Walk-in:** in the walk-in form, under the number, once the customer says yes: "Birthday (optional)", as two pickers (day, month). The barber also notes it later on the customer's page.
2. **On the day, at 10:00 India time** (inside the 9:00–21:00 window that `VisitFollowUpJob` already uses):
   - **App user:** an app notification: "Happy birthday from {salon}!", plus "{n}% off your visit this week" if the salon set a birthday offer.
   - **Walk-in who agreed:** the same on WhatsApp, ending "Reply STOP to stop messages."
3. **Which salons wish an app user:** each Grow or Pro salon where they completed a visit in the last 12 months **[A]**. One message per salon.
4. **29 February:** sent on 28 February in other years.
5. **The birthday offer (optional):**
   - The owner sets one percentage (5–50, the same range as offers, `salon_offers.percent_off`). It holds for the birthday and the 6 days after.
   - **App user:** the booking screen prices it, saved in `appointment_services.price_paise` as offer prices are, so the Dashboard's income stays right.
   - **Walk-in:** when the number is typed, the walk-in form shows "Birthday offer: {n}% off" and prices it.
   - If an offer is running too, the better of the two applies, never both **[A]**.
6. **Where the owner sees it:**
   - a Dashboard card under Due, "Birthdays this week" (owner only, like the Dashboard);
   - one line in the evening summary: "Tomorrow: 2 birthdays".

**Data it uses:**
- `walk_in_contacts` (phone, `whatsapp_ok`);
- `CustomerStore` (who a customer is);
- `appointments` (status `COMPLETED`, `customer_id`, `shop_id`, `starts_at`);
- `users` (the account's language for the text);
- `whatsapp_opt_outs` (STOP, V106);
- the salon's plan (`SalonPlanStore.planOf`).

**Missing today:**
- `user_birthdays (user_id PK, day, month, updated_at)`, one per account.
- `walk_in_birthdays (shop_id, phone, day, month, recorded_by, recorded_at)`, one per salon and number. Only that salon knows it.
- `birthday_sent (shop_id, customer key, year)`, so nothing is sent twice.
- `salon_birthday_offer (shop_id, percent_off)`.
- A WhatsApp send queue to a phone without an account, like `ticket_whatsapp`.
- One approved Meta template per language.
- STOP from a salon message going into `whatsapp_opt_outs`.

**Build size: M.** Backend job, two tables, the queue and the templates. Partner: walk-in field, customer page,
Dashboard card, offer setting. Customer app: the profile field.

**Risks:**
- **DPDP purpose:** the birthday is used for birthday wishes and the birthday offer, nothing else. It is never in analytics, a log or a URL, as with numbers today (README §Customers).
- **DPDP consent:** an app customer who types it, under the line that says what it's for, has agreed.
- **The walk-in tick is too narrow.** "OK with WhatsApp reminders" doesn't cover a birthday wish with an offer: that's marketing, a different purpose. The simplest fix is to reword the one existing tick to "Customer is OK with WhatsApp reminders and birthday wishes from Clozest for this salon". Ticks given under the old words keep covering reminders only, so they get no birthday WhatsApp. The ticks already store their time (`whatsapp_ok_at`), which shows under which words each was given.
- **Deletion:**
  - the customer removes it in the app;
  - the owner or a helper removes a walk-in's on their page (one "Remove birthday" button);
  - a WhatsApp STOP stops all WhatsApp to that number;
  - account deletion and salon closing take it, with the locked copy, as for numbers today (`SalonShopChanges.retiring`, README §Privacy "locked copy").
- **Policy wording:** the customer and partner privacy policies need a line about birthdays and about WhatsApp from salons. Policy wording is Premanshu's (lessons §8). **Decision D4.**
- **Minors:** asking no year means we never learn an age. An app user has confirmed 18+; a walk-in hasn't. Barbers should not take a birthday for a child **[A: one line in the hint]**.
- **Cost:** marketing rate per WhatsApp wish. Push costs nothing.
- **Fraud:** the birthday offer can be abused by changing the birthday. Allow a change at most once a year per account and number **[A]**.

**What the customer sees:**
- **App user:** the optional field with its one line, then one notification on the day. The booking screen shows the birthday price that week.
- **Walk-in:** one WhatsApp on the day: "Happy birthday, {name}! From {salon} on Clozest. {n}% off your visit until {day}. Reply STOP to stop messages."

### 1.2 WhatsApp reminders for walk-ins

Two messages, both only for a walk-in whose latest tick for this salon is yes (`CustomerStore.whatsAppYes`):

1. **The kept time.** Today the counter can "Keep {time} with {name}" for a walk-in to come back (`day.json`
   `walkInKeepWith`, `walkInKeepExplain`).
   - **Owner sees:** nothing new. The customer gets the same 1-hour reminder as a booking, on WhatsApp.
   - Same rule as bookings: only if kept more than 75 minutes ahead (`SalonNotices`).
   - Utility category, about ₹0.12–0.15.
   - Cancelled with the walk-in if the salon cancels it.
2. **The come-back nudge.** Today only online bookings get come-back reminders (`visit_follow_ups`, "one row per
   completed online booking", V34).
   - Walk-ins with a yes get "Time for your next {service} at {salon}? Reply STOP to stop messages."
   - The same timing and checks as the app's version (`VisitFollowUpJob`): 10:00 India time, not if they have something kept or came back since, not if the salon has paused or dropped the service.
   - Marketing rate.

**Data it uses:**
- `walk_in_contacts`;
- `appointments` (kind `WALK_IN`, `COMPLETED`, `starts_at`, `ends_at`);
- `appointment_services` with `salon_services.return_after_days`;
- `whatsapp_opt_outs`.

**Missing today:**
- `visit_follow_ups` keyed by `customer_id` (NOT NULL), so walk-ins need their own rows, keyed by `(shop_id, phone)`;
- the WhatsApp send queue to a phone (shared with 1.1);
- the templates;
- an in-app way to take a walk-in's yes back (README: "a yes can't be taken back from the app yet"): one "Stop WhatsApp messages" button on the customer's page.

**Build size: M.** Most of it is the queue shared with 1.1. Build them together.

**Risks:**
- **Cost:** the nudge is marketing rate, the main cost driver. **Decision D1.**
- **Delivery:** Meta may not deliver some marketing messages to a user who already gets many **[A: Meta's per-user marketing limits; confirm with 360dialog]**. The owner must never be told "sent" when it wasn't. Show "sent", "delivered" or "not delivered", as `ticket_whatsapp` already tracks.
- **Number:** sending salon marketing from the support number puts that number at risk. If customers block or report it, its quality rating and sending limits drop, and support replies suffer. **Decision D2.**
- **DPDP:** the purpose is in the tick's own words. Withdrawal is STOP, or the salon's button. The privacy policy names Meta and 360dialog for support only (`privacy.json` `shareWhatsApp`), so it needs a line for salon reminders (D4).

**What the customer sees:** a WhatsApp from "Clozest" naming the salon, ending "Reply STOP to stop messages".
Replying STOP stops every WhatsApp from Clozest to that number, salon messages and support alike
(`whatsapp_opt_outs` is per number).

### 1.3 Come-back nudges timed from each customer's own visit gap

**What the owner sees:** nothing to set up. "Reminders go when each customer usually comes back."

**Rule (Grow and Pro):**
- A customer with 3 or more completed visits at this salon gets the come-back reminder after their own usual gap: the median of their last up-to-5 gaps, kept between 7 and 180 days **[A: the bounds match `return_after_days` 0–180]**.
- Everyone else gets the service's interval, as today.
- On Start, the per-service rule is unchanged (it stays in every plan).
- Push for app users, WhatsApp for walk-ins with a yes.
- The Dashboard's Due card and the AWAY chip use "the reminder's own rule" (`docs/dashboard/spec.md` §3; `CustomerFilter` AWAY). Change them in the same PR, or the card and the reminder disagree.

**Data it uses:** `appointments` (`COMPLETED`, `starts_at`, by `customer_id`, or by walk-in phone through
`walk_in_contacts`), `visit_follow_ups.remind_at`. No new table: `remind_at` is worked out when the visit completes,
where it is set today.

**Missing today:** nothing in the data. The rule lives in `VisitFollowUpStore`, in `CustomerFilter`, and in the
Dashboard's due query.

**Build size: S** (one rule in three places, plus tests).

**Risks:**
- Low.
- A customer who came every week for a month and then stops gets a 7-day nudge. Bounded by the 7-day floor.

**What the customer sees:** the same "Time for your next haircut?" message, on a better day for them.

---

## 2. Staff scheduling (Grow)

Today every plan has each barber's weekly hours, breaks (own breaks: today or tomorrow, up to 4 hours) and leave
(whole days, up to 30) (`day.json` `ownBreaksNote`, `leaveTooLong`; `SalonDayService.MAX_LEAVE`). A booking can be
given to another barber (`day.json` `giveToAnother`). I found no screen with every barber's week side by side
(searched the partner strings; **[A]** that none exists).

### 2.1 Weekly roster (S/M)

**What the owner sees:** one screen, this week, a row per barber: each day's hours, "Off", "Leave" or "Closed", and a
dot for a break. ‹ › for next and previous weeks. Tap a day to open that barber on Today.

**Data it uses:**
- `staff_hours` (weekday, `start_min`, `end_min`);
- `salon_hours`;
- `salon_closed_days`;
- `appointments` BLOCK rows (`block_type` `LEAVE`, `BREAK`, `CLOSED`, with `starts_at`, `ends_at`);
- `salon_staff.active`.

**Missing today:** nothing. One backend read for a week.

**Risks:**
- None for privacy.
- Past weeks show today's weekly hours: `staff_hours` keeps no history, only the `_aud` table. Show past weeks' leave and breaks, but write "hours as set now", as the Dashboard does for past weeks (`spec.md` §3 "Past weeks").

**What the customer sees:** nothing.

### 2.2 Busy-hour staffing hint (S)

**What the owner sees:** one line on the roster: "Saturday 5–7 PM is your busiest time. 1 of your 3 barbers works
then."

**Data it uses:**
- the Dashboard's busy-hours strip (`BusyHours`, backend #108; its `ready` rule: approved 4 weeks before and 100 visits);
- `staff_hours` and LEAVE blocks for that hour.

**Missing today:** nothing beyond #108 merged.

**Risks:**
- Only shown once busy hours are ready, so a new salon never gets a made-up hint.
- One hint at a time, never a list.

**What the customer sees:** nothing.

### 2.3 Leave requests from barbers (M)

**What the owner sees:** "Raju asks for leave 24–26 Dec. Approve / Say no." Approving makes the same LEAVE block as
today. If bookings are in the way, the owner gets today's rule: "Give these to another barber or cancel them on the
day board, then save again." (`day.json` `moveThenSave`).

**Data it uses:** `salon_staff.user_id` (a barber with a sign-in), LEAVE blocks, `notification_jobs` (push to the
owner).

**Missing today:** `staff_leave_requests (id, shop_id, staff_id, from_day, to_day, status, asked_at, decided_by,
decided_at)`.

**Risks:**
- Only barbers with their own sign-in can ask. Others ask the owner in person, as now.

**What the customer sees:** nothing. Bookings in the way are handled as today.

### 2.4 Swaps and one-day hour changes (L): recommend not in the launch

A swap ("Raju works Tuesday instead of Suresh") needs a one-day change to a barber's hours, and the data has none:
- `staff_hours` is weekly only;
- the only dated changes are BLOCK rows, which can take time away but never add it.

Adding it touches the availability that every booking reads. Today's way already covers the common case: put
Suresh on leave and give his bookings to Raju (`giveToAnother`). **Decision D5.**

---

## 3. Customer analytics (Grow)

This is the Dashboard's Grow part, as designed (`docs/dashboard/spec.md` §1, §4.4–4.6). Nothing is added here,
except the "Birthdays this week" card (1.1).

---

## 4. Advanced insights (Pro)

The Dashboard's Pro part is designed and built on #108/#81:
- income per month (6 months);
- this month against the same day last month;
- best services;
- each barber's visits and income, with the month bar (`spec.md` §1, §4.7–4.8).

I propose two small additions so "advanced" means "tells me what to do". The barber filter and "compare with last
period" (`spec.md` §7 items 2–3) stay out: they add controls and little action **[A]**.

### 4.1 Did my offer work? (S/M)

**What the owner sees:** on each ended offer: "20% off, Tue–Thu 2–5 PM: 34 visits in its hours. Usually 18."

**Data it uses:**
- `salon_offers` (`starts_on`, `ends_on`, `from_min`, `to_min`, `percent_off`, `notified`);
- `appointments` `COMPLETED` in those hours;
- the same weekdays and hours in the 4 weeks before the offer started;
- `appointment_services.price_paise` for "₹ recorded".

**Missing today:** nothing in the data. One read, cached like the Dashboard.

**Risks:**
- "Usually" needs 4 weeks before the offer. Without them, show only the count, never a made-up comparison.

**What the customer sees:** nothing.

### 4.2 Monday morning week summary (S)

**What the owner sees:** one notification on Monday at 8:00: "Last week: 142 visits (12 more than the week before),
₹48,300 recorded, 9 new customers."

**Data it uses:**
- the Dashboard's sections;
- the same once-a-day, never-twice pattern as `SalonDaySummaryJob` (`salon_summary_sent`), as a new kind `WEEKLY`;
- switched off with the other summaries (`salon_summary_settings`).

**Missing today:**
- `salon_summary_sent.kind` allows only `MORNING` and `EVENING` (V100), so the check needs widening;
- one switch.

**Risks:**
- Income stays "recorded", not cash (`dash.incomeWhat`).
- Owner only. Barbers never get income.

**What the customer sees:** nothing.

---

## 5. Loyalty management (Pro): visit stamps

**What the owner sees:** "Every 6th visit 50% off." One setting with two numbers. Then a list, "Rewards given": who,
which day, which barber, how much off.

**The rule:**
1. The owner picks **N** (4–10 visits) and the reward (% off the visit, 10–100; 100 = free) **[A: the ranges]**. Default proposal: every 6th visit, 50% off (**Decision D3**).
2. **A stamp** is a completed visit with at least one priced service (more than ₹0). At most one stamp per customer per India day.
3. **Who earns stamps:**
   - an app customer, by account;
   - a walk-in, **only by phone number**, never by typed name, because two Rajus would share a card (`CustomerStore`).
4. Stamps count from completed visits since their last reward. No stamp table: worked out from `appointments`, so nothing can be edited by hand.
5. Stamps older than 12 months after the customer's last visit lapse **[A]**.
6. **The reward:**
   - **App customer:** the Nth booking is priced at the reward in the booking screen and saved in `appointment_services.price_paise`, as offers are, so the Dashboard's income stays right.
   - **Walk-in:** when the number is typed, the form says "6th visit: 50% off" and prices it.
   - An offer and a reward never stack: the better one applies **[A]**.
7. **Leaving Pro:** no new stamps are shown. A reward already earned is honoured for 30 days **[A, Decision D3]**.

**Data it uses:**
- `appointments` (`COMPLETED`, `customer_id`, `kind`, `starts_at`, `staff_id`, `started_with_code`);
- `walk_in_contacts.phone`;
- `appointment_services.price_paise`;
- the salon's plan.

**Missing today:**
- `salon_loyalty (shop_id PK, every_n, percent_off, active, updated_at)`;
- `loyalty_rewards (appointment_id PK, shop_id, customer key, discount_paise, staff_id, given_at)`, the reward's own record;
- the pricing hook in booking and walk-in (next to the offer price).

**Build size: L** (backend rule and pricing, partner settings, walk-in form and list, customer app card and booking
price).

**Risks:**

| Who | How they could cheat | The limit |
|---|---|---|
| Barber | Adds fake walk-ins with a friend's number to earn a free visit | Stamps need a phone and a priced, completed visit; one a day. Every reward is in the owner's "Rewards given" list with the barber's name. Fake visits also show in the owner's Visits and income |
| Customer | Two accounts | A reward needs N real completed visits on one account, so splitting earns less |
| Customer | Changes phone for walk-ins | Starts from zero |
| Salon | Promises a reward, then turns loyalty off | Earned rewards are honoured for 30 days, and the customer app says so |

- **Privacy:** stamps are worked out from visits the salon already sees. Nothing new is collected.

**What the customer sees:**
- **App user:** on the salon's page in the customer app, "Your visits here: ●●●○○○. 6th visit 50% off". At the Nth booking, the lower price **[A: customer app not read]**.
- **Walk-in:** the barber tells them at the counter, and the come-back WhatsApp (1.2) may add "Your next visit is 50% off". That makes it marketing, already the nudge's category.

---

## 6. Priority support (Pro)

**Today:**
- Every ticket is given to the support person with the fewest open tickets (`TicketAssigner`).
- It gets a 24-hour acknowledgement and a 15-day "Due by" (`TicketService` `DUE_DAYS`, V114–V115).
- Phone calls run 10 AM–7 PM, WhatsApp anytime (`help.json` `callHours`).
- Tickets don't store a shop or a plan (V46: `requester_id` only).

**What the owner sees:** in Help, "Pro: we reply first, within 4 hours in call hours" and a "Call me back" button.

**What support does differently (backend and admin):**
1. When a Pro salon's owner, helper or barber sends a PARTNER ticket, the ticket is tagged Pro at creation. The tag records the plan at that moment, so a later downgrade doesn't rewrite history.
2. The admin queue shows a **Pro** tag and lists Pro tickets first in every view. Pro tickets also get a short "Reply by" (4 hours in call hours) next to the legal 15-day "Due by", which is unchanged for everyone.
3. **"Call me back":** a ticket with the callback flag and the account's phone, shown at the top as "Call back". Calls happen in call hours. Asking after 7 PM gets "We'll call after 10 AM".
4. Assignment is unchanged (fewest open tickets).

**Data it uses:**
- `tickets` (`source`, `requester_id`, `created_at`, `reopened_at`);
- the shop through the requester's membership;
- `SalonPlanStore.planOf`.

**Missing today:**
- `tickets.pro` (boolean);
- `tickets.callback_requested_at`;
- an index for the Pro-first lists;
- the admin website's tag and sort **[A: admin repo not read]**.

**Build size: M** (backend S, admin S, partner S).

**Risks:**
- **The promise must be kept.** "Within 4 hours" is a promise to paying salons. Write it only once the support team can meet it.
- **DPDP:** grievance timelines stay the same for every plan. Priority is about speed, never about who gets an answer.
- **Phone:** "Call me back" uses the account's own number, which support already sees on the profile. No new data.

**What the customer sees:** nothing (this is the salon's support).

---

## 7. Ranking: value against effort

Value is my judgment of what a busy neighbourhood barber notices and would pay for **[A]**. Effort is the build size.

| # | Feature | Plan | Value | Size | Why this place |
|---|---|---|---|---|---|
| 1 | Own-gap come-back timing (1.3) | Grow | Medium | S | Almost free, and makes every reminder better |
| 2 | Weekly roster (2.1) + busy-hour hint (2.2) | Grow | Medium | S/M | No new data; the owner sees the week in one look |
| 3 | WhatsApp for walk-ins: kept time + come-back (1.2) | Grow | **High** | M | Walk-ins are most of a neighbourhood salon's customers **[A]**, and today they get nothing |
| 4 | Birthday wishes (1.1) | Grow | High | M (cheap after 3: same queue) | Asked for by Premanshu; warm and visible |
| 5 | Monday week summary (4.2) | Pro | Medium | S | Reuses the day-summary job |
| 6 | Did my offer work? (4.1) | Pro | Medium | S/M | Turns the Dashboard into a decision |
| 7 | Priority support (6) | Pro | Medium | M | Cheap to build; the cost is people, not code |
| 8 | Leave requests (2.3) | Grow | Low–medium | M | Only for salons whose barbers sign in |
| 9 | Loyalty stamps (5) | Pro | High | L | Strong reason to pay for Pro, but the largest build (pricing in two apps) |
| — | Swaps / one-day hours (2.4) | — | Low | L | Not at launch (D5) |

Build order: 1.3 and 2.1/2.2 first (no outside dependency). Then the WhatsApp queue once 360dialog is set up
(17 Dec), carrying 1.2 and 1.1 together. Loyalty starts in parallel, since it's the longest.

---

## 8. Decisions for Premanshu (each with my recommendation)

| # | Decision | Recommendation |
|---|---|---|
| D1 | Who pays for WhatsApp messages (about ₹85–110 a month for a Grow salon **[A]**; trial salons are on Grow) | **Clozest pays, included in the plan, with a monthly cap per salon** (e.g. 150 on Grow, 300 on Pro **[A]**). After the cap: "This month's WhatsApp messages are used up. App reminders still go." No per-message bill to the salon: simple, and honest |
| D2 | Which number sends salon messages | **A second WhatsApp number for salon messages**, keeping the support number's quality rating safe. One more 360dialog number (cost to check on 17 Dec) |
| D3 | Loyalty reward rule | **Every 6th visit 50% off**, owner can change N (4–10) and % (10–100). No stacking with offers. Earned rewards honoured 30 days after leaving Pro. Stamps lapse 12 months after the last visit |
| D4 | Privacy policy lines (birthdays; WhatsApp from salons via Meta/360dialog) and the walk-in tick's new words | His wording (lessons §8). Proposed tick: "Customer is OK with WhatsApp reminders and birthday wishes from Clozest for this salon". Old ticks keep covering reminders only |
| D5 | Swaps / one-day hour changes at launch | **Not at launch.** Staff scheduling = weekly roster + busy-hour hint + leave requests. Today's "leave + give to another barber" covers a swap |
| D6 | What "advanced insights" holds | The Pro Dashboard graphs (built) **plus** "Did my offer work?" and the Monday summary. No barber filter or period compare |
| D7 | Priority support promise | "We reply first, within 4 hours in call hours", plus Call me back, **only if the support team can staff it**; otherwise "We reply to Pro salons first" without a number |
| D8 | Which salons may wish an app customer on their birthday | Each Grow/Pro salon where they completed a visit in the last 12 months, one push each |

## 9. Data or assumption, in one place

**Data (read in the code at the commits above):**
- today's reminders and their conditions;
- the walk-in tick and its words, and that only the latest tick counts;
- that nothing sends WhatsApp to customers yet;
- that `notification_jobs` needs an account;
- that come-back rows exist only for online bookings;
- trial = Grow, unpaid = Start with data kept;
- staff hours weekly only, leave up to 30 days, own breaks today or tomorrow up to 4 hours;
- the ticket fields and the 15-day due;
- the Dashboard's sections and rules;
- 18+ for app users;
- offers' 5–50% range.

**From the web (16 Dec 2026, to recheck on 17 Dec):**
- WhatsApp India rates: MyOperator's 2026 article (marketing ₹0.8631, utility ₹0.115) and AiSensy's Jan 2026 article (marketing ₹1.09, utility ₹0.145);
- 18% GST;
- Meta's guidelines: greetings are marketing, mixed content is marketing;
- Meta's pricing page: INR billing for eligible Indian accounts by 31 Dec 2026.

**Assumptions [A]:**
- the cost example's salon size and consent rates;
- that walk-ins are most of a neighbourhood salon's customers;
- every range and default I proposed (N, %, caps, 7–180 days, 12 months, 30 days, 4 hours);
- the customer app and admin website screens (not read);
- Meta's category for the come-back nudge;
- Meta's per-user marketing limits;
- the value column of the ranking.
