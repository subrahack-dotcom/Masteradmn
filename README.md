# Panel Army Central Manager

A separate React dashboard + Node.js API for connecting independently hosted Telegram bots and publishing selected AdminShops catalog products. It does not move or share the connected bots' databases; it sends authenticated HTTPS requests to each bot's own integration endpoints.

## Architecture

- `frontend/`: React + Vite dashboard (deploy to Vercel).
- `backend/`: Express API + PostgreSQL (deploy to Railway).
- Connected bot: must expose the `/central-manager/*` API contract. This Panel Army build includes the receiver endpoints in `main.py`.
- The bot's own server keeps its `ADMINSHOPS_API_TOKEN`; the dashboard never receives it.

## Backend environment (Railway)

Copy `backend/.env.example` to Railway variables:

- `DATABASE_URL`: dedicated PostgreSQL connection for the Central Manager.
- `CENTRAL_ADMIN_USERNAME`, `CENTRAL_ADMIN_PASSWORD`: dashboard login.
- `CENTRAL_JWT_SECRET`: long random JWT signing secret.
- `BOT_SECRET_ENCRYPTION_KEY`: exactly 64 hexadecimal characters (32 bytes), used to encrypt connected bot keys at rest.
- `CORS_ORIGINS`: comma-separated exact Vercel origin(s).
- `PORT`: Railway supplies this automatically.

The API creates its own tables at startup. It does not modify the connected bots' databases. Generate the encryption key with `openssl rand -hex 32`; generate each bot shared key separately with `openssl rand -hex 32`.

## Frontend environment (Vercel)

Set `VITE_API_BASE_URL` to the Railway backend HTTPS URL. Set Vercel root directory to `central-manager/frontend`; build command `npm run build`; output directory `dist`.

## Connect a bot

Each target bot server must have a random `CENTRAL_MANAGER_API_KEY` environment variable (any non-empty length) and implement:

- `GET /central-manager/capabilities`
- `GET /central-manager/catalog?include=glory`
- `POST /central-manager/listing/preview`
- `POST /central-manager/listing/apply`

Every request uses `Authorization: Bearer <CENTRAL_MANAGER_API_KEY>`. This Panel Army build implements those endpoints. For other bots, add the same contract and a database-specific catalogue adapter before connecting them. A Telegram bot token alone cannot modify another bot's database.

## Panel Army bot variables

Keep all existing bot variables. Add:

- `ADMINSHOPS_API_TOKEN`: used only by the bot server to fetch the catalog and generate orders.
- `CENTRAL_MANAGER_API_KEY`: shared secret entered into the website when connecting this bot.

The Panel Army receiver uses the bot's own PostgreSQL database and creates API-sourced products only. It groups same-name catalog records into plans, uses the per-role source selection in Bot Configuration (defaults: `default_user_price` for User, `price` for Seller, and `default_reseller_price` for Reseller), with optional positive or negative fixed INR adjustments. `price_usd` is ignored. Category detection uses `NONROOT+ IOS`, `NONROOT`, `IOS`, `ROOT`, and `GUILD GLORY`.

## Listing safety

- Existing manual products are skipped and never renamed or overwritten.
- Existing manual plans, PIDs, keys and stock are not modified.
- Existing API-owned plans refresh their normal, seller and reseller INR prices from the catalog; manual-owned plans and their PIDs are never changed.
- Duplicate supplier PIDs and duplicate durations are skipped.
- Fetch-all and manual product selection are supported; review the preview before publishing.

## Security

Use HTTPS only. Bot secrets are encrypted with AES-256-GCM in the Central Manager database. The API URL is checked against local/private addresses to reduce SSRF risk. Do not commit `.env` files, Telegram tokens, provider keys, database URLs or encryption keys.

## Important test limits

This package can be syntax/build checked locally, but live Railway, Telegram, FamGateway and supplier transactions require your credentials and deployment. Test with a non-critical product and a small order before production use.

A reusable aiohttp route wrapper for other Python bots is provided in `agent/aiohttp_agent.py`; each bot still needs to provide callbacks that read/write its own catalogue schema.

## Panel Army live management endpoints

The Panel Army bot integration exposes authenticated Central Manager operations for:
- Live catalogue, game and category retrieval.
- Category rename/delete; product rename/delete; bulk product moves across Panel Army games/categories.
- Plan role-price editing (User/Seller/Reseller).
- Local stock inventory, key import, status changes and key deletion.
- Seller/Reseller account listing and role changes.

All management calls are proxied by this backend and authenticated using the encrypted per-bot API secret. Destructive category/product deletes permanently remove catalogue rows, plans and local keys; order/payment history is retained with product/plan references detached. Export/backup before destructive operations.

The `game` dimension is used only for Panel Army. Other bots use category → product → plan navigation and must implement their own compatible management endpoints before these live management controls can be used with them.

## Bot-specific configuration

The existing dashboard includes a Bot Configuration tab. Its catalog hierarchy, enabled roles, capability flags, per-role supplier price source selections, and signed fixed INR role adjustments are stored per connected bot in the Central Manager database. The backend creates the additive `bot_feature_settings` table automatically when it starts.

The manager enforces the controls it owns: automatic listing, bulk listing, local-stock routes and role assignment. Bulk listing checks each target bot independently, strips the game filter for category-only bots, previews the target's own catalogue, and skips incompatible/disabled targets. The bot-side API remains authoritative for data and actions. In particular, global role adjustments and wallet capability metadata do not magically rewrite remote runtime pricing or wallet logic; the configured role price source and adjustment are applied during catalog preview and publish; use the per-plan role-price editor for later manual changes.

This release does not add new bot creation, customer bot integrations, or PanelPay integration. Panel Army bot source is retained unchanged in this Central Manager-only update.
