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
