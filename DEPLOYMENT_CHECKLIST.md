# Deployment checklist

## 1) Deploy the Panel Army bot update

- Replace the bot files with this package and deploy using the existing Railway service.
- Keep the existing `DATABASE_URL`; the bot applies additive migrations at startup.
- Keep existing tokens and settings. Confirm `ADMINSHOPS_API_TOKEN` is present.
- Choose any non-empty shared key (no character-length limit is enforced); a longer, random key is safer.
- Set that value as `CENTRAL_MANAGER_API_KEY` in the Panel Army Railway service.
- Do not add the Telegram bot token to the Central Manager website.

## 2) Deploy Central Manager backend

- Create a separate Railway service with root directory `central-manager/backend`.
- Attach a separate PostgreSQL database for the Central Manager (do not reuse or replace the Panel Army bot database).
- Set variables from `backend/.env.example`.
- Generate `BOT_SECRET_ENCRYPTION_KEY` with `openssl rand -hex 32`.
- Generate `CENTRAL_JWT_SECRET` with a password generator or `openssl rand -hex 48`.
- Set a unique `CENTRAL_ADMIN_USERNAME` and strong `CENTRAL_ADMIN_PASSWORD`.
- Set `CORS_ORIGINS` to the exact Vercel frontend origin after deployment.
- Deploy; confirm `https://YOUR-CM-API/health` returns `ok: true`.

## 3) Deploy Central Manager frontend

- Create a Vercel project with root directory `central-manager/frontend`.
- Set `VITE_API_BASE_URL` to the Railway Central Manager API HTTPS base URL.
- Build command: `npm run build`.
- Output directory: `dist`.
- Deploy and add the resulting exact Vercel origin to the backend's `CORS_ORIGINS`, then redeploy the backend.

## 4) Connect Panel Army

- Open the Central Manager website and sign in with the configured admin username/password.
- Choose **Connect New Bot**.
- Bot Name: `Panel Army`.
- API URL: the public Railway HTTPS domain only (for example `https://your-bot.up.railway.app`; do not append `:8080` or `/health`).
- Secret API Key: paste the same `CENTRAL_MANAGER_API_KEY` value configured on the bot server.
- Verify & Connect.

## 5) Add other bots

Each other bot needs the authenticated `/central-manager/*` receiver contract and a database-specific adapter. The reusable aiohttp route wrapper and contract are in `agent/aiohttp_agent.py` and `EXTERNAL_BOT_INTEGRATION.md`. Do not connect an unadapted bot; the manager cannot write to an unknown database schema.

## 6) First safe listing test

- Select Panel Army and fetch the catalog with Guild Glory included.
- Select one non-critical product and preview it.
- Confirm the preview category and all role prices.
- Publish and verify that it appears under the selected game/category.
- Confirm that a manual product, its manual plans/PIDs, key stock and orders remain unchanged.
- Test a Guild Glory plan with a test Guild ID only after confirming the provider's test/sandbox policy.
