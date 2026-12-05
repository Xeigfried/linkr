# Project defense reviewer

## How does the website work?

React renders the interface. React Router handles page navigation. The browser calls a same-origin Express JSON API hosted as a Vercel Node function. The backend uses the Firebase Admin SDK to read and write Firestore documents.

## What is a document database?

Firestore groups documents into collections. Each document stores named fields, including text, numbers, maps, arrays, and timestamps. LINKR keeps related user and activity IDs and maintains accepted participant IDs on each activity for transactional capacity enforcement. Per-user membership documents make account activity lists practical.

## How is authentication secured?

Passwords use salted scrypt hashes in a server-only credential collection. A secure cookie carries a random session token, and Firestore stores only its digest. Session versions revoke access after credential changes or restrictions. The backend selects public profile fields explicitly and controls administrator roles.

## Why do security rules deny every browser request?

The browser uses LINKR's REST API. Direct database access is unnecessary. Firebase Admin SDK access bypasses rules, so every protected endpoint also checks ownership, roles, verification, or accepted participation. The private service-account credential belongs exclusively to backend configuration.

## How do concurrent approvals stay within capacity?

Each approval transaction reads the activity and request, checks the applicant, and updates the bounded participant array with the decision. Conflicting transactions retry against the latest activity state. A full group returns a conflict response.

## How are CRUD and testing demonstrated?

Postman sends actual requests to the Node API. Creates allocate stable numeric IDs through transactional counter documents. Reads return permitted data. Updates validate input and ownership. Deletes remove saved plans and author-owned reviews, while account deletion anonymizes community identity. The workflow suite checks state across independent sessions and persisted documents.

## How are cost and visual identity controlled?

The Firebase project uses Spark. Queries use indexes, ordered batches, existing pagination, bounded messages and notifications, and a short category cache. React components, CSS, photos, branding, and transitions retain their original implementation. Matching screenshots provide regression evidence. Vercel and Firestore host the runtime and persistent data independently of the laptop.

## What remains limited?

The academic prototype uses fictional identity verification. It has group chats and in-app notifications. Email recovery, payments, profile following, and private direct messages remain unimplemented. Physical iPhone testing must be reported separately from simulated mobile checks.

## How is fictional community content kept honest?

Seed records are labeled and stored as real related Firestore documents. Original illustrated avatars avoid suggesting stock-photo subjects are genuine members. Completed histories make seeded reviews eligible, and aggregates match those records. Fresh registrations receive no invented ratings or private history. Fictional accounts cannot sign in, while real users register and use the same authorized workflows independently.

## How are performance and support improved?

Activity feeds batch profile lookups, directory/search results paginate, photos have WebP alternatives, and chat requests later messages instead of repeatedly retrieving full history. Hidden tabs pause polling. Member support is stored privately; moderators reply through protected routes, with notifications and audit entries. Free quotas and physical Safari testing remain explicit limits.
