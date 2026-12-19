# Round 2026-12: screens for approval

Designer: Riya (Claude in that role). Plan: ROUND-2026-12-19.md. Partner main a191d22, customer main 1ce7857, admin main fc07161.
Status: in progress. Screens are drawn per area, in order 1 to 6.

## 1. Support chat (customer app, partner app, admin website)

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Find help from anywhere | The header Help button and the Profile / More row open the same chat | entry |
| 2 | Open it for the first time | A short hello and three tappable choices; typing straight away also works | first open |
| 3 | Tap "Problem with a salon" | Pick the visit from recent visits, with photo, day and service | pick visit |
| 4 | Has no visits | The visit step is skipped; they just write | pick visit, empty |
| 5 | The visit is not in the list | "Another visit" loads older ones; "It is not about a visit" goes on | pick visit |
| 6 | Picked the wrong visit | The visit card above the message box has Change and a cross | typing |
| 7 | Go back half way through typing | The words stay as a draft on this phone | typing |
| 8 | Send a voice message | Tap the microphone, talk, tap Stop, listen, then Send or Delete. Nothing goes out by itself | recording, check |
| 9 | Microphone refused | Plain steps to allow it, with typing still possible | mic refused |
| 10 | A call comes while recording | Recording stops and what was recorded waits in the check step | spec only |
| 11 | Send a photo, video or file | One plus button, three large choices; preview before sending | attach |
| 12 | File too big or wrong kind | Said before upload, with the limit and what to do | attach |
| 13 | No internet | The message waits with "Waiting for internet" and goes by itself later | offline |
| 14 | Sending fails | The message stays, marked "Not sent", with Try again and Delete | failed |
| 15 | Tap Send twice | One message only (each has its own id) | backend |
| 16 | Reply comes while the app is closed | Notification opens the chat at the reply; a dot on Help | reply |
| 17 | Problem solved | A quiet "Solved" line; the box stays open | resolved |
| 18 | Write again within 7 days | Same problem opens again and says so | reopened |
| 19 | Write after 7 days | A new problem in the same chat, history still above | new ticket |
| 20 | Scroll up to old messages | Older ones load; day labels split them; a "New message" chip brings them back down | reply |
| 21 | Two phones or two tabs | Both show the same chat; drafts stay on each phone | spec only |
| 22 | Partner: helper, not owner | A helper has their own chat and sees only their own messages | spec only |
| 23 | Long Telugu and Hindi names, 130 % text, 360 px | Names wrap to two lines, buttons grow, nothing is cut | screenshots |
| 24 | Admin: two team members open one chat | The name of the person answering shows; sending takes it over with a notice | admin |
| 25 | Admin: wants the visit, salon and history | They sit beside the conversation, or one tap away on a phone | admin |

### What each screen needs from the backend
- One chat per person and app: messages in order, each `TEXT`, `VOICE` (length in seconds), `PHOTO`, `VIDEO` or `FILE`, with the sender (me, or a team member's first name), time, and delivered/seen state. Paged, newest first.
- Send takes a client id, so a repeated send makes one message. Optional `topic` (BOOKING, SALON_PROBLEM, OTHER; partner: BOOKING, MY_SALON, OTHER) and `bookingId` on the first message of a ticket.
- The ticket is made by the first message. After "solved": a message within 7 days reopens it, later it makes a new one. Both come back in the same chat as a marker line (`SOLVED`, `REOPENED`, `NEW_TICKET` with its number).
- No verified email is needed to write: the reply comes in the chat and as a notification (today Help asks for one, because the reply goes by email).
- `GET` a short state for the Help button: unread count and the last reply's first lines.
- Visits to pick: coming bookings, then past ones with salon photo, services and time (the past bookings list has all but the photo).
- Voice: up to 3 minutes; upload like today's ticket files. Photo 10 MB, video 100 MB, file 10 MB as today.
- Admin: list with filters, unread count, who is answering now, "typing now", take over, give to, solved with a finding (`SALON_AT_FAULT`, `CUSTOMER_MISTAKEN`, `APP_AT_FAULT`, `QUESTION`); the visit's real start and end time; the salon's number of `SALON_PROBLEM` tickets and done visits in 90 days.
- A salon never sees a customer's chat.

## 2. Choose a barber

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Book without caring who | "Any barber" is already chosen; nothing new to tap | 2.01 |
| 2 | Tap a barber | Times change to that barber's; the day stays if it has times | 2.02 |
| 3 | Pick a time first, then a barber | The time stays if the barber is free then, else it is taken off and the button goes grey | spec only |
| 4 | The barber has no time that day | Any barber's times, or the barber's next free day, one tap each | 2.04 |
| 5 | The barber has no time on any day shown | Only "Show any barber's times" | 2.04 without the second button |
| 6 | Nobody at all is free that day | Today's "No free times" with the next day; the barber row stays | today's screen |
| 7 | A barber who doesn't do a chosen service | Not shown. If only one barber is left, no row | 2.05 |
| 8 | One working barber | No row | 2.05 |
| 9 | Many barbers | Slide, or "See all" from 7 | 2.11 |
| 10 | No photo | Large first letter on blue; long names wrap | 2.03 |
| 11 | Someone takes the time meanwhile | Said on top; the barber stays chosen | 2.06 |
| 12 | Comes back later, the barber has left | Said on top; any barber chosen | 2.10 |
| 13 | Goes Back from Confirm | Barber, day and time are as they left them | spec only |
| 14 | Moves a booking with a chosen barber | Move shows that barber's times first, with the same row | same component |
| 15 | Books again | The same barber is chosen if still there, and it shows | same component |
| 16 | The salon changes the barber | Told at once: keep, move or cancel. No answer keeps the time. Cancelling here never counts as a late cancel | 2.08, 2.09 |
| 17 | Salon: see who was asked for | "Asked for Ravi" on the card and in the sheet | 2.12, 2.13 |
| 18 | Salon: give it to someone else | Free barbers who do the services; the sheet says the customer will be told | 2.14 |
| 19 | Helper gives it to someone else | Same as the owner; a barber can't | today's rights |
| 20 | Owner taps a 4th "Best at" | Quiet, with the reason | 2.16 |
| 21 | Takes a service off a barber that is in "Best at" | It leaves "Best at" too | spec only |
| 22 | Two phones edit "Best at" | The last save wins, and the other phone shows it on its next read | spec only |

### Needs from the backend
- Barbers for a salon and a set of services: id, name, photo, `bestAt` (0 to 3 service ids), and whether each has any free time on the day asked.
- Free times with an optional `staffId`; the next free day for that barber.
- Book and move take an optional `staffId` and keep `askedFor` on the booking; without it, today's choice of barber.
- Codes: `BARBER_NOT_AVAILABLE` (left, switched off or no longer does a service), `SLOT_TAKEN` as today.
- Giving an asked-for booking to another barber sends the customer a notification and sets `barberChange {from, to, answered}`; answers KEEP, MOVE, CANCEL; cancel from there is free.
- Staff: `bestAt` up to 3, only services the barber does; the owner only.
- The barber's photo is now seen by customers, so the partner screen asks the owner to ask the barber first.

## 3. Walk-ins and WhatsApp (partner app, Grow, Pro and the trial)

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Add a walk-in with a number | The question shows, not ticked. No number: no question | 3.01 |
| 2 | Tick, then change the number | The tick and the birthday clear (today's rule) | spec only |
| 3 | The customer said yes before the thank-you was added | Ask again; their older yes still covers reminders and birthday | 3.03 |
| 4 | Said yes to these words before | One line, no tick (today) | today's screen |
| 5 | See who is due | A card on Today, and a row in Customers on every day | 3.04, 3.05 |
| 6 | Send to everybody | All are ticked: See who, Next, Send. Three taps | 3.05, 3.07 |
| 7 | Leave someone out | Untick; the top tick shows a dash | 3.06 |
| 8 | Untick all | The button says "Pick at least one customer" | 3.19 |
| 9 | Change the words | Not possible. Three wordings to choose from | 3.07 |
| 10 | Tap Send twice, or on two phones | Sent once: each customer is due once until their next visit | backend |
| 11 | Leave after sending | The result fills in by itself; "Last sent" opens it again | 3.09, 3.10 |
| 12 | Send late in the evening or early morning | Goes after 10 AM; the same "go tomorrow" screen says so | 3.16 |
| 13 | A number not on WhatsApp | Said per person; not counted against the month | 3.10 |
| 14 | A customer replied STOP | Out of the list for good; their page says it; only they can undo it | 3.10, 3.11 |
| 15 | Month used up | When new ones come, and the pack | 3.12 |
| 16 | 12 picked, 5 left | They choose which; nothing goes by itself | 3.13 |
| 17 | The day's limit is reached | 8 today, 4 tomorrow by themselves; can be stopped | 3.16 |
| 18 | Nobody is due | Says how names get here | 3.17 |
| 19 | No internet | Nothing sent, the choice kept | 3.18 |
| 20 | A helper opens it | Can send; can't buy | 3.20 |
| 21 | A barber opens it | Not shown to barbers | spec only |
| 22 | Start plan | Not shown; today's one card "More with a bigger plan" names it | today's screen |
| 23 | A due customer books or walks in before the send | Drops out of the list | backend |
| 24 | A due customer installs the app | Drops out; the app reminds them | backend |

### Wording status
- Wording 1 is the come-back text in docs/policy/drafts.md (design/policy-plans). The text Meta actually received as `clozest_come_back_a` is in a project document I could not open: compare before building.
- Wordings 2 and 3 are **my drafts**: they need Pooja's check, then Meta's approval. Until then only wording 1 may show, with no choice. The link line follows the plan: `https://clozest.in/?from=<shop code>`. The privacy link in the older draft is left out here because the plan doesn't name it: Pooja to confirm.
- Template languages decide which language a customer gets; the preview must show that one, not the owner's.

### Needs from the backend
- `whatsappOk` with the new words' version; state `YES_OLD_WORDS` when the yes is older than the thank-you.
- Due list: name, last service, last visit, sorted longest away first, with the total, the month's messages left and the pack's left.
- Wordings: id, exact text per language, approved or not.
- Send: customer ids, wording id, a client id. Answer: how many go now, how many tomorrow. All or nothing on failure. Error `NOT_ENOUGH_MESSAGES {left}`.
- Result: counts and per customer `ON_THE_WAY`, `DELIVERED`, `NOT_ON_WHATSAPP`, `NOT_REACHED`, `STOPPED`, `TOMORROW`; "came back" = a visit after the message.
- Stop the ones waiting for tomorrow.
- Pack: one-time payment, 100 messages, owner only; off until Meta's 2,000-a-day level.
- Assumption to confirm with MSG91's bill: a message that fails isn't charged, so it isn't counted.

## 4. Salon sign-up, photos, level and filters

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Start while not at the salon | "I'm not at my salon now"; nothing is lost | 4.01 |
| 2 | Pick two kinds | One only; a second tap moves the choice. "Unisex Salon" covers both | 4.02 |
| 3 | Continue with nothing picked | The button is grey and says what is missing | 4.02 |
| 4 | Pick a better level than it is | Our team checks it against the photos and can correct it; the owner is told | 4.03, 4.31 |
| 5 | A brand with many branches | Brand name, which branch, how many. Each branch signs up with its own number | 4.00, 4.04 |
| 6 | Use a photo from the gallery | Not offered; the reason is under the button | 4.05, 4.06 |
| 7 | Take a dark or shaky photo | The phone says so at once, and how to fix it; "Use it anyway" stays | 4.07, 4.08 |
| 8 | Stop after one inside photo | The button counts: "1 more to go on". It is saved | 4.10b |
| 9 | Add a seventh | The add box is gone at 6 | spec only |
| 10 | Change the order, replace or remove | Tap the photo | 4.12 |
| 11 | Worry who sees the video | Said first: only our team | 4.13 |
| 12 | Stop the video too early | Stop works from 20 seconds and says so | 4.14 |
| 13 | A call comes during the video | It stops; from 20 seconds it can be kept, else again | spec only |
| 14 | Refuse the camera | Three steps, or later | 4.15 |
| 15 | Slow or no internet | Kept on the phone, goes up by itself; only Send waits for it | 4.16 |
| 16 | Close the app half way | Opens at the same step | as today |
| 17 | Change something before sending | From the check screen | 4.17 |
| 18 | Ask "how long?" | No time is promised; a notification comes | 4.18 |
| 19 | Sent back | Each wrong photo with its reason and the camera; the rest stays | 4.19, 4.20 |
| 20 | Already on Clozest | A card asks for inside photos; "Not now" hides it, the Salon tab keeps it | 4.22 |
| 21 | Replace a photo later | The old one shows until the new one is checked | 4.23 |
| 22 | A helper opens photos | Can look; only the owner changes | as today |
| 23 | Customer swipes, opens one large, goes back | Back closes the photo, not the salon | 4.24, 4.25 |
| 24 | A salon with only a front photo | No empty boxes | 4.26 |
| 25 | Filter to nothing | The button shows the number first; an empty list offers all salons | 4.28, 4.30 |
| 26 | Filter, open a salon, come back | The filter is still on, and shown as chips | 4.29 |
| 27 | Older salons with no kind or level yet | Nothing shows on their card; a filter leaves them out. The owner's card asks for both with the photos | 4.22 |

### Proposal: level names and brands
See 4.00. Recommended: **Neighbourhood, Premium, City Brand, Big Brand**. Branch numbers (3 to 9, 10 or more) are my proposal so the team can check the claim. With one number per salon in the backend (`ALREADY_HAS_SHOP`), each branch signs up by itself; our team links them under one brand name.

### Dropped from today's sign-up
- The owner's own face photo: it was "to know who to meet", and nobody visits now. Fewer steps, less personal data.
- Trade licence, the Licensed badge, "field team visits" wording, "Choose from gallery".

### Needs from the backend
- Shop: `category`, `staffRange`, `level` (asked, confirmed), `brandName`, `branchName`, `branchCount`, link to other branches.
- Photos: front 1, inside 2 to 6 in order, each with state `CHECKING`, `OK`, `SENT_BACK {reason}`; a replaced photo keeps the old one until the new one is OK. A flag that it came from the in-app camera (web cameras can't prove it fully: say so to Farhan for the risk note).
- Send back per photo, with reason codes the app turns into words in six languages.
- Salon list and page for customers: level, category, photos in order, brand and branch count; filters on category and level with a count before showing.
- Admin: approve only when every photo is good; change the level with a notice to the owner.
