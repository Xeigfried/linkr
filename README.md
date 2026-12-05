# LINKR · Find your people

LINKR is a BSIT-3C academic project for discovering and hosting platonic activities in the Philippines. Hosts approve participation requests. Accepted guests can see private meeting information and coordinate through group chat.

## Architecture

React, Vite, React Router, JavaScript, custom CSS, Manrope, and Lucide render the interface. Express exposes the same-origin Node.js REST API on Vercel. Firebase Cloud Firestore stores persistent account, activity, community, and moderation documents. The Firebase Admin SDK runs exclusively on the backend. Postman and Newman exercise the real API.

```mermaid
flowchart LR
  B[React browser interface] -->|HTTPS JSON and secure cookie| A[Node.js REST API on Vercel]
  A -->|Firebase Admin SDK| D[(Cloud Firestore in Singapore)]
  P[Postman and Newman] -->|HTTPS JSON| A
  G[Private GitHub source] --> V[Vercel build and deployment]
```

The browser uses the Node API for all data operations. Firestore rules deny direct client access. Each protected API endpoint validates sessions, roles, ownership, and participation. The interface and static photographs retain their original implementation.

## Development

Use Node.js 24, install the locked dependencies with `npm ci`, and copy `.env.example` to an ignored `.env`. Configure the Firebase project and the path to a private service-account JSON stored outside the repository. Run `node --env-file=.env database/initialize.js` for initial categories, then `npm run dev`.

The development server serves React and the API at one origin. `npm run lint` checks source quality and `npm run build` creates production assets. The workflow suite requires `NODE_ENV=test`, `FIRESTORE_COLLECTION_PREFIX=test_`, and authorized Firebase credentials. It creates and clears only the disposable test collections. Avoid concurrent runs against that same test prefix. `npm run postman` runs the exported Smoke collection against the configured API origin.

## Authentication and privacy

Existing account identifiers and salted scrypt credentials are retained securely. Password hashes live in separate server-only credential documents. Random session tokens are stored as SHA-256 digests and transmitted through HttpOnly, SameSite=Lax cookies with Secure enabled in production. Session versions invalidate access after a password change or restriction. Attempts are rate-limited using transactional documents.

Public responses exclude private credentials, birth dates, email addresses, and exact meeting locations. Profile visibility limits biography, reviews, and history. Approval, capacity enforcement, review changes, and moderation use Firestore transactions. Identity verification remains an explicitly fictional academic workflow.

## Supporting material

- [Database design](docs/DATABASE.md)
- [REST API](docs/API.md)
- [Postman testing](docs/POSTMAN.md)
- [Testing record](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Delivery record](docs/DELIVERY.md)
- [Demonstration](docs/DEMONSTRATION.md)
- [Defense reviewer](docs/DEFENSE-REVIEWER.md)
- [Rubric audit](RUBRIC-AUDIT.md)
- [Photo credits](docs/PHOTOGRAPHY.md)

## Presentation release and scope

The app supports activity group chats, in-app notifications, saved activities, attendance, reviews, reporting, blocking, and administrator moderation. Photos use bundled assets or approved HTTPS image URLs. Fees are informational. Email recovery, payments, profile following, and private direct messages remain outside the implemented workflow. Account deletion anonymizes the member while retaining community and moderation history. Reminders are checked when Notifications opens.

The December 5 release includes a paginated community directory, private in-app support, expanded moderator tools, review editing and rating distributions, linked participant avatars, mobile quick navigation and incremental chat updates. Fictional members and their example activities/reviews are labeled. Actual registered users have independent persistent workflows.

See [release report](docs/FINAL-RELEASE.md), [seed instructions](docs/SEED-DATA.md), [security](docs/SECURITY.md), and [actual verification](docs/TESTING.md).
