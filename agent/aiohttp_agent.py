"""Reusable authenticated aiohttp route wrapper for non-Panel-Army bot adapters.

Each external bot still supplies its own database-aware callbacks. This avoids
sharing Telegram tokens or database credentials with the Central Manager.
"""
from __future__ import annotations

import hmac
from aiohttp import web


def install_central_manager_routes(
    app: web.Application,
    *,
    api_key: str,
    capabilities: dict,
    catalog_fetcher,
    listing_previewer,
    listing_applier,
):
    if not api_key or len(api_key) < 32:
        raise ValueError("CENTRAL_MANAGER_API_KEY must be a random secret of at least 32 characters")

    async def authorized(request: web.Request) -> bool:
        header = request.headers.get("Authorization", "")
        supplied = header[7:].strip() if header.lower().startswith("bearer ") else ""
        return bool(supplied and hmac.compare_digest(api_key, supplied))

    async def guard(request):
        if not await authorized(request):
            return web.json_response({"ok": False, "error": "unauthorized"}, status=401)
        return None

    async def get_capabilities(request):
        denied = await guard(request)
        if denied: return denied
        return web.json_response({"ok": True, "data": capabilities})

    async def get_catalog(request):
        denied = await guard(request)
        if denied: return denied
        try:
            data = await catalog_fetcher(include_glory=request.query.get("include") == "glory")
            return web.json_response({"ok": True, "data": data})
        except Exception:
            return web.json_response({"ok": False, "error": "catalog_fetch_failed"}, status=502)

    async def preview(request):
        denied = await guard(request)
        if denied: return denied
        try:
            body = await request.json()
            data = await listing_previewer(body)
            return web.json_response({"ok": True, "data": data})
        except Exception:
            return web.json_response({"ok": False, "error": "preview_failed"}, status=400)

    async def apply(request):
        denied = await guard(request)
        if denied: return denied
        try:
            body = await request.json()
            data = await listing_applier(body)
            return web.json_response({"ok": True, "data": data})
        except Exception:
            return web.json_response({"ok": False, "error": "listing_apply_failed"}, status=400)

    app.router.add_get("/central-manager/capabilities", get_capabilities)
    app.router.add_get("/central-manager/catalog", get_catalog)
    app.router.add_post("/central-manager/listing/preview", preview)
    app.router.add_post("/central-manager/listing/apply", apply)
