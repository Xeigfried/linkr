# Postman and Newman

Import postman/LINKR.postman_collection.json and set baseUrl to the intended deployment. The export contains placeholders only. Keep credentials, session cookies and fixture environment values private.

| Folder | Production requests | Assertions | Final failures |
| --- | --- | --- | --- |
| Smoke | 22 | 33 | 0 |
| Activity CRUD | 9 | 13 | 0 |
| Community & moderation | 67 | 78 | 0 |
| Total | 98 | 124 | 0 |

Smoke creates a disposable member and checks connectivity, discovery, privacy, authentication and member operations. Activity CRUD uses a privately supplied verified fictional host. Community & moderation uses independent hostCookie, participantCookie and adminCookie variables, with cookie-jar persistence disabled for those requests so roles cannot be confused. Supply hostId, participantId, completedActivityId, futureDate and testSuffix as fixture values.

The final folder covers actual verification submission/approval, participation, private meeting redaction, group messaging and incremental cursors, notifications/read markers, private support, profile preferences, saves, review CRUD/reporting, blocking, administrator activity/review/report/category/user operations and audit logs. Its review checks use an isolated past completed fixture; the complete production workflow suite separately exercises the public completion boundary. Administrator fixture setup is a private backend-operator action, never a client self-promotion endpoint.

Use only disposable fictional QA accounts for destructive checks. Remove their owned data and temporary categories after testing. Never run these folders using real member records. Final observed results are in TESTING.md. Newman ran the collection; a separate desktop Postman UI run was not performed.
