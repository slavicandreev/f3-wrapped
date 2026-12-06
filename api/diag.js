// TEMPORARY: checks how wrapped.f3legacydfw.com looks from outside (DNS + fetch as Facebook). Remove after debugging.
import { promises as dns } from "node:dns";
const HOST = "wrapped.f3legacydfw.com";
const UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";
const tryIt = async f => { try { return await f(); } catch (e) { return `ERR ${e.code || e.message}`; } };
export default async function handler(req, res) {
  const out = {};
  for (const [k, f] of Object.entries({
    cname: () => dns.resolveCname(HOST), a: () => dns.resolve4(HOST), aaaa: () => dns.resolve6(HOST),
    txt: () => dns.resolveTxt(HOST), apexNs: () => dns.resolveNs("f3legacydfw.com"), apexA: () => dns.resolve4("f3legacydfw.com"),
    apexAAAA: () => dns.resolve6("f3legacydfw.com"), caa: () => dns.resolveCaa("f3legacydfw.com"),
  })) out[k] = await tryIt(f);
  for (const path of ["/robots.txt", "/s/IMQISgP8ZVkxqRhkj7aNCg/c/dare", "/s/IMQISgP8ZVkxqRhkj7aNCg/og.png"]) {
    out[path] = await tryIt(async () => {
      const r = await fetch(`https://${HOST}${path}`, { headers: { "user-agent": UA }, redirect: "manual", signal: AbortSignal.timeout(8000) });
      const body = r.headers.get("content-type")?.startsWith("image/") ? `[${(await r.arrayBuffer()).byteLength} bytes]` : (await r.text()).slice(0, 300);
      return { status: r.status, server: r.headers.get("server"), vercelId: r.headers.get("x-vercel-id"), location: r.headers.get("location"), type: r.headers.get("content-type"), body };
    });
  }
  res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(out, null, 2));
}
