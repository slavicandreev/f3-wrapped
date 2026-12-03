import { plainPage } from "../lib/page.js";
import { html, requireSession } from "../lib/http.js";

export default function handler(req, res) {
  if (!requireSession(req, res)) return;
  html(res, 200, plainPage({
    title: "Find your Wrapped · F3 Legacy 2026",
    body: `<h1>Find your<br><em>year.</em></h1><p>Type your F3 name to open your 2026 Wrapped.</p>
    <label for="q">F3 name</label><input id="q" type="search" autocomplete="off" placeholder="e.g. Eruzione" autofocus>
    <ul class="results" id="results" aria-live="polite"></ul><p class="err" id="err"></p>
    <p class="foot">Stats come from backblasts posted in F3 Nation · <a href="/logout">Log out</a></p>`,
    script: `<script>
const q=document.getElementById("q"),out=document.getElementById("results"),err=document.getElementById("err");let t,seq=0;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
q.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(async()=>{const v=q.value.trim(),me=++seq;err.textContent="";
if(v.length<2){out.innerHTML="";return}
const r=await fetch("/api/search?q="+encodeURIComponent(v));if(me!==seq)return;
if(!r.ok){err.textContent=r.status===429?"Slow down a little and try again.":"Search failed.";return}
const list=await r.json();out.innerHTML=list.length?list.map(p=>'<li><a href="/w/'+p.user_id+'">'+esc(p.f3_name)+'</a></li>').join(""):'<li style="color:var(--muted)">No PAX found with posts in 2026.</li>'},180)});
</script>`,
  }));
}
