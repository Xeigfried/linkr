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
