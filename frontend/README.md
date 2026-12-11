# Panel Army Central Manager — independent source

## Run locally
Use Node.js 22.12+ and Bun.

```sh
bun install
bun run dev
```

## Production deployment
Deploy on a Node-capable server, not static-only hosting.

```sh
bun install
bun run build
bun run start
```

Set PORT on your hosting service if needed. The server must be able to reach the existing Railway backend. Optional server environment variable: `CENTRAL_UPSTREAM_API_URL=https://masteradmn-production.up.railway.app`. This is the existing connection name, not VITE_PANELPAY_API_URL. Existing /api routes proxy to Railway unchanged, including bearer authorization and request bodies. Sign in using your existing Railway admin credentials. No backend credentials are bundled.

## Preserved
All active application routes, dashboard code, CSS, auth caching, tests, and Railway proxy are preserved. Standard Vite/TanStack/Nitro plugins replace the Lovable build wrapper. Unused Cloud fallback, Cloud integration files, Cloud schema and Lovable telemetry are omitted. No live backend logic or data was altered.

## Assets
The existing favicon is a local binary in public/. Dashboard icons come from the installed lucide-react package and inline SVG. No CDN asset pointers or Lovable services are required. Existing Google Fonts links remain; those are external fonts, not Lovable assets. All included source and media can be committed to your own Git repository.

## Verification
Build and automated checks are recorded in VERIFICATION.md. Real admin login, private bot data and deployment on your hosting account require your credentials and were not exercised. Live bot records remain on Railway; this ZIP is not a database backup. Lovable project/data have not been deleted.
