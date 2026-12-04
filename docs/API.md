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
