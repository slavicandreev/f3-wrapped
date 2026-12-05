# Build wrapped.css / wrapped.js from the Gloom Tapes design export, with F3 Wrapped changes.
import re, sys, hashlib, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = open(sys.argv[1]).read()
ASSET = "https://wohcuqwsqghfascxllax.supabase.co/storage/v1/object/public/assets/static/"

# ---------- CSS ----------
css = re.search(r"<style>(.*?)</style>", src, re.S).group(1)
css = re.sub(r"/\* Embedded font licenses.*?\*/", "", css, flags=re.S)
def face(m):
    f = m.group(0)
    fam = re.search(r"font-family:\s*'([^']+)'", f).group(1); w = re.search(r"font-weight:\s*([\d ]+);", f).group(1).strip()
    st = re.search(r"font-style:\s*(\w+)", f).group(1)
    name = f"{fam.replace(' ', '-').lower()}-{w.replace(' ', '-')}-{st}.woff2"
    return re.sub(r"src:\s*url\(data:font/woff2;base64,[^)]+\)[^;]*;", f"src: url({ASSET}{name}) format('woff2');", f)
css = re.sub(r"@font-face\s*\{.*?\}", face, css, flags=re.S)
css = re.sub(r'url\("data:image/webp;base64,[^"]+"\)', f'url("{ASSET}grain.webp")', css)
assert "base64" not in css
css += """
/* F3 Wrapped additions: share sheet, single-chapter view */
.share-dialog .share-options{display:grid;gap:8px;margin-top:14px}
.share-dialog .share-option{display:grid;grid-template-columns:1fr;gap:3px;text-align:left;width:100%;padding:13px 14px;border:1px solid #d9c9ac55;background:transparent;color:var(--fg);font-size:.95rem;font-weight:800}
.share-dialog .share-option:hover{background:#ffffff11;border-color:#ff6543a0}
.share-dialog .share-option small{font:600 .7rem/1.3 var(--mono);color:var(--muted);word-break:break-all}
.share-dialog .share-note{font-size:.78rem;color:var(--muted);margin-top:12px;line-height:1.4}
.share-dialog .share-feedback{min-height:1.3em;margin-top:10px;font-size:.85rem;color:#ffa18b}
.share-dialog .stop{margin-top:10px;width:100%}
#watch-all{display:none}
.single #watch-all{display:inline-flex}
.single .trackline,.single #chapters,.single #play,.single .nav-group{display:none!important}
.welcome .plate .meta{color:#fbf0dab3}
.welcome .plate .meta strong{color:#fbf0da}
.mast-right .control.signout .icon{display:none}
@media(max-width:520px){.mast-right .control.signout{padding:0;width:44px}.mast-right .control.signout span{display:none}.mast-right .control.signout .icon{display:block}}
@media(max-width:440px){.mast-right a.control{white-space:nowrap}.masthead .identity>div{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}
@media(max-width:380px){.mast-right .control{min-height:40px}.mast-right .control.icon-only,.mast-right .control.signout{width:40px}.mast-right #chapters{padding-inline:8px}}
.welcome .plate-title span{color:#fbf0da99}
.year-ticks{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 14px}
.year-ticks i{display:grid;place-items:center;min-width:38px;height:38px;border:1px solid #fbf0da55;background:#fbf0da14;font:700 .72rem/1 var(--mono);color:#fbf0dacc;font-style:normal}
.year-ticks i.now{background:#ff7655;border-color:#ff7655;color:#19211f}
@media (prefers-reduced-motion:no-preference){.year-ticks i{animation:reel-fade .4s both;animation-delay:calc(var(--step) + .5s)}}
.shared-badge{font:600 .7rem/1.25 var(--mono);color:var(--muted);text-transform:uppercase;margin-right:12px;white-space:nowrap}
@media(max-width:760px){.shared-badge{display:none}}
"""

# ---------- JS ----------
js = re.search(r"<script>(.*)</script>", src, re.S).group(1)
start = js.index("function runWrapped(")
end = js.index("runWrapped(D, LOGO, PHOTOS, SHARED_F_PHOTOS);")
js = js[start:end]
def rep(old, new, count=1):
    global js
    assert js.count(old) == count, (old, js.count(old)); js = js.replace(old, new)

# generic photo picks instead of hard-coded photo ids
rep('''  const photos = D.photos.filter(p => !/\\.heic$/i.test(p.src) || embeddedPhotos[p.src]).slice(0, 10);
  const coverPhoto = pickPhoto("700763") || photos[0];''',
'''  const photos = D.photos.filter(p => !/\\.heic$/i.test(p.src)).slice(0, 12);
  const atHome = photos.filter(p => p.ao === home[0]);
  const coverPhoto = atHome.at(-1) || photos.at(-1);
  const others = photos.filter(p => p !== coverPhoto);
  const picks = {archive: atHome.find(p => p !== coverPhoto) || others[0], shield: others[Math.floor(others.length / 2)] || coverPhoto, finish: others[1] || others[0] || coverPhoto};
  const pickPhoto = key => picks[key];''')
rep('index: Math.max(0, photos.indexOf(pickPhoto("2189869")))', 'index: 0')
rep('''  function pickPhoto(id) {
    return photos.find(photo => photo.src.split("/").pop().split(".")[0] === id);
  }
''', '')
rep('archivePhoto(pickPhoto("700752") || photos.find(photo=>photo.ao===home[0]))', 'archivePhoto(pickPhoto("archive"))')
rep('chapterArt(pickPhoto("698867"))', 'chapterArt(pickPhoto("shield"))')
rep('chapterArt(pickPhoto("700233"))', 'chapterArt(pickPhoto("finish"))')

# 2nd F / 3rd F: add personal + region numbers
rep('''  function sharedChapter({key, label, title, description, tone}) {
    const deck = decks[key];
    return {
      name: label,''', '''  function sharedChapter({id, key, label, title, description, tone, stat}) {
    const deck = decks[key];
    return {
      id,
      name: label,''')
rep('html: () => head(label, title, description) + graphic(', 'html: () => head(label, title, description, stat) + graphic(')
pill = lambda k, ev, people, verb: (f'''stat: D.{k}.mine
          ? `<p class="split-stat"><b>${{D.{k}.mine}}</b> {ev} you made it to, of ${{D.{k}.events}} in ${{esc(D.region)}}</p>`
          : D.{k}.events ? `<p class="split-stat"><b>${{D.{k}.events}}</b> {ev} in ${{esc(D.region)}} this year. ${{D.{k}.attendees}} {people} {verb}.</p>` : ""''')
rep('key: "fellowship", label: "2nd F / Fellowship", tone: "paper",',
    'id: "f2", key: "fellowship", label: "2nd F / Fellowship", tone: "paper",\n        ' + pill("f2", "2nd F gatherings", "HIMs", "showed up") + ',')
rep('key: "faith", label: "3rd F / Faith", tone: "shadow",',
    'id: "f3", key: "faith", label: "3rd F / Faith", tone: "shadow",\n        ' + pill("f3", "3rd F events", "men", "served") + ',')
rep('title: "2nd F is<br>the <em>glue.</em>",', 'title: "Fellowship<br>is the glue.",')
rep('description: "You stick around for coffee. Somebody asks how things are at home. Half an hour later the coffee’s cold, and you’re glad you stayed."',
    'description: "You start by showing up for a workout. Then you get to know the guys, hear their stories, and find yourself checking in between beatdowns. That’s what holds us together."')
rep('title: "Carry it<br>forward.",', 'title: "Something bigger<br>than us.",')
rep('description: "Sometimes faith looks like a quiet moment in the circle. Sometimes it’s a Saturday spent helping a neighbor. Either way, it carries on after the workout ends."',
    'description: "Faith asks us to look beyond ourselves. For one man, that starts with prayer. For another, it starts with giving up a Saturday to help someone who needs him."')

# persona titles: a wider set so most PAX get a specific one (first match wins)
_ps = js.index("  const persona = [\n"); _pe = js.index("  ].find(item => item[0]);\n", _ps)
js = js[:_ps] + """  const homeShare = D.posts ? ((D.topAos || [])[0]?.[1] || 0) / D.posts : 0;
  const saturdays = (D.weekdays || [])[5] || 0;
  const rookie = !!D.newThisYear;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const persona = [
    [D.posts >= 150, "The Iron PAX", "The AO has your shape worn into the asphalt.", ["Allergic to the Fartsack", "Unstoppable"]],
    [D.qs >= 12 && D.topPct <= 10, "The Gloom Captain", "You lead from the front. You probably park there, too.", [`${D.qs} Qs led`, `Top ${D.topPct}%`, `${exercise[0]} evangelist`]],
    [D.fngsAtQs >= 6, "The Shepherd", "You bring men into the gloom and make them feel like they belong.", ["FNG magnet", "Leaves no man behind"]],
    [D.posts >= 75, "The Regular", "Half the year, you were the first car in the lot.", [`${D.posts} posts`, "Part of the furniture"]],
    [D.distinctAos >= 7, "The Road Warrior", "If there’s a flag in the ground, odds are you’ve stood next to it.", [`${D.distinctAos} AOs`, "Explorer"]],
    [D.streak >= 20, "The Metronome", "Week in, week out. Rain, heat, gloom.", [`${D.streak}-week streak`, "Consistent"]],
    [rookie && D.posts >= 25, "All In", "You didn’t dip a toe in. You jumped.", [`${D.posts} posts in year one`, "No warm-up needed"]],
    [rookie && D.qs >= 1, "The Q Cadet", "Most guys wait a year. You grabbed the shovel flag.", [plural(D.qs, "Q") + " led", "Rookie with a whistle"]],
    [D.qs >= 3, "The Reliable Q", "When the Q sheet had a hole, your name filled it.", [`${D.qs} Qs led`, "Always says yes"]],
    [(D.f3?.mine || 0) >= 2, "The Servant", "You show up on Saturdays for things that aren’t workouts.", [plural(D.f3.mine, "3rd F event"), "Hands and feet"]],
    [(D.f2?.mine || 0) >= 3, "The Social Chair", "You stayed for the coffee. And the cookout. And the cigars.", [plural(D.f2.mine, "2nd F gathering"), "Stays after"]],
    [D.posts >= 10 && saturdays * 2 >= D.posts, "The Saturday Warrior", "Weekdays are busy. Saturdays belong to the gloom.", [plural(saturdays, "Saturday"), "Weekend HIM"]],
    [D.uniquePartners >= 40, "The Connector", "You know everybody, and everybody knows you.", [`${D.uniquePartners} PAX side by side`, "Never a stranger"]],
    [D.posts >= 10 && D.first >= `${D.year}-07-01`, "The Late Bloomer", "Started late, finished strong.", [`First post ${shortDate.format(new Date(D.first))}`, "Making up for lost time"]],
    [D.streak >= 5, "The Steady Hand", "Not flashy. Just there, week after week.", [`${D.streak}-week streak`, "Dependable"]],
    [D.posts >= 8 && homeShare >= 0.8, "The Home Guard", `You don’t visit ${esc(home[0])}. You run it.`, [`${Math.round(homeShare * 100)}% at ${home[0]}`, "Holds the fort"]],
    [D.distinctAos >= 4, "The AO Hopper", "Different day, different flag. You like to keep it fresh.", [`${D.distinctAos} AOs`, "Always exploring"]],
    [D.fngsSeen >= 5, "The Welcome Committee", "You were the first handshake for a lot of new guys.", [plural(D.fngsSeen, "FNG") + " welcomed", "Friendly face"]],
    [rookie, "The Fresh Face", "Welcome to the gloom. The second post is the hardest. Make it.", ["Year one", "Just getting started"]],
    [true, "The Wildcard", "Nobody knows when you’ll show up. That’s what makes it fun.", [plural(D.posts, "post"), "Keeps us guessing"]]
""" + js[_pe:]

# stable chapter ids (used by share links)
for old, cid in [('{name:"The Gloom Tapes",', "intro"), ('{name:"Showing up",', "posts"), ('{name:"The field",', "rank"),
                 ('{name:"The streak",', "streak"), ('{name:"The weekly rhythm",', "rhythm"), ('{name:"Home ground",', "ao"),
                 ('[{name:"Taking the Q",', "q"), ('{name:"Who had your six",', "shield"), ('[{name:"The beatdown",', "exercises"),
                 ('[{name:"The contact sheet",', "photos"), ('{name:"Your F3 persona",', "persona"),
                 ('{name:"The year on one card",', "summary"), ('{name:`${nextYear} goals`,', "dare")]:
    rep(old, old.replace("{name:", f'{{id:"{cid}",name:'))

# first year in F3: rookie wording on the intro + a welcome chapter after "Showing up"
rep('${D.year} year in review', '${D.newThisYear ? `${D.year} / Rookie season` : `${D.year} year in review`}')
rep('<p class="description">A year of showing up in the dark.</p>',
    '<p class="description">${D.newThisYear ? "Your first year in F3. Welcome to the gloom, and what a start." : "A year of showing up in the dark."}</p>')
rep('{id:"rank",name:"The field",', '''...(D.newThisYear ? [{id:"welcome",name:`Welcome to ${D.region.replace(/^F3 /, "")}`,tone:"signal",className:"posts welcome",seconds:9,html:() =>
        head(`Rookie season / Welcome to ${esc(D.region)}`, "Glad you<br>showed up.",
          `Your first post was <strong>${dateLabel.format(new Date(D.joined.date))}</strong> at ${esc(D.joined.ao)}. ${D.posts} posts later, you're not the FNG anymore.${D.broughtBy ? ` Thanks to <strong>${esc(D.broughtBy)}</strong> for bringing you out.` : ""} Happy to have you. Great work this year.`) +
        graphic(plate("From FNG to regular", D.year, `<p class="meta">First post / <strong>${shortDate.format(new Date(D.joined.date))}, ${esc(D.joined.ao)}</strong></p><p class="meta">Posts since / <strong>${D.posts}</strong></p><p class="meta">Longest streak / <strong>${D.streak} ${D.streak === 1 ? "week" : "weeks"}</strong></p><p class="meta">Qs led / <strong>${D.qs + D.coQs}</strong></p>`))}] : []),
      ...(!D.newThisYear && D.startedF3 && Number(D.startedF3.slice(0, 4)) < D.year ? [(() => {
        const since = Number(D.startedF3.slice(0, 4)), n = D.year - since + 1;
        const nth = n % 100 >= 11 && n % 100 <= 13 ? `${n}th` : `${n}${["th","st","nd","rd"][n % 10] || "th"}`;
        const words = n >= 10
          ? "A decade of mornings. You've outlasted the excuses, the injuries, the job changes and a lot of bad weather. The younger men in the circle need to see what staying looks like. Don't stop now."
          : n >= 5
          ? "At this point F3 isn't something you do. It's part of who you are. The men you started with, the FNGs you've watched become Qs, the mornings nobody else will remember. Keep leaving the gloom better than you found it."
          : n >= 3
          ? "You know the routine by now: the alarm, the cold air, a circle of men who expect you. That expectation is a gift. Somebody newer is watching how you show up. Keep giving him something to follow."
          : "The first year, everything is new. The second year is when it becomes yours. You came back, and that's the whole secret. Keep stacking mornings.";
        const ticks = Array.from({length: n}, (_, i) => `<i class="${i === n - 1 ? "now" : ""}" style="--step:${i * 70}ms"><span>'${String(since + i).slice(2)}</span></i>`).join("");
        return {id:"years",name:"Years in F3",tone:"signal",className:"posts welcome years",seconds:9,html:() =>
          head(`Since ${since} / Year ${n} in F3`, `Your ${nth} year<br>in the gloom.`, words) +
          graphic(plate("Your F3 years", `${since}–${D.year}`, `<div class="year-ticks" aria-hidden="true">${ticks}</div><p class="meta">Started / <strong>${shortDate.format(new Date(D.startedF3))}, ${since}</strong></p><p class="meta">This year / <strong>${D.posts} ${D.posts === 1 ? "post" : "posts"}</strong></p><p class="meta">Next up / <strong>Year ${n + 1} starts in the gloom</strong></p>`))};
      })()] : []),
      {id:"rank",name:"The field",''')

# recap card: two share options, the image or a link to the whole Wrapped
rep('''"Save or share your recap card.",
          `<div class="actions"><button class="action" data-action="save">${icon("save")} Save image</button><button class="action outline" data-action="share">${icon("share")} Share</button></div><p id="share-feedback" class="feedback" role="status"></p>`)''',
    '''"Share the recap card, or send your whole Wrapped.",
          `<div class="actions"><button class="action" data-action="share">${icon("share")} Share recap card</button><button class="action outline" data-action="share-wrapped">${icon("share")} ${W.mode === "shared" ? "Share this Wrapped" : "Share your F3 Wrapped"}</button></div><p id="recap-feedback" class="feedback" role="status"></p>`)''')
rep('const status = $(goals ? "#goal-feedback" : "#share-feedback");', 'const status = $(goals ? "#goal-feedback" : "#recap-feedback");')
rep('      share: () => deliverCard(true),', '      share: () => deliverCard(true),\n      "share-wrapped": () => shareWrapped(),')

# region-specific wording: each PAX sees his home region
# name: "2026 F3 Wrapped" instead of "The Gloom Tapes"
rep('{id:"intro",name:"The Gloom Tapes",', '{id:"intro",name:`${D.year} F3 Wrapped`,')
rep('<span class="line"><span>The Gloom</span></span><span class="line"><span>Tapes.</span></span>', '<span class="line"><span>${D.year} F3</span></span><span class="line"><span>Wrapped.</span></span>')
rep('label(`THE GLOOM TAPES  /  ${D.year}`, 55, 964, 960, 37);', 'label(`${D.year} F3 WRAPPED`, 55, 964, 960, 37);')
rep(': `THE GLOOM TAPES ${D.year}`}`', ': `${D.year} F3 WRAPPED`}`')
rep('<b>${D.distinctAos} of ${D.regionAos}</b> AOs visited', '<b>${D.distinctAos}</b> ${D.distinctAos === 1 ? "AO" : "AOs"} visited')
rep('<div class="poster-top">F3 Legacy · ${D.year}', '<div class="poster-top">${esc(D.region)} · ${D.year}')
rep('label("F3 LEGACY", 694, 1813, 330, 37);', 'label(D.region.toUpperCase(), 694, 1813, 330, 37);')
rep('label(`F3 LEGACY  /  ${goals', 'label(`${D.region.toUpperCase()}  /  ${goals')
rep('"Post at every F3 Legacy AO"', '`Post at every ${D.region} AO`')
rep('label("F3 Legacy · North Texas", 85, 1819, 910, 32);', 'label(`${D.region} · North Texas`, 85, 1819, 910, 32);')

# canvas images must be same-origin: logo has CORS, photos go through /api/img
rep("  artworkLogo.src = logoSource;", '  artworkLogo.crossOrigin = "anonymous";\n  artworkLogo.src = logoSource;')
rep("  if (coverPhoto) artworkPhoto.src = embeddedPhotos[coverPhoto.src] || coverPhoto.src;",
    "  if (coverPhoto) artworkPhoto.src = `/api/img?u=${encodeURIComponent(coverPhoto.src)}`;")

# single-chapter mode: navigation locked to the linked chapter
rep('''  function go(destination, focusTitle = false) {
    if (destination < 0 || destination >= chapters.length) return;''', '''  let single = false;
  function go(destination, focusTitle = false, force = false) {
    if (destination < 0 || destination >= chapters.length) return;
    if (single && !force) return;''')

# share + single mode + boot
rep('''  go(0);
}''', '''  /* ---------- sharing ---------- */
  const shareDialog = $("#share-dialog");
  let shareToken = W.shareToken || null;
  const origin = location.origin;
  const links = () => ({
    card: shareToken ? `${origin}/s/${shareToken}/c/${chapters[index].id}` : null,
    full: shareToken ? `${origin}/s/${shareToken}` : null
  });
  function renderShare() {
    const l = links();
    $("#share-card-name").textContent = `This chapter: ${chapters[index].name}`;
    $("#share-card-url").textContent = l.card || "Creates a public link to this chapter";
    $("#share-full-url").textContent = l.full || "Creates a public link to your whole Wrapped";
    $("#share-stop").hidden = W.mode !== "owner" || !shareToken;
  }
  async function ensureToken() {
    if (shareToken) return shareToken;
    const res = await fetch("/api/share", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({userId: W.userId})});
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Could not create a link");
    shareToken = (await res.json()).token;
    return shareToken;
  }
  async function shareWrapped() {
    const status = $("#recap-feedback");
    try {
      await ensureToken();
    } catch (error) {
      if (status) status.textContent = error.message;
      return;
    }
    const url = links().full, title = `${D.name}'s F3 Wrapped ${D.year}`;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({title, url}); return; } catch (error) { if (error.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      if (status) status.textContent = "Link copied. Paste it anywhere.";
    } catch {
      if (status) status.textContent = url;
    }
  }
  $("#share-open").addEventListener("click", () => {
    $("#share-feedback").textContent = "";
    renderShare();
    shareDialog.showModal();
    timing();
  });
  shareDialog.addEventListener("close", timing);
  shareDialog.addEventListener("click", async event => {
    const option = event.target.closest("[data-share]");
    const stop = event.target.closest("#share-stop");
    const feedback = $("#share-feedback");
    if (stop) {
      await fetch("/api/share", {method: "DELETE", headers: {"content-type": "application/json"}, body: JSON.stringify({userId: W.userId})});
      shareToken = null;
      renderShare();
      feedback.textContent = "Sharing stopped. Old links no longer work.";
      return;
    }
    if (!option) return;
    try {
      await ensureToken();
    } catch (error) {
      feedback.textContent = error.message;
      return;
    }
    renderShare();
    const url = links()[option.dataset.share];
    const title = option.dataset.share === "card" ? `${D.name}'s F3 Wrapped: ${chapters[index].name}` : `${D.name}'s F3 Wrapped ${D.year}`;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({title, url}); return; } catch (error) { if (error.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      feedback.textContent = "Link copied.";
    } catch {
      feedback.textContent = url;
    }
  });
  $("#watch-all").addEventListener("click", () => {
    single = false;
    document.body.classList.remove("single");
    history.replaceState(null, "", location.pathname);
    autoplay = false;
    go(0, false, true);
  });
  const linked = chapters.findIndex(c => c.id && c.id === location.hash.slice(1));
  if (linked > 0) {
    single = true;
    document.body.classList.add("single");
    go(linked, false, true);
  } else {
    go(0, false, true);
  }
}''')
rep('function runWrapped(D, logoSource, embeddedPhotos, sharedFPhotos) {', 'function runWrapped(W, logoSource, embeddedPhotos, sharedFPhotos) {\n  const D = W.data;')
js = "(() => {\n" + js + '''const W = JSON.parse(document.getElementById("wrapped-data").textContent);
runWrapped(W, W.logo, {}, W.sharedPhotos || {fellowship: [], faith: []});
})();
'''
assert "base64" not in js
# 2nd F / 3rd F: when shared photos exist, two moving photo strips frame the card (top and bottom)
js = js.replace("  function sharedChapter(", """  function reel(photos, where) {
    const half = Math.ceil(photos.length / 2);
    const part = where === "top" ? photos.slice(0, half) : photos.slice(half);
    const set = part.length >= 3 ? part : photos;
    const frames = [0, 1, 2].flatMap(copy => set.map(p =>
      `<img src="${esc(p.src)}" alt="${copy ? "" : esc(p.alt || "")}"${copy ? ' aria-hidden="true"' : ""} decoding="async" draggable="false">`)).join("");
    return `<div class="reel ${where}"><div class="reel-track" style="--reel-time:${set.length * 7}s">${frames}</div></div>`;
  }

  function sharedChapter(""", 1)
rep("""      className: `pillar ${key}${deck.photos.length ? " has-photos" : ""}`,
      seconds: deck.photos.length ? deck.photos.length * 3.5 : 12,
      enter: () => showPhoto(0),
      html: () => head(label, title, description, stat) + graphic(
        deck.photos.length ? gallery(key, label) : `<div class="pillar-print" aria-hidden="true"><i></i><i></i><i></i></div>`
      )""", """      className: `pillar ${key}${deck.photos.length ? " reel-scene" : ""}`,
      seconds: deck.photos.length ? 14 : 12,
      html: () => deck.photos.length
        ? reel(deck.photos, "top") + head(label, title, description, stat) + reel(deck.photos, "bottom")
        : head(label, title, description, stat) + graphic(`<div class="pillar-print" aria-hidden="true"><i></i><i></i><i></i></div>`)""")
css += """
.scene.reel-scene{grid-template-columns:minmax(0,1fr);grid-template-rows:auto 1fr auto;align-content:stretch;align-items:center;gap:clamp(14px,2.6vh,30px);padding:0}
.reel-scene .copy{width:auto;max-width:min(780px,calc(100% - 40px));margin:0 auto;padding:0;justify-self:center;align-self:center}
.reel-scene .headline{font-size:clamp(2.7rem,6.4vw,6.4rem)}
.reel{position:relative;height:clamp(104px,19vh,230px);overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.reel-track{display:flex;height:100%;width:max-content;animation:reel-move var(--reel-time,42s) linear infinite}
.reel.bottom .reel-track{animation-direction:reverse}
.reel img{height:100%;width:auto;margin-right:10px;object-fit:cover;border:5px solid #f7efe2;box-shadow:0 6px 18px #00000033;transform:rotate(-.6deg)}
.reel img:nth-child(even){transform:rotate(.7deg)}
@keyframes reel-move{from{transform:translateX(0)}to{transform:translateX(-33.3333%)}}
@media (prefers-reduced-motion:reduce){.reel-track{animation:none}}
"""

# background music: original loop synthesized in the browser, starts on first tap, mute button in the header
music = (root / "tools" / "music.js").read_text()
js += music + r"""
(() => {
  const button = document.getElementById("sound");
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!button || !AC) { if (button) button.hidden = true; return; }
  const KEY = "f3w-sound", VOLUME = 0.5;
  const ICON_ON = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  const ICON_OFF = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>';
  let on = localStorage.getItem(KEY) !== "off";
  let ctx = null, master = null, loop = null, timer = null, step = 0, next = 0;
  function render() {
    button.innerHTML = on ? ICON_ON : ICON_OFF;
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("aria-label", on ? "Mute music" : "Play music");
    button.title = on ? "Mute music" : "Play music";
  }
  function setup() {
    if (ctx) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    master = ctx.createGain(); master.gain.value = 0;
    const bus = ctx.createGain();
    bus.connect(comp); comp.connect(master); master.connect(ctx.destination);
    loop = F3Music.createLoop(ctx, bus);
  }
  function tick() {
    if (ctx.state !== "running") return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.15) { loop.play(step++, next); next += loop.stepTime; }
  }
  function start() {
    setup();
    ctx.resume();
    if (!timer) timer = setInterval(tick, 25);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.5);
  }
  function stop() {
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    setTimeout(() => { if (!on) { clearInterval(timer); timer = null; ctx.suspend(); } }, 700);
  }
  const gestures = ["pointerup", "touchend", "keydown"];
  function firstGesture(event) {
    gestures.forEach(type => document.removeEventListener(type, firstGesture, true));
    if (event.target.closest && event.target.closest("#sound")) return;
    if (on) start();
  }
  gestures.forEach(type => document.addEventListener(type, firstGesture, true));
  button.addEventListener("click", () => {
    on = !on;
    localStorage.setItem(KEY, on ? "on" : "off");
    render();
    on ? start() : stop();
  });
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else if (on && timer) ctx.resume();
  });
  render();
})();
"""

out = root / "build"
out.mkdir(exist_ok=True)
h = hashlib.sha256((css + js).encode()).hexdigest()[:10]
(out / f"wrapped.{h}.css").write_text(css); (out / f"wrapped.{h}.js").write_text(js)
(root / "lib" / "version.js").write_text(f'export const VERSION = "{h}";\n')
print(h, len(css), len(js))
