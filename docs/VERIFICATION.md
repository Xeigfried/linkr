# Community access review

Members open Community review from the account menu or use **Get access to join** on an activity. Creating an activity also directs an unapproved member to this page. The return path is limited to internal activity routes; external destinations are rejected.

The same responsive page works at phone and laptop widths. It explains the three steps, accepts an optional introduction and requires confirmation of the community guidelines. No government IDs, selfies, biometrics, camera access or document uploads are requested. Duplicate pending submissions and self-service status/role changes are rejected by the backend.

Administrators review introductions in Administration → Verification, approve or decline with a note, and generate an in-app notification. Decisions store a review timestamp. The recipient page polls while visible, refreshes when the member returns to the tab, offers **Check review status**, and refreshes the session when the decision changes. Approved members can continue to their original activity; the host still decides whether to accept their participation request.

Login accepts either a registered email or a username, case-insensitively. Registration still requires an adult birth date, unique identity and a password of at least 12 characters. Owner provisioning happens only through authorized private backend access; no password, owner email allowlist or bootstrap HTTP endpoint is included in the source.

The primary administrator uses the regular login page and the protected /admin dashboard. Only that owner can manage additional administrators, with current-password confirmation and audit logs. Initial owner access was assigned through the existing private backend procedure. Account credentials remain outside GitHub and frontend bundles.
