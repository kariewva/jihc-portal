# JIHC Portal — API requirements for the backend

The backend in [`backend/`](../backend) serves everything described here. The full list of operations,
with the services of the college (payments, dormitory, requests, admission and others), is the table in
[`src/core/routes.ts`](src/core/routes.ts); this document explains the older sections.
The source of truth for the shapes is [`src/types/index.ts`](src/types/index.ts).
Each service in [`src/services/`](src/services) has an `http*` implementation
(real API) and a `mock*` implementation. The UI only talks to services, never to mocks.

## 1. General conventions

| Item | Expectation |
| --- | --- |
| Base URL | `VITE_API_BASE_URL`, e.g. `http://localhost:8000/api/v1` |
| Switch to the real API | `VITE_USE_MOCKS=false` |
| Format | JSON, `Content-Type: application/json`, UTF-8 (Kazakh letters must survive) |
| Dates | `date` = `YYYY-MM-DD`, time = `HH:mm`, timestamps = ISO 8601 with timezone (`2026-12-18T10:35:00+05:00`) |
| Auth | `Authorization: Bearer <accessToken>` on every request except `/auth/*` |
| Language | every request sends `Accept-Language: kk`, `ru` or `en`; return error messages in that language |
| Identifiers | strings (UUID or slug, the frontend does not care) |
| Scores | raw score + `maxValue`; averages on a 0–100 scale |
| CORS | allow the Vite dev origin `http://localhost:5173` |

### Error format

Every non-2xx response must have this body (`ApiErrorBody`):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable message (ru/kz/en by Accept-Language)",
    "details": { "email": ["Неверный формат"] }
  }
}
```

Codes the UI handles specially: `UNAUTHORIZED` (401 → back to /login),
`FORBIDDEN` (403), `NOT_FOUND` (404), `VALIDATION_ERROR` (422, `details` per field),
`INVALID_CREDENTIALS` (401 on login), `RATE_LIMITED` (429).

### Roles and access

Roles: `student`, `teacher`, `admin`. **The frontend hides pages by role, but this is
only cosmetic: the backend must enforce access on every endpoint.**
`/me/*` always returns data of the authenticated user only.

## 2. Auth

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `/auth/login` | `LoginRequest { email, password, remember }` | `Session` |
| POST | `/auth/demo` | `{ role: "student" \| "teacher" \| "admin" }` | `Session` with `isDemo: true` |
| POST | `/auth/logout` | – | 204 |
| POST | `/auth/password/forgot` | `{ email }` | 204 (always, do not reveal whether the email exists) |

`Session = { accessToken, refreshToken?, expiresAt, user: User, isDemo }`.
`User.gender` (`female` | `male`) is needed for the dormitory rule in section 9.

`/auth/demo` must log into **fixed demo accounts on test data only**.
It must never grant access to real records and can be disabled in production.

> Planned but not used yet: `POST /auth/refresh { refreshToken } → Session`.

## 3. Schedule

| Method | Path | Query | Response |
| --- | --- | --- | --- |
| GET | `/me/schedule` | `from`, `to` (dates, inclusive) | `Lesson[]` |

For a student this is the group schedule; for a teacher it is the lessons they teach.
`Lesson.substitution` is filled when the teacher, subject or room was changed
(`note` is shown as-is). `cancelled: true` for cancelled lessons.
Each `Lesson` should also carry `halves` (the two 45-minute halves of the pair), `lunch` (when
lunch falls between the halves) and `course` of the group.

The college's real bell schedule is a constant for now in [`src/utils/bells.ts`](src/utils/bells.ts)
(`bellsFor(course)`): pairs of two 45-minute halves from 08:30; lunch 12:50–13:35 for the 1st year
(inside the 3rd pair) and 13:40–14:25 for the 2nd–3rd years; 16:15–17:00 extra lesson,
17:05–17:50 elective. Please provide `GET /schedule/bells?course=1|2|3 → Bell[]` with the same
shape, so the administration can change it (shortened days, exams).

## 4. Grades and attendance (student)

| Method | Path | Query | Response |
| --- | --- | --- | --- |
| GET | `/semesters` | – | `Semester[]` (`current: true` for one) |
| GET | `/me/grades` | `semesterId` | `SubjectGrades[]` (entries sorted by date asc) |
| GET | `/me/grades/trend` | `semesterId` | `GradeTrendPoint[]`, one point per semester week in order (the UI labels them itself; `label` is kept for compatibility) |
| GET | `/me/attendance` | `from?`, `to?` | `AttendanceRecord[]` (newest first) |
| GET | `/me/attendance/summary` | `from?`, `to?` | `AttendanceSummary` |

Without `from`/`to`, return the whole current academic year.
`rate` = (present + late) / total × 100.

## 5. Teacher

| Method | Path | Body / query | Response |
| --- | --- | --- | --- |
| GET | `/teacher/groups` | – | `Group[]` the teacher works with |
| GET | `/teacher/tutor-groups` | – | `Group[]` whose evenings the teacher looks after as tutor |
| GET | `/teacher/subjects` | – | `Subject[]` (`groupIds` = groups where the teacher teaches it) |
| GET | `/groups/:id/students` | – | `Student[]` sorted by last name |
| GET | `/teacher/journal` | `groupId`, `subjectId` | `JournalData` (`grades[i]` matches `dates[i]`, `null` = no grade) |
| POST | `/teacher/attendance` | `AttendanceMarkRequest` | 204 |

## 6. Announcements, events, notifications

Announcements and notifications are separate on purpose:
announcements are a college feed, notifications are personal events (new grade, absence).

| Method | Path | Body / query | Response |
| --- | --- | --- | --- |
| GET | `/announcements` | `category?` (`important\|news\|group\|academic\|event`, omit = all), `search?` | `Announcement[]`, pinned first, then newest |
| GET | `/announcements/:id` | – | `Announcement` |
| POST | `/announcements` | `{ title, body, category, audience, pinned }` | `Announcement` (teacher/admin only) |
| GET | `/events` | – | `CollegeEvent[]` upcoming |
| GET | `/me/notifications` | – | `AppNotification[]` |
| POST | `/me/notifications/read-all` | – | 204 |

Students only see announcements whose audience includes them. `imageUrl` is optional;
without it the UI draws a brand illustration. `excerpt` is used in cards.

`AppNotification.kind` is `grade | attendance | schedule | system | invitation`. Optional `link`
is an app path (`/app/tutor`, `/app/spaces`); a click on the notification opens it. Notifications are
per user: a teacher never gets a student's grade notices.

## 7. Data package for Balazhan and SmartNation

There are no open APIs, so nothing is sent anywhere and no passwords are asked for. The curator opens a
student of their own group, copies the fields and marks the transfer. If the data changes later, the student
is shown again as "to update". Every opening of the data is written to the audit log.

| Method | Path | Meaning |
| --- | --- | --- |
| GET | `/gov/:system` | students of the curator's group and the state of the transfer |
| GET | `/gov/:system/students/:id` | the fields of one student |
| POST | `/gov/:system/export` | the whole group for a file |
| POST | `/gov/:system/students/:id/transferred` | the curator has entered the data |

## 8. Administration

| Method | Path | Query | Response |
| --- | --- | --- | --- |
| GET | `/admin/overview` | – | `AdminOverview` |
| GET | `/admin/users` | `role?` (`student\|teacher\|admin\|all`), `search?` | `AdminUserRow[]` |
| GET | `/admin/analytics/activity` | – | `{ date, students, teachers }[]` for the current week (`date` = `YYYY-MM-DD`; the UI prints the weekday in the user's language) |
| GET | `/admin/analytics/groups` | – | `{ group, average, attendance }[]` |
| GET | `/groups` | – | `Group[]` |
| GET | `/subjects` | – | `Subject[]`, including `teacher` (full name) for the admin's «Дисциплины» page |

All admin endpoints are `admin` only. When lists grow, `/admin/users` can switch to
`Paginated<AdminUserRow>` with `page`, `pageSize`. Tell the frontend and it will adapt.

## 9. Spaces and bookings

Dormitory rooms and college grounds that curators and tutors (тәрбиешілер) book for group activities
(movie time, tea time, football, barbecue and so on). Types are in `src/types/index.ts`.

| Method | Path | Body / query | Response |
| --- | --- | --- | --- |
| GET | `/spaces` | – | `Space[]` the caller may see |
| GET | `/bookings` | `from`, `to` (YYYY-MM-DD) | `Booking[]` for the visible spaces |
| POST | `/bookings` | `BookingInput { spaceId, date, start, end, groupIds, activity, note? }` | `Booking` |
| DELETE | `/bookings/{id}` | – | 204 |
| GET | `/groups/busy` | `groupIds` (comma-separated), `from`, `to` | `GroupBusy[]`: lessons, electives, etudes, bookings and classroom activities (`kind: "activity"`) of those groups |
| GET | `/bookings/invitations` | — | `Booking[]`: joint events the user's groups are invited to, `guest.status = "pending"`, from today |
| POST | `/bookings/:id/accept` | — | `Booking` with `guest.status = "accepted"` |
| POST | `/bookings/:id/decline` | — | `Booking` without the guest group, `guest.status = "declined"` |

Rules the backend must enforce (the frontend only mirrors them):

- **Separate dormitories.** `Space.gender` marks a dorm room as girls' or boys'. Students and staff get
  only outdoor spaces plus rooms of their own `User.gender`; the other dormitory must not appear in
  `/spaces`, `/bookings` or by id (answer 404). Administration sees both.
- **Who books.** Curators, tutors and administration. Students only view (403 on POST).
- **One or two groups** per booking (two for a joint game or event).
- **Time window** 08:00–22:30 (lights-out), end after start, not in the past (422).
- **No double booking** of a space: overlapping time answers 409 `BOOKING_CONFLICT` with a message
  that names the taken time.
- **A group is in one place at a time.** A booking whose group already has another booking at that time
  or a planned activity at that time answers 409 `GROUP_BUSY`.
- Joint events: when the second group's tutor (`Group.tutorId`) is not the booker, the booking is created with
  `guest: { groupId, groupName, tutor, status: "pending" }`; the space and both groups' time are held at once.
  Only that tutor or the administration answers (403 otherwise). Declining removes the guest group from
  `groupIds` and frees its time; the host group keeps the booking.
- Joint-event notifications (`kind: "invitation"`): the invited group's tutor gets one when the invitation is
  made (`link: "/app/tutor"`) until it is answered or its date has passed; the administration is not notified, and the booker gets one when it is accepted or declined (`link: "/app/spaces"`).
- `Group.tutorId` / `Group.tutor`: the tutor who plans the group's evenings. The tutor and the curator are
  different people (confirmed by the college). Lessons, electives and etudes (18:40–19:40, 20:00–20:40,
  Monday to Friday and Sunday, none on Saturday) are only warnings: staff may book anyway when a lesson was
  moved or cancelled.
- Every group has girls and boys. `GroupBusy.gender` is set for bookings in a dormitory: a booking in the
  girls' dorm and one in the boys' dorm at the same time do not clash for the same group. A space outside
  the dorms (and the etude classroom) takes the whole group.
- Group names: the first digit is the course, F is «Информационные технологии», D is «Учёт и аудит»,
  the last digit is the group number (3F-1, 2D-1). Group.course and the name change together each year.
- **Cancel** only your own booking; administration can cancel any (403 otherwise).
- `Space.photoUrl` — the real photo of the room. Until it is set the frontend shows a placeholder.
- Boys' room names in the demo are placeholders (`placeholderName: true`); the college will provide real ones.

## 10. Evening activity plan

The group's tutor (not the curator) plans each evening of the group (after the second etude, until lights-out at 22:30):
in the etude classroom, or in a space. Types `PlannedActivity`, `PlanInput` are in `src/types/index.ts`.

| Method | Path | Body / query | Response |
| --- | --- | --- | --- |
| GET | `/activities` | `groupId`, `from`, `to` | `PlannedActivity[]` of that group, including its bookings made on the Spaces page |
| POST | `/activities` | `PlanInput { groupId, date, start, end, activity, place, spaceId?, note? }` | `PlannedActivity` |
| DELETE | `/activities/{id}` | – | 204, also cancels the booking made for it |

- Students read the plan of their own group; tutors, curators and administration plan (403 otherwise).
- `place: "space"` books the space in the same transaction: if the space is taken (409), nothing is planned.
- Cancelling a booking also removes the plan item made with it.
- A joint booking of several groups is not removed from one group's plan (409 `SHARED_BOOKING`); it is
  cancelled on the Spaces page. `PlannedActivity.sharedWith` lists the other groups.
- Only the group's tutor or the administration plans it (403 otherwise).
- One activity per group at a time (409 `GROUP_BUSY`), except that the girls and the boys of a group can each
  have one in their own dormitory (`PlannedActivity.gender`). Lessons and etudes are warnings only, as for bookings.
- A booking of the group in the other dormitory is returned without `spaceId` and without the author:
  the user sees that the evening is busy, not the room.

## 11. JIHC Life

Stories about college life, linked with the college Instagram [@jihc.life](https://www.instagram.com/jihc.life/).
Types `LifePost`, `LifePostInput` are in `src/types/index.ts`.

| Method | Path | Body / query | Returns |
| --- | --- | --- | --- |
| GET | `/life/posts` | `category` (optional: events, sport, culture, study, dorm) | `LifePost[]`, newest first |
| POST | `/life/posts` | `LifePostInput` | `LifePost` |
| DELETE | `/life/posts/:id` | – | 204 |

- Everyone signed in reads; only the administration publishes and deletes (403 otherwise).
- `instagramUrl` is optional and must be an `https://instagram.com/p/<id>`, `/reel/<id>`, `/reels/<id>`, `/jihc.life/p/<id>` or `/jihc.life/` link (422 otherwise).
  The portal does not pull posts from Instagram: there is no official integration, so a story only links to its post.
- Title at least 5 characters, text at least 20 (422).

## 12. New academic year

Types `YearPreview`, `YearGroup`, `YearResult` are in `src/types/index.ts`. Administration only (403 otherwise).

| Method | Path | Body / query | Returns |
| --- | --- | --- | --- |
| GET | `/academic-year/transition` | – | `YearPreview`: current and next year, groups with their next name and course, archive |
| POST | `/academic-year/transition` | `{}` | `YearResult` |

- The academic year starts on 1 September (December 2026 is in 2026–2027, the next is 2027–2028).
- Studies last three courses (confirmed by the college). Every group below the 3rd course gets `course + 1` and its name follows: the first digit is the
  course (1F-2 → 2F-2). The group keeps its id, so students, grades and attendance stay with it.
- 3rd-course groups graduate: they leave the active list and go to the archive with the year. There is no 4th course.
  `YearGroup.graduates` is true for them.
- `User.groupName` in a session is read at sign-in: return the new name in the next `Session` after the move.
  A student of a graduated group signs in as a graduate (no schedule); this is up to the backend.
- Only from 1 June to 30 September, after graduation (409 `OUT_OF_SEASON` otherwise). `YearPreview.open` says
  whether the window is open and `opensOn` when it opens; the move goes to the year starting that September.
- Once per academic year (409 `ALREADY_DONE`). Bookings and the activity plan show the new names.
- First-year groups are created separately after enrolment.

## 13. Out of scope (do not build for this frontend)

Meal coupons, QR coupons, electronic queue, calling groups to lunch, clubs.
