import { createFileRoute } from "@tanstack/react-router";
import { proxyToUpstream } from "@/lib/upstream.server";

const handler = ({ request, params }: { request: Request; params: { _splat?: string } }) =>
  proxyToUpstream(request, params._splat ?? "");

export const Route = createFileRoute("/api/$")({
  server: { handlers: { GET: handler, POST: handler, PATCH: handler, PUT: handler, DELETE: handler } },
});
