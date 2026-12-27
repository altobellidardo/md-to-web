#!/usr/bin/env bun
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import * as p from "@clack/prompts";
import { treaty } from "@elysiajs/eden";
import type { App } from "@md-to-web/api";
import { Command } from "commander";
import pc from "picocolors";

const CONFIG_DIR = join(homedir(), ".config", "md-to-web");
const CONFIG_FILE = join(CONFIG_DIR, "config.json");
const DEFAULT_API_URL = "http://localhost:3001";
const DEFAULT_WEB_URL = "http://localhost:4321";

interface Config {
  apiUrl: string;
  webUrl: string;
  sessionToken?: string;
}

function normalizeUrl(url: string): string {
  const trimmed = url
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api$/, "");
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid URL: ${url}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `URL must use http:// or https:// (got ${parsed.protocol})`,
    );
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

function loadConfig(): Config {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
  if (!existsSync(CONFIG_FILE)) {
    const initial: Config = {
      apiUrl: DEFAULT_API_URL,
      webUrl: DEFAULT_WEB_URL,
    };
    saveConfig(initial);
    return initial;
  }
  try {
    const raw = JSON.parse(
      readFileSync(CONFIG_FILE, "utf-8"),
    ) as Partial<Config>;
    return {
      apiUrl: normalizeUrl(raw.apiUrl ?? DEFAULT_API_URL),
      webUrl: normalizeUrl(raw.webUrl ?? raw.apiUrl ?? DEFAULT_WEB_URL),
      sessionToken: raw.sessionToken,
    };
  } catch (err) {
    throw new Error(
      `Invalid config file (${CONFIG_FILE}): ${err instanceof Error ? err.message : String(err)}`,
      { cause: err },
    );
  }
}

function saveConfig(cfg: Config) {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
  writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}

function getEffectiveWebUrl(cfg: Config): string {
  const envUrl = process.env.MD_TO_WEB_URL?.trim();
  return envUrl ? normalizeUrl(envUrl) : cfg.webUrl;
}

function createClient(cfg: Config) {
  const apiKey = process.env.MD_TO_WEB_API_KEY?.trim();
  const baseUrl = process.env.MD_TO_WEB_URL?.trim()
    ? normalizeUrl(process.env.MD_TO_WEB_URL)
    : cfg.apiUrl;
  const headers: Record<string, string> = {};
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else if (cfg.sessionToken) {
    if (cfg.sessionToken.startsWith("mdw_")) {
      headers.Authorization = `Bearer ${cfg.sessionToken}`;
    } else {
      headers.Cookie = cfg.sessionToken.includes("=")
        ? cfg.sessionToken
        : `better-auth.session_token=${cfg.sessionToken}`;
    }
  }
  return treaty<App>(baseUrl, {
    headers: Object.keys(headers).length > 0 ? headers : undefined,
  });
}

function openBrowser(url: string) {
  let safeUrl: string;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      p.log.warn(`Open this URL manually: ${url}`);
      return;
    }
    safeUrl = parsed.toString();
  } catch {
    p.log.warn(`Open this URL manually: ${url}`);
    return;
  }

  // Avoid cmd.exe on Windows to prevent shell metacharacter injection.
  const cmd =
    process.platform === "win32"
      ? "rundll32.exe"
      : process.platform === "darwin"
        ? "open"
        : "xdg-open";
  const args =
    process.platform === "win32"
      ? ["url.dll,FileProtocolHandler", safeUrl]
      : [safeUrl];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    child.unref();
  } catch {
    p.log.warn(`Open this URL manually: ${safeUrl}`);
  }
}

function printJson(payload: unknown) {
  console.log(JSON.stringify(payload, null, 2));
}

function getErrorMessage(error: unknown): string {
  if (!error) return "Unknown error";
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && "value" in error) {
    const value = (error as { value?: unknown }).value;
    if (typeof value === "string") return value;
    if (typeof value === "object" && value && "error" in value) {
      return String((value as { error: unknown }).error);
    }
    if (typeof value === "object" && value && "message" in value) {
      return String((value as { message: unknown }).message);
    }
    return JSON.stringify(value);
  }
  return JSON.stringify(error);
}

const program = new Command();

program
  .name("md-to-web")
  .description("Publish Markdown files to the web from your terminal.")
  .version("0.2.0");

program
  .command("config")
  .description("View or update the CLI server URL configuration")
  .option("--url <url>", "Set both webUrl and apiUrl to the same origin")
  .option("--api-url <url>", "Set the API base URL")
  .option("--web-url <url>", "Set the web app base URL")
  .option("--json", "Output JSON")
  .action((opts) => {
    try {
      const cfg = loadConfig();
      if (opts.url) {
        const normalized = normalizeUrl(opts.url);
        cfg.apiUrl = normalized;
        cfg.webUrl = normalized;
      }
      if (opts.apiUrl) cfg.apiUrl = normalizeUrl(opts.apiUrl);
      if (opts.webUrl) cfg.webUrl = normalizeUrl(opts.webUrl);
      if (opts.url || opts.apiUrl || opts.webUrl) {
        saveConfig(cfg);
      }
      if (opts.json) {
        printJson({
          apiUrl: cfg.apiUrl,
          webUrl: cfg.webUrl,
          authenticated: Boolean(cfg.sessionToken),
        });
        return;
      }
      console.log(`apiUrl: ${cfg.apiUrl}`);
      console.log(`webUrl: ${cfg.webUrl}`);
      console.log(`auth:   ${cfg.sessionToken ? "signed in" : "signed out"}`);
    } catch (err) {
      const msg = getErrorMessage(err);
      if (opts.json) printJson({ error: msg });
      else p.log.error(msg);
      process.exit(1);
    }
  });

program
  .command("status")
  .description("Check API server health")
  .option("--json", "Output JSON")
  .action(async (opts) => {
    const cfg = loadConfig();
    const client = createClient(cfg);
    const { data, error } = await client.api.health.get();
    if (error) {
      if (opts.json) printJson({ ok: false, error: getErrorMessage(error) });
      else p.log.error(`Offline: ${getErrorMessage(error)}`);
      process.exit(1);
    }
    if (opts.json) {
      printJson(data);
      return;
    }
    const version =
      data && "version" in data ? String(data.version) : "unknown";
    p.log.success(`Operational (${cfg.apiUrl}) — v${version}`);
  });

program
  .command("deploy")
  .description("Publish a Markdown file")
  .argument("<file>", "Path to the Markdown file")
  .option("-t, --title <title>", "Optional title (max 100 chars)")
  .option("-s, --slug <slug>", "Optional custom URL slug (max 80 chars)")
  .option("--ttl <ttl>", "Optional expiration: 24h, 7d, or never")
  .option("--json", "Output JSON (non-interactive)")
  .action(async (file, opts) => {
    const cfg = loadConfig();
    if (!existsSync(file)) {
      if (opts.json) printJson({ error: `File not found: ${file}` });
      else p.log.error(`File not found: ${file}`);
      process.exit(1);
    }
    const ttl = opts.ttl as "24h" | "7d" | "never" | undefined;
    if (ttl !== undefined && !["24h", "7d", "never"].includes(ttl)) {
      const msg = "Invalid --ttl value. Use 24h, 7d, or never.";
      if (opts.json) printJson({ error: msg });
      else p.log.error(msg);
      process.exit(1);
    }

    let title: string | undefined = opts.title;
    if (!title && !opts.json && process.stdin.isTTY) {
      const answer = await p.text({
        message: "Optional title (enter to skip)",
        placeholder: "Untitled",
        validate: (v) =>
          v && v.length > 100 ? "Title too long (max 100 chars)" : undefined,
      });
      if (p.isCancel(answer)) process.exit(0);
      title = answer || undefined;
    }

    const content = readFileSync(file, "utf-8");
    const client = createClient(cfg);
    const { data, error } = await client.api.posts.post({
      content,
      title: title?.trim() || undefined,
      ...(opts.slug !== undefined ? { slug: String(opts.slug) } : {}),
      ...(ttl !== undefined ? { ttl } : {}),
    });

    if (error || !data || !("id" in data)) {
      const msg = getErrorMessage(error);
      if (opts.json) printJson({ error: msg });
      else p.log.error(`Deploy failed: ${msg}`);
      process.exit(1);
    }

    const url = `${getEffectiveWebUrl(cfg)}/post/${data.slug ?? data.id}`;
    if (opts.json) {
      printJson({ id: data.id, slug: data.slug, title: data.title, url });
      return;
    }
    p.note(
      `${pc.dim("URL:")} ${pc.cyan(url)}\n${pc.dim("ID:")}  ${data.id}`,
      "Published",
    );
  });

program
  .command("update")
  .description("Update an existing published post from a Markdown file")
  .argument("<id>", "Post ID or slug")
  .argument("<file>", "Path to the Markdown file")
  .option("-t, --title <title>", "Updated title")
  .option("-s, --slug <slug>", "Updated custom URL slug")
  .option("--json", "Output JSON")
  .action(async (id, file, opts) => {
    const cfg = loadConfig();
    if (!existsSync(file)) {
      if (opts.json) printJson({ error: `File not found: ${file}` });
      else p.log.error(`File not found: ${file}`);
      process.exit(1);
    }
    const content = readFileSync(file, "utf-8");
    const client = createClient(cfg);
    const { data, error } = await client.api.posts({ id }).patch({
      content,
      ...(opts.title !== undefined ? { title: opts.title } : {}),
      ...(opts.slug !== undefined ? { slug: String(opts.slug) } : {}),
    });
    if (error || !data || !("id" in data)) {
      const msg = getErrorMessage(error);
      if (opts.json) printJson({ error: msg });
      else p.log.error(`Update failed: ${msg}`);
      process.exit(1);
    }
    const url = `${getEffectiveWebUrl(cfg)}/post/${data.slug ?? data.id}`;
    if (opts.json) {
      printJson({ id: data.id, slug: data.slug, title: data.title, url });
      return;
    }
    p.log.success(`Updated: ${url}`);
  });

program
  .command("list")
  .description("List your published posts")
  .option("--json", "Output JSON")
  .action(async (opts) => {
    const cfg = loadConfig();
    const client = createClient(cfg);
    const { data, error } = await client.api.posts.get();
    if (error || !Array.isArray(data)) {
      const msg = getErrorMessage(error);
      if (opts.json) printJson({ error: msg });
      else p.log.error(`Failed to list posts: ${msg}`);
      process.exit(1);
    }
    const items = data.map((post) => ({
      id: post.id,
      slug: post.slug,
      title: post.title ?? "Untitled",
      url: `${getEffectiveWebUrl(cfg)}/post/${post.slug ?? post.id}`,
      createdAt: post.createdAt,
    }));
    if (opts.json) {
      printJson(items);
      return;
    }
    if (items.length === 0) {
      p.log.warn("You haven't published anything yet.");
      return;
    }
    console.table(items);
  });

program
  .command("delete")
  .description("Delete a published post")
  .argument("<id>", "Post ID or slug")
  .option("-y, --yes", "Skip confirmation prompt")
  .option("--json", "Output JSON")
  .action(async (id, opts) => {
    if (!opts.yes) {
      if (opts.json || !process.stdin.isTTY) {
        const msg = "Pass --yes to confirm deletion in non-interactive mode.";
        if (opts.json) printJson({ error: msg });
        else p.log.error(msg);
        process.exit(1);
      }
      const confirmed = await p.confirm({
        message: `Delete post ${id}?`,
      });
      if (p.isCancel(confirmed) || !confirmed) {
        p.outro("Cancelled.");
        process.exit(0);
      }
    }
    const cfg = loadConfig();
    const client = createClient(cfg);
    const { error } = await client.api.posts({ id }).delete();
    if (error) {
      const msg = getErrorMessage(error);
      if (opts.json) printJson({ error: msg });
      else p.log.error(`Failed to delete: ${msg}`);
      process.exit(1);
    }
    if (opts.json) {
      printJson({ success: true, id });
      return;
    }
    p.log.success(`Deleted ${id}`);
  });

program
  .command("login")
  .description("Authenticate the CLI via browser device flow")
  .action(async () => {
    const cfg = loadConfig();
    const client = createClient(cfg);
    const { data, error } = await client.api["cli-auth"].init.post();
    if (error || !data || !("code" in data)) {
      p.log.error(`Failed to start login: ${getErrorMessage(error)}`);
      process.exit(1);
    }

    const code = data.code;
    if (!code) {
      p.log.error("Failed to start login: missing device code");
      process.exit(1);
    }
    const authUrl = `${getEffectiveWebUrl(cfg)}/auth/cli?code=${encodeURIComponent(code)}`;
    p.note(
      `${pc.dim("Code:")} ${pc.bold(code)}\n${pc.dim("URL: ")} ${authUrl}`,
      "Authorize CLI",
    );
    openBrowser(authUrl);

    const spinner = p.spinner();
    spinner.start("Waiting for browser authorization...");
    const deadline = Date.now() + 5 * 60_000;

    while (Date.now() < deadline) {
      await Bun.sleep(2000);
      try {
        const poll = await client.api["cli-auth"].poll.get({ query: { code } });
        if (poll.error) {
          if ((poll.error as { status?: number }).status === 404) {
            spinner.stop("Authorization expired or failed");
            p.log.error(getErrorMessage(poll.error));
            process.exit(1);
          }
          continue;
        }
        if (
          poll.data &&
          "status" in poll.data &&
          poll.data.status === "authorized" &&
          "token" in poll.data &&
          typeof poll.data.token === "string"
        ) {
          cfg.sessionToken = poll.data.token;
          saveConfig(cfg);
          spinner.stop("Signed in!");
          return;
        }
      } catch {
        // Retry on transient network hiccups
      }
    }

    spinner.stop("Login timed out");
    process.exit(1);
  });

program
  .command("logout")
  .description("Clear saved CLI session token")
  .action(async () => {
    const cfg = loadConfig();
    if (cfg.sessionToken && !cfg.sessionToken.startsWith("mdw_")) {
      try {
        const cookieHeader = cfg.sessionToken.includes("=")
          ? cfg.sessionToken
          : `better-auth.session_token=${cfg.sessionToken}`;
        await fetch(`${cfg.apiUrl}/api/auth/sign-out`, {
          method: "POST",
          headers: { Cookie: cookieHeader },
        });
      } catch {
        // Best-effort remote revocation
      }
    }
    delete cfg.sessionToken;
    saveConfig(cfg);
    p.log.success("Signed out.");
  });

program.parse();
