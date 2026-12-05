# Firebase release record

This page records the December 4 migration. For the December 5 community expansion and latest production results, see TESTING.md.

The migrated application preserves the original React interface and REST contracts. Cloud Firestore Standard in Singapore uses the free Spark plan. Admin SDK credentials remain private on the backend, and direct browser database access is denied.

The final consistent snapshot was taken during a brief production write pause on December 4, 2026. All 86 source records mapped into 215 documents passed read-back parity checks. Stable identifiers preserve ownership, requests, attendance, messages, reviews, ratings, sessions, verification decisions and moderation history. All 18 credential hashes were checked privately. The imported disposable visual-test account was removed after verification; existing community records were preserved.

All 54 indexes reached READY. Local and production workflow suites each passed six tests. Both local and production Postman collections passed 46 assertions. Thirty-three before/preview/production screenshot sets document preserved layout. Components, styles, assets and motion rules are unchanged. Hidden tabs skip background API polling to conserve database reads.

Private source and data backups remain available outside the repository. The previous database was preserved. A rollback after new production writes requires reconciling those writes before changing traffic. Physical iPhone Safari and cellular testing remain outstanding. Consult TESTING.md for observed results and limitations.

## Record counts

The final source snapshot included one disposable visual-test account and its own activity, message, notification and session. The import preserved these too. After screenshots and fixture cleanup, the private production export contained 206 documents. Relationship keys, counters and separated credentials mean document counts differ from source-record counts.

| Domain | Imported | After disposable fixture cleanup |
| --- | --- | --- |
| Users and credential records | 18 each | 17 each |
| Activities and private activity records | 16 each | 15 each |
| Participation requests | 11 | 11 |
| Reviews | 4 | 4 |
| Messages | 2 | 1 |
| Notifications | 5 | 4 |
| Categories | 7 | 7 |
| Verification records | 12 | 12 |
| Moderation logs | 1 | 1 |
| Existing sessions | 3 | 2 |

Rate-limit and counter records change during normal use and testing. No existing community account was discarded during migration.

## Changed files and preserved behavior

Backend changes cover server/activities.js, server/admin.js, server/app.js, server/auth.js, server/community.js and server/security.js. The new server/firestore.js provides Admin SDK initialization, indexed queries, timestamp conversion, stable IDs and transactions. Database initialization, private export/import tools, rules, indexes, deployment configuration, workflow tests and Postman descriptions were updated.

The only frontend source change is src/api.js, which skips polling while the page is hidden. JSX components, custom CSS, visual assets, colors, typography, transitions and motion declarations are unchanged. Actual public and authenticated desktop/mobile pages were opened and captured. Physical Safari and frame-by-frame motion verification remain unperformed.

## Rollback procedure

1. Pause production mutations before a planned restoration. Export the current database to an access-controlled location outside the repository with scripts/database/export.js and authorized backend credentials.
2. Keep the current export and matching source together. Restore the selected private export into an isolated test prefix first using scripts/database/import.js with --confirm-target. Verify record parity and authentication before changing traffic.
3. Reconcile records written after the selected backup. The importer upserts stable document IDs and does not remove additional documents. It is not an automatic destructive reset or a substitute for reconciling later writes.
4. Deploy the matching reviewed source and environment settings, then repeat public health, session, CRUD and Postman checks before reopening writes. A private source archive and verified Git bundle remain outside the active repository for recovery.
