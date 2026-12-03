// Upload files to the public Supabase Storage bucket "assets".
// usage: node tools/upload.mjs <prefix> <file...>
import { readFileSync } from "node:fs";
import { basename } from "node:path";
const env = Object.fromEntries(readFileSync(new URL("../.secrets/supabase.env", import.meta.url), "utf8").trim().split("\n").map(l => l.split(/=(.*)/s).slice(0, 2)));
const types = { woff2: "font/woff2", webp: "image/webp", css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8", png: "image/png", jpg: "image/jpeg" };
const [prefix, ...files] = process.argv.slice(2);
for (const f of files) {
  const path = `${prefix}/${basename(f)}`;
  const res = await fetch(`${env.SUPABASE_URL}/storage/v1/object/assets/${path}`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_ANON_JWT, Authorization: `Bearer ${env.SUPABASE_ANON_JWT}`, "x-upsert": "true",
      "content-type": types[f.split(".").pop()] || "application/octet-stream", "cache-control": "max-age=31536000" },
    body: readFileSync(f),
  });
  console.log(res.status, `${env.SUPABASE_URL}/storage/v1/object/public/assets/${path}`, res.ok ? "" : await res.text());
}
