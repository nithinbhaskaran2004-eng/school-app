# SchoolConnect

A school companion app for a private school: attendance, homework, marks, notices,
the school calendar, ID cards and parent–teacher chat in one responsive,
installable web app.

- **Students** see their own attendance, homework, marks, notes and profile.
- **Parents** see the same for each linked child (child switcher), plus meetings,
  chat with teachers, guardian contacts and a pickup card.
- **Teachers** reply to parents and enter attendance, homework, marks and notes.
- **Admins** manage students, parents, teachers, classes, notices and events.

Light/dark theme (defaults to the system setting, saved per device), mobile bottom
navigation, collapsible desktop sidebar, printable ID cards and offline app shell.

## Stack

React 19 + Vite 6 + TypeScript + Tailwind CSS 4 · Recharts · lucide-react ·
qrcode.react

Node + Express 4 + TypeScript · better-sqlite3 · zod · JWT + bcryptjs

npm workspaces: `shared` (types/enums), `server` (API + SQLite), `client` (SPA).

## Run it

Requirements: Node 20+ (tested on Node 24) and npm 10+.

```bash
npm install        # installs all three workspaces
npm run seed       # creates server/data/schoolconnect.db with demo data
npm run dev        # API on http://127.0.0.1:4000, app on http://127.0.0.1:5173
```

Open http://127.0.0.1:5173 and sign in with one of the demo accounts below.

Other scripts:

```bash
npm run typecheck  # server + client TypeScript, no emit
npm run build      # typechecks and builds the client into client/dist
npm start          # serves API + client/dist on http://127.0.0.1:4000
```

`npm run dev` runs the API and the Vite dev server together; Vite proxies `/api`
to port 4000. In production (`npm run build` then `npm start`) Express serves the
built SPA and falls back to `index.html` for client routes.

If port 4000 is busy, stop the other process or set `PORT` (and update the proxy
target in `client/vite.config.ts` to match).

### Demo accounts

All passwords end with `@123` and the seeded database is recreated by
`npm run seed`.

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@schoolconnect.test` | `Admin@123` |
| Teacher (Class 7-A) | `meera.rao@schoolconnect.test` | `Teacher@123` |
| Teacher (Class 8-B) | `arjun.nair@schoolconnect.test` | `Teacher@123` |
| Teacher (English) | `sarah.khan@schoolconnect.test` | `Teacher@123` |
| Parent (two children) | `priya.sharma@schoolconnect.test` | `Parent@123` |
| Parent (one child) | `ravi.patel@schoolconnect.test` | `Parent@123` |
| Student (Class 7-A) | `aarav.sharma@schoolconnect.test` | `Student@123` |
| Student (Class 7-A) | `diya.sharma@schoolconnect.test` | `Student@123` |
| Student (Class 8-B) | `ishaan.patel@schoolconnect.test` | `Student@123` |

Seed data: 9 users, 2 classes, 6 subjects, ~45 weekdays of attendance, 10 homework
items (some submitted), 20 marks, 7 notes, 5 notices, 6 events, 7 FAQs, 3 meetings
and 2 chat threads with messages.

### Forgot password

There is no mail service in this demo. `POST /api/auth/forgot-password` stores a
one-hour token and prints it in the server console; the API always returns the
same generic message so accounts cannot be enumerated. An admin can hand the
token to the family, or you can reset by re-seeding.

## Project structure

```
shared/src/index.ts        DTOs and enums used by both sides
server/src/
  index.ts                 Express app, static build serving, error handler
  seed.ts                  demo dataset (idempotent: wipes and rebuilds)
  lib/schema.ts            SQLite schema and indexes
  lib/db.ts                connection, ids, transactions
  lib/auth.ts              bcrypt, JWT, requireAuth / requireRole
  lib/access.ts            who may see which student/class, thread helpers
  lib/queries.ts           read queries shared by routes
  lib/dates.ts             ISO date/month helpers
  routes/                  auth, dashboard, attendance, homework, marks, notes,
                           notices, calendar, students, help, meetings, chat,
                           admin, subjects (+ classes)
client/src/
  App.tsx                  routes; student pages are wrapped in StudentDataGate
  lib/                     api client, auth/child/theme contexts, nav, formatting
  components/              Shell, ui primitives, badges, role gate, tabs
  pages/                   one file per screen
  styles.css               theme tokens (light + dark) and Tailwind mappings
client/public/             manifest, service worker, icons
```

## Data model

SQLite (`server/data/schoolconnect.db`), foreign keys on. Main tables:

- `users` (id, email, password_hash, role, full_name, phone, photo_url)
- `classes`, `subjects`, `teachers`, `students`, `parents`, `parent_students`
- `attendance` (student_id, date, status: present/absent/late/leave, marked_by)
  — unique per student per day
- `homework`, `homework_submissions`
- `marks` (score, total, type: test/quiz)
- `notes`, `notices`, `notice_reads`, `events`
- `faqs`, `help_requests`
- `meetings` (parent, teacher, student, date, time_slot, status)
- `threads`, `messages` (read receipts per message)
- `password_resets`

Attendance percentage is `(present + late) / all marked days`; approved leave is
recorded but never counted against the student. The client never sends the status
for homework — the server derives pending/submitted/overdue from submissions and
due dates.

## API

All endpoints are under `/api`, require `Authorization: Bearer <token>` unless
noted, and return JSON.

| Method & path | Who | Purpose |
| --- | --- | --- |
| `POST /auth/login` | public | email + password → token, user |
| `POST /auth/forgot-password` | public | generic message; token logged server-side |
| `GET /auth/me` | any | current session user |
| `GET /dashboard?studentId=` | any | role-appropriate home summary |
| `GET /attendance?studentId=&month=YYYY-MM` | student/parent | month calendar + counts |
| `GET /attendance/class?classId=&date=` | teacher/admin | roster with today's status |
| `POST /attendance` | teacher/admin | upsert records for own class only |
| `GET /homework`, `GET /homework/upcoming`, `GET /homework/:id` | student/parent | class homework + status |
| `POST /homework/:id/submit` | student | mark own homework submitted |
| `GET /homework/mine` | teacher/admin | items set, with submission counts |
| `POST /homework` | teacher/admin | create homework for own class |
| `GET /marks?studentId=&subjectId=` | student/parent | results + progress series |
| `POST /marks` | teacher/admin | add a mark for a student in own class |
| `GET /notes?studentId=&subjectId=` | student/parent | class study notes |
| `POST /notes` | teacher/admin | share a note |
| `GET /notices` | any | all notices with read flag |
| `POST /notices/:id/read` | any | read receipt |
| `POST /notices` | admin | publish notice |
| `GET /calendar?month=&studentId=` | any | month events + upcoming |
| `POST /calendar` | admin | add event (whole school or one class) |
| `GET /students/children` | parent | linked children |
| `GET /students/teachers` | any | teacher directory (no student data) |
| `GET /students/:id` | allowed viewers | profile + guardian contacts |
| `GET /help/faqs`, `GET/POST /help/requests` | any | FAQ list, own support requests |
| `GET /meetings`, `POST /meetings` | parent (book), staff (view) | meetings |
| `PATCH /meetings/:id` | parent (cancel), teacher/admin | status change |
| `GET /chat/threads`, `POST /chat/threads` | parent/teacher | 1:1 conversations |
| `GET/POST /chat/threads/:id/messages` | thread participants | messages (read on open) |
| `GET /subjects?studentId=|classId=` | any | subjects for a class |
| `GET /classes`, `POST /classes/:id/subjects` | teacher/admin, admin | class list |
| `GET/POST /admin/students|parents|teachers|classes` | admin | people management |

## Access control

`server/src/lib/access.ts` is the single place that decides visibility:

- Parents resolve to linked children only; students to themselves.
- Teachers resolve to classes they teach (class teacher or subject teacher).
- Staff routes call `assertClassAccess`; student routes call
  `resolveStudentId`/`visibleStudentIds`.
- A student or child the caller may not see returns **404**, not 403, so the API
  does not confirm that an id exists.
- Staff are blocked from student-scoped academics pages in the client by
  `StudentDataGate`, which points them at Teacher tools.
- Meetings and chat also verify that the chosen teacher actually teaches the
  child's class, and parents may only cancel meetings (teachers/admins confirm).

JWT secret: set `JWT_SECRET` in `server/.env`-style environment for anything
beyond local demo use; the fallback secret in `lib/auth.ts` is for development.
Passwords are bcrypt hashes; all request bodies are validated with zod.

## Theme and rebranding

Colours live as CSS custom properties in `client/src/styles.css` (`:root` for
light, `.dark` for dark) and are exposed to Tailwind through `@theme inline`.
Components only use semantic names (`bg-surface`, `text-fg`, `text-muted`,
`bg-brand`, `text-brandstrong`, status tones), so changing those variables
rebrands the whole app. School name, address, phone and card validity live in
`client/src/lib/school.ts` and are also used by the manifest and help center.
Theme mode is stored under `schoolconnect.theme`; an inline script in
`client/index.html` applies it before first paint to avoid a flash.

## PWA

`client/public/manifest.webmanifest`, icons in `client/public/icons/` and a
service worker (`client/public/sw.js`) provide installability. Navigations are
network-first with a cached shell fallback; static assets are cache-first; `/api`
is never cached. The service worker only registers in production builds, so the
dev server is never stale.

## Manual test checklist

Start fresh with `npm install && npm run seed && npm run dev`.
Responsive: check 360px wide, a tablet width and a wide desktop in both themes.

**Auth**
- [ ] Sign in as each role; wrong password shows a friendly error.
- [ ] Refresh the page — the session persists. Sign out returns to sign-in.
- [ ] `/forgot-password` always shows the generic confirmation; the token appears
      in the server console when the email exists.

**Student (Aarav)**
- [ ] Dashboard shows today's attendance, month %, due homework, latest notice,
      recent marks and upcoming events.
- [ ] Attendance month arrows change the calendar; legend and counts match dots.
- [ ] Homework filters by subject; opening an item shows details; "Mark as
      submitted" updates the badge; Assignments lists only future pending work.
- [ ] Marks shows per-subject charts and the full results table.
- [ ] Notices: "New" badge disappears after opening a notice.
- [ ] Calendar month grid, dots, day list and "Coming up" work.
- [ ] Profile, parent info, student ID card (print preview shows only the card).
- [ ] Help center: expand FAQs, send a request, see it in "Your requests".
- [ ] Chat and meetings explain that they are for parents (no data leak).

**Parent (Priya, two children)**
- [ ] Child switcher swaps Aarav/Diya and every page follows the selection,
      including the dashboard, attendance, marks and cards.
- [ ] Parent card prints; parent info shows phone/email and emergency contact.
- [ ] Book a meeting with the class teacher; it appears as "requested"; cancel it.
- [ ] Start a new chat with a teacher and send a message.
- [ ] Ravi (one child) sees the fixed child label instead of a switcher.

**Teacher (Meera)**
- [ ] Teacher tools only list her classes.
- [ ] Mark attendance for a date, save, reload — statuses persist.
- [ ] Add homework and a mark; they appear for the student (Aarav) after reload.
- [ ] Post a note; it appears on the student/parent Notes page.
- [ ] Confirm/cancel a parent meeting; reply in chat and see the parent's message.

**Admin (Ananya)**
- [ ] Admin panel lists students, parents, teachers and classes.
- [ ] Create a class, then a teacher, then a student linked to a parent.
- [ ] Publish a notice and an event; both appear for students/parents.
- [ ] Dashboard shows school-wide counts.

**Security / robustness**
- [ ] A student opening another student's URL (e.g. tampered id) gets "not found".
- [ ] A parent cannot see the other family's child in any list or card.
- [ ] API calls without a token return 401; wrong-role calls return 403.
- [ ] Refresh a deep link (e.g. `/marks`) in the production build — SPA fallback
      serves the app, and the service worker does not cache API responses.

## Known limitations

- Chat polls every 4 seconds rather than using WebSockets, which keeps the demo
  dependency-free but means replies are not instant.
- Homework submission is a checkbox, not a file upload; teachers collect work in
  class.
- One SQLite file and a single Node process: suitable for a small school or a
  demo, not for horizontal scaling.
- No email/SMS delivery; password resets and notices rely on the office.
