import { esc } from "./http.js";
import { VERSION } from "./version.js";
import SHARED from "./shared-photos.js";
const ASSETS = "https://wohcuqwsqghfascxllax.supabase.co/storage/v1/object/public/assets";
export const LOGO = `${ASSETS}/static/logo.webp`;

// Shared 2nd F / 3rd F photos, the same for every PAX: [{src, alt, caption}]
export const SHARED_PHOTOS = SHARED;

const ICON_EXIT = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h11"/></svg>';
const ICON_SHARE = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 15V3m-4 4 4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';

// Vercel Web Analytics. Share tokens, PAX ids and sign-in tokens are blanked out of the URL before it is sent.
const ANALYTICS = `<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};
window.va("beforeSend",function(e){var u=new URL(e.url);u.pathname=u.pathname.replace(/^\\/s\\/[^/]+/,"/s/[token]").replace(/^\\/w\\/[^/]+/,"/w/[id]").replace(/^\\/me\\/[^/]+/,"/me/[token]");u.search="";u.hash="";return Object.assign({},e,{url:u.toString()})});</script><script defer src="/_vercel/insights/script.js"></script>`;

export function head({ title, description = "", og = {} }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#141310">
<meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(og.title || title)}"><meta property="og:description" content="${esc(og.description || description)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="F3 Wrapped">${og.url ? `<meta property="og:url" content="${esc(og.url)}">` : ""}
${og.image ? `<meta property="og:image" content="${esc(og.image)}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(og.title || title)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(og.image)}">` : `<meta property="og:image" content="${LOGO}"><meta name="twitter:card" content="summary">`}
<link rel="icon" href="${LOGO}"><link rel="preload" as="font" type="font/woff2" crossorigin href="${ASSETS}/static/barlow-condensed-900-normal.woff2">
<link rel="stylesheet" href="${ASSETS}/build/wrapped.${VERSION}.css">${ANALYTICS}</head>`;
}

export function wrappedPage({ data, mode, userId, shareToken, og }) {
  const payload = { data, mode, userId, shareToken, logo: LOGO, sharedPhotos: SHARED_PHOTOS };
  const safe = JSON.stringify(payload).replace(/</g, "\\u003c");
  const title = `${data.year} F3 Wrapped · ${data.name}`;
  return `${head({ title, description: `${data.name}'s ${data.year} F3 year in review.`, og })}<body>
<div class="shell">
  <header class="masthead">
    <div class="identity"><img id="brand-logo" alt=""><div><b>F3 Legacy</b><span>${data.year} Wrapped</span></div></div>
    <div class="mast-right">${mode === "shared" ? `<span class="shared-badge">Shared by ${esc(data.name)}</span><a class="control" href="/">Get yours</a>` : `<a class="control signout" href="/logout" aria-label="Sign out" title="Sign out">${ICON_EXIT}<span>Sign out</span></a>`}<span class="edition" id="edition"></span><button class="control icon-only" id="sound" type="button" aria-pressed="true" aria-label="Mute music" title="Mute music"></button><button class="control icon-only" id="share-open" type="button" aria-label="Share" title="Share">${ICON_SHARE}</button><button class="control" id="chapters" type="button">Chapters</button><button class="control icon-only" id="play" type="button" aria-label="Play story" title="Play story"></button></div>
  </header>
  <nav class="trackline" id="progress" aria-label="Story progress"></nav>
  <main class="viewport" id="viewport"><section class="scene" id="scene" aria-labelledby="scene-title"></section><canvas id="fx" aria-hidden="true"></canvas></main>
  <footer class="nav">
    <div class="nav-status"><b id="page-number"></b><span id="page-name"></span></div>
    <div class="nav-group"><button class="control" id="previous" type="button">Previous</button><button class="control next" id="next" type="button">Next</button></div>
    <button class="control next" id="watch-all" type="button">Watch the full Wrapped</button>
  </footer>
</div>
<dialog class="chapter-dialog" id="chapter-dialog" aria-labelledby="chapter-title">
  <form method="dialog" class="dialog-title"><h2 id="chapter-title">Chapters</h2><button class="control" type="submit">Close</button></form>
  <ol class="chapter-list" id="chapter-list"></ol>
</dialog>
<dialog class="chapter-dialog share-dialog" id="share-dialog" aria-labelledby="share-title">
  <form method="dialog" class="dialog-title"><h2 id="share-title">Share</h2><button class="control" type="submit">Close</button></form>
  <div class="share-options">
    <button class="share-option" type="button" data-share="card"><span id="share-card-name">This chapter</span><small id="share-card-url"></small></button>
    <button class="share-option" type="button" data-share="full"><span>Full Wrapped</span><small id="share-full-url"></small></button>
  </div>
  <p class="share-feedback" id="share-feedback" role="status"></p>
  ${mode === "owner" ? `<p class="share-note">Anyone with a share link can see this Wrapped without the Legacy password, until Feb 1, 2027 or until you stop sharing.</p><button class="control stop" id="share-stop" type="button" hidden>Stop sharing</button>` : `<button id="share-stop" hidden></button>`}
</dialog>
<div class="sr-only" id="announcement" role="status"></div>
<script type="application/json" id="wrapped-data">${safe}</script>
<script src="${ASSETS}/build/wrapped.${VERSION}.js" defer></script>
</body></html>`;
}

// Simple branded page used for login, search and errors.
export function plainPage({ title, body, script = "", description = "", og = {} }) {
  return `${head({ title, description, og })}<body><style>
.gate{min-height:100dvh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 80% 10%,#6f4c3455,transparent 60%),var(--bg)}
.gate-card{width:min(440px,100%)}.gate img{width:88px;margin-bottom:18px}
.gate h1{font:900 clamp(3rem,13vw,4.6rem)/.84 var(--display);text-transform:uppercase;margin:0 0 14px}.gate h1 em{color:var(--signal);font-style:normal}
.gate p{color:var(--muted);margin:0 0 18px}.gate label{display:block;font:700 .75rem/1 var(--mono);text-transform:uppercase;letter-spacing:.1em;color:var(--muted);margin-bottom:8px}
.gate input{width:100%;min-height:50px;padding:0 14px;background:#201c19;color:var(--fg);border:1px solid var(--line);font-size:1.05rem}
.gate .action{margin-top:12px;width:100%;background:var(--signal);color:#24170e}
.big-cta{display:block;width:100%;min-height:64px;margin-top:16px;font:900 1.35rem/1 var(--display);text-transform:uppercase;letter-spacing:.02em;text-align:center;text-decoration:none;padding:20px 16px;background:var(--signal);color:#24170e;border:0;cursor:pointer}
.big-cta:disabled{opacity:.6}.gate .sent{color:var(--fg);font-size:1.1rem;font-weight:650;border-left:3px solid var(--signal);padding:6px 0 6px 14px}.gate .err{color:#ff8b6c;font-weight:700;margin-top:12px;min-height:1.2em}
.results{list-style:none;padding:0;margin:12px 0 0;display:grid;gap:4px}.results a{display:block;padding:12px 14px;border:1px solid var(--line);color:var(--fg);text-decoration:none;font-weight:750}
.results a:hover{background:var(--fg);color:var(--bg)}.foot{margin-top:22px;font:600 .72rem/1.3 var(--mono);color:var(--muted);text-transform:uppercase}.foot a{color:var(--muted)}
</style><main class="gate"><div class="gate-card"><img src="${LOGO}" alt="F3 Legacy">${body}</div></main>${script}</body></html>`;
}
