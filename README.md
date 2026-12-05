# LINKR · Find your people

A BSIT-3C activity community built with React, Vite, Express and Firebase Cloud Firestore. Hosts approve participation requests; accepted members coordinate through activity group chat.

- Website: https://linkr-ten.vercel.app
- Database: Cloud Firestore, accessed only by the Node.js backend.
- Deployment: Vercel; private credentials stay outside GitHub.

## Development

Use Node.js 24 and run `npm ci`. Copy `docs/development-config.example.txt` to the ignored `.env` and configure a private service-account path outside this repository. Keep `FIRESTORE_COLLECTION_PREFIX=preview_` for development. Run `npm run dev` to start the app.

- `npm run lint` — source checks.
- `npm run build` — production build.
- `npm run check:secrets` — tracked-file credential checks.
- `npm run postman` — exported Smoke collection against the configured API origin.

Enable the local commit guard with `git config core.hooksPath scripts/hooks`. Never commit real environment files or backend credentials. See [testing](docs/TESTING.md) before running database tests; they require the isolated `test_` namespace and must run serially.

## Project folders

| Folder | Purpose |
| --- | --- |
| src | React pages, styles and browser API client |
| server | REST API, authentication and permissions |
| api | Vercel function entry point |
| database | Database setup, sample seed, audit, backup/import and owner assignment |
| public/media | Images used by the website |
| tests | Backend workflow and administrator tests |
| postman | Postman API collection |
| scripts | Repository checks |

## Documentation

[API](docs/API.md) · [Database](docs/DATABASE.md) · [Deployment](docs/DEPLOYMENT.md) · [Security](docs/SECURITY.md) · [Administration](docs/ADMINISTRATION.md) · [Verification](docs/VERIFICATION.md) · [Testing](docs/TESTING.md) · [Postman](docs/POSTMAN.md) · [Demonstration](docs/DEMONSTRATION.md) · [Sample data](docs/SEED-DATA.md) · [Photo credits](docs/PHOTOGRAPHY.md) · [Additional photo sources](docs/PHOTO-SOURCES.md) · [Recovery record](docs/FIREBASE-MIGRATION.md) · [Rubric audit](docs/RUBRIC-AUDIT.md)

The About page discloses sample profiles, stock portraits and activity histories. Actual members have independent persistent accounts. Verification is manual community-access approval, not identity verification. No government IDs or biometrics are collected. Payments, email recovery and private direct messages are outside the current scope.
