# Notifications

When a feature asks for a notification (CLAUDE.md, "Ask whether it notifies"),
this is the model it fits into. It was decided on 2026-11-17; don't reopen it
without new facts.

## The model

- **1:1 with Novinky.** A new news row of Novinky is also a system notification
  with the same words (`src/mobile/novinkyNotifications.ts`,
  `src/utils/novinky/pushPlan.ts`). Only rows not yet read or seen are posted, and
  society rows only with their switch on. Rows found while reIS is open go quietly
  into Notification Center. Exception: Podpořit reIS rows never become
  notifications (`src/test/guards/podporitRowsStayInNovinky.test.ts`).
- **Grouped by kind.** Several rows of one kind in one sync become one summary
  notification (kinds in `pushPlan.ts`: terms, points, boxes, societies).
- **Scheduled ahead, on the device, no server.** Reminders are computed from the
  student's own data and scheduled locally, so they fire with reIS closed:
  `src/utils/deadlineReminders.ts` + `src/mobile/deadlineReminders.ts` (exam
  tomorrow, deadlines) and `src/utils/examOpeningReminders.ts` (exam sign-up opens
  in 1 h). IS shows its data only to a signed-in student, so there is no push
  server.
- **Phone and iPad only.** The extension has the bell: Chrome's `notifications`
  permission would disable reIS at update
  (`src/test/guards/desktopHasNoDeadlineReminders.test.ts`).
- **Delivery is inexact** (`isExactNotification: false`, so Android may deliver
  late). Pick the lead time so a late one is still useful.

## Where a tap leads

A tap opens what tapping the row in Novinky opens (`src/mobile/novinkyTaps.ts`):

- new exam terms, one or several: Zkoušky;
- points or a box: that subject's Záznamník when every row in the group is one
  subject, otherwise Novinky;
- a society event: that event's card;
- anything else: Novinky.

A scheduled reminder opens Zkoušky, or the subject's Záznamník for a box. Keep a
direct link wherever the group allows one; don't route a useful target through
Novinky.

## Wording

One line in the student's words, Czech and English, saying what happens, when,
and the one thing to do. An illustrative shape, not text from the code: "Přihlašování
na zkoušku z Statistiky otevírá za 1 h." / "Sign-up for the Statistics exam opens
in 1 h." It fires only while acting is still possible, and only for students it
concerns. Never promise something reIS doesn't do.
