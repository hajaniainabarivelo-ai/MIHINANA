/**
 * Serveur MIHINANA (Bun).
 * - En developpement : ne sert que l'API sur PORT (8787 par defaut), Vite sert le front.
 * - En production (`bun server/index.ts --serve-dist`) : sert l'API et le build Vite sur un seul port.
 */
import { handleApi } from "./api";
import { seedIfEmpty } from "./seed";

seedIfEmpty();

const serveDist = process.argv.includes("--serve-dist");
const port = Number(process.env.PORT ?? (serveDist ? 3000 : 8787));
const distDir = `${import.meta.dir}/../dist`;

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

async function serveStatic(pathname: string): Promise<Response> {
  const file = Bun.file(`${distDir}${pathname === "/" ? "/index.html" : pathname}`);
  if (await file.exists()) {
    const ext = pathname.slice(pathname.lastIndexOf("."));
    const headers: Record<string, string> = {};
    if (CONTENT_TYPES[ext]) headers["Content-Type"] = CONTENT_TYPES[ext];
    if (pathname.startsWith("/assets/")) headers["Cache-Control"] = "public, max-age=31536000, immutable";
    return new Response(file, { headers });
  }
  const index = Bun.file(`${distDir}/index.html`);
  if (await index.exists()) {
    return new Response(index, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  return new Response("Build introuvable. Lancez `bun run build` puis `bun run start`.", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

const server = Bun.serve({
  port,
  hostname: process.env.HOST ?? "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) return handleApi(req, url);
    if (serveDist) return serveStatic(url.pathname);
    return new Response("API MIHINANA. En developpement, ouvrez Vite sur http://127.0.0.1:5173", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
  error(error) {
    console.error("[server]", error);
    return new Response(JSON.stringify({ error: "Erreur interne." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  },
});

console.log(`MIHINANA API (${serveDist ? "production" : "developpement"}) : http://127.0.0.1:${server.port}`);
