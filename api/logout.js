export default function handler(req, res) {
  res.writeHead(303, { location: "/login", "set-cookie": "fw_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
  res.end();
}
