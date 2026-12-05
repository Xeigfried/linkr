# Community presentation

Activity cards and details, member profiles, participant previews and reviews use the ordinary LINKR layout without repeated sample-content badges or notices. The About page contains the sample-community disclosure, including the distinction between stock portraits and genuine review authors. This presentation change does not convert sample records into real member experiences or booked events.

Community review is the moderator-controlled access workflow. Its UI explains that no government documents, selfies or biometrics should be submitted and that approval does not establish identity or guarantee safety. Backend permission checks, confirmation requirements and notification behavior are preserved; only the notification wording changed.

database/polish-community-copy.js updates known sample records' prose, completed-plan titles, introductions and coordination messages. It keeps provenance fields, account identities, disabled sample logins, ratings, dates, participant relationships and capacities. It does not delete accounts, activities or reviews. Private text backups are required before applying, concurrent record changes are rejected, updated activity text is reindexed for search, and a repeat run produces no changes. The live namespace requires explicit --apply --production flags.

Existing source history remains intact. The previous Git identity change is preserved; regular commits use the owner's confirmed repository identity.

Validation: ESLint and the production build passed. All six tests in the administrator suite passed, including both access-review notification decisions and privilege boundaries. The migration updated text/provenance on 356 records in each namespace; repeat runs reported zero further changes. Production integrity checks retained 66 accounts, 78 activities, 84 reviews and 176 participation relationships with valid ratings, capacities and references. Text backups remain private and outside GitHub.
