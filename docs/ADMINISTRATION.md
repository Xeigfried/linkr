# LINKR administration

Sign in at https://linkr-ten.vercel.app/login with the primary administrator's existing registered email and password, then open https://linkr-ten.vercel.app/admin or choose **Administration** from the account menu. There is no separate administrator password. After a role change, sign out and sign in again; previous sessions are revoked.

## Dashboard

Verification lists pending demonstration requests by default and can show reviewed requests. Approve/reject decisions atomically update the request, account status, in-app notification and administrator log. Real identity documents, government ID numbers and biometrics are neither requested nor uploaded. Administrators cannot review their own verification requests.

Members shows account numbers, names, usernames, emails, roles, moderation and verification states. Records are paginated so access is not limited to the most recent 100 accounts. Administrators can warn, suspend and restore ordinary accounts. Suspension revokes sessions. Administrator accounts are protected from ordinary account moderation.

Activities supports inspection and cancellation with a reason and participant notification. Categories supports creation and editing of names, activity types and field labels. Reviews supports inspection and reasoned removal, with rating aggregate recalculation. Reports supports resolution, dismissal and applicable content moderation. Support supports private replies. Statistics distinguish demo profiles from total account records. Audit entries include the administrator, action, target, reason and timestamp. Record lists refresh periodically while visible.

## Additional administrators

Only the primary administrator sees the **Administrators** panel and can call its endpoints. Find an active registered member's account number in Members, enter it in Administrators, select grant/revoke, provide a reason and confirm with the primary administrator's current password. Passwords are sent only over the authenticated same-origin HTTPS request, are never logged or persisted by this feature, and the form clears the password after each attempt.

Every successful role change revokes the target's sessions, sends an in-app notification and appends an audit entry. Additional administrators cannot create administrators, change ownership, demote the primary administrator or suspend administrators. Demo accounts and accounts without active login credentials cannot receive administrator access. The owner cannot demote, deactivate or delete the owner account through the application. Ownership transfers require an authorized private backend operation.

## Private initial assignment

The backend-only command `node scripts/database/assign-owner.js --email=owner@example.com --apply --production` assigns an already registered active account. Supply the private Firebase Admin credential through the backend environment, never through Git, browser code or a public form. The default development namespace is isolated; use an explicitly reviewed empty collection prefix only for production.

The command creates a singular ownership record, changes the account role, invalidates existing sessions, notifies the owner and logs the assignment. Repeating it for the same owner is harmless. It refuses a different owner once ownership is assigned. There is no publicly reachable bootstrap endpoint and no hardcoded administrator credential or email allowlist.

Firestore client rules deny direct access. The backend re-reads account roles for every session, authorizes every administrator endpoint, and reauthenticates owner role changes. Registration and profile editing never accept role, ownership or verification changes from their request bodies.

## Validation

The dedicated administrator tests use only the disposable `test_` namespace. Run the test files serially because they share this namespace. They cover singular ownership, denied self-promotion, all administrator route boundaries, password confirmation, session revocation, protected ownership, notifications for both verification decisions, suspension/restoration, pagination and attributed logs. Production and browser results are recorded after actual execution; viewport simulation is not physical iPhone Safari testing.

## December 5 production verification

Lint and production build passed. The isolated owner and general workflow suites passed 13 tests with zero failures. Production Postman/Newman passed 106 requests and 134 assertions with zero failures. All six production API workflow scenarios passed. Their external test harness initially failed during teardown because it did not normalize Windows line endings; the transform was corrected and guarded cleanup removed the owned fixtures. The failure log was retained privately.

Browser testing inspected all nine owner sections in preview at desktop and 390px widths (18 observations), including an actual demonstration request, administrator approval and the recipient notification. Eight moderator sections were inspected in production at both widths (16 observations), with member pagination and denial of ordinary-member access verified. No horizontal overflow was observed. Physical iPhone Safari was not tested. These browser checks used temporary test accounts that were subsequently removed.

The owner account has now been registered and assigned primary administrator privileges through authorized private backend setup. Its supplied credentials are not included in this repository. Login accepts the registered email or username; the /admin dashboard enforces primary-owner and administrator permissions. See ADMINISTRATION.md for the current access-review flow.


---

## Community verification procedure

# Community access review

Members open Community review from the account menu or use **Get access to join** on an activity. Creating an activity also directs an unapproved member to this page. The return path is limited to internal activity routes; external destinations are rejected.

The same responsive page works at phone and laptop widths. It explains the three steps, accepts an optional introduction and requires confirmation of the community guidelines. No government IDs, selfies, biometrics, camera access or document uploads are requested. Duplicate pending submissions and self-service status/role changes are rejected by the backend.

Administrators review introductions in Administration → Verification, approve or decline with a note, and generate an in-app notification. Decisions store a review timestamp. The recipient page polls while visible, refreshes when the member returns to the tab, offers **Check review status**, and refreshes the session when the decision changes. Approved members can continue to their original activity; the host still decides whether to accept their participation request.

Login accepts either a registered email or a username, case-insensitively. Registration still requires an adult birth date, unique identity and a password of at least 12 characters. Owner provisioning happens only through authorized private backend access; no password, owner email allowlist or bootstrap HTTP endpoint is included in the source.

The primary administrator uses the regular login page and the protected /admin dashboard. Only that owner can manage additional administrators, with current-password confirmation and audit logs. Initial owner access was assigned through the existing private backend procedure. Account credentials remain outside GitHub and frontend bundles.

## Production validation

The isolated owner and community workflow suites passed 13 tests with zero failures. The live production check exercised 36 HTTP requests across preparation, approval and completion phases, including owner username sign-in, administrator-only access, duplicate submission rejection, join restrictions, approval/rejection notifications, host acceptance and private meeting access. The mobile-width browser updated from pending to approved without reloading or signing in again, then submitted a participation request. A separate administrator session exercised rejection through the production dashboard. All three temporary accounts and their activity/participation records were removed.

The approved-state page was checked at 390px and 1365px without horizontal overflow. These were Chromium viewport tests, not physical iPhone Safari tests. ESLint and the production build passed; a scan of all 226 tracked files found no supplied administrator password. The primary owner account is active. No default password, credential or owner email was added to source or deployment environment variables.

## Manual status refresh correction

The manual check now awaits the status endpoint instead of reporting success immediately after scheduling a reload. It shows Checking while waiting, applies the returned decision directly, and explains when a request is still pending. A failed request displays its error and leaves the button available for retry. API fetches explicitly bypass browser caches. An automated React component test exercised the button with delayed pending responses, a network failure and retry, and an approved response that replaces the pending controls. This was a component test with mocked network responses, not a physical browser or iPhone test.
