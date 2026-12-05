# LINKR demonstration

Open the public HTTPS Vercel URL on desktop and a phone. Show the original LINKR wordmark, Manrope typography, homepage, photographs, categories, filters, activity cards, and participant profile links.

1. Use separate host, participant, and administrator sessions with fictional accounts.
2. Register and log in. Refresh to demonstrate secure session persistence.
3. Submit demo verification and approve it in the administrator account.
4. Create an activity as host. Search for it as participant and request to join.
5. Open the applicant's profile as host and approve the request.
6. Refresh the participant session. Open the now-permitted meeting information and group chat.
7. Send a message, inspect notifications and read markers, and demonstrate preferences.
8. Show a completed activity, attendance, participant reviews, metric scores, and updated profile ratings.
9. Demonstrate saving, reporting, blocking, and moderator decisions using disposable fixtures.
10. Use Postman against the same REST API and inspect the corresponding Firestore documents privately.

Explain that React calls the Node.js REST API on Vercel. The API verifies sessions and permissions before using the Firebase Admin SDK. Firestore stores the shared cloud data. The hosted services continue running when the local development server stops. Use the physical iPhone checklist to verify cellular access and cross-device changes.

## Expanded community and support

Show Community and open members with different interests and ratings. Explain that 51 disclosed profiles are fictional and that review counts come from stored eligible records. Demonstrate a new member with no fabricated history, the optional profile preferences, active filter chips, participant avatars, rating distribution and review editing. Open Support as a member, submit a private request, reply as a moderator and show the saved response. Tour all eight administrator panels. Demonstrate mobile quick navigation and reduced-motion support, while reporting physical Safari separately.


---

## Rubric evidence

# LINKR rubric audit

Evidence-based estimate for December 5, 2026. The supplied brief gives these seven weights. A separate professor-issued scoring attachment was unavailable; the evaluator determines the official grade.

| Criterion | Max | Evidence and remaining limit | Estimate |
| --- | --- | --- | --- |
| Functionality and Completeness | 25 | Seven production workflow tests; newly registered member/host/admin operations, support, reviews, messaging, moderation, populated community and all 55 activity types. Email recovery and private direct messages remain unavailable. | 24 |
| User Interface and Visual Design | 15 | Refined custom LINKR interface across public/internal pages, original avatars, relevant photography, profile histories/rating bars and polished empty states. No independent usability study. | 14 |
| Responsive Design and Accessibility | 10 | 100 production layout checks at five widths, zero overflow, touch navigation, labeled forms, 16px inputs and reduced motion. Physical Safari and comprehensive assistive-technology testing remain pending. | 8 |
| Code Quality and Organization | 15 | Reusable React components, separate member-tools router, transaction repository, versioned seeder/auditor, clean lint/build. Large modules and upstream build warnings remain. | 14 |
| Data Handling / Backend / API | 15 | Hosted Firestore, integrity audit, actual relationships/ratings, repeat-safe seed, capacity race, pagination/batched reads and 98 production Postman requests with 124 passing assertions. | 15 |
| Security and Error Handling | 10 | Deny-all client rules, private credentials, secure cookies, scrypt, ownership/role/origin guards, private support/chat checks and negative production tests. Independent penetration test and automated credential rotation remain absent. | 9 |
| Documentation, Demonstration, and Delivery | 10 | Private GitHub history/feature branch, deployed Vercel release, updated API/data/security/seed/demo/defense docs and actual results. Physical cellular demonstration remains pending. | 9 |
| **Total** | **100** | | **93** |

See TESTING.md for the evidence and its limits.
