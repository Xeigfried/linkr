# Firebase release record

The migrated application preserves the original React interface and REST contracts. Cloud Firestore Standard in Singapore uses the free Spark plan. Admin SDK credentials remain private on the backend, and direct browser database access is denied.

The final consistent snapshot was taken during a brief production write pause on December 4, 2026. All 86 source records mapped into 215 documents passed read-back parity checks. Stable identifiers preserve ownership, requests, attendance, messages, reviews, ratings, sessions, verification decisions and moderation history. All 18 credential hashes were checked privately. The imported disposable visual-test account was removed after verification; existing community records were preserved.

All 54 indexes reached READY. Local and production workflow suites each passed six tests. Both local and production Postman collections passed 46 assertions. Thirty-three before/preview/production screenshot sets document preserved layout. Components, styles, assets and motion rules are unchanged. Hidden tabs skip background API polling to conserve database reads.

Private source and data backups remain available outside the repository. The previous database was preserved. A rollback after new production writes requires reconciling those writes before changing traffic. Physical iPhone Safari and cellular testing remain outstanding. Consult TESTING.md for observed results and limitations.
