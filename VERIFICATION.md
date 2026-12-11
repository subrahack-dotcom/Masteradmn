# Central Manager verification report

## Source-level checks completed

- Backend `server.js`: Node.js syntax check passed (`node --check`).
- Frontend `CentralManager.jsx`: TypeScript JSX transpile/syntax check passed.
- Frontend active route `routes/index.tsx`: TypeScript JSX transpile/syntax check passed.
- ZIP archive integrity: checked after packaging.
- Panel Army bot source and all non-Central-Manager project files: retained from the supplied combined project; no intentional edits made outside `central-manager/`.

## Changes in this update

- Per-bot configuration remains isolated in `bot_feature_settings` and is initialized automatically from `schema.sql` at backend startup.
- Bot catalog mode defaults now follow the connected bot's stored catalog mode rather than assuming a game hierarchy.
- Role management only offers roles enabled for the selected bot; backend rejects attempts to assign a disabled role.
- Local stock management is gated by the selected bot's local-stock capability.
- Direct automatic listing is blocked when automatic listing is disabled.
- Bulk listing skips bots with bulk/automatic listing disabled, removes the game filter for category-only bots, and previews each target bot's own catalogue before applying.
- Existing per-plan User/Seller/Reseller price editing remains connected to the bot's management API.

## Not claimed as verified

- Full Vite production build and automated frontend test suite were not run: dependency installation could not complete in this environment. The project uses `bun.lock`; use Bun for a reproducible install/build.
- No live PostgreSQL integration test was possible because deployment credentials were not supplied.
- No live Railway/Vercel deployment or remote bot API transaction was performed.
- Configuration values for wallet and global role price adjustments are stored as Central Manager metadata. They do not alter a remote bot's runtime wallet/pricing logic unless that bot explicitly implements those settings. Actual per-plan price changes continue to use the existing management API.

Do not treat the source-level checks as a substitute for the post-deployment checklist.
