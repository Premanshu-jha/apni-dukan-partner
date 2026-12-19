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
