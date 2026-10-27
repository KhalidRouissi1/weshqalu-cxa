# Isolated refactor from Tabuk

- Source: `/home/khaled/projects/mar/tabuk-hackathon` (unchanged).
- Working copy: `/home/khaled/projects/mar/weshqalu-cxa` (full `cp -a --reflink=auto`, including hidden files, dependencies, and Git history).
- Original citizen API routes moved into `legacy/` so unauthenticated legacy endpoints cannot access the original database through this app.
- Old entry page, layout, CSS, maintenance scripts, and docs are retained under `legacy/`. The original components/services/types remain as unused reference code; all active CXA types are defined once in `domain/types.ts`.
- The copied build cache was cleared and regenerated for the new route tree. No source-project build cache was touched.
- Source database/API credentials were archived to ignored `legacy/.env.tabuk.local`; the active environment contains only CXA configuration. Old destructive maintenance commands were removed from package scripts.
- The new schema uses separate `cxa_*` tables or the local `.data/cxa.json` file. It does not rename, drop, or rewrite `calls`, `tasks`, or any existing citizen record.
- Citizen records are **not** relabelled as member observations. Importing historical records would require an explicit mapping and verified provenance.
- `migrations/001_cxa.sql` documents the idempotent schema applied by the PostgreSQL adapter; each table stores typed entity payloads as JSONB for this prototype. `cxa_meta` records schema version 1. Future changes require a new versioned migration.
- Reverting this experiment means returning to the untouched source folder. Original operating capabilities are restored through authenticated CXA routes; preserve feature parity when adding association functionality. See `docs/FEATURE_PARITY.md`.

## Additive task migration

`002_cxa_tasks.sql` adds the independent task table. The adapter backfills missing linked tasks once and records marker `cxa_meta.id=2` after successful persistence. Local files without a `tasks` collection are upgraded on first read; existing observations remain byte-for-byte equivalent as JSON entities. The entity schema version stays 1 because fields and collections are additive.
