# Profile media and sample community distribution

The owner-supplied portrait and banner are served from the same origin under `/media/`. Existing avatar and cover styling crops them responsively. No account credentials, visibility settings, administrator permissions or verification state are changed by this presentation update.

Ten open sample activities were redistributed from the three original sample hosts to other active, verified sample profiles. Each original host now has one open activity. Transfers preserved participant lists and private meeting data, replaced host membership records, and updated the new hosts' interests. Completed activity histories, existing reviews and actual members' plans were preserved. A private rollback snapshot was taken before the database changes.

Four five-star examples are stored separately in `profilePreviews`, not in `reviews`. The backend returns them only to the profile owner and only when their author is an active sample profile. The interface identifies them as a private sample preview. They do not alter rating totals, review counts, activity history or public endorsements. Ordinary profile updates cannot create or edit this backend-only preview.

The database audit passed after the update: 67 accounts, 78 activities, 84 review records and 176 participation relationships. All 55 supported activity types remain represented. Created community profiles and stock portrait provenance remain disclosed on the About page.

ESLint and the production build passed. The isolated administrator and community suites passed 14 tests with zero failures, including a new check that previews remain inaccessible to other viewers even when a profile is public, cannot be injected through profile editing, and leave real reputation unchanged.
