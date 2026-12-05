import { plainPage } from "../lib/page.js";
import { html, redirect, sessionUser, siteUrl } from "../lib/http.js";
import { CAPTCHA_SITE_KEY } from "../lib/captcha.js";

export default function handler(req, res) {
  const me = sessionUser(req);
  if (me) return redirect(res, `/w/${me}`);
  html(res, 200, plainPage({
    title: "Get your 2026 F3 Wrapped · F3 Legacy",
    description: "Every post, every Q, every 0530 alarm. See your 2026 in F3: posts, Qs, streaks and the AOs that made your year.",
    og: { image: `${siteUrl(req)}/og.png`, url: siteUrl(req), title: "Get your 2026 F3 Wrapped" },
    body: `<h1>Your 2026<br><em>in the gloom.</em></h1>
    <p>Every post, every Q, every 0530 alarm. Enter the email on your F3 Nation profile and we'll send your Wrapped.</p>
    <form id="get" novalidate>
      <label for="email">Email on your F3 profile</label>
      <input id="email" name="email" type="email" autocomplete="email" inputmode="email" required placeholder="you@example.com">
      ${CAPTCHA_SITE_KEY ? `<div class="cf-turnstile" data-sitekey="${CAPTCHA_SITE_KEY}" data-theme="dark" style="margin-top:14px"></div>` : ""}
      <button class="action big-cta" id="go" type="submit">Get Your 2026 F3 Wrapped</button>
      <p class="err" id="msg" role="status"></p>
    </form>
    <p class="foot">F3 Legacy · Stats from backblasts posted in F3 Nation</p>`,
    script: `${CAPTCHA_SITE_KEY ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : ""}<script>
const f=document.getElementById("get"),msg=document.getElementById("msg"),btn=document.getElementById("go");
f.addEventListener("submit",async e=>{e.preventDefault();msg.className="err";msg.textContent="";
const email=f.email.value.trim();if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)){msg.textContent="Enter the email on your F3 profile.";return}
const cap=f.querySelector("[name=cf-turnstile-response]");btn.disabled=true;btn.textContent="Sending…";
try{const r=await fetch("/api/request",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email,captcha:cap&&cap.value})});
const d=await r.json().catch(()=>({}));
if(r.ok){f.innerHTML='<p class="sent">'+d.message.replace(/[<&]/g,"")+'</p>'}else{msg.textContent=d.error||"Something went wrong. Try again.";if(window.turnstile)turnstile.reset()}}
catch{msg.textContent="Network error. Try again."}
btn.disabled=false;btn.textContent="Get Your 2026 F3 Wrapped"});
</script>`,
  }));
}
