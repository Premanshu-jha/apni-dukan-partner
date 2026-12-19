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
