# Postman and Newman

Import `postman/LINKR.postman_collection.json`. Set `baseUrl` to the real website origin, keep its cookie jar enabled, and run each folder in order. The existing REST methods, payloads, responses, and session cookie remain compatible with the Firestore backend.

Smoke contains 22 requests and 33 assertions covering connectivity, discovery, privacy, registration, incorrect login, session lookup, unauthorized access, verification requests, profile editing, and save create/read/delete. Activity CRUD contains nine requests and 13 assertions covering hosting, updates, retrieval, validation, and cancellation. Supply a verified fictional host through private Newman environment values for that folder.

Use isolated preview data for routine destructive testing. Exported collections contain no account passwords, tokens, or administrator credentials. Generated test credentials stay in the runner environment. The multi-account workflow suite adds administrator approval, capacity races, messaging, attendance, review CRUD, notifications, reporting, blocking, and account deletion checks.

Run `npm run postman` for the Smoke folder. Actual production execution on December 4, 2026 passed 31 requests and 46 assertions with zero failures. Local preview execution passed the same checks. Newman executed the exported Postman collection; the separate Postman desktop interface was not used.
