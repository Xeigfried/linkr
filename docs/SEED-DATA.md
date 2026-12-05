# Fictional community data

The versioned scripts/database/community-content.js and scripts/database/seed-community.js create original illustrative members and real Firestore relationships. The current seed adds 48 profiles, 55 upcoming activity types, eight completed activities, 80 reviews, 165 participation records and 24 private group messages. Together with retained earlier examples, the final audit counted 51 disclosed fictional profiles and 78 activities.

Run npm run seed:assets to validate the bundled stock portrait photos. npm run seed is a dry run. Configure a private backend credential and FIRESTORE_COLLECTION_PREFIX=preview_ for local development, then run npm run seed -- --apply. The example environment defaults to preview_ so routine development does not change the live community.

Production requires an explicit empty collection prefix and the --apply --production flags. Run scripts/database/seed-community.js directly with approved production environment variables; do not accidentally load a preview environment file. The script reserves stable IDs transactionally in seedManifests, creates only owned documents, rejects unrelated path/identity conflicts, stages records and publishes them after relationships exist. A completed version returns without inserting or overwriting data. Do not edit released seed content casually; use a reviewed version/migration for future changes.

Seeded accounts are ordinary members with disabled sign-in and discarded random passwords. No administrator, predictable login or real identity document is seeded. Four new fictional profiles deliberately have no reviews or history. Registered users are never assigned invented reviews, activities or messages. New seed records carry is_demo and seed_key metadata. Older examples disclose their fictional nature in their biographies and reviews.

Use scripts/database/audit-community.js with the correct private target environment to validate coverage, references, host preferences, capacity, accepted-participant arrays, eligible completed-activity reviews, unique pairs, rating totals and asset paths. Pass a private output destination if a report is needed. The audit reads data and does not repair or delete it.

The production seed repeat was executed and created no duplicates. All 17 pre-existing accounts were preserved. Only owned disposable QA accounts/categories were removed after testing. Keep database exports private: they contain account data and credential hashes.
