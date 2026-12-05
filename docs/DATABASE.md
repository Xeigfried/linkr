# Cloud Firestore data model

Firestore stores documents inside collections. A document contains named fields such as text, numbers, arrays, maps, and timestamps. LINKR keeps numeric public identifiers for compatibility with its existing pages and API. Stable document keys preserve uniqueness and make repeated imports idempotent.

| Collections | Purpose |
| --- | --- |
| users | Profiles, account status, server-controlled roles, verification, session version, rating totals |
| credentials | Server-only salted scrypt password hashes |
| identities | Hashed email and username lookup keys pointing to user IDs |
| sessions, rateLimits | Token digests, expiry, session versions, and transactional attempt limits |
| categories, categoryKeys | Category metadata and unique slug ownership |
| activities | Public activity information and bounded accepted-participant IDs |
| activityPrivate | Exact meeting details and private instructions |
| activityMemberships | Per-user activity links for hosting and participation history |
| participationRequests, requestKeys | Request state, introductions, attendance, and unique activity/member identity |
| reviews, reviewKeys | Completed-activity reviews, metric scores, and unique reviewer/subject identity |
| messages, chatReads | Activity group messages and monotonically advancing read markers |
| notifications, notificationPreferences, activityReminders | In-app updates, preferences, and one-time scheduled reminders |
| savedActivities, blocks | Stable user/activity and author/subject relationships |
| verifications, reports, moderationLogs | Demonstration decisions, concerns, and administrator audit history |
| counters | Transactional numeric ID allocation |

The API reads private meeting documents only after checking host or accepted-member access. Public responses select approved profile fields explicitly. Rating totals change in the same transaction as a review, including edits, deletion, and moderator removal. Capacity checks read and update the activity document inside the participation transaction, so competing approvals cannot independently consume the same place.

Firestore transactions read documents before committing their writes. The repository helper queues writes until reads finish and lets later operations in a transaction see those queued changes. Firestore detects conflicts and retries the complete transaction. Notifications and audit entries belong to the same transaction as the state change that generates them.

Discovery queries use indexed activity status, category, date/order fields, and public search grams. Full substring and additional filters are applied to ordered candidate pages, preserving the existing API behavior. Query batches are bounded, and results use the existing nine-card pagination. Categories use a short cache. Message retrieval loads up to 50 visible messages and supports older-message cursors. Notification lists are limited to 100.

Timestamps are stored as Firestore timestamps and returned as ISO dates. The interface formats activity times in Philippine Standard Time. The category initializer preserves existing category IDs. `scripts/database/export.js` and `scripts/database/import.js` provide private document exports and repeatable imports with stable IDs. Exports include confidential account data and must stay outside GitHub.

## Presentation release additions

Users can include optional preferences and gaming text. Seeded examples carry is_demo/seed_key and login_disabled metadata. Activity cards derive participant previews from actual accepted IDs. Public profiles include real review counts, distributions and hosted/joined history. supportRequests stores private member messages, moderator replies and status. seedManifests reserves stable counter ranges and records staged/completed seed versions. Both collections remain inaccessible directly from clients. See SEED-DATA.md for idempotence and audit instructions.
