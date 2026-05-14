import { edenFetch } from "@elysiajs/eden";
import type { App } from "@/app/api/[[...slug]]/route";

const getBaseUrl = () => {
  if (typeof window !== "undefined") return window.location.origin;
  return `http://localhost:${process.env.PORT ?? 3000}`;
};

export const fetchApi = edenFetch<App>(getBaseUrl());
