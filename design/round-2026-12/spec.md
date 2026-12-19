# Round 2026-12: the screens

Designer: Riya (Claude in that role). Plan: ROUND-2026-12-19.md. Partner main a191d22, customer main 1ce7857, admin main fc07161.
Status: **accepted by Premanshu on 19 Dec 2026**; the choices he left to the team are written in below.
Matches the server's contract, `docs/round-2026-12/api.md` in the backend (branch feat/round-2026-12, aaafabfe). For field names, codes and limits the contract counts. What is not settled: the last section.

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
| 22 | Uses both apps, or is a helper in a salon | One chat per person, the same in the customer app and the partner app. A helper sees their own chat, never the owner's | spec only |
| 23 | Long Telugu and Hindi names, 130 % text, 360 px | Names wrap to two lines, buttons grow, nothing is cut | te-360-130 |
| 24 | Admin: find, answer, pass on and resolve | Today's Tickets list and ticket page, unchanged | 1.25, 1.26 |
| 25 | Admin: hear a voice message, see what it is about | Added on the ticket page: player, topic, the visit and its salon | 1.26, 1.27 |
| 25b | Admin: wants to know at once when someone writes | A push notification with the name and ticket number, also with the page closed; tapping opens the ticket | 1.28, 1.30 |
| 25c | Admin: said no to notifications, or a new device | "Notifications are off on this device. Turn on" stays on the list until they are on. Blocked in the browser: Turn on shows where to allow them | 1.29 |
| 25d | Admin: the page is open behind another tab | The tab's title carries the count: "(2) Clozest Admin" | 1.31 |
| 26 | Writes or calls at night | The chat says our team replies 10 AM to 7 PM; Call offers a voice message instead | 1.08b, 1.08c |
| 27 | Looks for a request from before the chat | "Your earlier requests" in Help and at the top of the chat opens today's My requests | 1.02, 1.21b |

### What each screen needs from the backend
- **One chat per person, the same in both apps.** `GET /helpdesk/chat`: the newest 30 messages, older ones with `before`, newer ones with `after`. A message has `fromSupport`, `supportName`, `body`, `at`, `files`, `requestNumber`, `topic`, `visit` and `seen`. There is no message type: what to draw comes from `files` (a voice message has `durationSeconds`). Their own messages show only "Sent" or "Seen"; the server has no "delivered".
- `POST /helpdesk/chat/messages`: `app`, `clientMessageId` (the same one when trying again, so one message only), `message` up to 5,000 characters, up to 5 `fileIds`, `topic`, `bookingId`.
- Topics. Customer app: `BOOKING` (My booking), `SALON_PROBLEM` (Problem with a salon), `OTHER` (Something else). Partner app: `BOOKING` (**A booking**), `MY_SALON` (**My salon or plan**), `OTHER` (**Something else**). A visit goes along only from the customer app, with the first two.
- The first message starts a request. After "solved", a message within 7 days opens it again and a later one starts a new one; `request.writingReopens` says which. The lines between messages are `events`: `SOLVED`, `REOPENED`, `NEW_REQUEST`, each with its number and the message it stands above.
- No email and no name are needed to write: the reply comes in the chat and as a notification.
- `GET /helpdesk/chat/state` for the Help button and its card: `unread` (counted to 100, then "99+") and `lastReply` (name, the first 120 characters, time). `PUT /helpdesk/chat/read` once they have seen it, on all their phones. Asked when the app opens or comes back, not on a timer.
- Visits to pick: coming bookings, then past ones; bookings now have `salonPhotoUrl`.
- Voice: `POST /files/ticket/voice`, up to 3 minutes and 5 MB. Photo 10 MB, video 100 MB, file 10 MB as today. 30 files a day per person. A file not sent within a day is deleted, so a message that waited longer uploads it again.
- Limits, with today's words: 60 messages an hour, 150 in 24 hours (100 without a checked email).
- Admin: the ticket shows `topic`, the visit (salon, barber, times booked, started and finished) and voice messages with their length. It opens with the newest 100 messages; when `olderMessages` is true, a "Show older messages" button stands above them (not drawn: today's secondary button). Resolving a ticket is what shows "Solved" in the chat.
- A new email or WhatsApp message to support makes no ticket; a reply to one of our emails still reaches its ticket.
- Support notifications (admin website): web push per browser, "{first name} wrote in ticket {number}", never the words of the message, a phone number or a surname. They go to the person the ticket is with, also when it is given to them; an unassigned one goes to the super admins. Once per ticket until it is read; more than 3 new at once become one ("12 tickets need you."). Also at night. Signing out stops them on that browser. At most 10 browsers a person. On an iPhone, web push works only after the website is added to the Home Screen: Turn on says so there.
- The same notifications also tell the team about call-backs, tickets running late, salons waiting for approval, refunds, payments that need a person, and security. Their words are in the contract; nothing more is drawn.
- The count on the tab is the number on today's Tickets tab.
- The chat's hours are **10 AM to 7 PM**, as for calls. They are words only: writing works at any hour.
- A salon never sees a customer's chat.

## 2. Choose a barber

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Book without caring who | "Anyone" is already chosen; nothing new to tap | 2.01 |
| 2 | Tap a barber | Times change to that barber's; the day stays if it has times | 2.02 |
| 3 | Pick a time first, then a barber | The time stays if the barber is free then, else it is taken off and the button goes grey | spec only |
| 4 | The barber has no time that day | Anyone's times, or the barber's next free day, one tap each | 2.04 |
| 5 | The barber has no time on any day shown | Only "Show anyone's times" | 2.04 without the second button |
| 6 | Nobody at all is free that day | Today's "No free times" with the next day; the barber row stays | today's screen |
| 7 | A barber who doesn't do a chosen service | Not in the server's list. If only one barber is in it, the app shows no row, also when `choose` is true | 2.05 |
| 8 | One working barber | No row (`choose` is false) | 2.05 |
| 9 | Many barbers | Slide, or "See all" from 7 | 2.11 |
| 10 | No photo | Large first letter on blue; long names wrap | 2.03 |
| 9b | Wants to know who is good at what | A rosette and one service under the name, one of this booking first, then "+1"; all of them in words in "See all" and on Confirm. A star always means rating. At large text "+1" goes first, then a long name ends in an ellipsis; a screen reader always gets the full words | 2.01, 2.07, 2.11 |
| 9c | Compares "Anyone" with one barber | "Anyone" shows every barber's times, so each time of one barber is there too | 2.01, 2.02 |
| 11 | Someone takes the time meanwhile | Said on top; the barber stays chosen | 2.06 |
| 12 | Comes back later, the barber has left | Said on top; "Anyone" chosen | 2.10 |
| 13 | Goes Back from Confirm | Barber, day and time are as they left them | spec only |
| 14 | Moves a booking with a chosen barber | Move shows that barber's times first, with the same row. Moved with "Anyone" to a time with someone else, they are no longer asking for him | same component |
| 14b | Waits for an earlier time with a chosen barber | Told only of his freed times | today's notification |
| 15 | Books again | The same barber is chosen if still there, and it shows | same component |
| 16 | The salon changes the barber | Told at once: keep, another time with the barber they chose, or cancel. No answer keeps the time. Cancelling from this card never counts as a late cancel; after "Keep" the ordinary rule counts again | 2.08, 2.09 |
| 16b | Less than an hour before | Keep or cancel; no moving, as today | 2.08b |
| 16c | Changed a second time | One card about the latest change; their first choice stays named | 2.08c |
| 16d | Opens the first notification after the second change | The same latest card | 2.08c |
| 16e | Taps Keep just as the salon changes it once more | `BARBER_CHANGED`: the booking is read again and the card shows the latest barber | 2.08c |
| 17 | Salon: see who was asked for | "Asked for Ravi" on the card and in the sheet | 2.12, 2.13 |
| 18 | Salon: give it to someone else | Free barbers who do the services; the sheet says the customer will be told | 2.14 |
| 19 | Helper gives it to someone else | Same as the owner; a barber can't | today's rights |
| 20 | Owner taps a 4th "Best at" | Quiet, with the reason | 2.16 |
| 21 | Takes a service off a barber that is in "Best at" | It leaves "Best at" too | spec only |
| 22 | Two phones edit "Best at" | The second save answers 409 `STAFF_CHANGED`: nothing is saved, the app reads the barber again and shows the list as it is now | spec only |

**Stays as today:** day chips and their colours, the time grid with its end times, offers and rewards on the times, cancelling and its rules, moving, directions, the start code, opening hours. Only what is drawn here changes.

**Small phones:** on 360x640 at least two rows of times show above the button, in all six languages, also at 130% text (checked by the build). To make that fit, at large text (about 120% and more) on a screen under 700 px high: the photos in the row are 56 px high instead of 88; the line with the salon and services, and "See all", are one step smaller (12 px before the phone enlarges them); a card with a long name is 164 px wide; the footer has 8 px above and below instead of 12. At normal text nothing changes.

### Needs from the backend
- `GET /salons/{id}/barbers?services=&date=`: `choose` (false with fewer than two working barbers) and the `barbers` who do **all** the chosen services, each with `id`, `name`, `photoUrl`, `bestAt` (id and name, 0 to 3) and `freeThatDay`.
- `GET /salons/{id}/availability` with `staffId`: only his times, and `days` coloured for him. His next free day is the first of those days that isn't full.
- Book and reschedule take an optional `staffId`; "Anyone" sends none.
- `SLOT_TAKEN` brings his nearest free times and `anyBarberFree`. `BARBER_NOT_AVAILABLE`: left, switched off, or no longer does a service (2.10). `NO_BARBER_FOR_SERVICES`: today's words.
- The customer's booking: `barber` (now), `requestedBarber`, `barberChanged` (shows the card, 2.08) and `salonPhotoUrl`. Keep is `POST /bookings/{id}/keep-barber` with the barber shown.
- The salon's appointment: `requestedStaffId` and `requestedStaffName` ("Asked for Ravi"). Giving it on is today's reassign; the customer gets `BOOKING_YOUR_BARBER_CHANGED`.
- `PUT /salon/staff/{id}/best-at` with `version` and `serviceIds`: up to 3, only services he does, the owner only.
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
- The thank-you goes once per person and salon, the day after their first completed visit, at 10:00.
- A salon's new name is checked by our team before it goes into a WhatsApp message; until then the approved one goes. The service is Clozest's own name for its kind.
- The sending itself is contract only for now: it starts after a live test message through MSG91.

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
| 5 | A brand with many branches | Brand name and which branch. Each branch signs up as its own salon and our team links them. Customers see the brand only after our team approves it | 4.00, 4.04 |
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

### Level names and brands (settled)
The four levels are **Neighbourhood, Premium, City Brand, Big Brand**: City Brand has 3 to 9 branches, Big Brand 10 or more. **Each branch signs up as its own salon and our team links them.** An owner can't link branches, and typing a brand name claims nothing. 4.00 shows the names that were compared.

**Stays as today:** the video and the owner's photo in Photos and video (4.23), services, opening hours, holidays, address and pin on the map, invitations, offers, directions and the opening hours on the salon's page, how busy a salon is and its offers on the list (under the three lines drawn).

### New words for Pooja
The line under "Your photo" no longer speaks of a visit: "A clear photo of your face. Only our team sees it, to check who runs the salon." (`register.yourPhotoHint`).

### Dropped from today's sign-up
- Trade licence, the Licensed badge, "field team visits" wording, "Choose from gallery".

### Needs from the backend
- **Being built now:** `category` (`MENS_SALON`, `BEAUTY_PARLOUR`, `UNISEX_SALON`, `SPA_WELLNESS`, `OTHER`), `staffCount` (`FROM_1_TO_2`, `FROM_3_TO_5`, `FROM_6_TO_10`, `OVER_10`; customers never see it), and the filter `GET /salons?category=`, more than one allowed.
- **Contract only for now:** level, brands, photos, dropping the licence, and the filter's number. That is everything below.
- `level` and `levelRequested`: the owner picks Neighbourhood or Premium himself, and our team can correct it; he is told the old and the new one. City Brand and Big Brand wait for our approval: until then `level` stays as it was, so a new salon shows none. `brandName`, `branchName`, and the link to the other branches, made by our team; the branch count comes from the links, never from the owner.
- Inside photos stay hidden from customers until our team has approved them.
- A changed salon name is checked by our team before it is used in WhatsApp messages; the app shows the new name at once.
- Photos: owner 1 (team only), front 1, inside 2 to 6 in order (`insidePhotoFileIds`), each with `state` `CHECKING`, `OK` or `SENT_BACK`. When a live salon changes one, customers see the approved ones until the new one is OK (`photosWaiting`). `capturedLive` is only what the app says; a person looks at every photo.
- Send back photo by photo, 1 to 3 reasons each: `BOARD_NOT_VISIBLE` (front only), `OWNER_PHOTO_UNCLEAR` (owner only), `TOO_DARK`, `SHAKY`, `SHOWS_A_FACE` (front and inside), `NOT_THIS_SALON`. The other reasons stay for the whole salon; the four licence reasons go. The app turns each into words in six languages, with how to fix it.
- Sending again while a photo is still sent back: `PHOTOS_REQUIRED` with those photos; the app goes to the first of them.
- The owner reads `PENDING_VISIT` as "being checked". The admin website keeps today's "Waiting for approval".
- Admin: Approve is refused while a photo is marked; change the level with a notice to the owner. All of it on today's shop page, no new page.

## 5. Continue with Google, for the email step (customer app)

### What people will obviously try

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Tap Continue with Google | Google's own window; then straight back to what they were doing | 5.01, 5.02, 5.03 |
| 2 | Type an email instead | As today: code by email | 5.01 |
| 3 | Close Google's window or go Back | A calm line; both ways stay | 5.04 |
| 4 | Pick an email another account has | Use a different one, or get that account back | 5.05 |
| 4b | Picks an email that isn't Gmail or Google Workspace | `GOOGLE_EMAIL_NOT_PROVEN`: `google.notProven` in the note, and they type the email instead | as 5.04 |
| 5 | Old phone, no Google services, Google down or not switched on (`SERVICE_BUSY`, `GOOGLE_SIGN_IN_OFF`) | The Google button goes; typing stays | 5.06 |
| 6 | No internet | Today's offline words; what is typed stays | as 5.06 |
| 7 | Think Google replaces the phone number | "You still sign in with your mobile number." | 5.01 |
| 8 | Signed in, email already checked | The step never shows | as today |
| 9 | Change the email later | The same button can sit on Change email; after the SMS code, as today | spec only |
| 10 | Tap twice | One window | spec only |

### Google's rules used ([branding page](https://developers.google.com/identity/branding-guidelines), read 19 Dec 2026)
Light button: fill #FFFFFF, 1 px inside stroke #747775, text #1F1F1F, Google Sans Medium 14/20, 12 px before the G, 10 px after, 12 px at the end. The G in its own colours, never alone. "Continue with Google" may be translated. It is the first and widest choice on the screen. The G drawn here is a stand-in: take the file from Google's `signin-assets.zip`. Rounded corners match ours: Google ships rectangular and pill buttons, so check the final button against its assets.

### Needs from the backend
- `POST /auth/email/google/start` gives a one-time `nonce` for 10 minutes. `POST /auth/email/google` takes Google's `idToken`, and `phoneCode` when a checked email is being replaced (`PHONE_CODE_REQUIRED`). It proves the email of someone already signed in; it never signs anyone in.
- `GOOGLE_TOKEN_INVALID`: start again with a new nonce. `EMAIL_IN_USE`: 5.05. `TOO_MANY_REQUESTS` (over 20 an hour): today's words.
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
| 5 | A word that is both ("Beard" and "Beard Studio") | One list, nearest first: the near salons with that name or service, then the names in the rest of the city | 6.01 layout |
| 6 | A name in Telugu or Hindi letters | Matches the salon's name as the owner typed it; other scripts don't match yet | spec only |
| 7 | Search from a saved place in another city | That place's city is used, and named | 6.01 |
| 8 | Filters on while searching | They apply to the whole list; chips show them | 4.29 |
| 9 | Outside any known city | The district of the nearest pincode within 50 km; else near only, as today, and no city is named | spec only |
| 10 | Too many searches, no internet, one letter | Today's words | as today |
| 11 | Open a far salon and go back | Same words, same place in the list | as today |

Needs from the backend: today's `GET /salons?q=`, one list with the same pages. `farInCity` (the city's name) is set on a salon beyond 2 km: the heading "Elsewhere in {city}" goes above the first of them. `GET /salons/city` gives the city's name for the search box and the empty answer, or null. Level, brand and branch count come later (area 4).

### What people will obviously try: yearly income (Pro, owner only)

| # | They try | What happens | Screen |
|---|---|---|---|
| 1 | Switch Months to Year | Same card; the choice is remembered on this phone | 6.05 |
| 2 | Compare with last year | The same full months only. Last year complete: January to last month. Last year partial: only the months they were here both years. None in common: no line | 6.05 |
| 3 | Go back a year, and forward | Arrows; grey where there is nothing | 6.06 |
| 4 | Tap a month | Goes to that month below, as today's chart does | as today |
| 5 | Joined in the middle of a year | Said under the chart. "Best month" and "A usual month" come from `months`, without those before approval (`beforeApproval`), the first month with us and the one still running (`soFar`) | 6.06 |
| 6 | A new salon | Says when the year comes | 6.07 |
| 7 | Read exact amounts | "See the numbers" opens the table | as today |
| 8 | Less than last year | The same line with `year.lessSame`: "{from} to {to}: ₹{diff} less than last year", in plain white, not red. No difference: no line | spec only |
| 9 | Grow or Start | Today's locked Pro card, with the year named in it; no pop-up | today's card |
| 10 | Helper or barber | No Dashboard, as today | as today |
| 11 | No internet | Today's "You're offline. These are the graphs from ..." | as today |

Calendar year, January to December. Needs from the backend: `GET /salon/dashboard/income-year?year=`, its own call, owner only and Pro only: `totalPaise`, `months`, `thisYear`, `earliestYear` (the arrows stop there; at most 5 years back), and `comparedWithYearBefore` with its months and `differencePaise`, or null (no line). The app shows the difference as it comes and never adds it up itself.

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

- All screens are in `all.html` and one page per area; each can be switched between English, Telugu and Hindi, and 360, 390, 412 and 360 with 130% text. Screenshots: `screenshots/<set>/<id>.jpg`, for en at 360, 390 and 412, hi at 360, te at 360, and te and ta at 360 with 130% text. The checks run on all six languages at 360 px: at normal text, and all but English at 130%. In the Tamil, Kannada and Marathi sets the example names are in English. Admin screens are English only.
- The build stops on an unknown word, a missing translation, a placeholder that differs, or a word that clashes with one in the app. The screenshot run checks every screen for overflow, cut text, touch targets under 48 px and contrast under 4.5 to 1. Words on photos were checked by eye.
- Exempt from 48 px: today's top bar (44 px, already live).
- New and changed words: `strings.json`, in six languages by Lakshmi; `python3 strings/check.py` checks them. Changed after her pass, for her to read once: `barber.any`, `barber.noneBody`, `barber.showAny`, `barber.taken`, `barber.gone`, `barber.giveWarn`. New after it: `year.lessSame`, `google.notProven`.
- `LATER` on a caption means not in the first release (3.10). Dashed frames marked NEW (1.25 to 1.31, 4.31) are notes to the reader, not part of the app. Landscape frames (4.14) are the phone held sideways.
- Every name of a person, salon or brand is made up, and every photo is drawn. Wordings in chats are examples.
- Not drawn, because they are today's screens: offline lists, "too many searches", pausing, plans.

## Not settled between the screens and the server

1. **Approving a salon:** the contract refuses approval while a photo is "not looked at" (`PHOTOS_NOT_CHECKED`). 4.31 has nothing to tap on a good photo, so Approve would have to count every photo that isn't marked as looked at. Arjun to say.
2. **The filter's number** ("Show 12 salons", 4.28) needs `GET /salons/count`, which is contract only, while the category filter is being built now.
3. **Level and brands** were left open in the contract until the names came. The names are settled; the server's values for them are not written yet.
4. **"Your earlier requests"** (1.02, 1.21b): the server's chat already shows the messages of all their requests, old ones too, so that row may not be needed. My advice: leave it out once this is seen working.
5. **The month they joined:** `months` marks the months before approval, but not that the first month with us is only part of one. The app has to leave it out of "Best month" and "A usual month" itself.
