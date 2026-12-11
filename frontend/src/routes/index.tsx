import { createFileRoute } from "@tanstack/react-router";
import CentralManager from "@/components/CentralManager";
import cmCss from "@/components/central-manager.css?url";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Panel Army Central Manager" },
      { name: "description", content: "Secure control room for connected Panel Army Telegram bots." },
      { property: "og:title", content: "Panel Army Central Manager" },
      { property: "og:description", content: "Secure control room for connected Panel Army Telegram bots." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" },
      { rel: "stylesheet", href: cmCss },
    ],
  }),
  component: CentralManager,
});
