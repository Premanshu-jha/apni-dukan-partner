# Legal check of the Grow/Pro features proposal

Pooja (legal and compliance), 16 Dec 2026. Independent check of Fatima's `docs/plans/features-proposal.md` (this branch,
`a83e6b5`). I am an AI reviewer, not an advocate. Nothing here is legal advice. Section 7 lists what a real advocate
must look at.

**Read from:** backend `main` `c52178a`, backend PR #109 `feat/salon-plans` `3c9682d`, partner
`design/plan-features` `a83e6b5` (= partner `main` `ce9edb8` + the proposal). **Not read:** the customer app (its
privacy policy and profile screen), the admin website, the live Contact page.

**How to read this:** **Law** means what a gazette text or a platform's own policy page says, with its source.
**Recommendation** is my own view. **Draft** is wording for Premanshu to approve. I have not changed any live policy
text.

---

## 1. The proposal's claims about the code

`file:line` is where I checked it. ✅ confirmed, ⚠️ true but with a condition the proposal leaves out, ❌ wrong.

| # | Claim | Result | Where |
|---|---|---|---|
| 1 | 1-hour reminder only for bookings made more than 75 minutes ahead | ✅ | backend `SalonNotices.java:57,59,104` (`REMINDER_BEFORE` 60 min, `REMINDER_ONLY_IF_BOOKED_AHEAD` 75 min) |
| 2 | Come-back reminders at 10:00 India time, `return_after_days` after the visit, sent only 9:00–21:00 | ✅ | `VisitFollowUpJob.java:34-41,57-58`; `V34:50` |
| 3 | `return_after_days` is 0–180 | ✅ | `V34:185-186` |
| 4 | Come-back rows exist only for completed online bookings; `visit_follow_ups.customer_id` NOT NULL | ✅ | `V34:47,56` |
| 5 | Leave up to 30 days (`MAX_LEAVE`) | ✅ | `SalonDayService.java:109`; partner `day.json:242` |
| 6 | Own breaks today or tomorrow, up to 4 hours | ✅ | `SalonDayService.java` `MAX_OWN_BREAK` = 4 h; `day.json:257` says "up to 4 hours **a day**" |
| 7 | Staff hours are weekly only; history only in `_aud` | ✅ | `V4:80-85` (weekday), `V4:143` (`staff_hours_aud`) |
| 8 | A barber can have his own sign-in (`salon_staff.user_id`) | ✅ | `V4:20` |
| 9 | Day summaries only `MORNING`/`EVENING` | ✅ | `V100:10,20` |
| 10 | Offers 5–50 % | ✅ | `V37:17` |
| 11 | The trial gives Grow | ✅ | PR #109 `PlanRules.java` javadoc, `inEffect` |
| 12 | Unpaid salon falls to Start, data kept | ⚠️ | `PlanRules.java`: after a **paid** month the month's plan stays for the 3-day grace. A Play Store salon keeps Grow through its grace too. Start comes after that. |
| 13 | The plan is never shown to customers | ✅ | `PlanRules.java` javadoc: "never shown to customers and never read by search". This also matters for law (section 3.4). |
| 14 | Nothing sends WhatsApp to customers today; only support tickets, off until `WHATSAPP_ENABLED=true` | ✅ ⚠️ | The only sender is `WhatsAppSendJob` → `ticket_whatsapp` (`V106`); `WhatsAppSettings.java:21`. Leads only *record* a shop owner's WhatsApp consent (`LeadService.java:733-779`). **But** a customer who writes to support on WhatsApp does get WhatsApp replies once it is switched on. |
| 15 | `notification_jobs.user_id` NOT NULL, channels `PUSH`/`SMS` only | ✅ | `V4:263-264`; the table was rebuilt the same way in `V88:74,91` |
| 16 | `ticket_whatsapp` is the pattern to copy | ✅ ⚠️ | `V106`. Its `ticket_id` is NOT NULL, so it can't be reused as it is. It needs a new table, as the proposal says. |
| 17 | Walk-in tick: `whatsapp_ok`, `_at`, `_by` | ✅ | `V118` |
| 18 | Only the latest row for (salon, number) counts | ✅ | `CustomerStore.java:349-354` |
| 19 | "A yes can't be taken back in the app yet" | ⚠️ | README:1809-1810 says so. But a later walk-in with that number **and no tick** turns the yes into a no (`CustomerStore.java:344-347`). There is no button, but there is a way. |
| 20 | Tick and hint words | ✅ | `day.json:189-190` |
| 21 | Who one customer is; two Rajus look like one | ✅ | `CustomerStore.java:28-29` |
| 22 | App users confirm 18+; walk-ins never do | ✅ | README:3834 (`adult: true`); `privacy.json` `children`; `V118` has no age field |
| 23 | STOP is per number (`whatsapp_opt_outs`) | ✅ ⚠️ | `V106` (`phone` is the primary key); STOP words `TicketService.java:792`, opt-out `:731`. **Two gaps:** (a) STOP is handled only inside the ticket inbox today; (b) `whatsapp_opt_outs.phone` is a WhatsApp id with the country code (`^[1-9][0-9]{6,18}$`, e.g. 9198…), while `walk_in_contacts.phone` is 10 digits (`^[6-9][0-9]{9}$`). Unless the number is converted first, a STOP is silently missed. Must-do M6. |
| 24 | The privacy policy names Meta/360dialog for support only | ✅ | partner `privacy.json:23` `shareWhatsApp` |
| 25 | Tickets store no shop or plan (`requester_id` only) | ✅ | `V46:24`; no later migration adds a shop |
| 26 | Assignment: fewest open tickets | ✅ | `TicketAssigner.java:27` |
| 27 | 24-hour acknowledgement, `DUE_DAYS` 15 | ✅ | `TicketService.java:429,502,1957` |
| 28 | "the **legal** 15-day Due by" (section 6, item 2) | ❌ | The 15 days is **Clozest's own promise** on the Contact page, "to be confirmed by a lawyer" (README:2840). The legal limits are longer: one month under the E-Commerce Rules (r. 4(5)) and at most 90 days under the DPDP Rules (r. 14(3)) (section 3). Say "our 15-day promise". |
| 29 | Call hours 10 AM–7 PM, WhatsApp anytime | ✅ | `help.json:197` |
| 30 | Salon closing moves data to the locked copy (`SalonShopChanges.retiring`) | ✅ | `SalonShopChanges.java:196`; README:1820 |
| 31 | No birthday data anywhere today | ✅ | no `birthday` in `src/main` |
| 32 | The `whatsapp_ok_at` time shows which words a tick was given under | ❌ | It only shows *when*. Phones keep running the old app (the Play Store app updates late), so a tick made after the new words go live may still have been shown the old ones. The app must send the version of the words with the tick (M2). |
| 33 | Meta: eligible Indian accounts move to INR billing by 31 Dec 2026 | ✅ | Meta's pricing page (section 4) |
| 34 | Meta: birthday greetings and mixed content are marketing | ✅ | Meta's template categorization page (section 3.2) |
| 35 | `BusyHours` is from backend #108 | not checked | I see `BusyHoursTest` in PR #109's diff (probably stacked on #108). I didn't read #108. |

**Found while checking, outside the proposal (a gap that already exists):** the partner privacy policy
(`privacy.json` `customers`) and the partner agreement (`auth.json:61` `agreePoint2`) both say a salon sees a customer's
number "only until the booking is over". But walk-ins' numbers are stored and shown for as long as there is no
retention rule (README:1862-1863: "how long walk-in numbers are kept" is still open). Walk-ins also get no notice
from Clozest at all. The README already plans to change these texts with the `CUSTOMERS_SHOW_PHONES` release. The new
features make that change unavoidable, so it belongs in the same release (M1).

---

## 2. Who is responsible for walk-ins' data

**Law.**
- A Data Fiduciary is whoever "alone or in conjunction with other persons determines the purpose and means of
  processing" (DPDP Act s. 2(i)).
- A Data Processor processes "on behalf of a Data Fiduciary", "only under a valid contract" (s. 2(k), 8(2)).

**My reading.** The tick says "WhatsApp reminders **from Clozest** for this salon". Clozest also writes the templates,
picks the timing and sends the messages. So for these features Clozest is a Data Fiduciary, at least jointly with the
salon. I plan on that basis: notice, consent proof, withdrawal and erasure are Clozest's job. 360dialog and Meta are
processors, so we need their data-processing terms on file (s. 8(2)). The advocate should confirm the roles (A1).

---

## 3. Law

### 3.1 DPDP Act 2023 and DPDP Rules 2025 (birthdays, walk-in numbers)

**When it applies (law).**
- The Rules are G.S.R. 846(E), dated 13 Nov 2025.
- Rules 1, 2 and 17–21 apply from publication. Rule 4 applies after one year. Rules 3, 5–16, 22 and 23 apply
  "eighteen months after the date of publication" (r. 1(2)–(4)) ([Rules text](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf);
  [PIB, 14 Nov 2025](https://pib.gov.in/PressReleasePage.aspx?PRID=2190655)).
- The Act's own commencement (G.S.R. 843(E), 13 Nov 2025) brings ss. 3–17 in at 18 months as well
  ([Taxmann summary](https://www.taxmann.com/post/blog/govt-notifies-commencement-dates-for-dpdp-act/)).
- So the duties below bind from about **13–14 May 2027**. One secondary source mentions **13 March 2027**
  ([India Briefing](https://www.india-briefing.com/news/dpdp-removal-of-difficulties-order-2026-consent-data-audit-47274.html/)),
  and MeitY has said it is considering a shorter timeline
  ([S.S. Rana](https://ssrana.in/articles/meity-plans-to-cut-short-dpdp-compliance-timeline-and-notify-cross-border-restrictions-for-sdfs/)).
  I could not find a gazette notification that changes the date (A2).

**Recommendation:** build to DPDP now. Data collected today is still held when the duties begin, and a tick collected
without a proper notice can't be fixed afterwards.

**What the law requires, and what it means here:**

| Topic | Law (source: [DPDP Act on meity.gov.in](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf); Rules as above) | For these features |
|---|---|---|
| Notice | The consent request "shall be accompanied or preceded by a notice given by the Data Fiduciary" (s. 5(1)). The notice must be "understandable independently", with "an itemised description of such personal data", "the specified purpose or purposes", and a link to the website or app (r. 3(a)–(c)) | **App user:** the line under the birthday field is the short notice, and the customer privacy policy is the full one. **Walk-in:** there is no app, so the notice has to reach them at the counter, before the tick. The barber shows or reads the tick's words, and they name the data and the purposes. The first WhatsApp gives the link. |
| Consent | "free, specific, informed, unconditional and unambiguous with a clear affirmative action", limited to data "necessary for such specified purpose" (s. 6(1)) | Day and month only, optional, never pre-ticked: this passes. One tick naming both purposes (reminders, and birthday wishes and offers) is probably fine, because the Rules allow "purpose or purposes". It is not free if the reminders are refused unless the birthday is accepted, and here both are optional (A3). |
| Proof | The Data Fiduciary must be able to prove that notice was given and consent obtained (s. 6(10)) | Store the version of the words shown with each tick (M2). Today's `_at`/`_by` are not enough (claim 32). |
| Withdrawal | "with the ease of doing so being comparable to the ease with which such consent was given" (s. 6(4); r. 3(c)(i)). After withdrawal, stop processing and make processors stop, "within a reasonable time" (s. 6(6)) | Consent was given in one word at the counter, so withdrawal must be just as easy: reply STOP, or ask the salon (a "Stop WhatsApp messages" button). Both must take effect before the next send. |
| Erasure | Erase "upon the Data Principal withdrawing her consent" or once the purpose is no longer served, unless a law needs it kept (s. 8(7)) | STOP should erase that number's walk-in birthdays. Keeping the STOP row itself is necessary, so it stays. We also need a retention rule for walk-ins' ticks and birthdays (M5). The Third Schedule (r. 8(1)) applies only to e-commerce entities with at least 2 crore users, so not to us. The one-year log rule (r. 8(3)) applies to everyone, and we already follow it with the locked copy. |
| Children | A child is anyone who "has not completed the age of eighteen years" (s. 2(f)). Processing a child's data needs "verifiable consent of the parent" (s. 9(1); r. 10(1)). Tracking, behavioural monitoring and targeted advertising directed at children are not allowed (s. 9(3)) | **A birthday without a year can't tell us the person is an adult.** Salons cut many children's hair. A birthday wish with an offer, sent to a child, is targeted advertising directed at a child. So the tick itself must confirm the customer is 18 or older (M3). App users have already confirmed 18+ (claim 22). |
| Legitimate use | Processing is allowed "for the specified purpose for which the Data Principal has voluntarily provided" the data (s. 7(a)) | This may cover a reminder about the kept time the walk-in asked for. It does not cover birthday wishes, offers or come-back nudges: those need the tick. Meta needs an opt-in for every message anyway (3.2). |
| Grievances | Answer requests "within a reasonable period not exceeding ninety days" (r. 14(3)) | Keep the same for every plan. Priority support must never touch customers' rights requests. |

**Recommendation on D8 (which salons wish an app user):** the salon owner sees "Birthdays this week: Ravi (Thu)", so
the salon *sees* the birthday. Fatima's line "Salons you visit can wish you" doesn't say that. The notice must
(draft in section 6).

### 3.2 WhatsApp Business Messaging Policy and Meta's template categories

**Law (Meta's own policy pages).**
- **Opt-in:** you may contact people only if "(a) they have given you their mobile phone number" and (b) "you have
  received opt-in permission from the recipient confirming that they wish to receive subsequent messages". The
  business chooses the method and must make sure it "complies with laws applicable to your communications"
  ([WhatsApp Business Messaging Policy, updated 23 Sep 2026](https://whatsappbusiness.com/policy/)).
- **Opt-out:** "You must respect all requests (either on or off WhatsApp) by a person to block, discontinue, or
  otherwise opt out", and don't "spam, or surprise people" (same page). As a best practice, the page suggests
  separate opt-ins for each category of message.
- **Speaking for another business:** you must not "speak in the voice of another business or entity without
  permission" (same page).
- **Data use:** data from WhatsApp is used only for what is "reasonably necessary to support messaging with that
  person" (same page, §3, paraphrased by my fetch tool).
- **Categories** ([Meta, template categorization](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization)):
  - Utility "Must be non-promotional, not containing any promotional or persuasive intent".
  - Meta's own marketing examples include a birthday ("{{Name}}, did you think we'd forget? No way! {{Happy_birthday}}!")
    and a loyalty discount ("enjoy {{15}}% off your next order").
  - Retargeting messages "are marketing even if requested by users".
  - Mixed utility-and-promo templates are marketing.
  - Meta can re-categorise with one day's notice, or instantly for misuse.

**What this means:**

| Message | Category | Opt-in |
|---|---|---|
| Kept-time reminder (no offer in it) | Utility. Meta decides when the template is submitted; a plain time reminder fits "non-promotional" | the tick |
| Come-back nudge "Time for your next {service}?" | Most likely marketing (persuasive, re-engagement). Fatima's [A] is fair | the tick, and its words must name it |
| Birthday wish (with or without an offer) | Marketing (Meta's own example) | the tick, and its words must name birthday wishes |
| Any of these with "Your next visit is 50% off" | Marketing (mixed) | as above |

**STOP rules (law + recommendation):**
- Meta requires honouring a stop "on or off WhatsApp". So a barber unticking, or the salon's "Stop WhatsApp messages"
  button, must stop the messages just as a STOP reply does.
- **Recommendation:** one rule for everything: a STOP (written or set by the salon) stops **all** WhatsApp from
  Clozest to that number. That is today's `whatsapp_opt_outs` design (claim 23). It is simple and the privacy side
  wins. Tell the customer so in the policy (draft).
- If D2 adds a second number, a STOP to either number counts for both.
- **Salon's permission:** messages name the salon, so the partner terms need one line saying the salon lets Clozest
  message its customers in its name when the feature is on (draft P3).

### 3.3 TRAI / TCCCPR

**Law.**
- TCCCPR 2018 governs commercial communication over telecom resources: SMS and voice through access providers.
- The latest change, the TCCCPR (Third Amendment) Regulations 2026 ([TRAI press release 119/2026, 18 Sep 2026](https://www.trai.gov.in/sites/default/files/2026-09/PR_No119of2026.pdf)),
  covers TSPs, headers, content templates and A2P **voice** calls. It does not mention OTT apps or WhatsApp.
- Telcos have complained that TRAI's spam rules leave WhatsApp out
  ([Inc42](https://inc42.com/buzz/telecos-question-trais-latest-spam-rules-excluding-whatsapp-other-otts)).

**My reading:** TCCCPR does **not** apply to WhatsApp Cloud API messages. It **does** apply to our SMS (MSG91, DLT).
**Must-do:** no SMS fallback for birthday wishes or come-back nudges. They would be promotional SMS: they need a
promotional header and template, and they are blocked to DND numbers. `VisitFollowUpJob` already sends no SMS unless a
template is set; keep it that way for the new messages. "Call me back" from support is a service call to the salon,
which asked for it, so it is fine.

### 3.4 Consumer Protection: loyalty rewards and "priority support"

**Law.**
- The E-Commerce Rules (G.S.R. 462(E), 23 Jul 2020) cover "all goods and services bought or sold over digital or
  electronic network" (r. 2(1)). The customer app books salon services, so Clozest is an e-commerce entity for it.
- "No e-commerce entity shall adopt any unfair trade practice" (r. 4(3)).
- The grievance officer acknowledges a complaint "within forty-eight hours" and redresses it within one month (r. 4(5)).
- Consent is recorded only by "explicit and affirmative action", never with pre-ticked boxes (r. 4(9)).
- Marketplace terms with sellers must describe any "differentiated treatment" between sellers (r. 5(4)).
  ([Rules text](https://taxguru.in/wp-content/uploads/2020/07/Consumer-Protection-E-Commerce-Rules-2020.pdf))
- Under the Consumer Protection Act 2019 ([India Code](https://www.indiacode.nic.in/bitstream/123456789/18964/1/cpa.pdf)),
  these are unfair trade practices:
  - falsely representing that "services are of a particular standard, quality or grade" (s. 2(47)(i)(b));
  - offering "gifts, prizes or other items with the intention of not providing them as offered" (s. 2(47)(iii)(a)).
- A misleading advertisement "falsely describes such product or service" (s. 2(28)).
- Dark Patterns Guidelines 2023 (CCPA, 30 Nov 2023; [PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=1983994)):
  bait and switch, drip pricing and false urgency are named dark patterns.

**Loyalty and birthday offer (my reading):**
- The salon is the seller; Clozest shows and prices the reward. Both are exposed if the app shows "6th visit: 50% off"
  and then charges something else, or if the reward vanishes.
- **Simplest compliant version:**
  - one line of terms on the stamp card, shown before any visit counts;
  - the price charged equals the price shown;
  - an earned reward is honoured as the card promised;
  - a lapse or end is shown on the card from the start.
- Write "free" only when the reward is 100 % **and** nothing else is charged for that visit's services.
- "Better of offer and reward, never both" must be shown at the price, not discovered at the counter.

**Priority support (my reading):**
- A salon buying Clozest for its business is probably **not** a "consumer": the 2019 Act's self-employment exception
  in s. 2(7) speaks of goods, and services for a commercial purpose are excluded. The advocate should confirm (A5).
- The promise is still a term of the paid plan (contract law), and it should not be a misleading representation
  (s. 2(28)/2(47)).
- **Simplest compliant version:**
  - promise only what we measure and staff;
  - define "reply" as a person's first answer, not the automatic "Got it";
  - write the hours.
- r. 5(4): plan features are differentiated treatment of sellers, so the partner terms must say so (draft P3).
- The plan must never affect search or ranking. That is true today (claim 13), and keep it that way; if it ever
  changes, the ranking parameters must be disclosed (r. 5(3)).

### 3.5 GST (briefly; only as far as it touches us)

- A birthday or loyalty discount is the **salon's** discount, given at the time of the visit. A discount "duly recorded
  in the invoice" is not part of the taxable value (CGST Act s. 15(3)(a); see
  [MP AAR 01/2022](https://www.gstcouncil.gov.in/sites/default/files/AAR/mp_aar_01-2022_06.01.2022_rajesh_kumar_gupta.pdf)).
- Clozest doesn't fund it, so there is no GST effect on Clozest.
- Saving the discounted `price_paise` matches the bill.
- WhatsApp charges carry 18 % GST, and a reverse charge may apply to Meta's part
  ([Monty Mobile](https://montymobile.com/blogs/whatsapp-business-api-pricing-in-india-inr-rates-gst-and-the-2026-currency-migration-deadline)).
  That is for our CA, not the product.

---

## 4. WhatsApp prices (short)

- **Primary source:** Meta's pricing page and the rate-card files linked from it
  ([Meta pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)).
- **What the page itself says for India:**
  - marketing went "Higher" on 1 Jan 2026;
  - authentication-international went "Higher" on 1 Apr 2026;
  - from 1 Jan 2027, "No change to rates for messages to India in INR";
  - eligible Indian customers must move to INR by 31 Dec 2026, and Meta stops delivering for non-INR accounts after that;
  - utility templates inside an open customer-service window are free.
- **The rupee figures are only in the CSV/PDF rate card, which my tool couldn't open.** Secondary sources agree on
  about ₹0.8631 marketing and ₹0.115 utility per delivered message, before GST
  ([Monty Mobile](https://montymobile.com/blogs/whatsapp-business-api-pricing-in-india-inr-rates-gst-and-the-2026-currency-migration-deadline);
  Fatima's MyOperator). AiSensy's ₹1.09/₹0.145 likely includes a BSP mark-up.
- **Action (17 Dec):** read the INR rate card in the 360dialog or Meta dashboard and replace Fatima's range.

---

## 5. Fatima's decisions D1–D8

| # | Legally constrained? | Simplest compliant version (my recommendation) |
|---|---|---|
| D1 Who pays for WhatsApp | Lightly. If there is a cap, the plan description must say so, or "smart reminders" overstates the plan (s. 2(28)) | Clozest pays, included. If capped, one line in the plan details: "Up to 150 WhatsApp messages a month; app reminders have no limit." The "used up" message is honest, so keep it. |
| D2 Which number | Lightly. The sender must be Clozest's own verified business; messages name the salon with its permission (P3). The policy names the sender | Legal either way. A second number is an operations choice. A STOP on either number stops both (3.2). |
| D3 Loyalty rule | **Yes** (s. 2(47), r. 4(3), dark patterns) | Fatima's rule is fine, provided the card shows one line of terms from the start (draft C3) and the price charged equals the price shown. Honour earned rewards 30 days after the scheme stops **only if the card says so beforehand**. Lapse after 12 months, shown on the card. |
| D4 Policy lines and tick | **Yes** (DPDP s. 5, 6, 9; Meta opt-in) | Section 6 drafts. The tick must add "18 or older" and name offers. Old ticks cover visit reminders only: no birthday wishes, no offers. |
| D5 Swaps | No | As Fatima: not at launch. |
| D6 Advanced insights | Lightly. Per-barber visits and income are the barber's personal data, shown to the owner | Owner only, as designed. The partner policy already lists "shifts and leave"; add one line saying the owner sees each barber's visits and recorded income (draft P2). **Leave requests: no free-text reason field**, because a reason can reveal health (data minimisation, s. 6(1)). |
| D7 Priority support | **Yes** (s. 2(28)/2(47); contract; r. 5(4)) | Promise "We reply to Pro salons first" with **no number** until support has a measured record over several weeks; then add "within 4 hours, 10 AM–7 PM". Customer grievances and the 15-day promise stay the same for everyone. |
| D8 Which salons wish an app user | **Yes** (DPDP notice must say who sees it) | As Fatima: Grow/Pro salons with a completed visit in the last 12 months. The field's line must say those salons **see** the day and month (draft C1). Removing the field is the withdrawal. |

---

## 6. Drafts for Premanshu's approval (not live; nothing changed)

**Every line below is a DRAFT.** Policy wording is Premanshu's (lessons §8). The policy version date is set on the day
it goes live, never earlier. Each line needs translation into every app language and an independent check of the
translation.

### Walk-in form (partner `day.json`)

- **W1, the tick (replaces `walkInWhatsappOk`):** "Customer is 18 or older and OK with WhatsApp messages from Clozest
  for this salon: visit reminders, birthday wishes and offers. Reply STOP to stop."
- **W2, the hint (replaces `walkInWhatsappHint`):** "Show or read this to the customer. Tick only if they say yes. Never
  tick for anyone under 18."
- **W3, the birthday field:** "Birthday (day and month, optional). Only with the yes above."

The field only opens once W1 is ticked. Without the tick, no birthday is stored.

- **W4, the first WhatsApp to a number** (one line added once, to the first message): "You get this because you said yes
  at {salon}. Privacy: {customer privacy link}. Reply STOP to stop all Clozest WhatsApp."

### Partner privacy policy (`privacy.json`)

- **P1 (replaces `customers`):** "You see a customer's name and visits, and the mobile number of a walk-in who gives it
  or of an online customer who books you. Use them only to serve the customer, and don't copy them out of the app.
  Ask a walk-in before ticking WhatsApp, and never for anyone under 18."

  This also fixes the gap that already exists (section 1). It must change together with `auth.agreePoint2` and the
  `CUSTOMERS_SHOW_PHONES` release.
- **P2 (new, under `collectSalon`):** "On Pro and Grow, the owner sees each barber's visits and recorded income, and
  leave requests."
- **P3 (new, partner terms or agreement):** "When your plan includes WhatsApp reminders or birthday wishes, you let
  Clozest send them to your customers who said yes, naming your salon. Grow and Pro salons get features and support
  that Start salons don't. The plan never changes how customers find your salon."
- **P4 (replaces `shareWhatsApp`, second half):** "...pass through Meta and our WhatsApp provider (360dialog), also when
  we send your customers' reminders and birthday wishes for your salon."

### Customer privacy policy (customer app; not read: wording to be fitted)

- **C1, the birthday field's line:** "Birthday (day and month, optional). Salons you visited in the last 12 months see it
  and can wish you on the day, with an offer if they have one. Remove it any time."
- **C2, policy, what we collect:** "Your birthday (day and month only), if you add it: for birthday wishes and offers
  from salons you visited in the last 12 months. Removed when you remove it or delete your account."
- **C3, the stamp card's terms line:** "Every {n}th visit {x}% off at this salon. A visit counts once it is done and paid,
  one a day. Visits count for 12 months after your last visit. Not with other offers: you get the better one. If the
  salon stops this, a reward you've earned stays for 30 days."
- **C4, policy, WhatsApp (for walk-ins, who have no app):**
  - "If you give your number at a salon and say yes, Clozest sends you WhatsApp messages for that salon: visit
    reminders, birthday wishes and offers. They pass through Meta and 360dialog, and Meta may process them outside
    India."
  - "Reply STOP to stop all WhatsApp from Clozest, or ask the salon. We then delete the birthday we hold for your
    number."
  - "A salon's walk-in numbers are deleted {retention, M5}."
  - "To see or remove your data, write to {grievance contact}."

---

## 7. Must-dos, and where a real advocate should look

### Must-dos before any message is sent

- **M1:** Change the partner policy, the partner agreement and the customer policy in the same release as the
  feature, with a new policy version (drafts P1–P4, C1–C4). Search every test and e2e for the old wording (lessons §8a).
- **M2:** The tick stores the version of its words (for example `whatsapp_ok_text`), sent by the app. Ticks given
  under the old words cover visit reminders only: no birthday wishes, no offers.
- **M3:** The tick confirms the customer is 18 or older (W1). No birthday and no marketing WhatsApp without it.
- **M4:** STOP works for salon messages too. That means:
  - STOP words from the new sending number go into `whatsapp_opt_outs`;
  - the salon's "Stop WhatsApp messages" button and an untick count the same way;
  - every send checks the opt-out list just before sending;
  - STOP deletes that number's walk-in birthdays.
- **M5:** Decide how long walk-in numbers, ticks and birthdays are kept. My recommendation: 12 months after the last
  visit at that salon, then delete, matching D8 and the loyalty lapse. Today this is open (README:1863), and s. 8(7)
  needs an answer.
- **M6:** Convert numbers to one format before checking STOP: 10-digit walk-in numbers vs WhatsApp ids with 91 (claim 23).
- **M7:** No SMS fallback for marketing messages (3.3).
- **M8:** Get 360dialog's and Meta's data-processing terms on file (s. 8(2)).
- **M9:** No stated support time ("4 hours") until it is measured (D7). Call the 15 days "our promise", not "legal"
  (claim 28).

### Where a real advocate should look (an Indian data-protection or consumer advocate)

- **A1:** Is Clozest a Data Fiduciary, alone or jointly, for walk-ins' numbers, ticks and birthdays typed by salons?
  What should the partner terms say about the salon's role?
- **A2:** The DPDP commencement date in the e-gazette (13–14 May 2027, or earlier?). Until then, how far IT Act
  s. 43A and the SPDI Rules 2011 apply. I didn't re-read them today.
- **A3:** Is consent given out loud at the counter (shown or read from the barber's phone, recorded by the barber's tick)
  enough proof under s. 6(10)? Is one tick for both reminders and birthday wishes/offers "specific" enough, or are two
  ticks needed? The heavier option is two ticks, and I don't recommend it unless the advocate says so.
- **A4:** Children who already come in as walk-ins: a child's name typed for a visit is processed today without
  parental consent (s. 9, r. 10). This is outside these features, but the advocate should look at it.
- **A5:** Is a salon buying Clozest a "consumer" under CPA 2019 s. 2(7)? What does a broken "priority" promise expose
  Clozest to?
- **A6:** Whether the 30-day honour period for earned rewards, and the 12-month lapse, are fair terms under s. 2(47)
  and the Dark Patterns Guidelines.
- **A7:** Whether Clozest itself owes the 48-hour/one-month grievance duties of E-Commerce Rules r. 4(5) for the
  customer app.

---

## 8. Sources

- DPDP Act 2023 (MeitY): https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf
- DPDP Rules 2025, G.S.R. 846(E) (text): https://dpdpa.com/DPDP_Rules_2025_English_only.pdf
- PIB on the Rules, 14 Nov 2025: https://pib.gov.in/PressReleasePage.aspx?PRID=2190655
- Act commencement, G.S.R. 843(E): https://www.taxmann.com/post/blog/govt-notifies-commencement-dates-for-dpdp-act/
- WhatsApp Business Messaging Policy (updated 23 Sep 2026): https://whatsappbusiness.com/policy/
- Meta template categorization: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization
- Meta pricing: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing
- TRAI press release 119/2026: https://www.trai.gov.in/sites/default/files/2026-09/PR_No119of2026.pdf
- E-Commerce Rules 2020, G.S.R. 462(E): https://taxguru.in/wp-content/uploads/2020/07/Consumer-Protection-E-Commerce-Rules-2020.pdf
- Consumer Protection Act 2019 (India Code): https://www.indiacode.nic.in/bitstream/123456789/18964/1/cpa.pdf
- Dark Patterns Guidelines 2023 (PIB): https://pib.gov.in/PressReleasePage.aspx?PRID=1983994
- CGST s. 15(3), MP AAR 01/2022: https://www.gstcouncil.gov.in/sites/default/files/AAR/mp_aar_01-2022_06.01.2022_rajesh_kumar_gupta.pdf

Sources that are not primary (Taxmann, India Briefing, S.S. Rana, Inc42, Monty Mobile, the dpdpa.com copy of the
Rules) are used only where I couldn't open the gazette copy. Check each against the e-gazette before relying on it.
