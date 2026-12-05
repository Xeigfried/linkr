# Testing and recording readiness

Checks completed December 5, 2026 against https://linkr-ten.vercel.app:

| Check | Result |
| --- | --- |
| ESLint and production build | Passed |
| Production dependency audit | Zero known vulnerabilities |
| Isolated administrator and workflow tests | 13 passed, zero failed |
| Production Postman collection through Newman | 106 requests, 134 assertions, zero failures |
| Production database integrity | Passed: relationships, eligibility, ratings and capacity |
| Public page routes | 15 HTTP routes passed; this checks delivery, not rendered interaction |
| Protected API access | Anonymous admin access rejected; ordinary member access rejected |
| Manual status-check component | Busy state, pending feedback, network-error retry and approved transition passed with mocked responses |
| Phone | Owner reported working on phone; this is not an agent-observed Safari/mobile-data test |

Earlier browser checks exercised host approval, notifications, activity participation and responsive layouts. A fresh full browser pass was unavailable during the final automated audit. Do not describe that audit as a fresh browser or physical iPhone test. Temporary fixtures created by the production Postman workflow were cleaned up.

Run backend tests only with NODE_ENV=test, FIRESTORE_COLLECTION_PREFIX=test_ and privately configured Firebase credentials. Run test files serially: the suites create and clear that shared disposable namespace. Never point tests at the production prefix. Run the Postman collection using the target baseUrl and private disposable account credentials; do not commit environment exports or cookie values.

See [Postman](TESTING.md), [administration](ADMINISTRATION.md), [verification](ADMINISTRATION.md), and [security](SECURITY.md) for the relevant procedures and boundaries. Detailed execution logs and superseded reports are retained outside GitHub.


---

## Postman API testing

# Postman and Newman

Import tests/postman/LINKR.postman_collection.json and set baseUrl to the intended deployment. The export contains placeholders only. Keep credentials, session cookies and fixture environment values private.

| Folder | Production requests | Assertions | Final failures |
| --- | --- | --- | --- |
| Smoke | 22 | 33 | 0 |
| Activity CRUD | 9 | 13 | 0 |
| Community & moderation | 67 | 78 | 0 |
| Total | 98 | 124 | 0 |

Smoke creates a disposable member and checks connectivity, discovery, privacy, authentication and member operations. Activity CRUD uses a privately supplied verified fictional host. Community & moderation uses independent hostCookie, participantCookie and adminCookie variables, with cookie-jar persistence disabled for those requests so roles cannot be confused. Supply hostId, participantId, completedActivityId, futureDate and testSuffix as fixture values.

The final folder covers actual verification submission/approval, participation, private meeting redaction, group messaging and incremental cursors, notifications/read markers, private support, profile preferences, saves, review CRUD/reporting, blocking, administrator activity/review/report/category/user operations and audit logs. Its review checks use an isolated past completed fixture; the complete production workflow suite separately exercises the public completion boundary. Administrator fixture setup is a private backend-operator action, never a client self-promotion endpoint.

Use only disposable fictional QA accounts for destructive checks. Remove their owned data and temporary categories after testing. Never run these folders using real member records. Final observed results are in TESTING.md. Newman ran the collection; a separate desktop Postman UI run was not performed.
