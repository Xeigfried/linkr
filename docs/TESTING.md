# Firebase verification record

Observed on December 4, 2026 against https://linkr-ten.vercel.app and Firebase project linkr-50463.

| Executed check | Actual result |
| --- | --- |
| ESLint | Passed |
| Vite production build | Passed; upstream React Router module-directive warnings remain |
| Application npm audit, including development dependencies | Zero reported vulnerabilities |
| Local API against isolated real Firestore data | Six tests passed, zero failed; approximately 478 seconds |
| Public production multi-account workflow suite | Six tests passed, zero failed; approximately 115 seconds |
| Local Postman collection through Newman | Smoke 22 requests / 33 assertions; CRUD 9 requests / 13 assertions; zero failures |
| Public production Postman collection through Newman | Smoke 22 requests / 33 assertions; CRUD 9 requests / 13 assertions; zero failures |
| Unauthenticated Firestore REST read of users | HTTP 403 |
| Public API health | HTTP 200, connected, provider firestore |
| Matching screenshots | 33 before, 33 isolated preview, 33 production captures |
| Production responsive layout | 32 page/viewport observations at 1365 and 390 CSS pixels; no horizontal overflow |
| Physical iPhone Safari on cellular | Unverified; device owner could not test during this session |

The first local workflow run failed while indexes were CREATING. All 54 indexes subsequently reached READY and the full suite passed. Production tests used separate administrator, host, participant, contender and unrelated-member cookie sessions. Fictional fixtures were removed after testing. Existing community records were retained.

Registration validation, incorrect passwords, login, session persistence, Secure/HttpOnly/SameSite=Lax cookies, logout, protected routes, rejected cross-site requests, profile privacy, verification decisions, activity CRUD and filters, saved activities, duplicate participation, competing approvals for the final slot, private meeting redaction, group chat access, message read markers, preferences, notifications, reminders, completion, attendance, review CRUD, rating aggregates, blocking, reporting, moderation, category editing and anonymizing account deletion were exercised through actual HTTP requests backed by Firestore.

Browser testing confirmed a pre-migration session still opened the migrated account. A biography was changed through the production form, reloaded successfully and restored. Public and authenticated pages, administrator screens and mobile navigation were opened and captured. Components, stylesheets, photographs and motion rules are unchanged. The API polling helper skips hidden tabs to reduce database reads.

Mobile checks used Chromium viewport simulation. Physical Safari compatibility, cellular reachability, laptop power-off and physical cross-device synchronization remain unverified. The local development server was stopped before the final public deployment check.

Newman executed the exported Postman collection. A separate Postman desktop UI run was not performed. The standalone Newman tooling has upstream dependency advisories and stays outside the application and deployment. Application dependencies have zero audit findings. This is an academic security review, not an independent penetration test.

A private production export of 206 documents was restored into an isolated test namespace. Every restored document passed canonical read-back parity, and the temporary restoration collections were removed. The backup contains private account data and remains outside GitHub.

An additional 14 production security checks passed. Password rotation revoked two independent active sessions, rejected the previous password and accepted the new password. Incorrect current passwords were rejected. Malformed and oversized JSON returned 400 and 413; invalid identifiers and unknown endpoints returned 400 and 404. The disposable account was removed. Two inaccessible setup credentials were revoked, leaving one active backend key. A scan of the release's 64 tracked files found no matching private key or previous database password. The temporary Vercel automation bypass count was zero after revocation.

Animation source and timing rules were preserved. A frame-by-frame animation comparison was not performed. See QA-RESULTS.json for the compact verification record.
