# Privacy Policy for reIS

**Last Updated: 2 December 2026**

reIS is a student-built project that simplifies the Mendel University in Brno
Information System (IS Mendelu). It is a browser extension (Chrome, Edge,
Firefox) and a mobile app (Android, iPhone, iPad). It is not an official
application of Mendel University.

## Your academic data stays on your device

Your name, personal number, study details, timetable, grades, assessment, exam
dates, courses, materials and submission folders are fetched from MENDELU using
your own session — the way your browser would — and kept on your device.
**None of it reaches us, apart from group labels on the daily count below — your school, your
faculty and your study programme's base code — and an IS page you choose to send us after seeing
it cleaned (see *An IS page you send* below), which we delete within 30 days. We run no server
that holds it otherwise.** It moves only between
your device and MENDELU, both ways, since signing up for an exam sends it back.
Uninstalling removes the local copy.

You sign in on IS Mendelu's own page; your password goes straight to
`is.mendelu.cz` and **reIS never sees it**. The session token is kept encrypted
(Android Keystore; iOS Keychain, **never synced to iCloud or another device**;
a normal cookie in the extension). Signing out deletes it.

**Nothing about an error is ever sent on its own**, from any surface, on any
platform. When you report a problem you may choose to attach technical details
yourself — see *Report attachments* below.

## What we do send

<!-- BEGIN generated:flows (npm run privacy:generate) -->
| what | when | what it carries |
|---|---|---|
| Daily count | once a day | a random install identifier — a UUID that stays the same on this installation and is not derived from you; your name, student number or IS account are never sent with it. Counts **installs, not people**, plus school (e.g. MENDELU, VŠE), platform and app version (e.g. 5.4.1) as group labels, and at MENDELU also faculty and study programme (e.g. B-OI). At any other school reIS works with, the school is the only label derived from you. The feature counters below carry the same identifier, so in our database all of these records, on any day, can be matched to one another and to these labels per installation. Novinky questions do not. |
| Feedback | you press send | your message, any contact detail you type, the screen name, app version, browser, window size, platform and OS version (no device model), and the school whose IS you sent it from (e.g. MENDELU, VŠE) |
| Report attachments | only what you add to a report, when you press send | a **screenshot you pick** yourself, re-encoded on your device so photo metadata and location are removed; and, **only if you choose it** (tick the box, or press *Send with technical details* on a bug report), the recent reIS errors and warnings from this session, with link parameters, email addresses, long numbers and coordinates already blanked out, plus platform, OS version, language and sync status. **Not linked to the install identifier.** |
| An IS page you send | only when you press *Send* after seeing it (on a screen reIS could not read, ticked on a bug report, or *Help reIS with your school* in Profile at a school reIS reads only through the shared UIS logic) | the IS page behind that screen, or the pages reIS reads at your school that it could load (at most twelve and 8 MB together), **each cleaned on your device first**: your name, student number, login, e-mail, study ids and date of birth are replaced, other people become "Osoba 1, 2, …", e-mail addresses and phone numbers are removed, and scripts and link tokens are taken out. Free text (a thesis title, a teacher's note) cannot be cleaned automatically, which is why you see the cleaned page before sending. Sent with the page name and school, **not linked to the install identifier**. **Deleted after 30 days** at most; the report it came with is kept 2 years. |
| Society post view or click | you open one | a post id |
| Map event opened | you open an event on the campus map | that event's id and nothing else — a counter on the event, with no identifier of yours attached |
| Novinky question seen or answered | a question from reIS is on your screen in Novinky, or you tap one of its buttons | that question's id and which button you tapped — a counter on the question, with no identifier of yours attached. Your device remembers that it answered; we cannot tell who did |
| A school's IS pages sent | you send us the IS pages reIS reads at your school, from Profile | the random install identifier, the school and the fixed `school_pages_sent` label |
| IS page sent | you send us an IS page reIS could not read, from that screen | the random install identifier, the school and the fixed `page_sent` label |
| Map used for 3 seconds | at most once a day, after three seconds on the map | the random install identifier, the school and the fixed `map_dwell_3s` label |
| eduroam network configured | the app itself saves the eduroam network (phone) | the random install identifier, the school and the fixed `eduroam_wifi_configured` label |
| eduroam profile handed over | a profile is prepared for you to install (Mac, Windows) | the random install identifier, the school and the fixed `eduroam_profile_delivered` label. We cannot see whether you go on to install it |
| Week view used | when the calendar shows the week (phone, iPad), once per app session; stored as one row per install per day | the random install identifier, the school and the fixed `calendar_week_view` label |
| Screen opened | when the calendar, Zkoušky, Předměty, Studijní plán, Jídelníček, search, Vývěska, Novinky, Doklady, ISIC, the library card on the map, Stáže, the Podpořit reIS sheet or Registrace (mobile app) is shown, once per app session (again only if a send fails); stored as one row per install, per screen, per day | the random install identifier, the school and one fixed label naming the screen (`screen_calendar`, `screen_subjects`, `screen_menu`, `screen_search`, `screen_bulletin`, `screen_notifications`, `screen_internships`, `screen_exams`, `screen_study_plan`, `screen_documents`, `screen_isic`, `screen_library`, `screen_support`, `screen_registration`) — nothing about what was on it, whether you bought anything, what you searched for or how long you stayed |
| Venue opened | you open the card of S-klub Pixie or of Design Lab MENDELU on the map, tap a category of its menu, tap its directions or Instagram button, or (S-klub only) see its tab in the Jídelníček, once per app session for each; stored as one row per install per day for each | the random install identifier, the school and a fixed label naming the venue and what you did (`venue_sklub_card`, `venue_sklub_menu`, `venue_sklub_link`, `venue_sklub_lunch`, `venue_designlab_card`, `venue_designlab_menu`, `venue_designlab_link`). We count how many installs did it, which the venue is told as a number; we never tell the venue who, which category or which link, and we cannot see what you do in the map app or on Instagram |
| Study room booked | you book a study room from the library card on the map (mobile app), once per app session; stored as one row per install per day | the random install identifier, the school and the fixed `library_booking_made` label. We never see which room, which hours or any booking detail, and the booking itself goes from your phone to the library, not through us |
| Partner programme opened | you tap the card of a partner programme or one of its open positions in Stáže (today "Cesta s EY" and one EY position in Brno), once per app session for each card; stored as one row per install per day for each card | the random install identifier, the school and a fixed label naming the programme or position (`internship_click_ey`, `internship_click_ey_brno`). We count how many installs tapped, which the partner is told as a number; we never tell the partner who, and we cannot see what you do on its website |
| New version opened | you tap "Nová verze reISu" in Novinky (mobile app), once per app session; stored as one row per install per day | the random install identifier, the school and the fixed `app_update_opened` label. We cannot see whether you go on to update |
| Study link opened | you tap one of the links that are shown only to students of the faculties and programmes reIS has chosen (today the "Studijní opory" link to mendelu.app under Předměty, and, in your profile, the Discord server of your programme for Otevřená informatika and Administrace IS/ICT), once per app session; stored as one row per install per day | the random install identifier, the school and a fixed label naming the link (`study_aids_click_mendelu_app`, `study_aids_click_discord_b_oi`, `study_aids_click_discord_b_aii`). We count how many installs tapped, which whoever runs the site may be told as a number; we never tell them who, and we cannot see what you do on the website or on Discord |
| reIS in Claude guide opened | you open the guide from the "reIS v Claude" row in Novinky (browser extension, shown only to students of the programmes it launches to), once per app session; stored as one row per install per day | the random install identifier, the school and the fixed `reis_for_claude_guide_opened` label. We cannot see whether you go on to install it, or anything you ask Claude |
| Fixed version explained | reIS marked your version as broken by a change in IS and the mobile app shows the window explaining it (at most twice), or you tap its Update button or the one on an empty Předměty or Zkoušky, once per app session; stored as one row per install per day | the random install identifier, the school and one fixed label (`critical_update_shown`, `critical_update_opened`). We cannot see whether you go on to update |
| Project data line opened | you tap the "Data pro projekt" line above the open odevzdávárny of any subject (shown only to students of Otevřená informatika and Aplikovaná informatika), once per app session; stored as one row per install per day | the random install identifier, the school and the fixed `project_data_opened` label. We cannot see which subject or box, and nothing about what you do with the data |
| Store rating asked | the mobile app asks your phone for its own app-store rating dialog, which it does only after you register for an exam on your first attempt at it, or after you have read files in reIS's reader several times (both once you have used the app on several different days over more than a week), or when you open the app after using it on three different days within a week, and in any case at most once in 120 days, stored as one row per install per day | the random install identifier, the school and one fixed label (`store_review_asked_exam`, `store_review_asked_file`, `store_review_asked_open`). We count that reIS asked, never whether your phone showed the dialog or whether you rated |
| Toolbar popup used | you open reIS's toolbar popup in the browser extension, tap its "Otevřít reIS v IS", or switch reIS on at a school other than MENDELU by letting it use that school's IS, at most once while reIS's background stays awake; stored as one row per install per day for each label, with a count of how often | the random install identifier, the school the popup is about and one fixed label (`screen_popup`, `popup_open_is`, `school_enabled`). We cannot see which page you were on |
| Subjects sent to registration | reIS sends the subjects you picked to IS's subject registration when your faculty's registration in IS opens (or, if reIS was closed then, when you next open Registrace), once per app session; stored as one row per install per day | the random install identifier, the school and the fixed `registration_send` label. We see only whether a send ended with a subject added, refused or left unanswered, never which subjects, how many, or IS's reason |
| Exception request sent | you send IS a request for an exception on a full subject from reIS (IS e-mails it to the subject guarantor); counted once per app session and stored as one row per install per day | the random install identifier, the school and the fixed `registration_exemption_send` label. We never see which subject, what you wrote, or what the guarantor answers |
| Registration outcome (mobile app) | a send of your picked subjects to IS ends with a subject added, one refused or one IS did not answer, or goes out more than two minutes after your registration opened because reIS was closed or asleep then, once per app session for each label; stored as one row per install per day | the random install identifier, the school and one fixed label (`registration_added`, `registration_refused`, `registration_unsent`, `registration_send_late`). We see only whether a send ended with a subject added, refused or left unanswered, never which subjects, how many, or IS's reason, and of a late send only that it was late, never when |
| Map: how you got there | you bring up the campus map from a lesson's room, from its own tab, from a teacher's office (mobile app), from an event outside the map (a Novinky row, a notification, the calendar's events of a day) or with its search for a room; you open an event on the map; or a lesson's room you show there has no floor plan on the map. Once per app session for each label; stored as one row per install per day | the random install identifier, the school and one fixed label (`map_from_lesson`, `map_from_tab`, `map_from_person`, `map_from_event`, `map_room_searched`, `map_event_opened`, `map_room_not_on_plan`). We never see which room, building, person or event, or what you searched for. `map_event_opened` says that you opened an event, never which: the per-event map count carries no identifier at all, and the two are kept apart |
| Practice test opened | you open one of IS's practice tests (Cvičné testy) from a subject, once per app session; stored as one row per install per day | the random install identifier, the school and the fixed `practice_test_opened` label. We never see which subject or test, or how you did in it |
| Notifications on and tapped (mobile app) | the app starts or you return to it while the phone's notifications for reIS are switched on (counted once a day), or you tap one of reIS's notifications (once per app session for each kind); stored as one row per install per day | the random install identifier, the school and one fixed label (`notifications_granted`, `notification_tapped_exam`, `notification_tapped_novinky`, `notification_tapped_deadline`). We count the kind of notification (an exam reminder, Novinky or a deadline), never which one, its text, or when it arrived or was tapped |
| Library study-room booking (mobile app only) | you book or cancel a study room | your name, MENDELU e-mail, student number and faculty code, sent from your device straight to the library's Microsoft Bookings (MENDELU's tenant), never through reIS |
| Checking for a newer version (mobile app only) | the app starts or you return to it | iPhone and iPad: reIS's app id, to Apple's public App Store lookup. Android: the Play Store app on your phone is asked. Nothing about you; the store sees your device's IP address, as it does for any app |
<!-- END generated:flows -->

Which partner company you are shown, if any, is decided on your device from your
faculty and study programme. Partners never receive anything about you; they see
only aggregate counts of views, clicks and map views for their own events, and,
for a programme shown under Stáže, how many installs opened it. The study-aids
link under Předměty is shown to the faculties and programmes reIS chooses, again
decided on your device; its author is told only how many installs tapped it.

In the Firefox extension each of these is optional and Firefox asks you for it:
the usage count and counters follow the technical-data switch in `about:addons`,
and a report asks for consent when you press send.

Nothing else. Feedback is read by the developers and passed to nobody. Report
attachments are kept for **2 years** after the report, also once it is
resolved, and then deleted automatically; we delete them sooner when you ask.

**Your network address is not recorded** — this version writes straight to the
database, which cannot see your connection. Versions released before September
2026 store a salted hash of it for up to an hour to limit the form; never the
address, never beside your message. That component goes when those versions do.

Extension versions up to 5.4.1 also show a satisfaction rating once a semester.
If you rate, your rating is sent with the same random install identifier as the
daily count. Current versions ask in Novinky instead, without the identifier, and
the rating goes when those versions do.

*Lawful basis: legitimate interest, GDPR Art. 6(1)(f) — knowing the project is
used, and fixing what you report. Report attachments: your consent, Art. 6(1)(a),
given by adding them; withdraw it by writing to us and we delete them.*

## Who else reIS talks to

**IS Mendelu** receives your academic data, authenticated as you — it is the
university's own system and the only recipient of it. **jsDelivr** serves public
course-difficulty statistics; no identifier is sent, though the set of subjects
requested does reveal which courses you take. **Supabase** hosts reIS's own
database — infrastructure, not a recipient doing anything of its own.

**WebISKAM** (the university's accommodation and canteen system) receives, only
in the mobile app (Android, iPhone, iPad) and only when you ask for your ISIC
balance, a top-up or a dorm payment, the MENDELU sign-in you make on MENDELU's own page — your
password goes to MENDELU, never to reIS. reIS keeps the sign-in encrypted on your
device; while you are signed in the device's own web-cookie store holds it too,
like any browser, and signing out deletes both. The balance and your open dorm
payments (pohledávky) are shown, never stored. To pay one, reIS opens WebISKAM's
own page with its pay dialog up; you confirm it there, and reIS sends no payment. A top-up sends WebISKAM the amount you typed and whether you chose card or
Google Pay, so it can create the payment; it then opens **GoPay**'s payment page
in your device's browser view, and your card or Google Pay details go to GoPay
and never to reIS.

**S-klub Pixie** (`sklubpixie.cz`), the café in budova Z, serves its public
daily menu page, which reIS reads at startup (and again when you return to the
app, if the menu is over ten minutes old) to show the café's lunch in the
Jídelníček and on its map card. The request carries no reIS identifier, sign-in
or academic data; like any web request, it shows S-klub's server your IP address
and app version.

**Microsoft Bookings** (the library's booking system, in MENDELU's Microsoft
tenant) receives, only in the mobile app (Android, iPhone, iPad) and only when you
reserve or cancel a library study room, your name, MENDELU e-mail, student number
and faculty code, which is what the library asks for, plus a short marker ("reIS")
so the librarians can tell the booking came from the app. The request goes from
your device straight to the library's booking page, never through reIS, and
Microsoft e-mails you the confirmation or the cancellation. The app keeps the
booking's cancellation key and a calendar entry on your device only. Looking at
which rooms are free sends the room and the dates, nothing about you.

**Supporting reIS (mobile app only).** On a phone or an iPad you can pay reIS a
small amount (49, 99 or 249 Kč) for a supporter badge that lasts 30 days and that
only you see, on your own Profil. Apple (App Store) or Google (Google Play) takes
the payment in its own sheet, under its own privacy policy; reIS never sees your
card, your name or your store account. The app keeps only the date the badge
ends and, on Android, Google Play's references to your support purchases (so
none is counted twice), on your device. To show the badge, the app also asks
your phone's own store, without you tapping anything, for your support
purchases when it starts and when you return to it; that request goes to Apple
or Google, not to reIS. Nothing about the purchase is sent to reIS on its own:
no "this install paid", no amount, no receipt. (A problem report you choose to
send with technical details may name a purchase step that failed, never an
amount or account.) The only counter is that the Podpořit reIS
sheet was opened (the feature counters above). On iPhone and iPad the store
remembers the purchase, so the badge comes back by itself after a reinstall or
on a new device with the same Apple ID; on Android the badge is stored only on
that phone.

We do **not** sell or trade your personal information, and transfer it to no one
else.

## Permissions

**Android:** internet; notifications (what is new in Novinky — a new exam
date, new points, a new submission box, society events and school notices,
which you can switch off in Nastavení — reminders of your exams and deadlines,
and a finished download); network state, so the background check below runs
only while the phone is online; running at startup and keeping the device awake
briefly, which come with the same notifications library; Wi-Fi state, only for
optional one-tap eduroam, where Android's own dialog saves the network.
Google Play Billing (`com.android.vending.BILLING`), only so you can buy the
supporter badge; it asks you for nothing, and Play's own sheet takes the payment.
Writing to the calendar (`WRITE_CALENDAR`), only when you tap "Do kalendáře"
on a society event: Android asks you first, then its own calendar editor opens
with the event filled in and saves it only if you confirm. reIS never reads
your calendar (the read permission is removed) and sends nothing about it.

**Android background check:** at most every 15 minutes (less often when the
phone saves battery), while reIS is closed and the phone is online, the app asks IS Mendelu — with the sign-in you already gave
it, exactly as when you open it — for new exam terms, submission boxes and
points, and shows what is new as a notification. Nothing it reads is sent
anywhere else. Switching reIS notifications off in the phone's settings, or
signing out, stops it.

**iOS:** the camera, only if you choose to take a photo — to attach to a problem
report, where the photo goes into the report form like any other picture, or, on
an iPad, to put on a page of your notes, where it stays on the device with your
ink. iOS asks you first. The calendar, only when you tap "Do kalendáře" on a
society event: the system's own editor opens with the event filled in and saves
it only if you confirm; on iOS 17 and later that needs no permission, earlier
versions ask first. reIS never reads your calendar. Notifications, for the same Novinky news and exam
reminders as on Android, asked once you are registered for an exam.

Notifications are made on the phone from what reIS already has there; nothing
is sent anywhere to show them. Whether notifications are switched on, and a tap
on one (exam reminder, Novinky or deadline, never which one), are counted as
feature counters, see above.

**Neither app requests location** — the campus map shows the campus, not you.

## Your control

Sign out to delete the token and cookies. Uninstall to delete everything local.
For feedback you sent, and anything attached to it, write to the address below
and we will delete it; the daily-count rows hold nothing that identifies you.

## Changes

We may update this policy; changes appear here with a new date. Google Drive
backup, Outlook calendar sync, the earlier WebISKAM integration (dorm, meals and
the rest), AI syllabus comparison and automatic error reporting have all been
removed from reIS, along with everything they sent. In October 2026 WebISKAM came
back for one thing only — the ISIC balance and its top-up, described above; since
November 2026 that row also shows open dorm payments and opens WebISKAM's page to
pay one. Library study-room booking, removed in September 2026, returned in the
mobile app, described above.

## Contact

`reis.mendelu@gmail.com`
