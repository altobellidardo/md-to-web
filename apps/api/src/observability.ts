import { env } from "./env.ts";

const startedAtMs = Date.now();
let requestsTotal = 0;
let durationMsSum = 0;
let durationMsCount = 0;
const statusClassCounts: Record<"2xx" | "3xx" | "4xx" | "5xx", number> = {
  "2xx": 0,
  "3xx": 0,
  "4xx": 0,
  "5xx": 0,
};

export function normalizeRoutePath(pathname: string): string {
  if (pathname.startsWith("/api/posts/") && pathname.length > 11) {
    return "/api/posts/:id";
  }
  if (
    pathname.startsWith("/api/og/") &&
    pathname !== "/api/og/default.png" &&
    pathname.length > 8
  ) {
    return "/api/og/:id";
  }
  return pathname;
}

export function recordRequest(status: number, durationMs: number): void {
  requestsTotal += 1;
  durationMsSum += durationMs;
  durationMsCount += 1;

  if (status >= 200 && status < 300) {
    statusClassCounts["2xx"] += 1;
  } else if (status >= 300 && status < 400) {
    statusClassCounts["3xx"] += 1;
  } else if (status >= 400 && status < 500) {
    statusClassCounts["4xx"] += 1;
  } else if (status >= 500) {
    statusClassCounts["5xx"] += 1;
  }
}

export function logRequest(entry: {
  requestId: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
}): void {
  if (env.databasePath === ":memory:") return;
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      level:
        entry.status >= 500 ? "error" : entry.status >= 400 ? "warn" : "info",
      request_id: entry.requestId,
      method: entry.method,
      path: entry.path,
      status: entry.status,
      duration_ms: Number(entry.durationMs.toFixed(2)),
    }),
  );
}

export function renderPrometheusMetrics(postCount: number): string {
  const uptimeSeconds = ((Date.now() - startedAtMs) / 1000).toFixed(2);
  const rssBytes = process.memoryUsage().rss;

  return [
    "# HELP http_requests_total Total HTTP requests handled by the API.",
    "# TYPE http_requests_total counter",
    `http_requests_total ${requestsTotal}`,
    "# HELP http_requests_by_status_total Total HTTP requests grouped by status class.",
    "# TYPE http_requests_by_status_total counter",
    `http_requests_by_status_total{status_class="2xx"} ${statusClassCounts["2xx"]}`,
    `http_requests_by_status_total{status_class="3xx"} ${statusClassCounts["3xx"]}`,
    `http_requests_by_status_total{status_class="4xx"} ${statusClassCounts["4xx"]}`,
    `http_requests_by_status_total{status_class="5xx"} ${statusClassCounts["5xx"]}`,
    "# HELP http_request_duration_ms_sum Sum of HTTP request durations in milliseconds.",
    "# TYPE http_request_duration_ms_sum counter",
    `http_request_duration_ms_sum ${durationMsSum.toFixed(2)}`,
    "# HELP http_request_duration_ms_count Number of timed HTTP requests.",
    "# TYPE http_request_duration_ms_count counter",
    `http_request_duration_ms_count ${durationMsCount}`,
    "# HELP md_to_web_posts_total Current number of published posts.",
    "# TYPE md_to_web_posts_total gauge",
    `md_to_web_posts_total ${postCount}`,
    "# HELP process_uptime_seconds API process uptime in seconds.",
    "# TYPE process_uptime_seconds gauge",
    `process_uptime_seconds ${uptimeSeconds}`,
    "# HELP process_memory_rss_bytes Resident set size in bytes.",
    "# TYPE process_memory_rss_bytes gauge",
    `process_memory_rss_bytes ${rssBytes}`,
    "",
  ].join("\n");
}
