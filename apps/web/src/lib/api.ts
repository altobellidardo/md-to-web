import { treaty } from "@elysiajs/eden";
import type { App } from "@md-to-web/api";

export function getPublicApiUrl(): string {
  const configured = import.meta.env.PUBLIC_API_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "http://localhost:3001";
}

export function getServerApiUrl(): string {
  return (
    process.env.API_URL?.trim() ||
    import.meta.env.PUBLIC_API_URL ||
    "http://localhost:3001"
  ).replace(/\/+$/, "");
}

export const api = treaty<App>(getPublicApiUrl(), {
  fetch: {
    credentials: "include",
  },
});
