# Notes for Claude

## Working agreement with the owner

This app is live — Baytul 'Ilm Madrasah runs on it every day — and is being turned
into a product other madaaris can use, called **Suhuf** (صُحُف) at **https://suhuf.uk**
(`APP_NAME` / `APP_URL` in `src/lib/branding.js`; which of suhuf.uk / www.suhuf.uk redirects
to the other is set in Vercel's Domains settings — never add a redirect in the app too, that made
a redirect loop once; the old baytul-ilm-two.vercel.app address still works). Baytul 'Ilm is the first customer of the same
codebase (one codebase, not a fork).

- `main` is production: Vercel deploys it to the live site automatically. Never push
  to `main` directly — work on a branch and open a pull request.
- **Small changes** (bug fixes, tweaks, copy/UI adjustments, anything low-risk that
  doesn't restructure data or auth): once the build passes and the change is tested,
  and Vercel's preview check on the PR is green, **merge the PR yourself** and tell
  the owner it's live.
- **Large changes** (database restructuring/migrations that change existing data,
  authentication/accounts, multi-tenant work, anything hard to undo): open the PR,
  give the owner the **Vercel preview link** to try, and **leave the merge to them**.
  Write up a plan for their approval before starting anything this size.
- Preview deployments may share the production database unless Vercel's environment
  variables are split. Before testing any large change on a preview, make sure
  previews use a separate test database.
- If unsure whether a change is small or large, treat it as large.
- After a PR is merged, start follow-up work on a fresh branch from the latest `main`.
- **After merging (or closing) a PR, delete its Neon preview branch too** (Neon MCP
  tools: `list_branches` / `delete_branch`, name `preview/<git branch>`) — Neon's free
  plan caps the total number of database branches, and leftover preview ones (Vercel
  creates one per branch automatically) silently fill that cap and make every future
  preview deployment fail with no useful error, until old ones are cleared out. Never
  delete `main`'s own branch or one backing another still-open PR.
- Explain things in plain language — the owner isn't a developer.
- **Every preview shows made-up data:** when giving the owner a preview link, give the demo link
  too (`<preview>/?demo`, or `<preview>/?demo=darul-uloom` for Darul Uloom work) so they see the
  change with realistic names, not an empty madrasah. If the change needs data the demo doesn't
  make yet, add it to `server/demo.js` in the same PR.
- **The owner's design style:** cards, with **single full-width lines** inside them to tap (`.line-row` —
  the Course page, the class chooser) that open their details underneath, small grey boxes for figures and
  quick choices (`BoxRow`, `.box-row-3`), and pop-ups for editing. Selected = light blue (`.line-row.on`,
  `--teal-light`), never the dark ink fill. Keep the top of a page uncluttered: with 2 or more classes or
  academic years (and always in a Darul Uloom, head and teachers alike) the class/year pills become
  `ClassBar`'s Class ▾ / Year ▾ boxes. Rows must keep one shape
  whatever their content (e.g. Students' class rows: on phones, name then three equal boxes). Avoid squashed columns and walls of buttons.

## Project conventions

- React (Create React App) front end in `src/`, Postgres, and a Vercel serverless API
  that is **one function**: `vercel.json` rewrites every `/api/<name>` to
  `api/router.js`, which dispatches to `server/routes/<name>.js` (shared helpers in
  `server/db.js`, `server/auth.js`). To add an endpoint, add a file in
  `server/routes/` and a static `require` line in `api/router.js` — never add files
  to `api/` (each file there becomes a separate function; the free Hobby plan caps
  them at 12). The app stays on the Hobby plan until the first paying madrasah.
  The function runs in London (`"regions": ["lhr1"]` in `vercel.json`), next to the Neon database
  (eu-west-2) — every query used to cross the Atlantic from Vercel's default US region.
- **Many madaaris, one database** (`madaaris` table). Every table of school data has a
  `madrasah_id`, and **every query must be limited to `req.user.madrasahId`** — reads,
  updates and deletes by id included (`… WHERE id = $1 AND madrasah_id = $2`). Any
  student id that arrives in a request must be checked against `accessScope(req).studentIds`
  (owners: their whole madrasah; teachers: their own classes) — that's what stops one
  madrasah reaching another's records. Inserts must set `madrasah_id` (the column has
  no default on purpose). Baytul 'Ilm is madrasah 1.
- Logins (`server/auth.js`): each madrasah has an **owner** (its head) and **teacher**
  logins linked either to a `teachers` row or to one class (`class_id`, a shared class
  login). A login is a username or email (`users.login`), unique within its madrasah;
  people sign in with the madrasah's **code** (remembered per device,
  `src/lib/madrasahCode.js`) + login + password. One owner is the **platform owner**
  (`platform_admin`) with the Madaaris page — menu and title **Suhuf HQ** since the redesign (the owner's pick of mockups:
  calm, three tabs **Customers | Money | Suhuf**, remembered per device. Customers: a row of boxes Need you (amber, only when
  any: overdue, due / free ending within 2 weeks, or signed up in the last 14 days) · Everyone · Maktabs · Darul Ulooms · Schools,
  then one card of `.line-row`s, two across from 900px — need-you ones first with a coloured word, a school's line "Primary · 2
  forms · 205 pupils", Find a name once there are 12+, the Add button adds the kind shown. Money: In this month · Last 12 months ·
  Due soon · Overdue boxes, Payments received lines (`?action=income` → `recent`), Make an invoice (pick who). Suhuf: a line
  each for AI, Database space, Demos & sign-ups, Demo links, Phone alerts, each opening a pop-up) (`server/routes/madaaris.js`: counts only,
  add / rename / switch off a madrasah, reset its head's password, delete one for ever (only once
  switched off, never your own, its code typed to confirm — every table in `TABLES`, `server/demo.js`); plus an AI credit card, a database-space bar (`?action=usage`, Neon free = 0.5 GB) —
  this month's AI requests with a rough cost and a link to Anthropic's billing page — and the
  three demo links (maktab, Darul Uloom, school — a line each) to copy or share; a **Demos & sign-ups** pop-up — This month · Last month · All time boxes, a card each for demos tried and signed up
  (total, a bar split maktab blue / Darul Uloom green / school amber, a line per kind) and "Demos that turned into sign-ups" %
  per kind, from `platform_counts` (`countEvent()` in `server/platform.js`, called when a new demo is made and on sign-up;
  `?action=counts`), kept for good because Vercel's visitor figures only go back 31 days). Each madrasah is free for 6 months (`madaaris.free_until`, set
  when added, editable there; older rows count 6 months from `created_at`) — payment is by
  standing order, outside the app; the platform owner records each one on the Madaaris page.
  Tapping a customer opens everything (`DetailModal`, the owner's pick "option 2, tidied": white cards with a tinted icon —
  `CuCard` / `CuRow`, `.cu-*` in index.css — every detail a grey line, label left, answer right, buttons equal slightly-rounded
  boxes; two columns from 900px, Payments + Payments received on the left, The school/maktab/Darul Uloom (Kind, Size, code,
  joined, terms, recommended), Head (name, phone, login; WhatsApp · Call · Email) and Manage on the right): Status, Next
  payment, Plan (Change opens monthly/yearly + price), Months (Show opens the month boxes — tap one to pay up to it), then
  Paid the year (yearly) or Paid next month · Paid a year (monthly), Another amount, Invoice; plan `madaaris.billing_plan` monthly/yearly + `billing_amount` (default
  £20/£200; the price is for the plan it's on and the other plan is worked out from it — a year = 10 months, `prices()` in billing.js; switching plan converts it), payments received (`madrasah_payments`: date/amount/months), contact, size, and the
  manage buttons (Edit details, reset password, switch off, delete). **Payments run from the 1st**
  (`src/lib/billing.js`): free until the end of the month `free_until` falls in, then each payment's
  months cover the next unpaid months in order — the date paid moves nothing. A "Payments from
  madaaris" card totals income (`?action=income`). **Sign-up notifications**
  (`server/notify.js`, `notifyPlatformOwner()`, called by `signup.js`): a phone push to every
  device switched on in the Madaaris page's "When a madrasah signs up" card (web-push, keys made
  once and kept in `platform_kv`, devices in `push_subscriptions`, shown by `public/sw.js`), and
  an email through Resend when `RESEND_API_KEY` is set in Vercel (to `NOTIFY_EMAIL`, else
  hello@suhuf.uk; from `NOTIFY_FROM`, else notifications@suhuf.uk — suhuf.uk must be verified in
  Resend). Neither failing ever stops a sign-up. Sign-up pushes wait up to a day for a sleeping phone;
  "Send a test" ones expire after 60 s; each push has its own tag (a shared tag let Android replace
  one silently); a push with no text still shows words (never a blank notification). These tables are made by `server/platform.js`. The dashboard has no Ask AI any more. `requireAuth(handler)`
  is owner-only by default; pass `{ teacher: true }` only for routes teachers use, and
  scope with `accessScope(req)` / `teacherScope(req)`. Teachers get Attendance, Daily
  records and Fees for their own classes, and on Fees may only tick an added fee paid or
  untick it — never start/add/remove a week or month, or change an amount.
  `ADMIN_PASSWORD` is only the first-time-setup / platform-owner-recovery key — it never
  signs anyone in once an owner account exists.
- **Darul Uloom** (`madaaris.kind`: 'maktab' — the original — or 'darul_uloom', a full-time
  Darul Uloom): one codebase; a Darul Uloom gets extra pages on top of everything a maktab has,
  built in stages (the owner's plan: year groups & kitaabs → timetable → exams & report cards →
  boarding → fees & launch). **Build for every Darul Uloom, not one:** Darul Uloom London is the first
  user and its answers guide the design, but nothing may be fixed to one school — year names, periods and
  times, exam marks and pass marks, fee amounts and instalments, rooms, home-weekend times are all set by
  each madrasah (sensible defaults, everything changeable). Never put a real school's names or data in code
  or the public demo. Only the platform owner sets the kind (Madaaris page → Add / Edit details;
  changing it resets that madrasah's plan and price) — or the head picks it at sign-up. Price: a Darul Uloom £50 a month
  or £500 a year for up to 500 students, more → call or message us (`PRICES` in `server/newMadrasah.js`, `KIND_PRICES` in
  `src/lib/billing.js`; a new Darul Uloom starts on the yearly plan). The front end checks `useAuth().isDarulUloom`; a maktab
  must never see a Darul Uloom page. **Launched:** sign-up asks Maktab or "Darul Uloom / Aalimiyyah" (`/?start=darul-uloom` picks it — the same kind
  and price also serves a madrasah running an Aalimiyyah course, full-time or part-time; the website names both), the
  front page has a Darul Uloom & Aalimiyyah section (`#darul-uloom`, `DU_PARTS`, screenshots `public/landing/du-*.jpg` from the DU demo
  renamed "Madrasatul Huda") and both prices, and the terms' Cost section names both. **Terms are versioned per kind**
  (`TERMS_VERSION` for maktabs, `DU_TERMS_VERSION` for Darul Ulooms — `termsVersionFor(kind)` in `server/routes/session.js`,
  same strings in `src/lib/legal.js`): a change that only concerns Darul Ulooms bumps only theirs, so maktab heads aren't asked
  again.
  **Aalim course page** (`/course`, menu "Aalim course", head only, `src/pages/Course.js`, `server/routes/course.js` — answers 403 for
  a maktab): a year group is an ordinary class with `classes.course_order` (1 = first year; NULL = not a
  course year, e.g. Hifdh), so attendance/fees/reports work unchanged. Each year's subjects & kitaabs are in
  `du_subjects` (any kitaab can be typed; the starter list's and the madrasah's own are suggested). "Use the
  usual Aalim years" adds the usual years and their classical Islamic core texts (`STARTER`); an open year
  missing some of its usual texts has "Add the classical core texts" (`?action=starter-books`, matched by name, else place). "Move everyone up" moves each Active
  child one year on (held-back ones stay); the last year are marked left (`Inactive`, leave date today);
  each move is logged in `du_year_moves` so it can be undone (only children not changed since).
  The page is single lines: year lines (tap to open its kitaab lines underneath), "Add a year" (`?action=year`: a new
  class or an existing one; rename, move to another place, take out of the Aalim years; a year with no students can be
  deleted). Only the Aalim years show there — Hifdh and other classes live on Classes & Teachers only; a class with no
  Qur'an type that isn't a year (e.g. "1st year" deleted and re-made on Classes & Teachers) gets an "Add … to the years"
  line. A new year's place follows its name until picked by hand (`guessPlace()`: "1st year" → first, else last). Classes
  are listed in course order everywhere (`classes.course_order` sorts first); on Classes & Teachers a course
  year shows "Aalim · year N". In a Darul Uloom the class pop-up's Qur'an box is a **Course** box (Aalim / Hifdh /
  Naazhirah / Qaa'idah / Mixed Qur'an levels / Something else — later secondary-school years); Aalim shows "Place in
  the Aalim years" and sends `coursePlace` (`placeInCourse()` in `server/routes/classes.js`: 0 = take out), and the
  teacher box becomes "Report writer". A new class starts as Aalim, its place guessed from its name (`src/lib/courseYears.js`).
  **Timetable** (`/timetable`, menu "Timetable", head edits, teachers read — it opens on their own lessons
  today; `src/pages/Timetable.js`, `server/routes/timetable.js`, 403 for a maktab): each madrasah's own periods
  (`du_periods`: name, times, break or lessons, which days — '' = every school day, e.g. no afternoon on Friday;
  "Use a typical day" = `STARTER_PERIODS`) and lessons (`du_lessons`, one per class/day/period: subject + book —
  usually one of the year's `du_subjects` — teacher, room). Viewed by class or teacher (Class ▾ box), a day at a
  time or the Week (on computers a colour grid; on phones day boxes with dates, one day at a time, swipe sideways — and Week, every day's card one under another).
  Calm look (the owner found it too wordy): each subject has its own soft colour (`COLOURS`, shared out among the viewed
  class's/teacher's subjects); a lesson line is just start time, subject and book (teacher and room are one tap away —
  teachers get a details pop-up, `ViewModal`, with Record); today's current lesson is marked Now; Record shows once a lesson has started. The lesson pop-up warns when the teacher is
  already with another class then; the same subject and book with two classes is one shared lesson. "Copy one
  day to other days" (`?action=copy-day`) fills the week. **What a lesson covered** is kept per class (an Aalim year
  moves through its books together — `du_lesson_logs`, one per class/date/subject/book): the teacher taps one of
  today's (or this week's past) lessons → "What did the class cover?" (e.g. Pages 34–36) + notes for the head; it
  shows last time's. The lesson's own teacher has a Record button; the head and the class's login can record too; any other teacher can, as **cover** (tapping someone else's lesson opens it with a "Covering for …" note) — the record keeps who wrote it, and the book's history shows "Recorded by … (cover)" (`mayLog`). Not for Hifdh / Naazhirah / Qaa'idah (a Qur'an class, or that subject — `QURAN_SUBJECT`): those are recorded child by child in Daily records.
  The Aalim course page shows each book's latest ("Last: …") and its history in the book's pop-up.
  **Aalim years have no one class teacher:** a teacher also gets Attendance and Daily records' Behaviour for every
  Aalim year they teach (a `du_lessons` or `du_subjects` row of theirs — `teachingClassNames()` in `server/auth.js`,
  asked for with `accessScope(req, { teaching: true })` by attendance, daily-records, absences, and the students/classes
  lists). Qur'an, fees, reports and exams stay with the class's own teacher; Hifdh and other classes are unchanged.
  Who did it is kept: `attendance.marked_by` ("Today's register taken by …", and on a child's day line, DU only) and
  `daily_records.updated_by` ("Last written by …"), via `whoName()`. An Aalim year's class teacher is shown as its
  **Report writer** on the Aalim course page (blank = the head).
  Typed fields with suggestions use `PickField` (a plain box + small grey suggestion boxes) — never `<datalist>`.
  **Exams & reports** (`/exams`, menu "Exams & reports", head + teachers; `src/pages/Exams.js`, `server/routes/exams.js`, results
  worked out in `server/examResults.js`, PDF `src/lib/reportCardPdf.js`; 403 for a maktab): the head adds an exam (`du_exams`:
  name, date, academic year, each paper's out of and the pass mark — each madrasah's own, e.g. out of 50 pass 17 — and the
  classes sitting it); each class's papers (`du_exam_papers`) start as its books (`du_subjects`) and can be added to (e.g.
  Hifdh, Tajweed) or changed (head: tap a paper → Edit paper). A paper can have its own maximum and pass mark
  (`du_exam_papers.pass_mark`, NULL = the exam's scaled — e.g. Hifdh heard aloud, 100 pass 60) and be marked by a
  **guest examiner** (`examiner` name instead of a teacher; head/class teacher enter the marks; shown on the card and PDF). Marks (`du_exam_marks`, a mark or Absent) are entered per paper by its teacher, the class
  teacher or the head. Results per class: total, %, grade (Excellent 80+ / Very good 65+ / Good 50+ / Satisfactory to the pass mark / Needs improvement),
  position (once every paper is marked; equal %s share), Passed or Resit (any failed — below the pass mark scaled to the
  paper — or absent paper). Comments (`du_exam_comments`): class teacher's (class teacher or head) and head's. Teachers see
  only their papers, plus results for the class they're class teacher of. "Publish to parents" puts the report card (marks,
  result, comments, PDF) in the parent portal (`publishedExams()` in `server/routes/parent.js`). A child's report cards also show
  on their Report tab in Daily records (`StudentExams`, `GET /api/exams?studentId=` — head or class teacher; both use
  `studentExamCards()`). "Print the whole class" is one PDF for printing; parents only ever get their own child's. The PDF has no
  signature lines and shows the head's comment only when there is one. A Darul Uloom's teachers have no Fees page (the office takes fees).
  **A Darul Uloom's report IS its exam report card** — no monthly/termly summaries: the card adds the term's attendance
  (from the previous exam this year, or 1 September, to the exam — `termOf()`), a behaviour rating
  (`du_exam_comments.behavior`, Excellent/Good/Fair/Poor) and the comments; "Write it for me" (`?action=draft`, head or
  class teacher; demo = ready-made) drafts the class teacher's comment with AI from the term's marks, attendance,
  behaviour records, lessons covered and Qur'an notes. **One place to do it all** (the owner found two pages confusing): an
  exam opens to Class ▾ then three numbered steps — 1 Marks (papers), 2 Reports (each child: Ready = every paper marked +
  teacher's comment / Marks missing / Not written; tap → `CardModal`; Print the whole class), 3 Send to parents (Publish,
  head only). A Darul Uloom has **no Reports page** (menu hidden, `/reports` → `/exams`); the child's Report tab
  (`StudentExams`) only lists their reports to download; Settings says "Reports are made: With each exam"; the parent
  portal's "Reports" are the exam cards; page help has `DU_HEAD` overrides. Settings → Backup
  includes a Darul Uloom's own records (`server/duBackup.js`, `/api/course?action=backup|restore`: the Aalim years' places, books,
  periods, lessons, lessons recorded, exams, papers, marks, comments — restored last, new row numbers with the links carried
  across); a new Darul Uloom table goes there too.
  **Boarding** (`/boarding`, menu "Boarding", `src/pages/Boarding.js`, `server/routes/boarding.js`; 403 for a maktab): for the
  head and teachers ticked **Boarding duty** (`teachers.boarding_duty`, a Yes/No in the teacher pop-up on Classes & Teachers,
  DU only; the session's `boardingDuty` shows them the menu item). Boarders = Active children whose details say "Boarder". Four
  tabs (remembered per device): **Tonight** — the night register (`du_night_register`, In / Missing / Sick per boarder per night (Missing is stored as 'away'; shown red in the top figures),
  a card per floor (a section's level), closed by default (one line: "N of M in · N missing"; tap to open each room's boarders), "Rest are in" per floor, who marked it; anyone signed out shows as Home); **Rooms** — each madrasah's own layout (head only): a **section** — whatever the
  madrasah calls it, typed in full and shown as typed ("Block A", "East Wing", "Dorm 3"; `du_rooms.block`; the owner preferred
  one free box to a choice of words) — a level (`level`, any text, as many as they like), then each room's number or name (`name`, unique within its
  level) and beds, plus the teacher in charge. "Add rooms" adds a level's rooms in one pop-up ("Another room" suggests the next
  number, keeping its zeros: 001 → 002, 101 → 102); sections and levels can be renamed. A short level or room gets its word in front ("1" → Level 1, "12" → Room 12 —
  `src/lib/boardingRooms.js`, matched in the server's `roomTitle()`); ground floors sort first. The page is laid out like Tonight (the owner's choice): each section's heading ("N rooms · free / beds beds available",
  **Edit section** beside it) and a card per floor, closed to start ("2 rooms · 0 / 10 beds available", its own **Edit**), opening to room
  lines — beds as dots, "3/4", no teacher name (two across on computers). A floor's Edit is `LevelModal` (`?action=level`:
  its name and every room's number/beds in one list, ✕ / "Another room", staff in charge — no separate Add rooms); Edit section is
  `SectionModal` (`?action=section`: its name and each level's name in one list, ✕ removes a level, "Another level"
  adds one — a number of rooms, numbered by `newLevelRooms()` (level 2 → 201…, ground → 001…), 4 beds each); a section or level can be removed with all its rooms — `?action=group`, their boarders go to
  "Not in a room". → tap a room (`RoomSheet`: In the room · Free beds · In charge boxes, its boarders with ✕, "Put a boarder in this
  room" with a name search, Edit room); an amber "N boarders not in a room" line opens `PlaceSheet`; and who sleeps where (`du_room_places`, one room each, never over the
  beds), "Not in a room" ticks (the `NotInClass` pattern, `TickList`; class groups in course order — `courseOrder`) → "Move to a room" opens `RoomChooser` (the owner's
  pick of three designs: a line per room under its section · level, beds as dots — green free — "N free"/Full; only a full room is faded — one
  with some beds free stays clear and choosable, and if it hasn't a bed for everyone ticked an amber note shows right under it); **Going home** — kept plain (the owner found earlier versions too wordy and confusing; everyone goes home,
  no parents' input): two light buttons **Sign out** ("going home") / **Sign in** ("N not in") → `SignPicker` (type a name, tap
  it; signing in is instant and the picker stays open for the next; signing out asks why / collected by / due back); boxes
  Here · Not in · Late back; a **Not in** card (a line each with Back, late first, amber; over 12 → floor lines, closed); **Home
  weekends** lines (dates, "N staying") → `WeekendSheet` (Going home / Staying boxes, staying list with ✕, "Add someone staying",
  head: Edit) (`du_home_weekends`; staying = `du_weekend_answers.going = false`); at the leave time `applyWeekends()` (run when
  Boarding or the portal is next opened — no timer) signs out everyone not staying (`du_leaves.weekend_id`, `applied_at`);
  marking In tonight (or Back on a Home line in Tonight) signs them back in. Tap a name in Not in → `BoarderSheet` (status
  boxes, Sign in / Sign out, head: "Signed out by mistake", trips as boxes — `TripBoxes`, also on the Students profile and parent
  portal) (`du_leaves`, who signed out/in kept); **Health** — unwell
  or medicine given (`du_health_log`: what, how much, when, by whom; head deletes). A boarder's Students profile shows room,
  last went home and recent health notes (`BoarderRecord`). Parent portal: "Going home" card (`forParent()` — the next home weekends' dates
  and their own trips as boxes; never rooms, night register or health). In Backup (`duBackup.js`) and demo `TABLES`; the DU demo
  has Block A (Ground: rooms 001 and 002, Level 1: room 101) and Block B (Ground: room 001), two boarders not placed, home weekends (two boarders
  staying for the next one), one boarder home now, two weeks of nights and health notes
  (`demoBoarding()`), Maulana Yusuf and Qari Ibrahim on duty.
  **No boarders** (Settings → Classes & parents → Boarding: "We have boarders" / "No boarders — a local course",
  `settings.boarding_on`, DU only; the owner's ask for local Aalimiyyah courses): off = no Boarding menu or page (`/api/boarding`
  403, `forParent` none), no "Boarder or day student" box (`detailFields(du, boarding)`, the Join form), no boarders' fee in
  `DuFeeSetupModal`, no Boarding duty in the staff pop-up. Nothing is deleted — switching back on brings it all back. The
  session's `boarding` flag (`useAuth().hasBoarding`); Settings calls `refresh()` (AuthContext) so the menu changes at once.
  **Maintenance** (`/maintenance`, menu "Maintenance", `src/pages/Maintenance.js`, `server/routes/maintenance.js`; 403 for a
  maktab): things to fix around the school (`du_maintenance`: what, where, urgent, note, who added it; done_at/done_by/done_note).
  The head adds, edits, deletes and puts back; staff ticked **Maintenance** (`teachers.maintenance_duty`, Yes/No in the staff
  pop-up, DU only; the session's `maintenanceDuty`) see the list and **Mark done** with a note. Staff only on maintenance (no
  class, no lessons — the session's `maintenanceOnly`) open on it and don't see the teaching pages. The page: To do · Urgent ·
  Done this month boxes, a "To do" card of lines (urgent first then oldest; the sub-line starts with a red "Urgent ·" — no red
  fill, the owner likes it calm), "Add a job" (head), a closed "Done" line (last year's) → tap a job for its pop-up (Where ·
  Added · Urgent boxes, note, Mark done). No photos (database space). Where is a `PickField` of past places. In Backup
  (`duBackup.js`, `maintenance` — older backups leave it alone) and demo `TABLES`; the DU demo has five jobs to do (two
  urgent) and three done, Brother Bilal (no lessons) and Maulana Yusuf ticked Maintenance (`demoMaintenance()`).
  **Boarding and Maintenance use the full width on computers** like every other page (the owner found them phone-narrow):
  from 900px, cards two across (`.bd-two` — Tonight's floors, Going home's Not in / Home weekends, Maintenance's To do /
  Done, where Done sits open), Rooms' section lines two across (`.bd-two-lines`); phones unchanged.
  **Fees (Darul Uloom)** (`/fees` → `src/pages/DuFees.js`, `server/routes/du-fees.js`; head only; a maktab keeps `fees`
  and Fees.js — never mixed: `?action=auto` adds nothing for a Darul Uloom): each academic year ('26-27') a **yearly fee** for
  boarders and for day students, **ways to pay** (each a name and its due dates — the fee split equally; one used for
  everyone unless a child is given another; starters: Whole year / 3 terms / 10 months) and an **optional sibling
  discount** (each madrasah switches it on, its own %s for the 2nd and 3rd+ child; brothers and sisters found by a shared
  parent phone or parent login, eldest pays in full) — `du_fee_setup`, carried over to the next year (dates moved on),
  set in a pop-up (`DuFeeSetupModal`, also from Settings). **Show, don't store:** instalments are worked out by `compute()`
  every time (own amount — a bursary — or price less discount; only instalments from the month they joined, none after
  they left), plus extras (`du_fee_charges`: books, a trip — a child, a class or everyone); payments (`du_fee_payments`:
  any amount, method, date, note, a **receipt number** running on per madrasah, who recorded it) and "paid before"
  (`du_fee_accounts.paid_before`, from **Import** — strictly fee-only: reads just the Name (or First name + Surname), Paid and Fee columns by their headings, nothing at all without Name and Paid headings, rows with no amount skipped, never anything else about a child) go towards the oldest first →
  each box paid / part / due / overdue / not due yet. The page: This year · Paid · Still to pay · Overdue boxes, Prices &
  ways to pay · Add a charge · Import lines, Class ▾, a line per child ("£340 of £3,040 paid", red "£300 overdue ·") →
  `ChildSheet` (boxes, instalments & extras as boxes, payments → receipt; Record a payment → receipt to WhatsApp / Print /
  Copy; Change fee). Dashboard, Students (each child's "£x of £y paid", no per-month fee field), Stats (the same Fees tab as a
  maktab's — `duToFees()` turns instalments into month records) and the parent portal (`forParent()` — `DuFeesCard`: paid, next, instalments, receipts) use it. In Backup
  (`duBackup.js`, `fees` — older backups leave fees alone) and demo `TABLES`; the DU demo has £3,000 / £1,500, three ways
  to pay, sibling discount on (the Patel brothers), a bursary, Books for everyone, most paid up and a few overdue
  (`demoDuFees()`).
  **Darul Uloom demo** (`?demo=darul-uloom`, `createDarulUloomDemo()` in `server/demo.js`): the starter years
  with kitaabs and asatidha, a Hifdh class, ~40 made-up students (and two who have left), Mon–Fri attendance, monthly fees,
  behaviour records, last month's reports, a full timetable (8 teachers, no clashes, short Friday) with three weeks of lessons recorded; a Monthly test (out of 50, pass 17) marked, commented and published, and a Half-yearly exam in December with no marks yet; boarding (above); logins: head, Maulana Yusuf (1st year, boarding duty), the Patel family (Yusuf Patel boards and is home now).
  A demo link opened while signed in (to a real madrasah, or the other kind of demo) still offers the demo
  (`DemoScreen`, App.js); `/api/demo` starts a fresh demo when the kind asked for differs from the current one.
- **Heads** (owner logins, any kind of madrasah; `server/routes/heads.js`, `src/components/HeadsCard.js` in Settings; in a demo it
  shows and its pop-ups open, but the server refuses changes): **up to two** — the main head (the first owner; its details are the madrasah's `contact_*` on the Madaaris page)
  and an optional **second head** (a deputy, same access; `users.name` keeps a head's name). "Add a second head";
  "**Hand over to a new head**" — your OWN login gets the new person's email (login), name and starting password on the same
  `users` row (so everything it did stays), `session_version` bumps so the old person is signed out everywhere, the main
  head's handover moves the madrasah's contact details, and the platform owner is told (push/email) — not for the platform
  owner's own login; Remove the other head (never yourself, never the platform owner; a madrasah always keeps one). The
  platform owner's **Change head** (Madaaris page → a madrasah → `ChangeHeadModal`, `?action=change-head`, `replaceHead()`)
  does the same for a head who left without handing over (never your own madrasah). "Reset head's password" still resets the
  main head's.
- **Switch — "Your places"** (one person in more than one madrasah or school: a teacher at a maktab and a school, a parent
  with children at two; the owner's plan): each place keeps its own login and data — nothing is linked between madaaris. The
  device keeps the other sign-ins in a second cookie `baytul_saved` (the same signed tokens as the main cookie, up to 5,
  `server/auth.js`: `keepCurrentSession` / `switchSession` / `signOutSession` / `forgetOtherSessions`); each is re-checked on
  every use, so a password change or removed login drops it. "Your places" (⇄ in the menu, the phone top bar and the parent
  portal header; `src/components/Places.js`) lists them (`others` in the session — name, role, kind only) → tap to switch
  (`POST /api/session?action=switch`, then the device's code is set and the app reloads), "Add another madrasah or school"
  (`/?add` → Login's `add` mode, `login(..., keep)`), "Sign out of everything" (`/api/logout?all=1`). Log out signs out of the
  place in use only and the next one takes over ("Sign out of <name>" when there are others). An ordinary sign-in forgets the
  saved places (a pupil or the next person on a shared device never lands in someone else's). Never for pupils or demos.
- **School launch (stage 5)**: schools sign themselves up — `/?start=school` (Signup.js: a third box **School**, then
  Primary / Secondary / All-through and forms of entry 1 · 2 · 3 · "4 or more" — 4+ shows "Message us" instead of the form;
  `madaaris.school_phase`, `school_forms`). Price by forms, yearly (`schoolPrice()` in `server/newMadrasah.js`: £500 / £800 /
  £1,000); **the first term free** — `schoolFreeUntil()`: to 31 Dec / 31 Mar / 31 Aug, plus the next term if fewer than 6 weeks
  are left (also when the platform owner adds a school). The sign-up tick is "I'm allowed to agree for my school…" and records
  `SCHOOL_TERMS_VERSION` ('school-2026-11', session.js + legal.js), which covers the terms **and the data processing agreement**
  (`DPA` in `src/lib/legal.js`; `/dpa` page with a blank PDF; a school's head downloads its copy with its name and agreed date from
  Settings → Data processing agreement, `GET /api/session?action=dpa`, `src/lib/dpaPdf.js`). A change to the DPA bumps
  SCHOOL_TERMS_VERSION only. Written from ICO guidance, not by a lawyer — the owner was advised to have it checked. The Madaaris
  page: a school's forms/phase in Add / Edit details (a forms change sets its yearly price) and its Size boxes; **Invoice**
  (`InvoiceModal`, `src/lib/invoicePdf.js`) for any madrasah — the next unpaid months at its price, a reference `<CODE>-<YYYYMM>`,
  the platform owner's bank details typed once (`?action=invoice-details`, `platform_kv`). The front page's school door and price
  card say Start free; footer links the DPA. `WHATSAPP_NUMBER` is in `branding.js`.
- **School — Islamic Studies** (`madaaris.kind = 'school'`: the Islamic Studies department of a primary or secondary
  school; the owner works in an Islamic school, which guides it — but build for every school). Built in stages (the owner's
  plan, approved): 1 trackers ✓ → 2 assessments & reports → 3 lesson resources (**links** to Google Drive / OneDrive, no
  uploads yet — storage costs) → 4 pupil logins & homework (part of the first launch) → 5 launch (front page, sign-up, terms,
  a DPA; first term free). Price by forms of entry, yearly: 1 form £500, 2 forms £800, 3 forms £1,000, 4+ message us
  (`PRICES.school` is the 1-form price; the platform owner sets the amount on the Madaaris page). A school has **its own short
  menu** (`schoolNav` in `Layout.js`; App.js routes): Dashboard (`src/pages/SchoolDashboard.js` — figures, a line per class with
  its year's achieved / with-help bar, **Getting started** in the owner's order: teachers → classes with year groups → import
  pupils → put them into their classes (ticks when none is "Not in a class") → set the year plan (ticks when Year plan is opened) → bring in the marks they already
  have (ticked by Islamic Studies → Import, or "We're starting fresh") → pupil logins (any made, or "Not using pupil logins") →
  teacher logins), **Pupils** (the Students page with no fees, attendance or waiting list; laid out like Classes & Teachers — the figures as a
  row of small white boxes, then one "Classes" card of class lines "Year 2 · 11 pupils · 56% achieved", tapping one opens its
  pupils underneath as lines (A to Z by first name), two across on computers; a pupil opens their card), **Islamic Studies** (`/studies`, `src/pages/Studies.js`, `server/routes/studies.js`;
  teachers get only this page, their own classes), Classes & Teachers (a class has a **Year group**, `classes.year_group`,
  Reception = 0 … Year 13, guessed from its name — `guessYearGroup()`), Settings (Your school, Parents, Backup only). A school's **Add a pupil** (`SchoolPupilForm` in `EnrollmentForm.js`) is one page — name, class, date of
  birth, gender, two contacts — and its Edit pop-up has no address/health/home details or enrolment date (not the school's
  full record — the owner's ask). Never show
  a school fees, registers, Qur'an daily records or maktab/Darul Uloom pages, and never show a maktab the school pages.
  **Islamic Studies**: each school's own lists (`is_items`: kind surah / duaa / practical, name, detail, the year group it's
  learnt in; the starter lists in `server/studiesStarter.js` — Reception to Year 11 — are added the first time,
  `settings.studies_seeded`) and each pupil's mark (`is_progress`, the school's own 1-2-3 from its spreadsheets: 1 Incomplete, 2 Completed with help,
  3 Achieved, no row = **Not assessed yet** — four states, the owner's ask; percentages are of what's been assessed, as their sheets
  do; colours soft red / amber / green / grey; tapping a lit box clears it). A surah item has its number (`is_items.surah`), so
  each class has a **weekly tracker** — the aayahs covered (`is_class_ayahs`, `?action=ayahs`, an aayah grid inside the item's line — tapping an aayah marks it and every one before it; tapping the last again steps back one —
  "9 of 19 aayahs covered") — like the owner's Word tracker. A class sees its year's items and, behind "Earlier years", the years before; and, for a class that has finished its own, a closed **"Working ahead · Year N"** line (the next later year's items — `ahead` in the class GET, `aheadItems()`; "Go on to Year N+1" steps on): marked like any other, the plan isn't changed, this year's figures don't count them; a pupil's card shows the later items they have marks for in a "Working ahead" card, out of their %s (`PupilDetail` `isAhead`; `ahead` in the pupil GET). A class's **"Add a surah/du'aa/practical"** opens the Year plan on that class's year and list (`startYear`/`startList`) — never a blank form, so nothing is duplicated. The page: Class ▾, Surahs |
  Du'aas | Practicals | Pupils (always opens on Surahs, and again whenever a class is picked — the owner's ask), **on a computer (1100px+, `useWide()`) the page is full width — a list on the left (`.st-split` / `.st-left`) and the picked item or pupil in a sticky panel on the right (`.st-panel`, the first one until another is picked; pupils in two columns from 1400px — down the left then the right, a thin line between, each name above its boxes; the Homework tab the same way: its list on the left, the picked homework's `HomeworkSheet` or quiz's `QuizResults` as the panel — `inline`, `SheetFrame`) — the owner's pick, B; phones keep lines opening underneath** — figures, a line per item (surah number · "2/12 achieved" · "9/19 aayahs" spread along the bar's length) opening the class underneath — a row per pupil with
  Incomplete · Completed with help · Achieved boxes (on phones the name above three equal boxes), "Everyone" marks the whole
  class; an opened item line is boxed in light blue with Edit and a Close button; at its top a closed **Resources** line
  (stage 3 — the owner's pick, option C: "3 links · tap to open") opening to a line per link (`ItemLinks`; icon and words by site —
  Google Drive / OneDrive / YouTube / the website, `linkSite()`; opens in a new tab), "Add a link to …" → `LinkModal` (name + link;
  http(s) only, `cleanUrl()`). Links are `is_links` (item, name, url, who added it); **any teacher adds one, they change or remove
  their own, the head any** (`canEdit` from the server — no user ids sent). Never shown to parents; in stage 4 a child's homework on
  an item brings its links. Removing an item removes its links. In Backup (studies.js `links`) and demo `TABLES`; the school demo
  has quran.com links on its first surahs; Pupils is a line per child (just the name and a bar — no percentages) opening, boxed the same way, **`PupilDetail`** (the owner's picked design) — three coloured boxes on top — "N% achieved" (green) · "N% with help" (amber) · "N% incomplete" (red), of what's been
  assessed (`.pd-fig`; no "x of y" counts anywhere on it — the owner's ask), then one grey "N not assessed" chip, then a line per list (Surahs / Du'aas / Practicals, then
  two bars — the pupil's first name with their coloured bar and %, and "Class" with a grey bar and the class's %, both of what's
  been assessed; `.pd-row`) opening to every item to mark — a white card per year (`.pd-year`), newest first, the pupil's own year
  with a light-blue edge and a "This year" tag, then "<Name>'s average N%" on the left · "Class average N%" on the right (`classAverage.all`; parents see the class bars and average too — `classAverageOf()`, the whole class's figure only), "Class is
  learning … N of M aayahs", To work on (a closed line each for Surahs / Du'aas / Practicals with a red circle (incomplete) and an amber circle (with help) — just numbers, no words, opening to incomplete
  then with-help chips — the first 8, then "Show all N"); a name elsewhere → `PupilSheet` (the same, as a pop-up).
  **Import** (`src/components/StudiesImport.js`, head) — **four steps in one pop-up** (the owner's pick, built so any school's
  sheet works, however it saved its marks): **1 Your file** (.xlsx, .csv or cells pasted in; pupils down the side or along the top
  — `transpose`; "Download a ready sheet" = `downloadTemplate()`, `xlsxBookBlob()`: a "How to fill it in" sheet, then a sheet per
  year group with its pupils (First Name, Surname, Class) and that year's Year plan along the top; a Class column tells two pupils
  with one name apart) → **2 Columns** (Found · Please check · Left out boxes, a line per column with its first marks and a
  drop-down; pupil columns like Class / DOB / Gender are never marks — `NOT_MARKS`; Total / % / score columns start left out —
  `looksTotal()`) → **3 Marks** ("What do your marks mean?": every different value typed — or a box only coloured — with how many
  boxes, and Achieved · With help · Incomplete · Not assessed; `guessLevel()`: 3/2/1, ✓/✗, words, letters, green/amber/red fills;
  anything not guessed waits amber and doesn't come in) → **4 Import** (Pupils · Columns · Marks boxes, names not found, a coloured
  look at the first pupils, "replaced … empty boxes leave a mark as it is"). Underneath, as before: the school's own workbook — a sheet per year, First Name / Surname, a column
  per surah or du'aa with 1/2/3 — read in the browser (`xlsxSheets()` — any XML prefix (`x:row`) and any worksheet file name, via `tags()`), the name columns found however headed (First name / Forename / Given name … + Surname / Last name / Family name, or "Name" + "Surname" (Name = the first name), or one Name / Pupil name column split in two — `isFirst`/`isLast`/`isFull`; if none, the error quotes the file's first row), pupils matched by name — exactly, else by a close spelling (`src/lib/nameMatch.js` `pupilFinder()`: same first name or its initial, same last surname, every other word found, ee/oo/aa boiled down — "M Husayn" = Muhammad Husayn, Kareem = Karim, Sabir Abukar = Sabir Mohamed Abukar; one pupil only, listed for the head to check); a name still not found gets a drop-down — "Leave out", Close names (sharing a word), All pupils — so the head picks the pupil (once per sheet), with an amber "N names not found — their marks won't come in" line right under the figures that jumps to them, the list boxed in amber until each is picked, and the done screen naming any left out (the owner missed the list once), columns by `plainName()` /
  `surahNumber()` (`src/lib/studies.js` — "Faatihah" = Al-Fatihah, "Lahab" = Al-Masad), **marks only** (the owner's choice — their assessment pages aren't their curriculum): a column not named exactly as in the Year plan gets a close match by its important words (`closeItem()` / `wordsOf()` — "Entering masjid" = "Entering the masjid", "Loss occurs" = "When loss occurs"; little words like the/when/du'aa don't count; only when one item fits, the sheet's year preferred) and every such column — close-matched or not — is listed under "Columns to check" with a drop-down (Leave out · that year's list · every list) so the head checks or picks it ("Time of distress" → "When in difficulty"), with an amber "N columns not matched" line up top; the sheet's own name is a hint for its columns' list (a "Duaas" sheet holds du'aas); nothing is ever added, renamed or moved,
  a sheet not named after a year ("Duaas") takes the year most of its pupils' classes are in (`guessYearGroup`, shown "from its pupils' class"); sheets named like a past year ("2019") start unticked; a one-sheet file is always ticked; one sheet may mix surahs, du'aas and practicals — each column finds its own list (a surah's own name first — Bayyinah is always a surah; then a section row above the headings like "Surahs … Du'aas" — a heading typed over the middle of its columns also covers the ones before it; its own words, the school's lists, a surah's name, else the column before it;  columns with no 1/2/3, e.g. Total, are left out); (colour legends are still read — `readLegend()` — but no longer change anything; legend rows are never pupils); `?action=import`. (`?action=remove-items` / `?action=order` remain on the server, unused by the import now.) **Moving pupils** (marks are per pupil, so they follow them): a school pupil's card has "Move to another class" and
  a red "Mark as left the school" (asks first in a pop-up — "Has … left the school?") / "Back at the school" (left pupils are under the Left box/card, shown for a school even when empty);
  **New school year** (`src/components/SchoolNewYear.js`, a line at the bottom of Pupils, head; `?action=new-year` /
  `undo-year`, logged in `is_year_moves`) — kept simple (the owner found choices confusing): the school makes next year's
  classes first on Classes & Teachers, then one pop-up has a row per class with pupils and one box: "Into <class>",
  "Left the school" or "Not moving" (guessed: the class a year up by name — 6A → 7A, Reception → Year 1 — if it exists;
  the top year → left). Pupils going elsewhere are moved on their own card afterwards. The pupils in each class are taken
  before anything moves, so 6A → 7A and 7A → 8A work together. Undo puts back pupils not changed since (and any class
  deleted since). The server also accepts new-class / stay-together / one-by-one moves, unused by the pop-up for now. The owner's own lists stay theirs (not the starter for others). The head edits the lists (Edit inside a line, "Add a …"). **Year plan** (`YearPlan` in Studies.js, head, a line at the bottom of Islamic Studies — kept as simple as possible, the owner's pick "one year at a time + Save"): **Which year?** (big boxes, the school's years, each with "N ticked" of the list shown), **What does Year 1 learn?** (Surahs · Du'aas · Practicals), both fixed at the top of the pop-up (`.yp-top`) while only the list below scrolls (the owner's ask), and "Add your own du'aa / practical" ("Add part of a surah") fixed at the bottom (`.yp-bottom`), "Tick what Year 1 learns, then press Save.", a grey "Year 1 has: …" line (the ticked names), a tick line per item (`.no-class-row`; that year's already ticked; one in another year has its words and year faded — never its tick box — and once ticked says "moving from Year 2" in amber; the Save button stays just "Save Year 1" — the owner's picks), "Show all 114 surahs", "Add part of a surah" / "Add your own du'aa", and one **Save Year 1** button (switching year/list or closing with unsaved ticks shows an amber bar "Year 1 isn't saved yet — Don't save / Save", never the browser's pop-up; a blue first-time line "Suhuf has ticked the usual surahs, du'aas and practicals for each year — change anything that's different, then press Save" until the first Save on that device). Surahs from the Qur'an's own list in teaching order with their numbers; du'aas/practicals have **Which du'aas? Suhuf's list / My own list** (`settings.studies_own_lists`, `?action=own-list`): Suhuf's list = the school's own + Suhuf's usual (`starter`) as suggestions; My own (asks first) = all of Suhuf's ready-made ones leave the plan, marked or not (year NULL, marks kept) and none are listed or suggested; Suhuf's list again puts the ones out of the plan back in their usual years. Adding a du'aa/practical whose name means the same as one already on the list (`sameName()` in Studies.js — "Du'aa before eating" = "Before eating") shows an amber "already on your list — tick it instead". **Change the order** (du'aas/practicals only, once a year has 2+ saved; in the fixed top block with the year and list; `OrderModal`: ↑ ↓ per line, Save order → `?action=order-list`, which sets `is_items.sort` for that year's items and never touches surahs or `studies_own_order` — the owner's ask). A **bin on each du'aa/practical line** (not surahs) deletes it for good after a pop-up (`RemoveItemModal` → `DELETE ?action=item`, its marks go too — the owner's ask; one of Suhuf's ready-made ones then shows again as an unticked suggestion). Saving sends `?action=plan` (ticked → that year, adding `make` ones not on the list yet; unticked → `yearGroup` null). **Unticked = out of the plan, never deleted**: `is_items.year_group` NULL keeps every mark, classes/reports/stats/parents don't show it (`items()` leaves NULLs out unless `GET ?plan=1`); deleting for good is only an item's Edit → Remove on the Islamic Studies page (its "Learnt in" has "Not in the plan"). **The only place years are set** — next year's changes are the same. Getting started's "Set your year plan" ticks when it's opened. Each assessment point keeps the plan it was taken with (`is_assessments.plan`, item → year, written by `snapshot()`; reports, Stats and the parent portal use it), so changing the plan doesn't rewrite past reports. **Surahs show in teaching order** everywhere (`SURAH_ORDER` in studies.js): Al-Faatihah, then An-Naas
  back towards An-Naba (114 → 78), then ones that aren't a whole surah. (A school that imported its own spreadsheet before the Year plan has `settings.studies_own_order`: its lists keep that order — `is_items.sort`.) **Earlier years run newest first** (in Year 6: Year 5, 4 … Reception — Studies.js `earlier`, the homework drop-down's Earlier years).
  **Reports (stage 2)** (menu "Reports", head + teachers; `src/pages/SchoolReports.js`, `server/routes/school-reports.js`;
  just stats — the owner's choice: no tests, no comments): Settings → **Reports are made** each term or once a year
  (`settings.studies_reports`). The head **takes an assessment point** (`is_assessments`: Autumn / Spring / Summer, or End
  of year; name unique per academic year) — a snapshot of every Active pupil's marks (`is_assessment_pupils.marks`, JSONB
  itemId → level, with their class and year group then); "Update marks" re-saves until it's sent. Open a point → Class ▾ →
  a line per pupil (achieved of this year's, "+N since last time" vs the previous point, the soft bar) with **effort** boxes
  Excellent · Good · Needs to improve (their teacher or the head; tap again to clear). Tap a name → `ReportModal` (figures,
  effort, since last time, earlier years, each list's chips) with a PDF (`src/lib/studiesReportPdf.js`, one A4 per pupil);
  "Print the whole class". Report maths in `src/lib/studiesReport.js` (`reportOf`). **Send to parents** (head, every class
  at once) → the portal's "Reports" lines (`forParent()` in school-reports.js via studies.js, with `allItems`). In Backup
  (studies.js `reports`) and demo `TABLES`; the school demo has an Autumn point three weeks back, sent, every pupil rated.
  Parents: `forParent()` → the portal shows `PupilDetail` read-only (with the class averages) and Your details — for a school only the child's name, class, date of birth and the contacts (`SCHOOL_EDITABLE` in parent.js; no address, health or going home). Bars are soft (the light shades, `LEVEL_COLOUR`), like a picked box. In Backup (`?action=backup|restore`, `islamicStudies` in the backup file) and demo
  `TABLES`. **School demo** (`?demo=school`, `createSchoolDemo()`): Reception, 2A/2B, 4A/4B, 6A/6B/6C (several forms, the owner's
  ask), Year 8, Year 10 with their teachers, ~125 pupils, the starter lists marked (earlier years mostly achieved, this year part
  way); logins head, Ustadh Bilal (4A), the Hussain family (2B and 6A). Counted as `demo_school` / `signup_school`.
- **School Stats** (`/stats`, menu "Stats", head only; `src/pages/SchoolStats.js`, `server/routes/school-stats.js`, `?kind=
  surah|duaa|practical|homework&year=`): the madrasah Stats page's comparisons for Islamic Studies — the owner's ask. Tabs Surahs ·
  Du'aas · Practicals · Homework, a year pill per academic year; **everything a percentage of what's been assessed (or set), never a
  count**, so 1-form and 3-form years compare fairly; no "N forms" tags (the owner's ask). Figures (Achieved · With help · Incomplete ·
  Not assessed / Set · Done on time · Done late · Quiz average), **Year groups** (each year as a whole, a soft bar; tap one with
  several forms → its forms side by side), Through the year (each assessment point by year group, small columns), Year over year
  (each year's last point; this year "so far" = marks now), Hardest (most pupils incomplete); Homework: By month, Quizzes (each
  one's average). This year = live marks; an earlier year = its last assessment point. The school demo has last year's Summer point
  (a year group lower, 6A was 5A) and homework ticked the day after (a few late). **Download all stats as a PDF** (a line under
  the year pills; the owner's ask — every year group, schools only for now): `src/lib/schoolStatsPdf.js` (`buildSchoolStatsPdf`,
  pdf-lib, the soft colours) — the school's name/logo, then a section each for Surahs, Du'aas, Practicals and Homework (figures,
  every year group with its forms, through the year, year over year, hardest; homework by month and quizzes), for the year shown.
- **Pupil logins** (a school only — stage 4, step 1; role `pupil`, `users.student_id`, one login per pupil; `server/pupils.js`
  `ensurePupilTables()` widens `users_role_check` and adds `student_id`, `last_login_at`, `failed_logins`, `locked_until`). **The
  school gives each pupil their username and password** (the owner's choice; no Google sign-in): the head types them in on the
  pupil's card ("Pupil login" — `PupilLoginCard` in `src/components/PupilLogins.js`: one grey line with Manage, like the parent
  login below it, or "Set up pupil login" → `PupilLoginModal`: username, password, switch off, remove) or imports a class from a spreadsheet ("Pupil logins" card at the bottom of Pupils → `ImportModal`: First name + Surname
  or Name, Username (or Email), Password, optional Class; a workbook with several sheets reads every sheet — `readBook()`, the heading row found in each sheet's first 10 rows, a sheet named after a class tells two same-named pupils apart; matched by name, two with one name need Class) — `server/routes/pupil-logins.js`,
  head only, passwords 4+ characters, stored hashed. Sign-in is the usual screen (school code + username + password); a pupil
  login **rests 15 minutes after 10 wrong passwords** (`login.js`), and only works while the pupil is Active in a school (`getUser`
  checks, via the session cookie's `p` flag). Pupils never pass `requireAuth`; their only route is `server/routes/pupil.js` (their
  name, class and Islamic Studies marks — `studies.forParent` without reports) and their only page `src/pages/PupilPortal.js`
  (`App.js`: "My homework" — filled by the next steps — and "My Islamic Studies", `PupilDetail` read only; no change-password —
  the school looks after them). Demo: everyone in the school demo's 6A has a login; the green bar's **Pupil** view is the
  Hussain child in 6A. Privacy policy names pupil logins. **"Who's signing in?"** (the owner's ask — siblings sharing a device):
  `src/lib/devicePupils.js` keeps, in this browser only, per school code, the username and first name of each pupil who has
  signed in here (added by `PupilPortal`, never in a demo, up to 6, never a password); the sign-in page shows them as boxes
  above the username — tap one, type the password; ✕ forgets it. **Homework (stage 4, step 2 — text only, the owner's choice):** `is_homework`
  (class, optional item, text, due, whole class or chosen pupils in `is_homework_pupils`, who set it) and `is_homework_done`
  (the pupil's tick) — `server/schoolHomework.js` (`homeworkFor()`; tables made in studies.js `ensure()`, never inside a
  transaction — a CREATE TABLE there once hung the demo), `server/routes/school-homework.js` (teachers: their own classes; they
  change or remove their own, the head any). Set from an opened item's **Set homework** (`HomeworkModal`, its links go with it) or
  the **Homework** tab's **Add homework** (its pop-up asks "Type of homework": Surah · Du'aa · Practical · Something else — 2×2 boxes, `ChoiceBoxes columns` — then a
  drop-down of only that kind, "This year" first then "Earlier years"; the owner disliked one mixed list) on Islamic Studies (`HomeworkTab`: a line per piece — just "Due Fri 20 Nov" (who has done it is inside, the owner's ask) → `HomeworkSheet`:
  text, three boxes to tap — Whole class (everyone, coloured — no ticks) · Done · Not yet ("Not done", red, once the due date
  has passed) — opening on Not yet, the names two across below in their box's colour — green done, amber not yet, red not done (the owner's pick, A), Change / Remove; five tabs — Surahs · Du'aas · Practicals · Homework · Pupils, 3 + 2 on phones). Pupils: "My homework" in `PupilPortal` (not done first;
  tap → text, the item's links, **I've done it**; `POST /api/pupil?action=done`, only their own). Parents: a "Homework" card in the
  portal — what was set, due, "<Name> has done it" — never the links (studies.js `forParent` → `homework`). Removing an item keeps
  its homework (as "Homework"). In Backup (studies.js `homework`) and demo `TABLES`; the school demo has two pieces per class
  (this week's, and last week's mostly done). **Quizzes (stage 4b):** a quiz is homework with `is_homework.kind = 'quiz'`,
  its questions and settings in `is_homework.quiz` (JSONB; `server/schoolQuiz.js` — `cleanQuiz()` checks it, `markQuiz()` marks
  it, `forPupil()` strips the answers; `quiz.title` is its name — a quiz has a name instead of the surah / du'aa / practical
  choice, the owner found both confusing), `draft` (Save for later — hidden from pupils and parents), `scores_sent_at`. Question
  kinds: one answer, tick boxes (points for each right tick, a wrong tick takes one away, never below 0 — the owner's ask), true /
  false, **two choices each** (`choose`: a list on the left, each line one of two choices on the right — e.g. Fardh / Sunnah —
  points per line right; `columns`, `rows`, `answers`), short answer (matched against the accepted answers, ignoring capitals,
  spaces and punctuation), long answer (the teacher marks it: `?action=mark`); `worth()` = what a question is worth; no pictures/audio
  (storage). Four settings, two boxes each (the owner's approved version): How many tries? One try · Unlimited tries ·
  Question order: As I wrote them · Shuffled (a seeded order per pupil) · When do pupils see their score? Straight away · When I
  send it (`?action=send-scores`) · Show the right answers after? Yes · No. Built in the homework pop-up (Task | Quiz, question
  cards with the right answers green → `QuestionModal`, `QuizEditor`; `src/components/SchoolQuiz.js`), in three boxed, numbered
  sections (1 About the quiz · 2 Questions · 3 Settings — the owner found it blended together), a soft colour each — blue, green,
  amber (the owner's pick, D, of four mock-ups) — with white cards and boxes inside; the homework pop-ups and a pupil's answers (`AttemptModal`) are 600–620px
  wide (the owner liked the wider one). Answers (teacher's `AttemptModal`, pupil's review) use `AnswerView` — **no coloured side
  bars** (the owner's ask): picked choices tinted ✓ green / ✗ red, a right one not picked outlined in dashed green. Once anyone has handed in,
  the questions are locked (settings/due/words still change) — the owner's choice: an amber notice at the top of the pop-up
  says so, with **Copy this quiz** (a new quiz for the same class, "… (copy)", questions free to change; the old one keeps its marks). **Marking is on the server; pupils are never sent the right answers**
  unless released and Show answers is Yes. Each hand-in is an `is_quiz_attempts` row (answers, each question's
  {got, of, auto}, score, max, waiting) plus an `is_homework_done` tick; the best go counts. Teacher: the Homework tab's quiz
  line (its due date and a chip with the average or "N to mark" — no handed-in count, that's inside) → `QuizResults` (Whole class / Handed in / Not yet, Class
  average / Long answers to mark, a line per pupil with a coloured score → `AttemptModal` to mark, a line per question "N/M
  right", Send scores to pupils). Pupil: `QuizTaker` (one question at a time, progress bar, Back / Next / Hand in, Arabic shown
  right to left via `dir="auto"`), then their score and answers. Parents: the score in the Homework card once released. In
  Backup (studies.js `homework` carries kind/quiz/draft/attempts) and demo `TABLES`; the school demo has a quiz in 6A (the
  Hussain child hasn't taken it — the Pupil view can) and 4A (with a long answer, some to mark). `db/migrate-045-school-quizzes.sql`.
- **Parent logins** (role `parent`, one per family, `parent_students` links their
  children; `server/parents.js`). They never pass `requireAuth`, so every staff route is
  closed to them; they only use `server/routes/parent.js`, which returns their own
  children's attendance, fees, **finished** reports (saved summaries — never daily
  comments), Qur'an progress and recent homework (the last 20 days with something set — the
  teacher's own words, read straight from the `homework` table), and takes absence reports (`absence_reports`, shown to
  staff on Attendance via `server/routes/absences.js`). The front end gives them one
  page (`src/pages/ParentPortal.js`). Each madrasah switches the portal on in Settings.
  Never add parent access to a staff route — add what parents need to `parent.js`.
  Creating a parent login (or setting a new password) shows a ready-made message to send —
  link, code, username, password, install steps — with Share / WhatsApp (to the parent's
  number) / Copy (`parentLoginMessage()` in `src/components/ParentLogin.js`); passwords are
  never stored readable, so it only appears right then.
- **Demo** ("Try the demo" on the sign-in screen of a device with no madrasah yet, or any
  link ending `?demo`): `server/demo.js` builds each visitor a private made-up madrasah
  (`madaaris.demo_until`, 24 hours; expired ones stop signing in and are deleted when the
  next demo starts — no timer) with head / teacher / parent logins; `/api/demo` signs in
  as one, and the green bar (`src/components/Demo.js`) switches between them. In a demo
  (`req.user.demo`): no password, login or logo changes, no Backup, and AI summaries are
  ready-made (no AI cost). Demos never appear on the Madaaris page. If a new table of
  school data is added, add it to `TABLES` in `server/demo.js` so demos are fully deleted.
- There's no migration runner: small new columns are added by the API itself on first
  use (`ALTER TABLE … ADD COLUMN IF NOT EXISTS`), with a matching `db/migrate-NNN-*.sql`
  for manual use and `db/schema.sql` updated. Changes that restructure existing data
  (like `db/migrate-011-madaaris.sql`) are **run by hand, deliberately**, after a Backup,
  on each database before the code needing them is deployed there — the API answers
  503 until `madaaris` exists (`api/router.js`).
- **Front page look — Paper & ink** (the owner's pick of three, Dec 2026; `src/landing.css` end): warm paper (#FAF7F0), deep
  green ink (#1E5B45), Fraunces (book-style serif, loaded in `public/index.html`) for headings and Inter for reading — the
  front page only, the app keeps Comfortaa. The app's colour names (`--ink`, `--blue`, `--page`…) are re-pointed inside `.lp`.
  The hero is words left (headline + an italic green second line, `HERO.h1b`), a big computer screen and a phone right
  (`HERO_ART`, per door; the maktab computer shot is `desk-dashboard.jpg` from the maktab demo as "Madrasatul Huda"), then
  the three doors as calm white cards with a coloured mark (`.lp-door3`). One **navy-and-gold band** with a faint star
  pattern carries Who made Suhuf (`.lp-band`) — keep it the only dark part.
- **Front page** (`src/pages/Landing.js`, `src/landing.css`, screenshots in `public/landing/`
  taken from the demos as "Madrasatul Huda" — the school ones as "Huda Academy", `school-*.jpg`). **Redesigned as a whole** (the
  owner's pick, A — "one page, three doors"): the hero's three equal doors — Maktab (blue) · Darul Uloom & Aalimiyyah (green) ·
  School Islamic Studies (amber), each a screenshot, a line and its price. **The hero's words are per door** (`HERO`: "Less
  paperwork. More time teaching." at /, each door's own on its link — a door's link opens at the top, not scrolled down), then
  the centrepiece **`ReportShowcase`** (`#reports`, not on the school door — school reports have no AI): a teacher's rough
  notes for the month → the report parents get (made up, the demo's Ibrahim Rahman; the AI reads lesson notes, Qur'aan progress
  and behaviour — never claim attendance), then `#for`, a switch showing one door's own
  features at a time (maktab: the five feature rows with the pinned strip; Darul Uloom: phones, computers, `DU_PARTS`; school:
  phones, the Stats computer shot, `SCHOOL_PARTS` — "Try the school demo" + "Message us to start", since schools can't sign
  themselves up until stage 5), the video, What everyone gets, three prices side by side (the chosen door's lit), six FAQ questions, the final card with
  all three demos (cut down Dec 2026: no repeated sections — the maktab's rows no longer include AI reports, the showcase has it).
  `/maktab`, `/darul-uloom` and `/schools` open the same page on that door (App.js; counted as their own paths) and are
  their own pages to Google: own canonical, title and description (`DOORS` in `public/index.html`, `window.SEO_TITLE` kept by
  branding.js) and in `public/sitemap.xml`; every other front-page address points its canonical to www.suhuf.uk/. The
  **sign-in page** (`Login.js`, `.signin-*` in index.css) matches it (Paper & ink since Dec 2026): a split
  card on warm paper — a navy side with the faint gold star pattern and the Arabic name in gold, a Fraunces "Sign in" heading, a green
  Sign in button and an outlined Start free; earlier: a gradient side with the Arabic name (Suhuf's, or the madrasah's once the device knows its code),
  the form beside it, the code box tinted; on phones the side is a band on top. The Sign in button is never greyed (it says
  what's missing instead); "Reset the platform owner password" shows only at **/?signin&recover** — everyone else sees "Forgotten
  your password? Ask your school or madrasah office". Shown at `/about`, and at `/` to anyone not signed
  in on a device with no madrasah code (no `?m=`, `?demo`, `?signin`) — staff and parents never
  see it. "Sign in" → `/?signin`. Names Baytul 'Ilm only in **Who made Suhuf** (`MadeBy`, `#about`, after the video — the owner's choice, Dec 2026: their
  photo `public/landing/farhaan.jpg`, "I'm Farhaan", their words, live figures from **`/api/public-stats`** — children,
  teachers, families, pupils added up over every real madrasah and school, never a demo, a switched-off one or made-up
  students, never one place's; cached an hour — and "Message me on WhatsApp"); price is "free for 6 months, then
  £20 a month or £200 a year" for up to 200 children — more than 200: "message us"; a Darul Uloom £50 a month or £500 a
  year for up to 500 students — more: call or message us (the pricing card shows both plans side by side; also in the
  terms' Cost section and on the sign-up page). When a feature changes a lot, retake its screenshot. Under the hero, a **demo video** (`#video`: `public/landing/suhuf-demo.mp4` + `.webm` fallback, poster `suhuf-demo-poster.jpg`; 49 s, phone-shaped, recorded from the maktab demo as "Madrasatul Huda" with captions; `preload="none"`, a centred "Watch" button; plays counted once as `/video`). The parent portal and
  PDF reports carry a small "Made with Suhuf" credit (`MadeWith` in `Legal.js`, `footerText` in
  `src/lib/reportPdf.js`) linking to `/about`. Visitor counts (Vercel Web Analytics, no cookies,
  `src/lib/analytics.js` `countVisit()`, live site only): the front page, /privacy, /terms, `/demo` and
  `/demo/<role>` (the Darul Uloom demo as `/demo/darul-uloom` and `/demo/darul-uloom/<role>`) — never pages inside a madrasah's app (auto-tracking is off on purpose).
  "Start free" opens the sign-up (`/?start`, below); "Message us on WhatsApp" goes to the owner's number
  (`WHATSAPP` in `Landing.js`, clicks counted as `/contact/whatsapp`); hello@suhuf.uk is the email.
- **Recommend Suhuf** (referrals): each head's Dashboard ends with a "Recommend Suhuf to another madrasah" line
  (`src/components/Recommend.js`; not in a demo or for the platform owner) → pop-up with their link `suhuf.uk/?ref=<their code>`
  (WhatsApp / Share / Copy, a ready message), Joined through you · Free months boxes and the list (`/api/referrals`). The `ref` is
  remembered on the device for 90 days (`src/lib/referral.js`, `rememberReferral()` in `src/index.js`); sign-up shows "Recommended
  by …" and sends it; `giveReferralMonth()` (`server/newMadrasah.js`) sets `madaaris.referred_by` and gives the recommending
  madrasah **a month free** (`free_until` + 1 month — while paying, that moves their payments on a month), stamped in
  `referral_reward_at` — not for a demo, a switched-off madrasah, or a sign-up from the same address the recommender signed up
  from. The Madaaris page shows "Recommended by" / "Recommended N" in a madrasah's Contact; the sign-up notification says "via …".
  The front page's pricing list says "Recommend another madrasah — get a month free".
- **Self sign-up** ("Start free" on the front page and the sign-in screen of a new device → `/?start`,
  `src/pages/Signup.js`, `server/routes/signup.js`): Maktab or Darul Uloom (two boxes, its price underneath; sent as `kind`,
  recorded with that kind's terms version; the sign-up notification says "New Darul Uloom"), madrasah name, head's name, email (their login), phone,
  password, a sign-in code made from the name (changeable), and a tick for the terms (recorded, so no
  agree screen after). They're straight in as the head, free for 6 months. Guards: a hidden field only bots
  fill, max 3 sign-ups per address a day (`madaaris.signup_ip`, hashed). Creating a madrasah is shared with
  the Madaaris page (`server/newMadrasah.js`). The Madaaris page marks them "New · signed themselves up"
  with contact name/phone/WhatsApp/email. A new head's Dashboard shows "Getting started"
  (`src/components/GettingStarted.js`: teachers then classes → Settings (fees, days) → children → logins, with a
  choice of Teacher logins / Class logins (`/classes?tab=teachers|classes` opens that tab);
  ticks itself, can be hidden). A Darul Uloom gets its own order: Settings → teachers → classes (with "We don't
  have any") → Aalim years & books → timetable → students → logins. Until there are real children it opens with **"Two ways to start"** (the design review, Dec 2026 — a first win, not chores):
  "We'll set it up for you" (WhatsApp to `WHATSAPP_NUMBER`, the message written with the madrasah's name and code) and, not for a
  school, "Try it first" (6 made-up children — in a **Practice class** made for them when there are no classes — then straight to
  Attendance; removing the made-up students removes the Practice class too, and it never ticks "Add your classes"). The students step offers "Try it with 6 made-up students"
  (notes start "Made-up student to try the app"; they don't tick the step; "Remove the made-up students" deletes them).
  **In a Darul Uloom, the staff list is "Staff", not "Teachers"** (the owner's wish — not everyone on it teaches): menu and
  page "Classes & Staff" (`duLabel` in `Layout.js`), the Staff tab, "Add staff", Attendance → Children | Staff, Getting
  started's "Add your staff" / "Staff logins", Boarding's "Staff in charge". "Teacher" stays where it means who teaches
  (a lesson's teacher, a paper's teacher, "No teacher"). A maktab keeps "Teachers"; code names (`teachers`) are unchanged.
  **Darul Uloom screens are in plain English** (teachers, books, Head — not asatidha/kitaabs/Muhtamim) so
  non-Urdu-speaking Darul Ulooms follow them; subject names and "Aalim" stay; say "classical Islamic core texts", not the subcontinental "Dars-e-Nizami". Code names (`kitaab`) are unchanged.
- **Privacy policy & terms** (`src/lib/legal.js` — the words, `PROVIDER`, `TERMS_VERSION`;
  `src/components/Legal.js`): `/privacy` and `/terms` open for anyone; links on sign-in, Settings
  and the parent portal. A head (not the platform owner, not a demo) agrees once per
  `TERMS_VERSION` before using the app (`/api/session?action=accept-terms`, `madaaris.terms_*`;
  the same version string is in `server/routes/session.js` — change both). If what's stored or
  who handles it changes (a new table of personal data, a new outside service), update the
  privacy policy too.
- **A child's details** (`src/lib/studentDetails.js` — the one list; columns in `DETAILS`, `server/routes/students.js`,
  plain text '' when blank, added by the API, `db/migrate-031-student-details.sql`): gender (Boy/Girl); contacts shown as "Contact 1 / Contact 2" (stored as parent1_/parent2_); each one's relation
  (Mother/Father/…) and email, who to contact first, home address & postcode; an emergency contact (if not a parent);
  allergies, medical conditions, medication; can go home alone, who else may collect them; Darul Uloom only: boarder or day
  student, school year, previous madrasah/school, Hifdh completed. No GP, no photo consent (the owner's choice). Edited in the
  Students edit pop-up and the new-student form's "More details" step (`DetailInputs`, `ParentInputs`, `ChoiceBoxes` in
  `src/components/StudentDetails.js`); a health note shows in red on the child's profile, Attendance and Daily records
  (`HealthNote`) and a red heart by the name on lists (`HealthDot`). Teachers get health, emergency and collection, never the
  address, emails or previous school (`TEACHER_HIDDEN`). In the spreadsheet too. Later, parents fill these in themselves (online sign-up).
- **A child's card** (Students → tap a child, the view pop-up in `Students.js`): a white card per section with a small
  tinted icon (`InfoCard` / `InfoRows`, `.sv-*` in `index.css` — the owner's pick): About, Attendance (Present · Late · Absent ·
  Attended % boxes) or Islamic Studies for a school, Darul Uloom details, Previous reports (left children) on the left;
  Contacts (with the emergency contact), Home & going home (`detailRows()`), Boarding, Notes, Parent login on the right. Two
  columns from 900px (the pop-up widens to 860px); one column on phones, in that order.
- **Online applications** (`/join/<code>`, `src/pages/Join.js`, `server/routes/join.js` — open to anyone with the link):
  parents send one or more children (name, DOB, gender, health; Darul Uloom: boarding, school year, previous school,
  Hifdh) plus the family's contacts, home, emergency contact and who collects; the madrasah's own message is at the top
  (`settings.join_message`, Settings → Online applications card with the link to copy / WhatsApp); a tick "details
  correct and I agree to the madrasah's rules" is required. Guards: hidden bot box, 6 children per address a day
  (`students.applied_ip`, hashed); a child already applied or at the madrasah (same name + date of birth + one of the same phone numbers, not left) isn't added twice — the parent is told; same name + date of birth but different phones is added with a "Possible duplicate" note (amber "Check: possible duplicate" tag on the Waiting list). Each child lands on the **Waiting list** (`applied_online`, `applied_new` — "Applied
  online · new" until the head opens it; Dashboard shows "N new applications"); the waiting list runs oldest first
  (`students.added_at`). No login is made — the head sets up a parent login later, as usual. **Parents update their own
  details** in the portal ("Your details" → Check & update, `POST /api/parent?action=details`, `PARENT_EDITABLE`):
  contacts, home, emergency contact, health, going home — contacts/home for all the family's children, health per child;
  never name, DOB, class or fee. The child's profile shows "Updated by parent" (`parent_updated_at`).
- **A child in two classes** (a maktab's ask — e.g. weekday Hifdh and a weekend class, **charged separately**): each class is
  its own enrolment (a `students` row with its own class, fee, dates, status, notes — so its own fees, register, Daily records and
  report) and they share `students.link_group` (the first enrolment's id; `db/migrate-051-student-link-group.sql`). The child's
  card (About) lists "Also in <class>" (tap → that enrolment) and **"+ Add to another class"** (also under Class in the edit
  pop-up; maktab only) → `AddClassModal` (class + that class's fee) → `?action=add-class` copies the name, date of birth,
  contacts and details and the parent login links (`parent_students`). Changing a shared field (`SHARED` in students.js — name,
  DOB, contacts, every detail) on one changes all linked; a parent's health update does too. Counted once (`countChildren()` in
  store.js — Students, Dashboard, Classes & Teachers; Suhuf HQ counts DISTINCT). Parent portal: one name box per child, then a box
  per class. Leaving one class = that enrolment's status. The maktab demo has a "Weekend Tajweed" class (£5/wk) with Ibrahim
  Rahman (the Rahman family) and Fatimah Siddiqui also in it (`demoSecondClass()`).
- **A child is never left without a class:** `students.class` is the class *name* (plain text), so deleting a class
  first moves its children (not those who have left) to another class or the Waiting list (`DELETE /api/classes?id=&moveTo=`
  — refused with 409 without one; the delete pop-up has a "Select class…" drop-down). Children whose class no longer exists
  (from before this) or just imported show at the top of Students in an amber "Not in a class" card (`NotInClass`: ticks,
  grouped by the sheet's class, one "Move to" drop-down; both demos have six just-imported children there — `demoImported()`).
- **Students ⇄ spreadsheets** (`src/lib/studentSheet.js`): Students → Import
  (`ImportStudents.js`, `/api/students?action=import`) takes rows pasted from Excel/Google Sheets,
  an .xlsx (**every sheet** of a workbook — `xlsxSheetTexts()` + `parseBook()`: each sheet's heading row found within its first 10 rows, sheets without one left out, a sheet's name is the class hint when it has no Class column, Average/Total rows skipped; tracker columns like "Surah …" / "An-Naas" are never names) or a .csv, matches headings (mother/father/mum/dad columns are paired so each parent's name and number stay together), puts back phone numbers' lost leading 0 (`fixPhone`). **Children already here** (same name; two with one name need the sheet's class) aren't added again — the sheet fills in their details instead (date of birth, contacts, the details list; only cells with a value, never name/class/status/fee — `?action=update-details`), shown as "Already here — details to fill in". A **logins sheet** (Username / Password columns) never gives a contact's email: its plain Email column is the pupil's login; columns like Username, Password, Pupil email are never read. **Import brings in
  children only** — never classes, and nobody is put into a class (the owner's choice: keep it simple): each lands in
  Students → "Not in a class" (or the Waiting list if the sheet says so), the sheet's class kept as a hint
  (`students.sheet_class`), and the head ticks children — or a whole sheet-class group — and moves them together; Settings → Backup → "Download students to spreadsheet"
  downloads every student, same columns, as a real .xlsx (dates as real dates, fee a number, the rest text; names and notes left-aligned, other columns centred — `SHEET_LEFT`). `src/lib/xlsx.js`
  writes/reads .xlsx with no library — don't go back to .csv downloads (Excel strips 0s and
  some apps show the byte-order mark as junk).
- **Classes & Teachers** (`src/pages/ClassesTeachers.js`, maktab and Darul Uloom alike): the figures as one row of small
  white boxes (Classes · Teachers · Students · No teacher — amber when any, and tapping it shows just those classes, each tagged "No teacher"; a Darul Uloom's Aalim years don't count, the head writes their reports), then one line per class / teacher (`.line-row`
  with `.ct-two`: name on top, underneath the class's course and students, or for a teacher their class (madrasah) / their books' subjects (Darul Uloom) — no initials circle — every line the same height; teachers keep the drag grip). Tapping a
  line opens underneath: boxes (teacher or report writer · students · Login; a teacher's Phone · Email boxes (tap to ring/write), then
  classes · Login), their classes and — in a Darul Uloom — each year's books they teach (from `du_subjects`), then
  Edit / Delete. One line open at a time. Reordering (here and on Students) glides cards to their new places (`ReorderableGrid`).
- Settings page: three cards (Your madrasah · Fees [+ Fee weeks or Fee months] · Classes & parents [+ Days off, Terms])
  plus Backup; **everything saves by itself** (no Save button) with a small "Saved" tick —
  keep it that way, and keep help text to one short line.
- School-specific details (name, Arabic name, currency, logo/app icon) come from
  Settings (one row per madrasah) — never hardcode a school's name, currency symbol or
  teacher. Before sign-in, `/api/settings?m=<code>` serves that madrasah's name/logo/
  manifest; with no code, Suhuf's own (`isNeutralBranding()`). Use
  `money()` / `currencySymbol()` from `src/lib/branding.js` for amounts.
- Fee frequency (Settings): **weekly** (the original system — weeks grouped into school
  months from each month's first Monday), **monthly** (calendar months, 1st to end) or
  **termly** (the madrasah's own term dates, `terms` table). A fee record's `period` is
  'week'/'month'/'term' and `week_starting` holds the period's start date. Use
  `src/lib/feePeriods.js` (`feeFrequency()`, `currentFeePeriod()`, `feeUnit()`/`feePer()`)
  rather than assuming weeks. Weekly keeps the original Fees page; monthly/termly use
  `src/components/PeriodFees.js`.
- **Automatic fees** (Settings → "Add fees automatically", `settings.fee_auto`, on by
  default): monthly/termly — the current month's/term's fees are added for every active
  student when it starts (`/api/fees?action=auto`, run by `ensureAutoFees()` before fees
  are read); a period removed on purpose is remembered in `fee_skips` (class or student)
  so it isn't re-added. Monthly: **Settings → Fee months** (`FeeMonthsCard`, `fee_months_off`)
  switches whole months off (unpaid fees removed). With automatic fees the monthly/termly Fees
  page has no Add/Remove buttons — the head taps a child's grey box to add that month/term for
  them (owed or paid) or for everyone in the class missing it (`?action=add-period`) — and the
  weekly page has no Delete a month (Fee weeks does that). Weekly — **Settings → Fee weeks** (`FeeWeeksCard`, head only):
  every week is on unless switched off (`fee_weeks_off`); on-weeks are charged to every
  child when their school month starts — a whole month can be paid ahead (`?action=auto`, only weeks since
  `settings.fee_auto_since`, so older history is never touched); switching a week off
  removes its unpaid fees (payments stay). Removing a week for a class or child on the
  Fees page is remembered in `fee_skips`. The head can add one week for one child (`?action=add-week`,
  owed or paid — e.g. paying ahead) on any week switched on in Fee weeks; the same pop-up can put the week back as owed for everyone in that class who's missing it (`wholeClass`, lifts the class's `fee_skips`). The server takes "today" as the UK date (`ukToday()`). Joining/leaving: only active children billed,
  from their enrol date (whole period — the head edits the amount if needed), never
  after their leave date. Teachers only tick/untick fees that exist.
  The current **academic year** adds itself from 1 September (`/api/academic-years` GET).
- **School days** (Settings, `settings.school_days`, JS day numbers, Mon–Thu by default):
  `getWeekDates()` / `isSchoolDay()` in `src/lib/store.js` — never assume Mon–Thu.
  **Days off & extra days** (Settings card `DaysOffCard`, `days_off` with `kind` 'off'/'extra',
  `/api/days-off` — head edits, teachers read; both kinds can be added/removed as a From–To range —
  closed: every day; open: only days that aren't usual school days — one row per date, shown grouped): closed dates like Eid — Attendance shows "Closed today — <name>"
  and greys the day; extra dates (a Ramadhaan Saturday) count as school days in `isSchoolDay()` /
  `getWeekDates()` once `getSpecialDays()` has loaded them.
- **Attendance → a child's month** (`Attendance.js`, `.att-week` / `.att-day` in `index.css`): totals
  on top, then one card per week (two across from 900px wide) with a line per day — coloured stripe,
  date, status ("Late · 17:22"), and P / L / A buttons (tap the lit one again to clear). Any number of
  days per week (usual days + extra days); days off are a faded line with their name. On phones it
  opens scrolled to this week.
- **Teachers' attendance** (head only; Attendance → Children | Teachers tabs, remembered per device; `src/components/TeacherAttendance.js`,
  `server/routes/teacher-attendance.js`, table `teacher_attendance`): a day's register — a line per teacher with P / L / A
  (Late stamps the time when it's today), ‹ › moves a school day at a time (never past today; closed days say so) — then
  "This month": each teacher's P · L · A counts. In both demos, in Backup (`teacherAttendance`) and demo `TABLES`.
- **A child's fees** (Fees page → tap a child; `src/components/FeeRows.js`, `.fee-boxed` in `index.css`): the
  attendance look — totals on top (Paid · Owed · Collected), then each week (a card per school month, two
  across from 900px; later months behind "Show the rest of the year") or each month/term in its own box,
  tinted green (paid) / red (owed). **Show, don't store:** periods still to come that will be charged are
  shown as "Not due yet" from `?action=plan` (weeks/months off + `fee_skips`) without being saved; "Mark
  paid" on one records it paid (`add-week` / `add-period`) — teachers may do this too, but only for a
  future period not removed for that child/class. **Not due yet is never owed:** an unpaid fee whose
  period hasn't started (`isDue()` / `countedFees()` in `feePeriods.js`) is left out of every total —
  Dashboard, Stats, Students, reports (`feesForReport`) and the parent portal (which doesn't show them).
  **Mark the whole year as paid** (a maktab's ask; `PayYearButton` in FeeRows.js, at the end of a child's year — weekly and
  monthly/termly): asks first, then marks every week/month/term of the year not paid yet (owed, not due yet, or still to come)
  paid one by one through the same calls as tapping each, so the same rules hold (a teacher only what they could pay singly).
  Head only: ✏️ amount, bin = take it off that child (`DELETE ?id=`, or `?action=skip` if not charged yet;
  "Put back" undoes). Taking a week/month off for everyone is only in Settings (Fee weeks / Fee months).
- Report period (Settings): **monthly** (one report per school month — the original
  system), **termly** (one per term) or **yearly** (one per academic year, first Monday of
  September to the next). A saved report summary (`ai_summaries.month`)
  is keyed `'YYYY-MM'`, `'term:<terms.id>'` or `'year:<26-27>'`; use `src/lib/reportPeriods.js`
  (`currentReportPeriod()`, `periodForKey()`, `feesForReport()`) for ranges, labels and
  which fees belong on a report. The Terms section in Settings shows when fees or
  reports are termly.
- Qur'an progress: a class's `quran_type` (hifz / nazira / qaida, or **mixed**) and a
  student's own level (`quran_students.quran_type`, which overrides it — children move
  up; in a mixed class it's chosen per student) decide what Daily records shows
  (`effectiveQuranType()`, `src/components/QuranCards.js`). **Names on screen** (the owner's
  wording — use them everywhere, never the stored keys): levels hifz/nazira/qaida show as
  **Hifdh / Naazhirah / Qaa'idah**; kinds sabaq/sabqi/manzil/reading/lesson show as **Hifdh
  Jadeed / Muraaja'ah Qareebah / Muraaja'ah / Naazhirah / Qaa'idah** (`KIND_LABELS`,
  `QURAN_TYPES` in `src/lib/quran.js`). Spell it **Qur'aan** on screen (the owner's spelling; book titles like Tarjamat-ul-Qur'an keep theirs). Hifdh Jadeed is never recorded in quarters; Qaa'idah offers "Same as last time" (the child's last lesson text);
  Muraaja'ah Qareebah's "To" offers "Until new lesson" (the ayah before the latest Hifdh
  Jadeed) and "Including new lesson" (its last ayah — for when the Hifdh Jadeed repeated an earlier lesson; the owner's ask). Hifz is recorded by **surah and ayah**
  (sabaq / sabqi / manzil, graded good / okay / weak / repeat, with **lesson notes** — the
  teacher's words, the AI report's main source, never shown to parents) — or, per entry, in **juz
  quarters** (`unit = 'quarter'`; the from/to positions are still stored as the
  quarters' first and last ayahs, so all progress maths is the same).
  `src/lib/quran.js` holds the surah, juz and juz-quarter data and the progress maths
  (an ayah's position 0–6235). The AI report
  summary is given exact Qur'an figures and the lesson notes (`quranFactsForReport`), then the
  behaviour records.
- Daily records (a student's page) is in **tabs**, in this order — Qur'an (Input progress, Progress) |
  **Homework** (the same day editor + history pattern as Behaviour, but a single field — what was
  set for that day; own table `homework`, `server/routes/homework.js`, so deleting a homework day
  can never also delete that day's Behaviour comment, or vice versa) | Behaviour (the day editor —
  comment, positives, concerns; Behaviour records — academic-year boxes → month boxes → a card of
  day boxes → that day's record in the same card) | **Report, a Darul Uloom only** (`StudentExams`,
  its exam report cards — a maktab has no Report tab here any more) — each one centred column
  (`.student-page`), last tab remembered per device. Qur'an entries are recorded and changed in
  pop-ups (`NewEntryModal` / `EditEntryModal`). The owner disliked squashed side-by-side cards: give
  things room rather than more columns.
- **Writing a maktab's report** is done on the Reports page, not Daily records (the owner moved
  it there to make room for Homework): "Not written" opens the same history/PDF pop-up straight
  into a compose form (behaviour rating, instructions for the AI, "Summarise this month/term/year",
  the summary box with "Add to report") instead of navigating away; a "Write a report" button in
  the pop-up's header lets a Ready child get a fresh one too. The AI prompt itself is unchanged —
  it reads that period's lesson notes, Qur'an progress and behaviour records from Daily records.
- Reports page: `ClassBar` (same chooser as Attendance/Fees/Daily records, with the "N of M
  ready" count per class in its pop-up, and a Year box once there's more than one academic
  year) → one card per child with boxes Ready/Not written · PDF · History; both open the same
  pop-up (history year/month boxes → preview, or — see above — the write-a-report form).
- History anywhere (Records, Previous summaries, a left child's Previous reports) uses
  `src/components/HistoryBoxes.js`: year boxes oldest → newest (arrow on the left, text
  centred) → month/term boxes → the chosen one shown in the same card.
- Dates are plain `YYYY-MM-DD` strings; "school month" follows the first-Monday rule
  in `src/lib/store.js`.
- **Big madaaris stay quick** (tested with 800 children and a full year: every page under 3 s on a
  throttled phone): `getCurrentSchoolMonth()` is remembered per date (it's called for every fee); Stats
  counts a year's attendance in one pass (`attendanceStatsByMonth`); attendance and fees have
  `(madrasah_id, year)` indexes. Don't loop over every record once per month/class/student — group in one pass.
- **Install as an app:** on phones not running the installed app, a slim "Get the app on your
  home screen" bar (`src/components/InstallBanner.js`, staff and parents; hidden 30 days on ✕).
  Android/Chrome installs straight away; iPhone shows the Share → Add to Home Screen steps
  (`InstallSteps.js`). The manifest's `start_url` carries `?m=<code>`, so the installed app
  knows its madrasah. In the installed app (`isStandalone()`), back closes an open card first
  (`useBackToClose`), page switches replace rather than add history (`appNavigate()`), back
  with nothing open goes to the home page (Dashboard; Attendance for teachers); on the home page back shows
  "Close the app?" (`src/components/BackToExit.js`) — a second back closes it.
- **No browser pop-ups** (the owner's ask — they look like a website): "Are you sure?" questions and error messages use the
  app's own pop-up — `askConfirm(message, { ok, danger })` (resolves true/false) and `showAlert(message)` in `src/lib/dialog.js` —
  never `window.confirm` / `window.alert`. Give the button the action's own word ("Remove", "Mark all Achieved"), red (`danger`)
  for anything deleted.
- **Pop-ups on top of pop-ups are never narrower** than the one beneath (the owner's ask — a quiz's question, a pupil's
  answers, a pupil card's login all opened smaller): `src/lib/stackedModals.js` (`matchStackedModals()`, started in
  `src/index.js`) widens any later open `.modal` to the width of the one under it, everywhere — no per-pop-up widths needed.
- **Page instructions:** every page has a "Page instructions" button (top bar on computers,
  top of the page on phones; the parent portal too) opening a few plain numbered steps for
  that person's role — `src/lib/pageHelp.js`, opened by itself the first time a page is
  visited on a device. **When a page changes, update its steps there.**
- `public/sw.js` caches only content-hashed `/static/` files and fonts. Never cache
  `/api/` or anything that can change under the same URL (that's how a stale app icon
  once got stuck on devices); bump the cache name if caching rules change. It's registered with
  `updateViaCache: 'none'` and re-checked whenever the app comes back to the front (`src/index.js`),
  and its `push` handler must always show a notification (else Chrome shows an empty one).
- Check changes with `CI=true npm run build` (warnings fail the build).
  `scripts/dev-api-server.js` runs the API locally (through the same router) against
  a Postgres in `.env.local`.
