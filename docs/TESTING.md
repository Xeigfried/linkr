# Production verification record

The latest release was verified December 5, 2026 at https://linkr-ten.vercel.app. See [full release report](FINAL-RELEASE.md) and [machine-readable results](QA-RESULTS.json).

| Executed check | Actual result |
| --- | --- |
| ESLint / Vite production build | Passed; upstream module-directive warnings remain |
| Application dependency audit | Zero reported vulnerabilities |
| Production multi-account workflow suite | Seven tests passed, zero failed, approximately 149 seconds |
| Production Postman through Newman | 98 requests, 124 assertions, zero final failures |
| Earlier isolated preview Postman run | 94 requests, 117 assertions, zero failures; four additional final requests ran in production |
| Production database integrity | Passed for relationships, eligibility, averages, uniqueness and capacity |
| Idempotent production seed | Repeat run inserted/overwrote no records |
| Responsive observations | 100 checks, five widths, zero horizontal overflow |
| Physical iPhone Safari / cellular | Pending device owner |

The new local support test initially asserted a private profile without an owner session. That assertion was corrected; the complete production suite passed. A later local run's terminal completion was lost when the session ended, so no final local-suite pass is claimed. Two initial production Postman assertions had numeric/string comparison errors; stored API results were checked directly and the corrected folder passed. Failed preliminary evidence remains private.

The workflow suite exercises actual fresh registrations, failed authentication, secure cookies, session lookup/logout, protected routes, origin rejection, profile privacy/preferences, verification decisions, activity CRUD/filters, saved activities, duplicate participation, competing approvals, exact meeting redaction, group chats, read markers, notifications/preferences/reminders, completion/attendance, review CRUD/aggregates, reports, blocks, moderation, category editing, support isolation/replies, participant removal and anonymizing account deletion.

Browser interaction separately verified form publication and search, participant requests, host inspection/approval, private details, two-way messaging, eligible review submission/editing and persistence after refresh. Private support was also submitted, answered and reloaded in preview. Production member pages and all eight administrative panels were inspected.

Mobile tests used Chromium viewport simulation at 375, 390 and 430px, plus 768px tablet and 1365px desktop. They do not establish physical iOS keyboard, native sharing, notch spacing, cellular access or Safari animation performance. The local server is unnecessary for Vercel/Firebase production operation; no physical laptop power-off test was performed.

Newman executed the exported Postman collection. Its standalone test dependencies remain outside the application and have upstream advisories. Application dependencies have zero audit findings. This is academic QA rather than an independent penetration test. Earlier migration checks, including a 206-document private backup restoration, remain documented in FIREBASE-MIGRATION.md.

## Owner administration audit, December 5

See ADMINISTRATION.md and ADMIN-QA.json for the latest administrator-specific evidence. Isolated tests passed 13/13; production Newman passed 106 requests and 134 assertions. Six production API scenarios passed, with an external harness teardown error corrected and fixture cleanup verified separately. Owner browser testing used isolated preview data; production moderation used disposable accounts. Physical Safari and the real owner account activation remain pending the owner’s registration/device action.
