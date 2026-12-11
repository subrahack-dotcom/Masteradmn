// Forwards dashboard /api/* calls to the original Railway backend (it has the live data
// and blocks browser CORS from this origin, so we proxy server-to-server).
const DEFAULT_UPSTREAM = "https://masteradmn-production.up.railway.app";

export async function proxyToUpstream(request: Request, splat: string): Promise<Response> {
  const base = (process.env["CENTRAL_UPSTREAM_API_URL"] || DEFAULT_UPSTREAM).replace(/\/+$/, "");
  const url = new URL(request.url);
  const target = `${base}/api/${splat.replace(/^\/+/, "")}${url.search}`;
  const headers = new Headers();
  for (const h of ["authorization", "content-type", "accept"]) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  const hasBody = !["GET", "HEAD"].includes(request.method.toUpperCase());
  try {
    const res = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : null,
      redirect: "manual",
      signal: AbortSignal.timeout(60000),
    });
    const out = new Headers({ "cache-control": "no-store" });
    out.set("content-type", res.headers.get("content-type") ?? "application/json");
    return new Response(await res.arrayBuffer(), { status: res.status, headers: out });
  } catch {
    return Response.json({ ok: false, error: "Could not reach the main backend server." }, { status: 502 });
  }
}
