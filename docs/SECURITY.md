# Security and privacy

## Repository protection

The December 5 repository audit checked 18 reachable commits across 15 local/remote references and 303 historical blobs. No actual environment files, private-key files or matching credential patterns were found. GitHub confirmed that the repository is private. `docs/development-config.example.txt` is an intentionally tracked placeholder template containing no password, token or private key. Project IDs, Firestore indexes/rules, `firebase.json`, and `vercel.json` are application configuration, not backend credentials.

Ignore rules exclude real environment files, private credential/export folders, common service-account filenames, keys and Postman environment exports. `.vercelignore` also prevents local credential files from being uploaded during CLI deployment. Run `npm run check:secrets` to scan tracked files. The local repository uses `git config core.hooksPath scripts/hooks` to check staged files before each commit. New clones must enable that hook themselves. This guard detects common patterns; it does not replace private storage, review or credential rotation if a leak occurs. Published history was not rewritten.

The browser calls the same-origin Node REST API over HTTPS. Firebase Admin credentials stay in sensitive Vercel configuration and a private local credential file outside GitHub. Firestore rules deny every direct browser read/write. Admin SDK access therefore depends on server-side session, role, ownership and participation checks.

Passwords use salted scrypt. Session tokens are random; only SHA-256 digests are stored. Production cookies are Secure, HttpOnly and SameSite=Lax. Session versions invalidate access after password changes or restrictions. Fictional sign-in-disabled accounts are rejected at login, session creation and session identification. Normal profile edits cannot set roles, verification or fictional-account flags.

Mutating requests reject cross-site origins, validate bounded JSON and fields, and return controlled errors. Public responses omit email, birth date and credentials. Exact meeting details and group messages require host/accepted membership, including for administrator accounts. Support bodies/replies are private to the author and authorized moderators. Blocked senders are removed from chat history, previews and unread checks.

Participation decisions and capacity updates are transactional. Reviews reject self-reviews, duplicates, unrelated or ineligible members, and activities not completed through the public completion rule. Changes and moderator removals update rating aggregates transactionally. Reports and administrative decisions retain audit records.

Production positive/negative tests covered cookies, role escalation attempts, support isolation, origin policy, privacy, competing approvals, unauthorized message/review access, moderation and input errors. Unauthenticated Firestore access was rejected. Application dependency audit reported zero findings; this is not an independent penetration test. The separate Newman runner has upstream tooling advisories and is excluded from deployment.

No paid service or billing upgrade was enabled. Free quotas limit scale. Automated email recovery, direct messages and real identity verification are not offered. Demo verification is explicitly fictional; never submit government documents or biometrics. Rotate long-lived backend keys through the project owner’s credential process. No default administrator credential is created by the community seeder.

Primary ownership is assigned only by the private backend command and a singular Firestore ownership record. There is no public bootstrap route or email-based automatic promotion. Only that owner may grant/revoke additional administrators, with current-password confirmation, rate limiting, transactional checks, target session revocation, notification and an attributed audit entry. Registered active accounts only are eligible; demonstration accounts cannot receive administrator access. The owner cannot demote, suspend, deactivate or delete the owner account through public application routes. Profile/registration input cannot set ownership flags.
