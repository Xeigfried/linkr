# JSON REST API

All paths begin with `/api`. JSON mutations use `Content-Type: application/json`. Successful creates normally return HTTP 201 with an ID. Updates and deletes generally return HTTP 204. Errors use `{ "error": "Message" }` with an HTTP status such as 400, 401, 403, 404, 409, 429, or 503.

| Method | Path after /api | Access |
| --- | --- | --- |
| GET | `/health` | Public, includes database connectivity |
| GET | `/community-stories` | Public completed-activity reviews for public, active profiles |
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | Public |
| GET | `/auth/me` | Public, returns current session or null |
| PATCH | `/auth/password` | Signed-in account and current password |
| GET | `/categories`, `/activities`, `/activities/:id` | Public, private fields require host or acceptance |
| POST | `/activities` | Demo-verified member |
| PATCH, DELETE | `/activities/:id` | Demo-verified host; DELETE cancels the listing |
| POST | `/activities/:id/join` | Demo-verified guest |
| GET | `/activities/:id/requests` | Host |
| PATCH | `/join-requests/:id` | Host decides or records attendance, applicant may withdraw |
| GET | `/my-activities`, `/my-requests`, `/saved-activities` | Signed-in account |
| POST | `/saved-activities` | Signed-in account |
| DELETE | `/saved-activities/:id` | Signed-in account, `:id` is activity ID |
| GET | `/users/:id`, `/users/:id/reviews` | Public subject to profile settings |
| PATCH | `/users/me` | Signed-in account |
| DELETE | `/users/me` | Signed-in member, current password and typed confirmation |
| POST | `/users/me/deactivate` | Signed-in account and typed confirmation in body |
| GET | `/blocks` | Signed-in account |
| POST, DELETE | `/users/:id/block` | Signed-in account |
| POST | `/verification` | Signed-in account, receives `{ "confirm": true }` |
| GET | `/verification/status` | Signed-in account |
| GET | `/conversations` | Signed-in account, returns accessible chats |
| GET, POST | `/conversations/:id/messages` | Host or accepted guest, `:id` is activity ID |
| PATCH | `/conversations/:id/read` | Host or accepted guest, advances the chat read marker |
| GET | `/notifications` | Signed-in account |
| POST | `/notifications/sync` | Signed-in account, checks for approaching activity start times |
| PATCH | `/notifications/:id` | Notification owner, marks read |
| GET, PATCH | `/notification-preferences` | Signed-in account |
| POST | `/reviews` | Eligible completed-activity participant |
| PATCH, DELETE | `/reviews/:id` | Review author |
| POST | `/reports` | Signed-in account, chat access required for message reports |
| GET | `/admin/stats`, `/admin/verifications`, `/admin/reports`, `/admin/users`, `/admin/audit` | Administrator |
| PATCH | `/admin/verifications/:id`, `/admin/reports/:id`, `/admin/users/:id/status` | Administrator |
| POST | `/admin/categories` | Administrator |
| PATCH | `/admin/categories/:id` | Administrator, preserves category slug |

Discovery accepts `q`, `category`, `location`, `date` (Manila calendar date), `budget`, `mode`, `skill`, `available=true`, `sort` (soon, recent, cost), and `page`. Responses return `items` and `more`.

Activity creation takes `title`, `category_id`, `subcategory`, `description`, `mode`, `location`, `meeting`, an ISO 8601 `starts_at` with offset, and `capacity`. Other fields include `fee`, `skill`, `image`, `requirements`, `rules`, `instructions`, and category-specific `extra`. PATCH accepts changes to these fields or `{ "status": "completed" }` after the start time.

Review payloads contain `activity_id`, `subject_id`, `body`, and a `scores` object with integers from 1 to 5 for communication, punctuality, respectfulness, reliability, and overall. Review updates only change `body` and `scores`. For older messages, pass `before=<first message ID>`.

## Community completion endpoints

| Method | Endpoint | Access / behavior |
| --- | --- | --- |
| GET | /community?limit=12&after=ID&fictional=true | Public profiles only; limit 1–24, optional cursor and fictional filter |
| GET, POST | /support-requests | Signed-in author; private history and bounded request submission |
| GET | /admin/support, /admin/activities, /admin/reviews | Administrator only |
| PATCH | /admin/support/:id | Administrator private reply/status, notification and audit |
| PATCH | /admin/activities/:id | Administrator cancellation with note |
| PATCH | /admin/reviews/:id | Administrator removal with note and aggregate update |
| PATCH | /notifications | Owner-only list of up to 100 notification IDs to mark read |

Group-message GET accepts after=ID for incremental ascending delivery as well as before=ID for older history. The UI polls only for later messages and pauses while hidden. A host may decline an accepted upcoming participant to remove them and free capacity. Profile PATCH additionally accepts bounded preferences and gaming text, but never roles, verification, demo flags or login controls. Public profile responses include review_count, rating_distribution, hosted, joined and completed history.

## Primary administrator access

GET /admin/administrators is available only to the primary administrator. PATCH /admin/administrators/:id accepts role (admin or member), currentPassword and a bounded note. Successful changes revoke the target's sessions and create a notification and audit record. An ordinary administrator receives 403. Ownership cannot be transferred or granted through an HTTP endpoint.

Administrator record lists support limit=1..100 and after=ID, ordered newest first. Verification and report queues additionally support status=pending/open or status=all as appropriate. The dashboard displays 25 records per page. GET /admin/stats returns total account, activity, open-report, pending-verification, review, administrator, suspended-account and demo-profile counts. GET /admin/audit includes the actor's ID and display name.
