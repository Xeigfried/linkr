# Firebase and Vercel deployment

The existing repository is https://github.com/Xeigfried/linkr. The website origin is https://linkr-ten.vercel.app. Firebase project `linkr-50463` uses the Spark plan and the `(default)` Firestore Standard database in `asia-southeast1` (Singapore). Vercel serves the Vite assets and a Node.js function for `/api/*`.

Configure server-only environment variables `FIREBASE_PROJECT_ID`, `FIRESTORE_DATABASE_ID`, and a sensitive `FIREBASE_SERVICE_ACCOUNT` containing the complete service-account JSON. Local development can instead use `GOOGLE_APPLICATION_CREDENTIALS` pointing outside the repository. Keep administrator credentials out of frontend variables, screenshots, source archives, logs, and version control.

Deploy `firestore.rules` and `firestore.indexes.json` using the authenticated Firebase CLI. Rules deny all direct browser reads and writes. The Admin SDK uses backend credentials, and each API endpoint enforces permissions. Wait until every required index is READY before running workflow tests or switching traffic. Preview deployments use `FIRESTORE_COLLECTION_PREFIX=preview_`; automated tests use `test_`. Production uses an empty prefix.

Build with `npm run build` and deploy the existing Vercel project. The route configuration keeps React Router refreshes separate from API rewrites. The function region is placed near Firestore. Check the public website, `/api/health`, independent sessions, CRUD, participant approval, messaging, reviews, and persistence after stopping the local development server.

Firestore provides the database hosting. Vercel and Firebase operate independently of the developer's laptop. The free plan has daily operation quotas. Managed scheduled backups, managed restoration, TTL deletion, and other billing-dependent products require separate approval. Private scripted exports provide a backup option within the academic workflow. The service-account key is a long-lived credential and should be rotated through the project owner's credential-management process.

Production cutover completed December 4, 2026 after a final consistent snapshot and 215 mapped-document parity checks. The production API, workflow and Postman suites passed. Obsolete connection variables were removed and the temporary preview automation bypass revoked. Physical iPhone Safari remains unverified.

The [official Firebase pricing page](https://firebase.google.com/pricing) lists Standard edition free limits of 1 GiB stored data, 50,000 document reads/day, 20,000 writes/day, 20,000 deletes/day and 10 GiB monthly egress. See also [Firestore quotas](https://firebase.google.com/docs/firestore/quotas). Quota exhaustion can interrupt service. No paid backup feature or billing upgrade was activated.

## Presentation release

The December 5 release retains the existing Vercel project and root production prefix. Local .env examples use preview_ to separate development records. Deploy the updated rules/indexes and wait for all 63 indexes to be READY. Use the versioned seed with explicit production flags only after the public application understands fictional labels; verify its integrity and repeat-safe behavior. Push and review the feature branch, fast-forward the reviewed release, and redeploy the exact final commit. See FINAL-RELEASE.md and SEED-DATA.md. No additional hosting provider is required.
