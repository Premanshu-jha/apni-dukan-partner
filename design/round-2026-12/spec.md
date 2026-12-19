# Round 2026-12: screens for approval

Designer: Riya (Claude in that role). Plan: ROUND-2026-12-19.md. Partner main a191d22, customer main 1ce7857, admin main fc07161.
Status: all six areas drawn, waiting for the independent review. Not shown to Premanshu yet.

## 1. Support chat (customer app, partner app, admin website)

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Find help from anywhere | Every Help button opens Help, with the chat as its one big choice. Links about one visit open the chat directly | 1.01, 1.03 |
| 2 | Open it for the first time | A short hello and three tappable choices; typing straight away also works | 1.04 |
| 3 | Tap "Problem with a salon" | Pick the visit from recent visits, with photo, day and service | 1.05 |
| 4 | Has no visits | The visit step is skipped; they just write | 1.06 |
| 5 | The visit is not in the list | "Show older visits" loads them; "It is not about a visit" goes on | 1.05 |
| 6 | Picked the wrong visit | The visit card above the message box has Change | 1.07 |
| 7 | Go back half way through typing | The words stay as a draft on this phone | 1.07 |
| 8 | Send a voice message | Tap the microphone, talk, tap Stop, listen, then Send or Delete. Nothing goes out by itself | 1.09, 1.10 |
| 9 | Microphone refused | Plain steps to allow it, with typing still possible | 1.18 |
| 10 | A call comes while recording | Recording stops and what was recorded waits in the check step | spec only |
| 11 | Send a photo, video or file | One plus button, three large choices; preview before sending | 1.12 to 1.15 |
| 12 | File too big or wrong kind | Said before upload, with the limit and what to do | 1.12 to 1.15 |
| 13 | No internet | The message waits with "Waiting for internet" and goes by itself later | 1.16 |
| 14 | Sending fails | The message stays, marked "Not sent", with Send again and Delete | 1.17 |
| 15 | Tap Send twice | One message only (each has its own id) | backend |
| 16 | Reply comes while the app is closed | Notification opens the chat at the reply; a dot on Help | 1.02, 1.11 |
| 17 | Problem solved | A quiet "Solved" line; the box stays open | 1.19 |
| 18 | Write again within 7 days | Same problem opens again and says so | 1.20 |
| 19 | Write after 7 days | A new problem in the same chat, history still above | 1.21 |
| 20 | Scroll up to old messages | Older ones load; day labels split them; a "New reply" chip brings them back down | spec only |
| 21 | Two phones or two tabs | Both show the same chat; drafts stay on each phone | spec only |
| 22 | Partner: helper, not owner | A helper has their own chat and sees only their own messages | spec only |
| 23 | Long Telugu and Hindi names, 130 % text, 360 px | Names wrap to two lines, buttons grow, nothing is cut | te-360-130 |
| 24 | Admin: find, answer, pass on and resolve | Today's Tickets list and ticket page, unchanged | 1.25, 1.26 |
| 25 | Admin: hear a voice message, see what it is about | Added on the ticket page: player, topic, the visit and its salon | 1.26, 1.27 |
| 25b | Admin: wants to know at once when someone writes | A push notification with the name and ticket number, also with the page closed; tapping opens the ticket | 1.28, 1.30 |
| 25c | Admin: said no to notifications, or a new device | "Notifications are off on this device. Turn on" stays on the list until they are on. Blocked in the browser: Turn on shows where to allow them | 1.29 |
| 25d | Admin: the page is open behind another tab | The tab's title carries the count: "(2) Clozest Admin" | 1.31 |
| 26 | Writes or calls at night | The chat says our team replies 10 AM to 7 PM; Call offers a voice message instead | 1.08b, 1.08c |
| 27 | Looks for a request from before the chat | "Your earlier requests" in Help and at the top of the chat opens today's My requests | 1.02, 1.21b |

### What each screen needs from the backend
- One chat per person and app: messages in order, each `TEXT`, `VOICE` (length in seconds), `PHOTO`, `VIDEO` or `FILE`, with the sender (me, or a team member's first name), time, and delivered/seen state. Paged, newest first.
- Send takes a client id, so a repeated send makes one message. Optional `topic` (BOOKING, SALON_PROBLEM, OTHER; partner: BOOKING, MY_SALON, OTHER) and `bookingId` on the first message of a ticket.
- The ticket is made by the first message. After "solved": a message within 7 days reopens it, later it makes a new one. Both come back in the same chat as a marker line (`SOLVED`, `REOPENED`, `NEW_TICKET` with its number).
- No verified email is needed to write: the reply comes in the chat and as a notification (today Help asks for one, because the reply goes by email).
- `GET` a short state for the Help button: unread count and the last reply's first lines.
- Visits to pick: coming bookings, then past ones with salon photo, services and time (the past bookings list has all but the photo).
- Voice: up to 3 minutes; upload like today's ticket files. Photo 10 MB, video 100 MB, file 10 MB as today.
- Admin: today's ticket answers plus `topic`, the linked visit (salon, times booked, started and finished, barber), and voice files with their length. Resolving a ticket is what shows "Solved" in the chat.
- Support notifications (admin website): web push per device, title "{name} wrote in ticket {number}", never the words of the message. Goes to the person the ticket is with; an unassigned one goes to the super admins. One per ticket, replaced when they write again; none for our own notes and replies. Signing out stops them on that device. On an iPhone, web push works only after the website is added to the Home Screen: Turn on says so there.
- The count on the tab is the number on today's Tickets tab.
- Reply hours (10 AM to 7 PM) are today's **call** hours: the manager confirms that chat replies keep them too.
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
| 9b | Wants to know who is good at what | A rosette and one service under the name, one of this booking first, then "+1"; all of them in words in "See all" and on Confirm. A star always means rating. At large text "+1" goes first, then a long name ends in an ellipsis; a screen reader always gets the full words | 2.01, 2.07, 2.11 |
| 9c | Compares "Any barber" with one barber | Any barber shows every barber's times, so each time of one barber is there too | 2.01, 2.02 |
| 11 | Someone takes the time meanwhile | Said on top; the barber stays chosen | 2.06 |
| 12 | Comes back later, the barber has left | Said on top; any barber chosen | 2.10 |
| 13 | Goes Back from Confirm | Barber, day and time are as they left them | spec only |
| 14 | Moves a booking with a chosen barber | Move shows that barber's times first, with the same row | same component |
| 15 | Books again | The same barber is chosen if still there, and it shows | same component |
| 16 | The salon changes the barber | Told at once: keep, another time with the barber they chose, or cancel. No answer keeps the time. Cancelling here never counts as a late cancel | 2.08, 2.09 |
| 16b | Less than an hour before | Keep or cancel; no moving, as today | 2.08b |
| 16c | Changed a second time | One card about the latest change; their first choice stays named | 2.08c |
| 16d | Opens the first notification after the second change | The same latest card | 2.08c |
| 17 | Salon: see who was asked for | "Asked for Ravi" on the card and in the sheet | 2.12, 2.13 |
| 18 | Salon: give it to someone else | Free barbers who do the services; the sheet says the customer will be told | 2.14 |
| 19 | Helper gives it to someone else | Same as the owner; a barber can't | today's rights |
| 20 | Owner taps a 4th "Best at" | Quiet, with the reason | 2.16 |
| 21 | Takes a service off a barber that is in "Best at" | It leaves "Best at" too | spec only |
| 22 | Two phones edit "Best at" | The last save wins, and the other phone shows it on its next read | spec only |

**Stays as today:** day chips and their colours, the time grid with its end times, offers and rewards on the times, cancelling and its rules, moving, directions, the start code, opening hours, earlier-time alerts. Only what is drawn here changes.

**Small phones:** on 360x640 at least two rows of times show above the button, also in Telugu at 130% (checked by the build).

### Needs from the backend
- Barbers for a salon and a set of services: id, name, photo, `bestAt` (0 to 3 service ids), and whether each has any free time on the day asked.
- Free times with an optional `staffId`; the next free day for that barber.
- Book and move take an optional `staffId` and keep `askedFor` on the booking; without it, today's choice of barber.
- Codes: `BARBER_NOT_AVAILABLE` (left, switched off or no longer does a service), `SLOT_TAKEN` as today.
- Giving an asked-for booking to another barber sends the customer a notification and sets `barberChange {from, to, answered}`; answers KEEP, MOVE, CANCEL; cancel from there is free.
- Staff: `bestAt` up to 3, only services the barber does; the owner only.
- The barber's photo is now seen by customers, so the partner screen asks the owner to ask the barber first.

## 3. Walk-ins and WhatsApp (partner app, Grow, Pro and the trial)

WhatsApp keeps working as in today's app (Premanshu, 19 Dec, 17:49 and 17:50): every message goes **by itself** when it is due. The owner sends nothing and chooses no words. This area only changes words and the look of the question.

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Add a walk-in with a number | The question shows, not ticked. No number, or Start: no question (today) | 3.01 |
| 2 | Tick it | "Add birthday" appears, optional | 3.02, 3.03 |
| 3 | Tick, then change the number | The tick and the birthday clear (today) | today's screen |
| 4 | The customer said yes before the thank-you was added | Ask again. Their older yes still covers reminders and birthday wishes | 3.04 |
| 5 | Said yes to these words already | One line, no tick (today) | today's screen |
| 6 | The customer asks "what will you send me?" | "See the messages they get": the two exact messages, to read or show | 3.05, 3.06 |
| 7 | The owner asks "do I have to send them?" | The same sheet says they go by themselves | 3.05 |
| 8 | Keep a later time for a walk-in | No WhatsApp 1 hour before any more, so that line goes | 3.07 |
| 9 | Look at a customer | The WhatsApp row says what they said yes to | 3.08 |
| 10 | Look at what the plan gives | The thank-you is in the words | 3.09 |
| 11 | Replied STOP, month used up, number busy | Today's words, unchanged | today's screens |
| 12 | A helper adds the walk-in | The same question (today) | 3.01 |

### The messages
`lib/templates.mjs` holds them exactly as submitted to Meta on 19 Dec. They show in the language Meta approved, whatever the app's language. The birthday text is not shown word for word, because it has not been submitted yet.

### Words that change in today's app
- `day.walkInWaOk` (the tick), `plans.fRemindersHowWa`.
- `day.walkInKeptWa` ("They get a WhatsApp reminder 1 hour before") is removed, in Today.tsx.
- A yes given to the words before this round shows `remind.waOldWords` at the counter and `remind.rowOldWords` on the customer's page. `walkInWaOld` and `waYesOld` stay for the oldest yeses (reminders only).
- For Pooja: the partner privacy text `privacy.shareWhatsApp` names 360dialog and "reminders and birthday wishes"; it needs MSG91 and the thank-you.

### Needs from the backend
- The new words' version for `whatsappOk`, and a state for a yes given to the words before it.
- The 1-hour WhatsApp reminder is no longer sent.
- A salon's new name is checked by our team before it goes into a WhatsApp message.

### Dropped on 19 Dec (drawn in 63b2b41, not to be built)
"Time to remind 12 customers" on Today; the list with select all; choosing a message; Send to all; the screens after sending and who got it; the daily limit and stopping the rest; fewer left than picked; nobody to remind; the helper's view of a used-up month. The extra pack (3.10) is kept for later.

## 4. Salon sign-up, photos, level and filters

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Start while not at the salon | "I'm not at my salon now"; nothing is lost | 4.01 |
| 2 | Pick two kinds | One only; a second tap moves the choice. "Unisex Salon" covers both | 4.02b |
| 3 | Continue with nothing picked | The button is grey and says what is missing | 4.02 |
| 4 | Pick a better level than it is | Our team checks it against the photos and can correct it; the owner is told | 4.03, 4.31 |
| 5 | A brand with many branches | Brand name and which branch. Each branch signs up with its own number. Customers see the brand only after our team approves it | 4.00, 4.04 |
| 5b | Wonder why we want their own photo | Said on the screen: only our team sees it, to check who runs the salon | 4.04b, 4.04c |
| 6 | Use a photo from the gallery | Not offered; the reason is under the button | 4.05, 4.06 |
| 7 | Take a dark or shaky photo | The phone says so at once, and how to fix it; "Use it anyway" stays | 4.07, 4.08 |
| 8 | Stop after one inside photo | The button counts: "1 more to go on". It is saved | 4.10b |
| 9 | Add a seventh | The add box is gone at 6 | spec only |
| 10 | Change the order, replace or remove | Tap the photo | 4.12 |
| 11 | Worry who sees the video | Said first: only our team | 4.13 |
| 12 | Stop the video too early | A mark at 20 seconds; Stop turns red there and says so. Close works at any time | 4.14, 4.14b |
| 12b | Not happy with the video | Play it, keep it or take it again; nothing goes until kept | 4.14c |
| 12c | Hold the phone upright for the video | The app asks to turn it sideways before recording starts | spec only |
| 13 | A call comes during the video | It stops; from 20 seconds it can be kept, else again | spec only |
| 14 | Refuse the camera | Three steps, or later | 4.15 |
| 15 | Slow or no internet | Kept on the phone, goes up by itself; only Send waits for it | 4.16 |
| 16 | Close the app half way | Opens at the same step | as today |
| 17 | Change something before sending | Name, kind and photos, address, pin, services, hours, owner, people and video each have their own Change, and come back here | 4.17 |
| 18 | Ask "how long?" | No time is promised; a notification comes | 4.18 |
| 19 | Sent back | Each wrong photo, the owner's too, with its reason and the camera; pin, address or hours with the reason and Change; the rest stays | 4.19, 4.19b, 4.19c, 4.20 |
| 19b | Our team: one photo is wrong | Send back on that photo only, with its reasons; nothing to tap on good ones. Approve is off while one is marked; Undo takes the mark off | 4.31, 4.31b, 4.31c |
| 20 | Already on Clozest | One slim row under the day's bookings opens kind, level and inside photos; gone when done, and always in the Salon tab. Never two such rows on Today | 4.22, 4.22b |
| 21 | Replace a photo later | The old one shows until the new one is checked | 4.23 |
| 22 | A helper opens photos | Can look; only the owner changes | as today |
| 23 | Customer swipes, opens one large, goes back | Back closes the photo, not the salon | 4.24, 4.25 |
| 24 | A salon with only a front photo | No empty boxes | 4.26 |
| 25 | Filter to nothing | The button shows the number first; an empty list offers all salons | 4.28, 4.30 |
| 26 | Filter, open a salon, come back | The filter is still on, and shown as chips | 4.29 |
| 27 | Older salons with no kind or level yet | Nothing shows on their card; a filter leaves them out. The owner's card asks for both with the photos | 4.22 |

### Proposal: level names and brands
See 4.00. Recommended: **Neighbourhood, Premium, City Brand, Big Brand**. Branch numbers (3 to 9, 10 or more) are my proposal so the team can check the claim. With one number per salon in the backend (`ALREADY_HAS_SHOP`), each branch signs up by itself; our team links them under one brand name.

**Stays as today:** the video and the owner's photo in Photos and video (4.23), services, opening hours, holidays, address and pin on the map, invitations, offers, directions and the opening hours on the salon's page, how busy a salon is and its offers on the list (under the three lines drawn).

### New words for Pooja
The line under "Your photo" no longer speaks of a visit: "A clear photo of your face. Only our team sees it, to check who runs the salon." (`register.yourPhotoHint`).

### Dropped from today's sign-up
- Trade licence, the Licensed badge, "field team visits" wording, "Choose from gallery".

### Needs from the backend
- Shop: `category`, `staffRange`, `level` (asked, confirmed), `brandName`, `branchName`, link to other branches (the branch count comes from the links or our team, never typed by the owner). A brand level shows to customers only after our approval; until then the card shows no level.
- Inside photos stay hidden from customers until our team has approved them.
- A changed salon name is checked by our team before it is used in WhatsApp messages; the app shows the new name at once.
- Photos: owner 1 (team only), front 1, inside 2 to 6 in order, each with state `CHECKING`, `OK`, `SENT_BACK {reason}`; a replaced photo keeps the old one until the new one is OK. A flag that it came from the in-app camera (web cameras can't prove it fully: say so to Farhan for the risk note).
- Send back with a **reason per photo** (today `reasonCodes` are for the whole shop): photo id plus codes `OWNER_PHOTO_UNCLEAR`, `BOARD_NOT_VISIBLE`, `TOO_DARK`, `SHAKY`, `SHOWS_A_FACE`, `NOT_THIS_SALON`. The other reasons stay for the whole shop; the four licence reasons go. The app turns each into words in six languages, with how to fix it.
- Salon list and page for customers: level, category, photos in order, brand and branch count; filters on category and level with a count before showing.
- Admin: Approve is refused while a photo is marked; change the level with a notice to the owner. All of it on today's shop page, no new page.

## 5. Continue with Google, for the email step (customer app)

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Tap Continue with Google | Google's own window; then straight back to what they were doing | 5.01, 5.02, 5.03 |
| 2 | Type an email instead | As today: code by email | 5.01 |
| 3 | Close Google's window or go Back | A calm line; both ways stay | 5.04 |
| 4 | Pick an email another account has | Use a different one, or get that account back | 5.05 |
| 5 | Old phone, no Google services, Google down | The Google button goes; typing stays | 5.06 |
| 6 | No internet | Today's offline words; what is typed stays | as 5.06 |
| 7 | Think Google replaces the phone number | "You still sign in with your mobile number." | 5.01 |
| 8 | Signed in, email already checked | The step never shows | as today |
| 9 | Change the email later | The same button can sit on Change email; after the SMS code, as today | spec only |
| 10 | Tap twice | One window | spec only |

### Google's rules used ([branding page](https://developers.google.com/identity/branding-guidelines), read 19 Dec 2026)
Light button: fill #FFFFFF, 1 px inside stroke #747775, text #1F1F1F, Google Sans Medium 14/20, 12 px before the G, 10 px after, 12 px at the end. The G in its own colours, never alone. "Continue with Google" may be translated. It is the first and widest choice on the screen. The G drawn here is a stand-in: take the file from Google's `signin-assets.zip`. Rounded corners match ours: Google ships rectangular and pill buttons, so check the final button against its assets.

### Needs from the backend
- An endpoint that takes Google's ID token, checks audience, issuer, expiry and `email_verified`, and sets the email. Answers: the user, `EMAIL_IN_USE`, `GOOGLE_TOKEN_INVALID`, `SERVICE_BUSY`.
- Only the email is kept: no Google name, photo or id.
- The privacy policy has to name this: Pooja.

## 6. City-wide name search, and yearly income

### What people will obviously try: search

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Type a salon's name | Near ones first, then the rest of the city with area and distance | 6.01 |
| 2 | A salon that is only far away | Found, and said to be far | 6.02 |
| 3 | A name that isn't there | Spelling tip, all near salons, ask us to add it | 6.03 |
| 4 | A service word | Near only, with one line on how to reach the city | 6.04 |
| 5 | A word that is both ("Beard" and "Beard Studio") | Near salons with the service first, then names in the city | 6.01 layout |
| 6 | A name in Telugu or Hindi letters | Matches the salon's name as the owner typed it; other scripts don't match yet | spec only |
| 7 | Search from a saved place in another city | That place's city is used, and named | 6.01 |
| 8 | Filters on while searching | They apply to both groups; chips show them | 4.29 |
| 9 | Outside any known city | The nearest city's district; else near only, as today | spec only |
| 10 | Too many searches, no internet, one letter | Today's words | as today |
| 11 | Open a far salon and go back | Same words, same place in the list | as today |

Needs from the backend: for `q`, the salons within 2 km by name or service, and the salons in the point's city by name, each with distance, area, level, category, brand and branch count; which city it used; paging for the second group.

### What people will obviously try: yearly income (Pro, owner only)

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Switch Months to Year | Same card; the choice is remembered on this phone | 6.05 |
| 2 | Compare with last year | The same full months only. Last year complete: January to last month. Last year partial: only the months they were here both years. None in common: no line | 6.05 |
| 3 | Go back a year, and forward | Arrows; grey where there is nothing | 6.06 |
| 4 | Tap a month | Goes to that month below, as today's chart does | as today |
| 5 | Joined in the middle of a year | Said under the chart; the usual month counts only full months | 6.06 |
| 6 | A new salon | Says when the year comes | 6.07 |
| 7 | Read exact amounts | "See the numbers" opens the table | as today |
| 8 | Less than last year | Same line with "less", in plain white, not red: ₹{diff} less than by this day in {year} | spec only |
| 9 | Grow or Start | Today's locked Pro card, with the year named in it; no pop-up | today's card |
| 10 | Helper or barber | No Dashboard, as today | as today |
| 11 | No internet | Today's "You're offline. These are the graphs from ..." | as today |

Calendar year, January to December. Needs from the backend: `year` in the dashboard answer: twelve month amounts, total, the two sums for the months compared and which months they are, first month, which years exist. Today it sends the last 6 months or so only.

## Reading aloud, focus and keyboard (all areas)

- **Opening a sheet** moves focus to its title; closing it, by X, Cancel, Back or Escape, gives focus back to what opened it. Nothing behind a sheet can be reached.
- **Opening a camera or a full photo** moves focus to its hidden heading ("The front of your salon", "Photo 2 of 5"). After taking a photo, focus goes to the result ("Too dark to see your salon"), then the first button.
- **Chat:** opens with focus on the screen title, not the keyboard. A new message is read out politely and never moves focus. After Send, focus stays in the message box; after Delete on a failed one, on the box too. Recording: focus goes to Stop, then to Play.
- **Choosing a barber:** focus stays on the card; "times changed" is read out politely.
- **Filter:** the button says "Filter, 2 on". Taking a filter off moves focus to the next one, or to the Filter button.
- **A photo taken again** in "things to fix": focus goes to the next thing to fix, or to Send again.
- Groups (kind, people, level, barbers, times, services) have names. Voice messages say their length, and their button says Play or Pause. X buttons say what they close or clear.
- Motion (spinners, the recording dot) stops with the phone's reduced-motion setting.

## Counting, checks and what is not drawn

- All screens are in `all.html` and one page per area; each can be switched between English, Telugu and Hindi, and 360, 390, 412 and 360 with 130% text. Screenshots: `screenshots/<set>/<id>.jpg`, for en at 360, 390 and 412, hi at 360, te at 360 and te at 360 with 130% text. Admin screens are English only.
- The build stops on an unknown word, a missing translation, a placeholder that differs, or a word that clashes with one in the app. The screenshot run checks every screen for overflow, cut text, touch targets under 48 px and contrast under 4.5 to 1. Words on photos were checked by eye.
- Exempt from 48 px: today's top bar (44 px, already live).
- New and changed words: `strings.json`, with Hindi and Telugu **drafts** for Lakshmi to check; Kannada, Marathi and Tamil are marked TO TRANSLATE.
- `LATER` on a caption means not in the first release (3.10). Dashed frames marked NEW (1.25 to 1.31, 4.31) are notes to the reader, not part of the app. Landscape frames (4.14) are the phone held sideways.
- Every name of a person, salon or brand is made up, and every photo is drawn. Wordings in chats are examples.
- Not drawn, because they are today's screens: offline lists, "too many searches", pausing, plans.
