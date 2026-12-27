import { existsSync, readFileSync } from "node:fs";
import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import satori, { type Font } from "satori";
import { env } from "./env.ts";

export interface OgPostInput {
  id: string;
  slug: string | null;
  title: string | null;
  content: string;
  authorName: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const MEMORY_CACHE_MAX = 50;
const DISK_CACHE_DIR =
  env.databasePath === ":memory:"
    ? null
    : join(dirname(resolve(env.databasePath)), "og-cache");

const memoryCache = new Map<string, Uint8Array<ArrayBuffer>>();
const inFlight = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();
let cachedFonts: Font[] | null = null;

function getFonts(): Font[] {
  if (cachedFonts) return cachedFonts;
  const fontsDir = join(import.meta.dir, "assets", "fonts");
  cachedFonts = [
    {
      name: "Newsreader",
      data: readFileSync(join(fontsDir, "newsreader-medium.woff")),
      weight: 500,
      style: "normal",
    },
    {
      name: "IBM Plex Sans",
      data: readFileSync(join(fontsDir, "ibm-plex-sans-regular.woff")),
      weight: 400,
      style: "normal",
    },
    {
      name: "JetBrains Mono",
      data: readFileSync(join(fontsDir, "jetbrains-mono-medium.woff")),
      weight: 500,
      style: "normal",
    },
  ];
  return cachedFonts;
}

function getSiteHost(): string {
  try {
    return new URL(env.betterAuthUrl).host;
  } catch {
    return "md-to-web";
  }
}

export function extractExcerpt(content: string, maxLen = 140): string {
  const cleaned = content
    .replace(/^---[\s\S]*?---\s*/m, "")
    .replace(/^\s*#{1,6}\s+[^\n]*\n+/, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  const trimmed = (
    lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced
  )
    .trim()
    .replace(/[,;:.-]+$/, "");
  return `${trimmed}…`;
}

function truncateText(text: string, maxLen: number): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

async function ensureCacheDir(): Promise<string | null> {
  if (!DISK_CACHE_DIR) return null;
  if (!existsSync(DISK_CACHE_DIR)) {
    await mkdir(DISK_CACHE_DIR, { recursive: true });
  }
  return DISK_CACHE_DIR;
}

async function getCachedPng(
  key: string,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const mem = memoryCache.get(key);
  if (mem) return mem;

  if (!DISK_CACHE_DIR) return null;
  const filePath = join(DISK_CACHE_DIR, `${key}.png`);
  if (!existsSync(filePath)) return null;
  try {
    return new Uint8Array(await readFile(filePath));
  } catch {
    return null;
  }
}

async function setCachedPng(
  key: string,
  png: Uint8Array<ArrayBuffer>,
): Promise<void> {
  if (DISK_CACHE_DIR) {
    try {
      const dir = await ensureCacheDir();
      if (dir) {
        await writeFile(join(dir, `${key}.png`), png);
        return;
      }
    } catch (err) {
      console.error("Failed to write OG cache:", err);
    }
  }
  if (memoryCache.size >= MEMORY_CACHE_MAX) {
    const oldest = memoryCache.keys().next().value;
    if (oldest) memoryCache.delete(oldest);
  }
  memoryCache.set(key, png);
}

export function invalidateOgCache(postId: string): void {
  const prefix = `${postId}-`;
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
  if (!DISK_CACHE_DIR || !existsSync(DISK_CACHE_DIR)) return;
  readdir(DISK_CACHE_DIR)
    .then((entries) =>
      Promise.all(
        entries
          .filter((entry) => entry.startsWith(prefix) && entry.endsWith(".png"))
          .map((entry) => unlink(join(DISK_CACHE_DIR, entry)).catch(() => {})),
      ),
    )
    .catch((err) => {
      console.error("Failed to invalidate OG cache:", err);
    });
}

function buildCardElement(options: {
  title: string;
  excerpt: string;
  authorLabel: string;
  dateLabel: string;
  pathLabel: string;
  host: string;
}) {
  const { title, excerpt, authorLabel, dateLabel, pathLabel, host } = options;
  const titleSize = title.length > 68 ? 44 : title.length > 42 ? 54 : 64;

  const outerPad = 36;
  const innerWidth = OG_WIDTH - outerPad * 2;
  const innerHeight = OG_HEIGHT - outerPad * 2;

  return {
    type: "div",
    props: {
      style: {
        width: `${OG_WIDTH}px`,
        height: `${OG_HEIGHT}px`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#0e0e0d",
        fontFamily: "IBM Plex Sans",
      },
      children: {
        type: "div",
        props: {
          style: {
            width: `${innerWidth}px`,
            height: `${innerHeight}px`,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#151513",
            border: "1px solid rgba(244, 240, 234, 0.14)",
            borderRadius: "16px",
            overflow: "hidden",
          },
          children: [
            // Thin terracotta top rule
            {
              type: "div",
              props: {
                style: {
                  width: "100%",
                  height: "4px",
                  backgroundColor: "#f08067",
                },
              },
            },
            // Main inner content
            {
              type: "div",
              props: {
                style: {
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  padding: "44px 56px 48px 56px",
                },
                children: [
                  // Header bar: md badge + host
                  {
                    type: "div",
                    props: {
                      style: {
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      },
                      children: [
                        {
                          type: "div",
                          props: {
                            style: {
                              display: "flex",
                              alignItems: "center",
                              gap: "14px",
                            },
                            children: [
                              {
                                type: "div",
                                props: {
                                  style: {
                                    width: "40px",
                                    height: "40px",
                                    borderRadius: "8px",
                                    backgroundColor: "#f08067",
                                    color: "#1b0b07",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontFamily: "JetBrains Mono",
                                    fontSize: "20px",
                                    fontWeight: 500,
                                  },
                                  children: "md",
                                },
                              },
                              {
                                type: "span",
                                props: {
                                  style: {
                                    fontSize: "22px",
                                    color: "#d8d2c9",
                                    fontFamily: "IBM Plex Sans",
                                    letterSpacing: "-0.01em",
                                  },
                                  children: "md to web",
                                },
                              },
                            ],
                          },
                        },
                        {
                          type: "span",
                          props: {
                            style: {
                              fontFamily: "JetBrains Mono",
                              fontSize: "18px",
                              color: "#a8a29a",
                            },
                            children: host,
                          },
                        },
                      ],
                    },
                  },
                  // Title + excerpt
                  {
                    type: "div",
                    props: {
                      style: {
                        display: "flex",
                        flexDirection: "column",
                        gap: "20px",
                        marginTop: "12px",
                        marginBottom: "12px",
                      },
                      children: [
                        {
                          type: "div",
                          props: {
                            style: {
                              fontFamily: "Newsreader",
                              fontSize: `${titleSize}px`,
                              fontWeight: 500,
                              color: "#f4f0ea",
                              lineHeight: 1.12,
                              letterSpacing: "-0.02em",
                            },
                            children: title,
                          },
                        },
                        excerpt
                          ? {
                              type: "div",
                              props: {
                                style: {
                                  fontFamily: "IBM Plex Sans",
                                  fontSize: "24px",
                                  color: "#a8a29a",
                                  lineHeight: 1.45,
                                },
                                children: excerpt,
                              },
                            }
                          : null,
                      ].filter(Boolean),
                    },
                  },
                  // Footer metadata
                  {
                    type: "div",
                    props: {
                      style: {
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingTop: "24px",
                        borderTop: "1px solid rgba(244, 240, 234, 0.10)",
                        fontFamily: "JetBrains Mono",
                        fontSize: "18px",
                        color: "#a8a29a",
                      },
                      children: [
                        {
                          type: "div",
                          props: {
                            style: {
                              display: "flex",
                              alignItems: "center",
                              gap: "12px",
                            },
                            children: [
                              authorLabel
                                ? {
                                    type: "span",
                                    props: {
                                      style: { color: "#d8d2c9" },
                                      children: authorLabel,
                                    },
                                  }
                                : null,
                              authorLabel && dateLabel
                                ? {
                                    type: "span",
                                    props: {
                                      style: { color: "#f08067" },
                                      children: "·",
                                    },
                                  }
                                : null,
                              dateLabel
                                ? {
                                    type: "span",
                                    props: { children: dateLabel },
                                  }
                                : null,
                            ].filter(Boolean),
                          },
                        },
                        {
                          type: "span",
                          props: {
                            style: { color: "#a8a29a" },
                            children: pathLabel,
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    },
  };
}

async function renderCardToPng(
  element: ReturnType<typeof buildCardElement>,
): Promise<Uint8Array<ArrayBuffer>> {
  const svg = await satori(element as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: getFonts(),
  });
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: OG_WIDTH },
  });
  const pngData = resvg.render();
  return new Uint8Array(pngData.asPng());
}

export async function renderPostOgImage(
  post: OgPostInput,
): Promise<{ png: Uint8Array<ArrayBuffer>; etag: string }> {
  const updatedMs = post.updatedAt.getTime();
  const safeId = post.id.replace(/[^a-zA-Z0-9_-]/g, "");
  const cacheKey = `${safeId}-${updatedMs}`;
  const etag = `"og-${cacheKey}"`;

  const cached = await getCachedPng(cacheKey);
  if (cached) {
    return { png: cached, etag };
  }

  let pending = inFlight.get(cacheKey);
  if (!pending) {
    const rawTitle =
      post.title?.trim() || extractExcerpt(post.content, 60) || "Untitled note";
    const title = truncateText(rawTitle, 95);
    const excerpt = post.title?.trim() ? extractExcerpt(post.content, 130) : "";
    const dateLabel = post.createdAt.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    const host = getSiteHost();
    const pathLabel = `/post/${truncateText(post.slug ?? post.id, 32)}`;

    pending = renderCardToPng(
      buildCardElement({
        title,
        excerpt,
        authorLabel: post.authorName ? truncateText(post.authorName, 32) : "",
        dateLabel,
        pathLabel,
        host,
      }),
    )
      .then(async (rendered) => {
        invalidateOgCache(safeId);
        await setCachedPng(cacheKey, rendered);
        return rendered;
      })
      .finally(() => {
        inFlight.delete(cacheKey);
      });
    inFlight.set(cacheKey, pending);
  }

  const png = await pending;
  return { png, etag };
}

export async function renderSiteOgImage(): Promise<{
  png: Uint8Array<ArrayBuffer>;
  etag: string;
}> {
  const cacheKey = "site-default-v1";
  const etag = `"og-${cacheKey}"`;
  const cached = await getCachedPng(cacheKey);
  if (cached) {
    return { png: cached, etag };
  }

  let pending = inFlight.get(cacheKey);
  if (!pending) {
    const host = getSiteHost();
    pending = renderCardToPng(
      buildCardElement({
        title: "Instant Markdown Publishing",
        excerpt:
          "Publish Markdown files to clean, shareable web pages from your browser or CLI.",
        authorLabel: "md to web",
        dateLabel: "Self-hosted",
        pathLabel: "/",
        host,
      }),
    )
      .then(async (rendered) => {
        await setCachedPng(cacheKey, rendered);
        return rendered;
      })
      .finally(() => {
        inFlight.delete(cacheKey);
      });
    inFlight.set(cacheKey, pending);
  }

  const png = await pending;
  return { png, etag };
}
