// Supabase RPC helper. Every RPC is gated by APP_SECRET (checked in Postgres).
export async function rpc(fn, args = {}) {
  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: process.env.SUPABASE_KEY, "content-type": "application/json" },
    body: JSON.stringify({ p_secret: process.env.APP_SECRET, ...args }),
  });
  if (!res.ok) throw new Error(`rpc ${fn} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
