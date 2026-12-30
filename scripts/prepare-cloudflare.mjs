import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, ".cloudflare-assets");

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const publicDir = path.join(rootDir, "public");
if (existsSync(publicDir)) {
  cpSync(publicDir, outDir, { recursive: true });
}

const nextStaticDir = path.join(rootDir, ".next", "static");
if (!existsSync(nextStaticDir)) {
  throw new Error("Missing .next/static. Run `npm run build` first.");
}
const targetStaticDir = path.join(outDir, "_next", "static");
mkdirSync(path.join(outDir, "_next"), { recursive: true });
cpSync(nextStaticDir, targetStaticDir, { recursive: true });

const indexHtml = path.join(rootDir, ".next", "server", "app", "index.html");
if (!existsSync(indexHtml)) {
  throw new Error("Missing .next/server/app/index.html. Run `npm run build` first.");
}
cpSync(indexHtml, path.join(outDir, "index.html"));

const notFoundHtml = path.join(rootDir, ".next", "server", "app", "_not-found.html");
if (existsSync(notFoundHtml)) {
  cpSync(notFoundHtml, path.join(outDir, "404.html"));
}

writeFileSync(
  path.join(outDir, "_routes.json"),
  JSON.stringify(
    {
      version: 1,
      include: ["/api/*"],
      exclude: [],
    },
    null,
    2
  ) + "\n",
  "utf8"
);

console.log(`Prepared Cloudflare assets + _routes.json in ${outDir}`);
