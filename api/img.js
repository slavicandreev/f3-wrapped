// Same-origin image proxy so the share card canvas can draw backblast photos.
const ALLOWED = [/^https:\/\/storage\.googleapis\.com\/f3-public-images\/event_instance_images\/[\w.-]+$/, /^https:\/\/slackblast-images\.s3\.amazonaws\.com\/[\w.-]+$/];
export default async function handler(req, res) {
  const u = String(req.query.u || "");
  if (!ALLOWED.some(re => re.test(u))) { res.writeHead(400); return res.end(); }
  const r = await fetch(u);
  const type = r.headers.get("content-type") || "";
  if (!r.ok || !type.startsWith("image/")) { res.writeHead(502); return res.end(); }
  res.writeHead(200, { "content-type": type, "cache-control": "public, max-age=86400, s-maxage=604800" });
  res.end(Buffer.from(await r.arrayBuffer()));
}
