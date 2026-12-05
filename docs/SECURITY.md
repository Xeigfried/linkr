# Security and privacy

The browser calls the same-origin Node REST API over HTTPS. Firebase Admin credentials stay in sensitive Vercel configuration and a private local credential file outside GitHub. Firestore rules deny every direct browser read/write. Admin SDK access therefore depends on server-side session, role, ownership and participation checks.

Passwords use salted scrypt. Session tokens are random; only SHA-256 digests are stored. Production cookies are Secure, HttpOnly and SameSite=Lax. Session versions invalidate access after password changes or restrictions. Fictional sign-in-disabled accounts are rejected at login, session creation and session identification. Normal profile edits cannot set roles, verification or fictional-account flags.

Mutating requests reject cross-site origins, validate bounded JSON and fields, and return controlled errors. Public responses omit email, birth date and credentials. Exact meeting details and group messages require host/accepted membership, including for administrator accounts. Support bodies/replies are private to the author and authorized moderators. Blocked senders are removed from chat history, previews and unread checks.

Participation decisions and capacity updates are transactional. Reviews reject self-reviews, duplicates, unrelated or ineligible members, and activities not completed through the public completion rule. Changes and moderator removals update rating aggregates transactionally. Reports and administrative decisions retain audit records.

Production positive/negative tests covered cookies, role escalation attempts, support isolation, origin policy, privacy, competing approvals, unauthorized message/review access, moderation and input errors. Unauthenticated Firestore access was rejected. Application dependency audit reported zero findings; this is not an independent penetration test. The separate Newman runner has upstream tooling advisories and is excluded from deployment.

No paid service or billing upgrade was enabled. Free quotas limit scale. Automated email recovery, direct messages and real identity verification are not offered. Demo verification is explicitly fictional; never submit government documents or biometrics. Rotate long-lived backend keys through the project owner’s credential process. No default administrator credential is created by the community seeder.
