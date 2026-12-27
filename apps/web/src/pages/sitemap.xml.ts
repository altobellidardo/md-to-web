import type { APIRoute } from "astro";

const STATIC_PATHS = ["/", "/cli", "/architecture"];

export const GET: APIRoute = ({ url }) => {
  const origin = url.origin;
  const entries = STATIC_PATHS.map(
    (path) => `  <url><loc>${origin}${path}</loc></url>`,
  ).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
