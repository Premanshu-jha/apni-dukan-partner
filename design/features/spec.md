# Grow and Pro features: design spec (partner app)

Riya (product designer), 17 Dec 2026. Branch `design/plan-features`, which has **partner main `2ca86ba`** merged in
(checked with `git ls-remote` at 10:58 and again before handing over; `src/` on this branch is byte-identical to main,
and `build.mjs` stops if it isn't). Plan screens for consistency: `design/plans` at `67cffe5`.
Inputs on this branch: `docs/plans/features-proposal.md` (Fatima, data analyst) and `docs/plans/legal-check.md`
(Pooja, legal: must-dos M1–M9 followed below, §6).

**Not read:** the backend, the customer app, the admin website. Everything this design needs from them is in §7 as a
need, not as a fact.

Files in this folder:
- `all.html`: 54 screens in English, Telugu and Hindi. Buttons switch 360 / 390 / 412 px and 360 px at 130% text.
- `screenshots/<360|390|412|360-130>/<lang>-<id>.png`: 162 per width, 648 in all.
- `build.mjs`: builds both. Every app word is looked up from main's `src/i18n/<lang>/*.json`, the plans round's
  `design/plans/strings` (67cffe5) or this round's `strings/<lang>.json`. An unknown key, a new key that clashes, a key
  missing in a language, an unfilled `{placeholder}`, a new key that is neither drawn nor listed, anything sticking out
  of a phone frame, or a week that doesn't start on Monday stops the build. Classes are the app's own
  (`src/components/ui.tsx` and the screens named in each note), compiled with main's `src/index.css`.
  Rebuild: `FEATURES_TOOLS=<folder with tailwindcss@4, @tailwindcss/cli@4, playwright-core, @fontsource/poppins,
  @fontsource/noto-sans-telugu, @fontsource/noto-sans-devanagari> node design/features/build.mjs`
- `strings/en.json`, `te.json`, `hi.json`: the new words (§9).

Example salon (made up): today is **Thursday 17 Dec 2026**, India time; barbers Raju, Suresh, Imran.

## 1. Premanshu's decisions, drawn as given

- **Grow** = smart reminders, staff scheduling, customer analytics, with **birthday wishes** (day and month, optional).
- **WhatsApp to ticked walk-ins, paid by Clozest**, with a **monthly cap per salon shown in the plan details**. After
  the cap, only free app notifications. Every WhatsApp ends with **"Reply STOP"**. **One** WhatsApp number,
  **+91 63016 47629** (the same number as Help's today: `BUSINESS.phone`, `src/lib/business.ts:33`). **No shift swaps.**
- **Pro** = advanced insights, loyalty (**every 6th visit 50% off** by default, the owner can change it), priority
  support (**"We reply to Pro salons first"** and a call-back button, **no hour promise**).
- Every listed feature is built: no "Coming soon". **No feature switches**: a feature is simply on once released, so
  nothing here has a "feature off" state (17 Dec, 10:47).
- Today's reminders, staff hours, offers, walk-ins, ratings and Help stay in every plan.
- Locked features: **one plain card at the end, owner only, never pop-ups.**
- Keep it simple: no extra settings, screens or steps unless truly needed.

## 2. What each feature is, as drawn

The plan decides what shows. A lower plan simply doesn't show a higher plan's rows, lines or buttons; the only place
that names them is the locked card at the end of the Salon tab (owner only, H01/H02) and of Subscription (plans round).

### Grow: smart reminders (W01–W07, W12, C01–C07, V01, S01–S03)
1. **The walk-in tick** (W01). Today's tick (`day.walkInWhatsappOk`, "Reminders start later") is replaced by
   `day.walkInWaOk` / `day.walkInWaHint` (Pooja's W1/W2 with "and offers" dropped, since no offer messages go to
   walk-ins at launch). Final English tick: **"Customer is 18 or older and OK with WhatsApp messages from Clozest for
   this salon: visit reminders and birthday wishes. Reply STOP to stop."** Plus one line naming the sending number. Shown only with a typed number, as today; a changed number unticks it, as today
   (`WalkIn.tsx`). On Start it isn't shown (F3).
2. **A number that already said yes** (W12, W14): only for a yes under the current words **at this salon**. No tick
   again; with no birthday saved, the pickers show under the line (W14). An old-words yes (W13) keeps covering
   reminders and shows the normal tick for the new messages. A yes at another salon shows the normal tick (W01): a yes
   is per salon. A number that replied STOP shows one plain line, no tick (W05).
   This changes
   today's rule that a later walk-in without a tick turns the yes into a no (`CustomerStore.java:344-347`, legal
   claim 19): with the new words a forgotten tick would silently withdraw consent, and a pre-ticked box is not allowed
   (E-Commerce Rules r. 4(9)). A yes now ends only when the customer replies STOP.
3. **Birthday** (W02, W03, W14, C02, C03): opens only after the tick (W3), so no birthday is kept without the yes.
   Month first, then the day (only that month's days), never the year. "Wished on" shows only once a wish was sent after
   the yes. A family sharing one phone: the yes and the birthday belong to the number, one birthday per number per
   salon (the person who comes with it). Wished at 10:00 India time on the day; 29 February is wished on 28 February in other
   years. Also addable later on the customer's page. No birthday discount (founder didn't list one; F-list note).
4. **What goes on WhatsApp** to a walk-in with a yes (templates in §9.2): the 1-hour reminder of a kept time (only if
   kept more than 75 minutes ahead, as bookings: `SalonNotices`), the come-back reminder (today's per-service days,
   or the customer's own gap, point 6), and the birthday wish. W07 tells the counter when a kept-time reminder will go.
   No offers and no loyalty line go to walk-ins on WhatsApp at launch.
   **One number for every salon:** STOP and START are per number, so a STOP stops WhatsApp from every salon to that
   number, and START brings back every salon's yes that was there before.
5. **The cap** (S01–S03, W04): one line in every plan's details (plan cards, What's in) and this month's count on
   Subscription. Used up: said in the plan details and under the tick at the counter (so nobody promises a reminder that
   won't come), never as a pop-up. Counting resets at 00:00 India time on the 1st.
6. **Own-gap timing** (V01): a customer with 3+ visits gets the come-back reminder after their own usual gap (median of
   the last up to 5 gaps, 7–180 days), else the service's days. A service set to 0 sends no reminder to anyone, own gap
   included. Two lines under today's hint on Services. Nothing to set.
7. **Customer page** (C01–C03, C05–C07): rows WhatsApp and Birthday; buttons Add/Remove birthday. **No salon-side stop
   button** (keep it simple): the customer stops by replying STOP, and starts again with START. A STOP deletes that
   number's birthday. Online customers' birthdays (typed in the customer app) show with one line; they are wished in
   the app, never on WhatsApp.

### Grow: staff scheduling (H01, R01–R06, L01–L04)
- **Barbers' week** (new screen, Salon tab row under Barbers; owner and helpers): a card per day, a line per barber
  (hours, Off, Leave, breaks; the salon's weekly closed day and holidays say Closed). ‹ › move a week (the range is a
  polite live region); a day card opens that day on Today. One busy-hour line once the Dashboard's busy hours are ready
  and fewer than all barbers work at the busiest time (plural by how many work). Past weeks show only Off, Leave and
  breaks (weekly hours keep no history).
- **Leave requests**: a barber with his own sign-in asks with its own button beside Add break on Today (L01, L04),
  on its own screen (L02, L03): two dates, no reason
  field (legal D6), one request at a time, take back any time. The owner (anyone with today's leave right) answers at the
  top of Barbers' week (R02): Approve makes the same leave as today, with today's rule if bookings are in the way (R03).
- **No swaps**, no one-day hour changes (founder).

### Grow: customer analytics
The Dashboard's Grow part on main (`src/features/dashboard/Dashboard.tsx`): unchanged. Nothing added.

### Pro: advanced insights (O01, O02, N01, N02)
- The Dashboard's Pro part on main (income, best services, each barber): unchanged.
- **Did my offer work?**: one line on each ended offer: visits in its hours, and "usually" = the same days and hours
  in the same number of days just before it, only when the salon was on Clozest for all of them.
- **Monday summary**: a third line beside today's morning and evening summaries (`SummariesRow`), owner only, Monday
  8:00 AM India time, opens the Dashboard. It is a notification choice like the other two, not a feature switch.

### Pro: loyalty (H04, Y01–Y06, W08–W11, C08, C09)
- On from the first day of Pro, 6th visit 50% off, no switch. The terms say "a visit counts once it is done" and "if
  this reward ends at the salon" (not "if the salon leaves Pro": customers never see a salon's plan, `PlanRules`). The owner changes the two numbers (4–10 visits, 10–100%);
  helpers see it read-only. The customers' terms (Pooja's C3) are on the screen before any visit counts.
- A visit counts when done with a priced service, one a day, walk-ins only by number. Pricing at the counter as offers
  are (struck price, reward price, "loyalty reward"); never with an offer: the better price, and the reward is kept for
  the next visit (W10). Rewards given: who, how much, which day, which barber (the owner's check).
- Leaving Pro: no new visits count; earned rewards are given for 30 days (as the terms say). Shown on the customer's
  side; on the partner side the Loyalty row simply goes with the plan.

### Pro: priority support (P01–P04)
One card at the top of Help on a Pro salon: "We reply to Pro salons first." and Call me back (their sign-in number;
asked once; between 7 PM and 10 AM India time it says "We call you … after 10 AM"). No hour promise (M9). Start and Grow see Help as today.

## 3. Screens (all.html, same ids as the screenshots)

| Id | Screen | Id | Screen |
|---|---|---|---|
| W01 | Walk-in, not ticked | R01 | Barbers' week, this week |
| W02 | Walk-in, ticked: birthday | R02 | Leave request (owner) |
| W03 | Birthday 29 Feb | R03 | Approve, bookings in the way |
| W04 | WhatsApp used up | R04 | Next week, approved |
| W05 | Number replied STOP | R05 | Last week |
| W06 | Start: no tick | R06 | Request taken back |
| W12, W14 | Number already said yes (with / without birthday) | L01–L04 | Barber asks for leave (Today, own screen) |
| W13 | Yes under the old words | | |
| W07 | Today, kept time + WhatsApp line | H04 | Salon tab, Pro |
| C01–C03, C05–C07 | Customer page states | Y01–Y06 | Loyalty |
| V01 | Services, come-back hint | W08–W11 | Walk-in loyalty states |
| S01–S03 | Plan details with the cap | C08, C09 | Customer page loyalty |
| H01–H03 | Salon tab Grow / Start owner / Start helper | O01, O02, N01, N02 | Advanced insights |
| | | P01–P04 | Priority support |

## 4. Scenario table (what a user will obviously try; lesson 16)

| # | Screen | They try | What happens |
|---|---|---|---|
| 1 | Walk-in | Tick without a number | No tick until a number is typed (as today) |
| 2 | Walk-in | Change the number after ticking | Unticked, birthday cleared (the yes was for that number) |
| 3 | Walk-in | Tick, pick only the day | Saved without a birthday; both or nothing |
| 4 | Walk-in | Birthday 31 in a 30-day month | Month picker shows only valid days for the month picked; 29 Feb allowed (W03) |
| 5 | Walk-in | Customer is a child | Hint says never tick under 18; no tick = no birthday, no WhatsApp |
| 6 | Walk-in | Regular comes again | W12: no tick, the yes stays; nothing to redo (W14 if no birthday yet) |
| 6a | Walk-in | Number said yes under the old words | W13: line + normal tick, unticked; leaving it empty keeps the old yes (reminders only) |
| 6b | Walk-in | Number said yes at another salon only | W01: normal tick; a yes is per salon, and nothing about the other salon shows |
| 6c | Walk-in | Yes at two salons, then STOP | W05 at both salons: one number, so the STOP covers every salon |
| 6d | Walk-in | A family shares one phone | One yes and one birthday per number per salon |
| 7 | Walk-in | Number that replied STOP | W05: tick greyed, how START works |
| 8 | Walk-in | Cap used up on the 28th | W04 line; yes and birthday still saved; messages from the 1st |
| 9 | Walk-in | Kept time 40 min ahead, ticked | No WhatsApp reminder (75-minute rule), so W07's line isn't shown |
| 9a | Walk-in | Cap runs out between keeping the time and the reminder | The reminder doesn't go (W07's line was true when shown; §7) |
| 10 | Walk-in | Salon cancels a kept time | Its WhatsApp reminder is cancelled too |
| 11 | Walk-in | Offline when tapping Start | Today's error and retry (`walkInHeld`); the tick goes with the walk-in or not at all |
| 12 | Walk-in | Old app on a phone (Play Store lag) | Old words are sent with the tick's version (M2): reminders only (C06) |
| 13 | Customer page | Add birthday without a yes | Not offered; one line why (C06) |
| 14 | Customer page | Remove birthday by mistake | Gone at once; add again with the sheet |
| 15 | Customer page | Customer asks the barber to stop the messages | The barber tells them to reply STOP (W12 says so); START brings them back (F4) |
| 16 | Customer page | Two walk-ins named Raju, no number | Not counted for loyalty, no WhatsApp rows (C09) |
| 17 | Customer page | Online customer: see their number | Still hidden, as today (`noPhoneOnline`) |
| 18 | Birthday | Birthday on a closed day / holiday | Still wished: it is a wish, not a booking |
| 19 | Birthday | Midnight IST | Sent once at 10:00 on the day in India time; a birthday typed at 11:30 AM that day goes next year |
| 20 | Birthday | Customer visits several salons | Each Grow/Pro salon with their yes (walk-in) or a visit in 12 months (app) wishes once |
| 20a | Services | Come-back set to 0 days | No reminder for anyone, own gap included (V01 line) |
| 21 | Barbers' week | ‹ back many weeks | Back to 12 weeks (then the arrow is greyed); past weeks show only Off, Leave and breaks (R05) |
| 22 | Barbers' week | › forward | Up to 90 days ahead (as leave, `AHEAD_DAYS`) |
| 23 | Barbers' week | Tap a barber's line | Opens that day on Today (the whole card is one tap) |
| 24 | Barbers' week | A week crossing a month or the year | Range shows both dates ("28 Dec – 3 Jan") |
| 24a | Barbers' week | Open it Sunday 11:59 PM, look again Monday 12:01 AM IST | "This week" is the new week from Monday 00:00 India time |
| 25 | Barbers' week | No barbers yet | Today's empty state and Add barbers (`day.noBarbersTitle`) |
| 26 | Barbers' week | A barber switched off "Working here" | Not listed |
| 27 | Barbers' week | Two shifts, 130% text | The times wrap under the name (R01 Imran), nothing cut |
| 28 | Leave | Barber asks 31+ days | Today's `leaveTooLong` (L03) |
| 29 | Leave | Barber asks twice | One at a time (`askLeaveOne`) |
| 30 | Leave | Owner approves after the barber took it back | R06 line; nothing saved |
| 31 | Leave | Days already passed while waiting | The request lapses at the end of its last day (India time); the barber is told no |
| 31a | Leave | Request waiting when the salon drops to Start | The request is closed; the barber's waiting card goes and he gets "Your leave request was closed. Ask the owner." |
| 32 | Leave | Customers book in those days while waiting | Allowed (said in L02); on approve, today's in-the-way rule (R03) |
| 33 | Loyalty | Enter 3 or 12 | `badEvery` in the field (Y04); 5 or 120 %: `badPercent` |
| 34 | Loyalty | Change 6 → 8 with customers at 5 | Visits stay; the new rule counts (`changeNote`); an earned reward keeps its % |
| 35 | Loyalty | Two visits the same day | One counts |
| 36 | Loyalty | Reward visit cancelled or no-show | Nothing used; the reward stays |
| 37 | Loyalty | 100% reward | "That visit is free" only when 100% |
| 38 | Loyalty | Offer and reward the same day | The better price; reward kept (W10) |
| 39 | Loyalty | Salon leaves Pro | Earned rewards given 30 days; no new counting |
| 40 | Offers result | Offer from the salon's first weeks | Count only, never a made-up "usually" (O02) |
| 41 | Offers result | Offer ended early | Counted for the hours it ran |
| 42 | Monday summary | Salon closed all last week | Not sent (nothing to say) |
| 43 | Call me back | Tap twice | One request; the button is gone until support marks it called |
| 44 | Call me back | Tap at 6:59 PM / 7:01 PM / 2 AM | 10 AM–7 PM: "in call hours"; 7 PM–10 AM: "We call you … after 10 AM" (India time) |
| 45 | Call me back | Offline | NETWORK words, nothing asked (P04) |
| 46 | Plans | Trial salon | Has Grow and Grow's cap |
| 47 | Plans | Upgrade Grow → Pro on the 20th | Pro's cap from that day; this month's count stays |
| 47a | Plans | Pro → Grow when 200 of 300 are used | The change starts on the payment day (plans D4); from then Grow's 150 applies, so 200 ≥ 150: no more WhatsApp that month, app notifications go on; the plan details say used up |
| 48 | Plans | Downgrade to Start | Grow runs to the next payment (plans D4); then no WhatsApp, Barbers' week and the request button go; data kept; STOP still works |
| 49 | Every screen | 360 px at 130% text, te/hi | Checked: nothing sticks out (build check), screenshots `360-130` |
| 50 | Every screen | Helper / barber | Helpers: as owner minus the locked card and loyalty changes; barbers: no Salon tab (as today), Ask for leave |

## 5. Legal must-dos (Pooja M1–M9), how the design follows them

| | Must-do | In the design |
|---|---|---|
| M1 | Policies and agreement changed in the same release | Not drawn: wording is Premanshu's (F5). Strings W1/W2 are used as drafted |
| M2 | Store the version of the tick's words | Backend need §7; C06 shows an old-words yes |
| M3 | Tick confirms 18+ | W01 (the tick no longer names offers: none are sent to walk-ins at launch) |
| M4 | STOP for salon messages, check before every send, STOP deletes birthdays | C05, W05, W12; §7. Founder's simplicity rule: no salon-side button (Pooja is writing the policy that way) |
| M5 | Retention for walk-in numbers, ticks, birthdays | F5 (recommendation: 12 months after the last visit) |
| M6 | One number format before checking STOP | §7 |
| M7 | No SMS fallback for marketing | §7: WhatsApp or nothing |
| M8 | 360dialog and Meta processing terms | Outside the app; listed for the founder |
| M9 | No stated support time; "our 15-day promise" | P01 has no hour; nothing here says "legal" |

## 6. The Dashboard's locked graphs
Left as they are on main: the founder decided on 16 Dec that locked graphs show as previews. "One plain card at the
end" is his rule for features.

## 7. What the screens need from the backend (for the developers; not decided here)

- Walk-in tick: store the words' version sent by the app (M2); a yes stays until STOP (no untick-by-omission, W12);
  the walk-in form needs "this number's state" (yes with day, birthday, stopped) when the number is typed.
- WhatsApp send queue to a phone without an account (Fatima §1); templates per language (the app language of whoever
  ticked, stored with the tick); a per-salon monthly count and cap, reset at 00:00 IST on the 1st; check the opt-out
  list and the cap just before every send; STOP and START words on the one number (+91 63016 47629), numbers in one
  format (M6); STOP deletes that number's walk-in birthdays; no SMS fallback (M7). Support messages don't count.
  STOP and START are per number, for every salon. W07's line is shown when the reminder is due to go; if the cap runs
  out before it is sent, it doesn't go.
- Birthdays: `walk_in_birthdays`, `user_birthdays`, `birthday_sent`; wish at 10:00 IST; 29 Feb → 28 Feb.
- Own-gap rule in `VisitFollowUpStore`, `CustomerFilter` and the Dashboard's due query together.
- Week read: hours, breaks, leave, closed days for 7 days; busy-hour line from `BusyHours`.
- Leave requests table and three notifications (`LEAVE_REQUESTED`, `LEAVE_APPROVED`, `LEAVE_DECLINED`).
- Loyalty: settings (every N, %), from the Pro start day (F2); rewards table; pricing hook beside the offer price, in the
  walk-in form and the customer app's booking; better-of rule; 30-day honour after Pro ends.
- Offer result read; `salon_summary_sent.kind` `WEEKLY`; one more summary choice.
- Tickets: Pro tag at creation, callback request with time; admin queue Pro first (admin repo not read).

## 8. Decisions only Premanshu can make (each with my recommendation)

| # | Decision | My recommendation |
|---|---|---|
| F1 | How many WhatsApp messages a month per salon | **Grow 150, Pro 300** (Fatima's sizing: a busy Grow salon needs about 85); the trial gets Grow's |
| F2 | Loyalty: do visits before Pro count? | **No: count from the day the salon is on Pro.** Counting old visits would hand out sudden discounts the owner never offered |
| F3 | The walk-in WhatsApp tick on Start | **Hide it on Start.** Nothing is sent on Start, so asking a customer's yes there would be a promise the app doesn't keep. (Today the tick shows in every plan with "Reminders start later".) |
| F4 | After a STOP, how messages start again | **Only when the customer sends START** to +91 63016 47629; the barber can't re-tick. Safest against a tick nobody asked for |
| F5 | The words: tick W1/W2, first-message line W4, partner policy P1–P4, customer policy C1–C4; and how long walk-ins' numbers, ticks and birthdays are kept | His wording (lessons §8). Drawn with Pooja's drafts. Retention: **12 months after the last visit at that salon** |

Not decisions, said so he knows: no birthday discount, and no offer or loyalty messages to walk-ins on WhatsApp at
launch (keeps the cap for reminders; offers still reach app customers as today). He has been asked about offer
messages; if he says yes, the tick gets back "and offers" and T2 a reward line.

## 9. New strings

### 9.1 App strings
`strings/en.json`, `te.json`, `hi.json`: 102 keys in `day`, `customers`, `roster` (new), `loyalty` (new), `offers`,
`profile`, `notifications`, `help`, `setup`, `plans`. Telugu and Hindi are **my drafts**, using the app's own words
(సెలవు / छुट्टी, వాక్-ఇన్ / वॉक-इन, బార్బర్ / बार्बर, ఓనర్ / मालिक); they need the language reviewer.
**Tamil, Kannada, Marathi: to translate** (not drafted). Ordinals: "every {every}th visit" is correct in English for
4–10; te "{every}వ", hi "{every}वीं" (ta "{every}வது", kn "{every}ನೇ", mr "{every}व्या" for the translator).
Clash check: `roster.title` "Barbers' week" doesn't clash with a tab name in en/te/hi; Hindi "लॉयल्टी", "बार्बरों का
हफ़्ता" are new words. `day.walkInWhatsappOk` and `walkInWhatsappHint` are replaced by `walkInWaOk`/`walkInWaHint`
(new keys, because the words' version matters, M2); the old keys go when the feature is built.
Listed but not drawn (in the build's list): the three leave notification titles, `day.askLeaveOne`, `roster.declined`,
`loyalty.badPercent`, `customers.waNo`, `notifications.typeLEAVE_CLOSED`.

### 9.2 WhatsApp templates (customer-facing; Meta approves each, per language)

| | Category | en | te | hi |
|---|---|---|---|---|
| T1 kept time | Utility | Reminder: your time at {salon} is today at {time}, with {barber}. Reply STOP to stop messages. | రిమైండర్: {salon} లో మీ సమయం ఈరోజు {time}కి, {barber} దగ్గర. మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. | याद दिलाना: {salon} में आपका समय आज {time} बजे है, {barber} के साथ। मैसेज रोकने के लिए STOP लिखें। |
| T2 come back | Marketing | Time for your next {service} at {salon}? Reply STOP to stop messages. | {salon} లో మీ తర్వాతి {service} కి సమయం అయిందా? మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. | {salon} में आपकी अगली {service} का समय हो गया? मैसेज रोकने के लिए STOP लिखें। |
| T3 birthday | Marketing | Happy birthday, {name}! Wishes from {salon}, on Clozest. Reply STOP to stop messages. | పుట్టినరోజు శుభాకాంక్షలు, {name}! {salon} నుంచి, Clozest ద్వారా. మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. | जन्मदिन मुबारक, {name}! {salon} की ओर से, Clozest पर। मैसेज रोकने के लिए STOP लिखें। |
| T4 after START | Utility | You'll get WhatsApp messages from Clozest again. Reply STOP to stop messages. | Clozest నుంచి మీకు మళ్లీ WhatsApp మెసేజ్‌లు వస్తాయి. మెసేజ్‌లు ఆపడానికి STOP అని రిప్లై చేయండి. | आपको Clozest से फिर WhatsApp मैसेज मिलेंगे। मैसेज रोकने के लिए STOP लिखें। |

- No name typed: T3 without ", {name}". The first message to a number ends with Pooja's W4 line instead (it contains
  "Reply STOP"). A STOP gets no reply message (nothing to send; it just stops).
- Every template ends with "Reply STOP …" (founder). ta/kn/mr: to translate.

## 10. Not drawn here
The customer app (birthday field C1, the loyalty card, reward price at booking), the admin website (Pro tag, call-back
list), the notifications' inbox rows for leave, and the policy pages (F5). The Dashboard is unchanged.

## 11. Unsure
- Meta's category for T2 (Pooja: most likely marketing) and whether Meta lets T1 be utility from a salon-named template.
- Whether helpers should answer leave requests (drawn: whoever has today's leave right).
- Whether 12 weeks back on Barbers' week is enough.
