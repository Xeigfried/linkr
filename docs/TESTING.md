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

See [Postman](POSTMAN.md), [administration](ADMINISTRATION.md), [verification](VERIFICATION.md), and [security](SECURITY.md) for the relevant procedures and boundaries. Detailed execution logs and superseded reports are retained outside GitHub.
