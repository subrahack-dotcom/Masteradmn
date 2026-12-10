# External bot integration contract

A bot hosted on another Railway/Render/VPS deployment can connect without sharing its Telegram token or database credentials. Add a small HTTPS API receiver to that bot's own server and set `CENTRAL_MANAGER_API_KEY` in that server's environment.

All routes must compare the incoming `Authorization: Bearer ...` token to the environment variable using a constant-time comparison. Never log the secret. Expose only these routes:

1. `GET /central-manager/capabilities` — returns `{ "ok": true, "data": { "name": "Bot name", "username": "bot_username", "bot_id": 123, "catalog_mode": "category_product_plan" } }`.
2. `GET /central-manager/catalog?include=glory` — fetches the bot's configured supplier catalog server-side and returns `{ "ok": true, "data": { "currency": "INR", "products": [...] } }`.
3. `POST /central-manager/listing/preview` — accepts `selected_product_ids` (array of supplier plan IDs or null for all), `include_glory`, and optional `game`; returns grouped product/plan preview.
4. `POST /central-manager/listing/apply` — accepts the same selection and creates API-sourced products/plans in that bot's own database.

The adapter for each bot must preserve that bot's existing catalogue schema and customer-facing hierarchy. For category-only bots, ignore `game`; for Panel Army, retain `game → category → product → plan`. Never let a generic adapter rewrite manually created products, plans, PIDs, key stock or purchase history.

The Panel Army code in this package is the first completed adapter. Other bot source code is not included, so each additional bot needs its own database-specific adapter before it can be connected.
