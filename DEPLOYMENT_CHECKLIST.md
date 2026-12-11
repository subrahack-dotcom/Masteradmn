# Central Manager deployment checklist

This update is scoped to the existing Central Manager. It preserves the existing Panel Army bot source and database. Do not create a new project or replace the bot's database.

## 1) Central Manager backend (Railway)

- Keep the existing Central Manager Railway service and its dedicated `DATABASE_URL`.
- Deploy the contents of `central-manager/backend` to the existing backend service (root directory: `central-manager/backend`).
- Keep the existing values for `CENTRAL_ADMIN_USERNAME`, `CENTRAL_ADMIN_PASSWORD`, `CENTRAL_JWT_SECRET`, and `BOT_SECRET_ENCRYPTION_KEY`.
- `BOT_SECRET_ENCRYPTION_KEY` must remain exactly 64 hexadecimal characters (32 bytes). Do not rotate it unless you intentionally re-encrypt every saved bot secret.
- Keep `CORS_ORIGINS` set to the exact frontend origin.
- The backend executes `schema.sql` during startup. The additive `bot_feature_settings` table is created automatically; no manual SQL editor run is required for this table.
- Confirm `https://YOUR-CM-API/health` returns `{ "ok": true, ... }`.

## 2) Central Manager frontend (Vercel)

- Keep the existing Vercel project and its current root directory: `central-manager/frontend`.
- Keep `VITE_API_BASE_URL` pointing to the existing Railway Central Manager API HTTPS URL.
- Use the repository's `bun.lock` consistently: install with `bun install --frozen-lockfile`, build with `bun run build`, output directory `dist`.
- After deployment, confirm the frontend loads, admin login works, and the browser console has no runtime errors.

## 3) Existing Panel Army connection

- Do not change the Panel Army bot code or its database for this Central Manager-only update.
- Keep its existing public HTTPS API URL and shared `CENTRAL_MANAGER_API_KEY` unchanged.
- In Central Manager, run **Test connection**, fetch the catalog, preview one low-risk product, and only then publish if the preview is correct.

## 4) Post-deploy checks

- Select Panel Army and confirm the catalog hierarchy remains Game → Category → Product → Plan.
- Confirm user/seller/reseller roles are present for Panel Army.
- Confirm role price editing still updates the selected plan through the existing management API.
- Confirm Local Key Stock works when enabled and is blocked when disabled in Bot Configuration.
- Confirm automatic listing and bulk listing are blocked/skipped when disabled.
- Confirm bulk publishing strips the game filter for category-only targets and previews each target's own catalogue before applying.
- Check Activity Logs for success/failure outcomes.

## 5) Scope boundary

No new bot creation, new customer bot integration, or PanelPay integration is included in this update. Those are separate future projects and must not be enabled by assumptions in the current Central Manager.

## 6) Live verification limitation

Railway/Vercel deployment, database credentials, live Telegram behaviour, and external supplier/payment transactions must be verified in your own accounts. Local source checks cannot prove those remote services are healthy.
