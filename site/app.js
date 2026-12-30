const $ = s => document.querySelector(s), S = DATA.stars, el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const k in a) k === "on" ? e.addEventListener("click", a.on) : k in e && k !== "style" ? e[k] = a[k] : e.setAttribute(k, a[k]); e.append(...kids.filter(x => x !== null && x !== undefined)); return e; };
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(",")})`, tint = i => css(View.colour(S.temp[i])), fmt = (v, n = 3) => v === null || v === undefined ? "" : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en") : String(+(+v).toPrecision(n));
const lc = t => /^(Wolf|A-|B-|F-|G-|K-|M-|O-|S-|Sun)/.test(t) ? t : t[0].toLowerCase() + t.slice(1);
const TYPES = { BlueMainSequence: 21000, SunLike: 5750, OrangeDwarf: 4500, RedDwarf: 3100, RedGiant: 4000, BlueGiant: 18000, RedSupergiant: 3500, BlueSupergiant: 15000, WhiteDwarf: 11000 }, DOT = { RedGiant: 17, BlueGiant: 16, RedSupergiant: 21, BlueSupergiant: 20, WhiteDwarf: 6, RedDwarf: 8, OrangeDwarf: 10 };
const plural = n => ({ "White dwarf": "White dwarfs" }[n] || n + "s"), dot = (c, s) => el("span", { className: "dot", style: `--c:${c};--s:${s || 10}px` });
let centre = Graph.starIri[0], view = "sky", focus = "os:Star", token = 0, typeOn = null;
const live = () => document.querySelector("[name=src]:checked").value === "live";
const remember = q => { try { history.replaceState(null, "", q ? "#q=" + encodeURIComponent(q) : location.pathname + location.search); } catch { } };

function setView(v) {
  view = v; for (const b of document.querySelectorAll("[data-view]")) { const on = b.dataset.view === v; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; }
  const g = v === "graph", o = v === "system"; $("#plate").hidden = g || o; $("#web").hidden = !g; $("#orbit").hidden = !o; $("#zoom").hidden = g || v === "hr"; System.active(o); if (g) drawWeb(); else if (o) drawSystem(); else { $("#plate").setAttribute("aria-labelledby", "t-" + v); View.set(v); }
}
function say(t, note = "") { $("#say").textContent = t; $("#note").textContent = note; }
function press(t) { typeOn = t; for (const b of $("#types").children) b.setAttribute("aria-pressed", b.dataset.t === t); }

const HEAD = { star: "Star", mag: "Brightness (magnitude)", ly: "Distance (light years)", temp: "Temperature (K)", radius: "Radius (Suns)", lum: "Light output (Suns)", stars: "Stars", name: "Name", magnitude: "Magnitude", type: "Type", body: "Body", host: "Orbits", kind: "Kind", au: "Distance (Earth–Sun = 1)", km: "Distance (km)", days: "Orbit (days)", earths: "Radius (Earths)", mass: "Mass (Earths)", year: "Found", bodies: "Bodies", spectrum: "Spectral type", next: "Turns into", description: "What it is", constellation: "Constellation", class: "Class", property: "Fact", value: "Value" };
const PRED = { "rdf:type": "is a", "rdfs:label": "name", "rdfs:subClassOf": "kind of", "os:spectralClass": "spectral class", "os:spectralType": "spectral type", "os:constellation": "in constellation", "os:distanceLy": "distance (light years)", "os:magnitude": "magnitude", "os:absoluteMagnitude": "absolute magnitude", "os:temperatureK": "temperature (K)", "os:luminositySun": "light output (Suns)", "os:radiusSun": "radius (Suns)", "os:hipparcosId": "Hipparcos number", "os:companion": "companion star", "os:hasPlanet": "has planet", "os:becomes": "becomes", "os:discoveredIn": "discovered in", "os:orbitDays": "orbit (days)", "os:massEarth": "mass (Earths)", "os:radiusEarth": "radius (Earths)", "os:discoveryMethod": "found by", "os:orbits": "orbits", "os:hasMoon": "has moon", "os:hasSmallBody": "has small body", "os:kind": "kind", "os:distanceAu": "distance (Earth–Sun = 1)", "os:distanceKm": "distance (km)", "os:eccentricity": "orbit stretch (0 is a circle)" };
function cell(v, col, row) {
  if (v === undefined) return "";
  if (typeof v === "number") return col === "?year" ? String(v) : fmt(v, col === "?ly" || col === "?mag" || col === "?magnitude" ? 4 : 3);
  const i = Graph.index.get(v); if (i !== undefined) return el("button", { className: "star", type: "button", on: () => star(i) }, dot(tint(i)), el("span", {}, S.name[i]));
  if (Graph.bodies.has(v)) return world(v);
  const id = Live.ent(v); if (id) return el("button", { className: "link", type: "button", on: () => liveCard(id) }, row?.["?name"] || id);
  if (/^os:/.test(v) && Graph.name(v) !== v) return el("button", { className: "link", type: "button", on: () => node(v) }, Graph.name(v)); if (/^(rdf|owl)/.test(v) || /^os:/.test(v)) return PRED[v] || v; return v;
}
const world = iri => { const b = Graph.bodies.get(iri); return el("button", { className: "star", type: "button", on: () => bodyCard(iri) }, dot(System.colour(b), b.kind === "planet" ? 10 : 7), el("span", {}, b.name)); };
function table(cols, rows) {
  const box = $("#table"); box.replaceChildren(); if (!rows.length) return;
  const nums = new Set(cols.filter(c => rows.some(r => typeof r[c] === "number") && rows.every(r => r[c] === undefined || typeof r[c] === "number"))), bars = cols.length === 2 && nums.has(cols[1]) && rows.length > 1, top = bars ? Math.max(...rows.map(r => r[cols[1]])) : 1;
  const body = el("tbody"), t = el("table", {}, el("thead", {}, el("tr", {}, ...cols.map(c => el("th", { className: nums.has(c) ? "n" : "", scope: "col" }, HEAD[c.slice(1)] || c.slice(1))), bars ? el("th", { style: "width:45%", ariaLabel: "Bar" }) : null)), body);
  let shown = 0; const more = el("button", { className: "more", type: "button", on: add }); function add() { for (const r of rows.slice(shown, shown + 50)) body.append(el("tr", {}, ...cols.map(c => el("td", { className: nums.has(c) ? "n" : "" }, cell(r[c], c, r))), bars ? el("td", { ariaHidden: "true" }, el("span", { className: "bar", style: `width:${r[cols[1]] / top * 100}%` })) : null)); shown = Math.min(rows.length, shown + 50); more.hidden = shown >= rows.length; more.textContent = `Show ${Math.min(50, rows.length - shown)} more`; }
  add(); box.append(el("div", { className: "scroll" }, t), more);
}
function run(q, info = {}) {
  let r; try { r = Graph.query(q); } catch (e) { say("That query didn’t run", e.message + "."); $("#table").replaceChildren(); $("#sparql").open = true; return null; }
  $("#code").value = q; $("#where").textContent = "Runs in your browser on O-Star’s graph"; const n = r.rows.length, note = [];
  if (info.ignored?.length) note.push(`I didn’t understand “${info.ignored.join(" ")}”, so I left it out.`);
  if (info.count && info.bodies) { say(`${r.rows[0]["?bodies"].toLocaleString("en")} in the graph`, [`Read as: ${info.read}.`, ...note, "The graph holds the Solar System and the known planets of the stars in it."].join(" ")); table([], []); View.match(r.stars, false); return r; }
  if (info.count) { const c = r.rows[0]["?stars"]; say(`${c.toLocaleString("en")} ${c === 1 ? "star" : "stars"} in the graph`, [`Read as: ${info.read}.`, ...note, "The graph holds the naked-eye stars, catalogued stars within about 80 light years, and stars with planets. It isn’t every star that exists."].join(" ")); table([], []); View.match(r.stars, false); return r; }
  if (!info.quiet) { say(info.title || (n ? /LIMIT 5?00?\b/.test(q) && r.total > n ? `${n} of ${r.total.toLocaleString("en")} matches` : `${n.toLocaleString("en")} ${r.cols.includes("?star") ? n === 1 ? "star" : "stars" : n === 1 ? "answer" : "answers"}` : "No stars in the graph match that"), [info.read ? `Read as: ${info.read}.` : "", ...note, !n && info.read ? "Try a wider limit, or search Wikidata live." : ""].filter(Boolean).join(" ")); }
  if (info.star !== undefined && r.cols.includes("?property")) r.rows = r.rows.filter(x => x["?property"] !== "rdfs:label"); table(r.cols, r.rows);
  View.match(info.star !== undefined || !r.cols.includes("?star") ? null : r.stars); return r;
}
async function ask(text) {
  text = text.trim(); if (!text) return; const me = ++token; press(null); remember(text); let p = null;
  if (/^\s*(prefix|select)\b/i.test(text)) { $("#code").value = text; return runCode(); }
  p = Ask.parse(text);
  if (p?.system) return explore(p.system); if (p?.body) { bodyCard(p.body, false); if (view !== "graph") setView("system"); return run(aboutQuery(p.body), { title: Graph.name(p.body), read: `Everything the graph knows about ${Graph.name(p.body)}`, star: null }); }
  if (live() && !p?.bodies && !(p && p.star !== undefined)) { const t = p && Live.translate(p.sparql); if (t) return liveQuery(t.sparql, me, `Read as: ${p.read}.${t.lost.length ? ` Live search leaves out ${t.lost.join(" and ")}.` : ""}${t.sorted ? "" : " Up to 50 matches, in no special order."} Wikidata mixes many sources, so expect odd values.`); if (p) return say("Live search can’t do that one", "It can look up star types, spectral classes, constellations and single stars. O-Star’s own graph can answer this: switch the search above."); return liveFind(text, me); }
  if (!p) return liveFind(text, me);
  if (p.star !== undefined) { run(p.sparql, { ...p, title: S.name[p.star] }); return star(p.star, false); }
  const r = run(p.sparql, p), first = r?.rows[0] && Graph.index.get(r.rows[0]["?star"]); if (p.bodies) { const w = r?.rows[0]?.["?body"]; if (w) bodyCard(w, false); } else if (p.focus) node(p.focus, false); else if (p.type && !p.sorted) { press(TYPES[p.type] ? p.type : null); node("os:" + p.type, false); } else if (first !== undefined) star(first, false); if (view === "graph") drawWeb();
}
async function liveQuery(q, me, note) {
  $("#code").value = q; $("#where").textContent = "Sent to query.wikidata.org"; say("Asking Wikidata…", "This can take up to 10 seconds."); $("#table").replaceChildren(); View.match(null);
  try { const r = await Live.sparql(q); if (me !== token) return; say(r.rows.length ? `${r.rows.length} ${r.rows.length === 1 ? "answer" : "answers"} from Wikidata` : "Wikidata found nothing for that", note); table(r.cols.filter(c => c !== "?name" || !r.cols.includes("?star")), r.rows); } catch (e) { if (me === token) say("Wikidata didn’t give an answer", e.message + " O-Star’s own graph still works."); }
}
async function liveFind(text, me) {
  const name = text.replace(/^(what is|what's|who is|tell me about|show me|find|how (hot|big|far|bright|old) is)\s+/i, "").replace(/[?]/g, "").trim(); say(`Looking for “${name}” on Wikidata…`); $("#table").replaceChildren(); View.match(null);
  try {
    const list = (await Live.find(name)).filter(x => /star|dwarf|giant|binary|pulsar|nebula|planet|galax|constellation|cluster|black hole/i.test(x.about)); if (me !== token) return;
    if (!list.length) return say("I couldn’t work out that question", "Try a star’s name, or something like “red giants within 100 light years”, “brightest stars in Orion” or “what does a red dwarf become?”");
    say(`${list.length} ${list.length === 1 ? "match" : "matches"} on Wikidata`, `O-Star’s graph has no answer for “${name}”, so these come from Wikidata, live.`); $("#table").replaceChildren(el("ul", { className: "pl" }, ...list.map(x => el("li", {}, el("button", { className: "link", type: "button", on: () => liveCard(x.id) }, x.name), el("span", {}, x.about))))); liveCard(list[0].id);
  } catch (e) { if (me === token) say("I couldn’t work out that question", e.message + " Try “brightest stars in Orion”."); }
}
function runCode() { const q = $("#code").value, me = ++token; press(null); if (/\bwdt?:|\bwikibase:|SERVICE/.test(q)) return liveQuery(q, me, ""); run(q); }

// ---------- the card on the right ----------
const facts = list => el("dl", { className: "facts" }, ...list.filter(x => x[1] !== null && x[1] !== undefined && x[1] !== "").flatMap(([a, b]) => [el("dt", {}, a), el("dd", {}, b)])), go = (t, f) => el("button", { className: "link", type: "button", on: f }, t);
function scale(rad, colour, name, other = "The Sun", tone = css(View.colour(5772))) {   // the star beside the Sun, or a planet beside Earth, to scale
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), big = Math.max(rad, 1), k = 46 / big, a = Math.max(.6, k), b = Math.max(.6, rad * k); s.setAttribute("viewBox", "0 0 320 122"); s.setAttribute("class", "scale"); s.setAttribute("role", "img"); s.setAttribute("aria-label", `${name} is about ${fmt(rad)} times the width of ${other === "Earth" ? other : "the Sun"}`);
  const c = (x, r, f) => { const e = document.createElementNS(NS, "circle"); e.setAttribute("cx", x); e.setAttribute("cy", 50); e.setAttribute("r", r); e.setAttribute("fill", f); s.append(e); }, t = (x, v) => { const e = document.createElementNS(NS, "text"); e.setAttribute("x", x); e.setAttribute("y", 116); e.setAttribute("text-anchor", "middle"); e.textContent = v; s.append(e); };
  c(90, b, colour); c(240, a, tone); t(90, name.length > 24 ? "This one" : name); t(240, other); return s;
}
const MOONS = b => Graph.around.has(b.iri), many = (n, w) => `${n.toLocaleString("en")} ${n === 1 ? w : w.replace(/body$/, "bodie") + "s"}`, aboutQuery = iri => `SELECT ?property ?value WHERE {\n  ${iri} ?property ?value .\n}`;
const BARE = i => !Graph.around.has(Graph.starIri[i]);
function explore(iri) {                                // a star with everything around it, or a planet with its moons
  const b = Graph.bodies.get(iri), i = Graph.index.get(iri), l = Graph.around.get(iri) || [], n = k => l.filter(x => x.kind === k).length, co = i === undefined ? [] : Graph.companions[i] || []; token++; press(null); centre = iri; b ? bodyCard(iri, false) : star(i, false);
  const parts = [["planet", "planet"], ["dwarf planet", "dwarf planet"], ["moon", "moon"]].map(([k, w]) => n(k) && many(n(k), w)).concat(n("asteroid") + n("comet") ? many(n("asteroid") + n("comet"), "small body") : 0, co.length ? many(co.length, "companion star") : 0).filter(Boolean);
  run(Ask.listOf(iri), { title: !i && !b ? "The Solar System" : `${b ? b.name : S.name[i]}: ${parts.join(", ") || "nothing recorded around it"}`, read: "", quiet: false }); $("#note").textContent = !i && !b ? `${parts.join(", ")}. O-Star holds only a few well-known asteroids and comets.` : l.length ? "Nearest to it first." : co.length ? "Its companion stars are listed in the details." : "None of O-Star’s sources list a planet or companion for this star. It may still have some.";
  if (view !== "system") setView("system"); else drawSystem(); const s = $(".stage"); if (innerWidth <= 980 && s.getBoundingClientRect().top < 0) s.scrollIntoView({ block: "start", behavior: "smooth" });
}
function drawSystem() {
  const b = Graph.bodies.get(focus); if (b) { if (centre !== focus) centre = b.host; } else if (Graph.index.has(focus)) centre = focus; System.show(centre, focus);
  const w = Graph.bodies.get(centre), i = Graph.index.get(centre), none = !Graph.around.has(centre), star0 = w ? w.host : centre, sys = s => Graph.index.get(s) ? S.name[Graph.index.get(s)] : "Solar System";
  $("#crumb").replaceChildren(...(w ? [el("button", { className: "link", type: "button", on: () => explore(star0) }, sys(star0)), " › ", el("span", {}, w.name)] : [el("span", {}, sys(centre))]));
  $("#empty").replaceChildren(...(none ? [el("p", {}, (Graph.companions[i] || []).length ? `No planets are recorded around ${S.name[i]}. Its companion stars are at the edges.` : `No planets or companion stars are recorded for ${S.name[i]}.`), el("p", {}, "Try ", ...["Sun", "Proxima Centauri", "τ Ceti", "Copernicus"].map(n => S.name.indexOf(n)).filter(j => j >= 0 && !BARE(j)).flatMap((j, k) => [k ? ", " : "", go(j ? S.name[j] : "the Solar System", () => explore(Graph.starIri[j]))]), ".")] : []));
  $("#clock").hidden = $("#play").hidden = $("#spread").hidden = none; $("#caption").textContent = none ? "" : (System.real ? "Distances are to scale, but body sizes aren’t." : "Distances are squeezed to fit, and body sizes aren’t to scale.") + (!w && !i ? " Positions are real, starting today." : w ? " Moon positions are approximate." : " Where each planet sits on its orbit, and which way the orbit points, are made up.");
}
let face = null;
function portrait(temp, giant) { if (!face) { face = el("div", { className: "face", ariaHidden: "true" }, el("canvas", { width: 300, height: 300 })); Portrait.start(face.firstChild); } Portrait.show(temp, giant); return face; }
function star(i, scroll = true) {
  focus = Graph.starIri[i]; View.choose(i); const k = Graph.kind[i] || S.stage[i], c = $("#card"), pl = Graph.planetsOf[i], co = Graph.companions[i], says = [];
  if (k) says.push(`${/^[AEIOU]/.test(Graph.CLASSES[k].name) ? "An" : "A"} ${lc(Graph.CLASSES[k].name)}`); if (S.con[i] && i) says.push(`in ${DATA.cons[S.con[i]]}`);
  c.replaceChildren(S.temp[i] ? portrait(S.temp[i], (S.rad[i] || 0) > 8) : "", el("h2", {}, S.name[i]), says.length ? el("p", {}, says.join(" "), k ? ". " : "", k ? go("About this type", () => node("os:" + k)) : "") : "",
    facts([["Distance", S.dist[i] === null ? "not known well" : i ? fmt(S.dist[i], 4) + " light years" : "8 light minutes"], ["Temperature", S.temp[i] && "about " + fmt(S.temp[i]) + " K"], ["Radius", S.rad[i] && `about ${fmt(S.rad[i], 2)} × Sun`], ["Light output", S.lum[i] && `about ${fmt(S.lum[i], 2)} × Sun`], ["Brightness in the sky", "magnitude " + S.mag[i]], ["Spectral type", S.sp[i]], ["Catalogue number", S.hip[i] ? "HIP " + S.hip[i] : S.hd[i] ? "HD " + S.hd[i] : ""]]),
    S.basis[i] ? el("p", { className: "small" }, S.basis[i] === 2 ? "The catalogue calls this star a giant, but it is far too faint to be one. O-Star treats it as a main sequence star." : "The catalogue doesn’t give a size class for this star, so its type is estimated from its brightness and temperature.") : "",
    S.rad[i] && i ? scale(S.rad[i], tint(i), S.name[i]) : "", co ? el("h3", {}, co.length > 1 ? "Companion stars" : "Companion star") : "", ...(co || []).map(j => el("div", {}, el("button", { className: "star", type: "button", on: () => star(j) }, dot(tint(j)), el("span", {}, S.name[j])))),
    pl ? el("h3", {}, `${pl.length} ${i ? "known " : ""}${pl.length === 1 ? "planet" : "planets"}`) : "", pl ? el("ul", { className: "pl" }, ...pl.map(p => Graph.bodies.get(p)).sort((a, b) => a.a - b.a).map(b => el("li", {}, world(b.iri), el("span", {}, `${fmt(b.days)}-day orbit`)))) : "", pl || co ? el("button", { className: "go", type: "button", on: () => explore(Graph.starIri[i]) }, i ? "Explore this system" : "Explore the Solar System") : "",
    el("div", { className: "live", id: "live" }, el("h3", {}, "From Wikidata, live"), el("p", {}, "Looking it up…")));
  if (view === "graph") drawWeb(); else if (view === "system") drawSystem(); if (scroll && innerWidth <= 980) c.scrollIntoView({ block: "start", behavior: "smooth" }); clearTimeout(star.t); star.t = setTimeout(() => lookup(i), 350);
}
async function lookup(i) {
  const me = Graph.starIri[i], box = $("#live"), put = (...k) => { if (focus === me && box.isConnected) box.replaceChildren(el("h3", {}, "From Wikidata, live"), ...k); };
  try {
    const codes = [S.hip[i] && "HIP " + S.hip[i], S.hd[i] && "HD " + S.hd[i]].filter(Boolean); let id = i ? codes.length ? await Live.byCode(codes) : null : "Q525";
    if (!id && /^[A-Z]/.test(S.name[i])) id = (await Live.find(S.name[i].replace(/^Gl /, "Gliese "))).find(x => /star|dwarf|giant|binary/i.test(x.about))?.id;
    if (!id) return put(el("p", {}, "Wikidata has no entry I can match to this star.")); put(...liveBits(await Live.facts(id)));
  } catch (e) { put(el("p", {}, e.message)); }
}
function liveBits(f) {
  return [f.about ? el("p", {}, f.about[0].toUpperCase() + f.about.slice(1) + ".") : "", facts(f.list), f.image ? el("img", { src: f.image.src, alt: `Picture of ${f.name || "this star"} from Wikimedia Commons`, loading: "lazy", referrerPolicy: "no-referrer", onerror() { this.remove(); } }) : "",
    el("p", { className: "small" }, ...[f.article && ["Wikipedia", f.article], ["Wikidata", "https://www.wikidata.org/wiki/" + f.id], f.image && ["Picture and credit", f.image.page]].filter(Boolean).flatMap(([t, h], n) => [n ? " · " : "", el("a", { href: h, target: "_blank", rel: "noopener noreferrer" }, t)]))];
}
async function liveCard(id) {
  const c = $("#card"); focus = "wd:" + id; if (view === "system") setView("sky"); View.choose(-1); c.replaceChildren(el("h2", {}, "Looking it up…"));
  try { const f = await Live.facts(id); if (focus !== "wd:" + id) return; c.replaceChildren(el("h2", {}, f.name || id), el("p", { className: "small" }, "From Wikidata, live. Not in O-Star’s graph."), ...liveBits(f)); } catch (e) { c.replaceChildren(el("h2", {}, "No answer"), el("p", {}, e.message)); }
}
const median = a => a.length ? a.sort((x, y) => x - y)[a.length >> 1] : null;
function node(iri, query = true) {                     // a type, class, constellation or planet
  const id = iri.slice(3), c = $("#card"), k = Graph.CLASSES[id]; if (Graph.index.has(iri)) return star(Graph.index.get(iri)); if (Graph.bodies.has(iri)) return bodyCard(iri); focus = iri; View.choose(-1);
  const isType = k && Graph.from(iri, "rdf:type").some(s => Graph.index.has(s)), members = isType ? Graph.from(iri, "rdf:type").map(s => Graph.index.get(s)).filter(i => i !== undefined) : Graph.from(iri, "os:constellation").concat(Graph.from(iri, "os:spectralClass")).map(s => Graph.index.get(s));
  const temp = TYPES[id] || median(members.map(i => S.temp[i]).filter(Boolean)), rad = median(members.map(i => S.rad[i]).filter(Boolean)), next = Graph.get(iri, "os:becomes"), prev = Graph.from(iri, "os:becomes"), spec = DATA.onto.spectral[id.replace("class-", "")], shape = members.length && !Graph.get(iri, "rdf:type").includes("os:Constellation");
  const crowd = k ? Graph.from(iri, "rdf:type").filter(x => Graph.bodies.has(x)) : [], wiki = k?.wiki || (iri.startsWith("os:class-") && spec?.wiki);
  c.replaceChildren(shape && temp ? portrait(temp, rad > 8) : "", el("h2", {}, Graph.name(iri)), el("p", {}, Graph.get(iri, "os:description")[0] || ""),
    facts([["In the graph", members.length ? members.length.toLocaleString("en") + " stars" : crowd.length ? crowd.length.toLocaleString("en") : ""], ["Rule used", k?.rule], ["Colour", iri.startsWith("os:class-") ? spec.colour : ""], ["Temperature range", iri.startsWith("os:class-") ? spec.temp : ""], ["Lifetime", iri.startsWith("os:class-") ? spec.life : ""], ["Typical temperature", shape && median(members.map(i => S.temp[i]).filter(Boolean)) && "about " + fmt(median(members.map(i => S.temp[i]).filter(Boolean)), 2) + " K"], ["Typical radius", shape && rad && "about " + fmt(rad, 2) + " × Sun"]]),
    prev.length ? el("h3", {}, "Comes from") : "", prev.length ? el("div", { className: "chain" }, ...prev.map(x => go(Graph.name(x), () => node(x)))) : "", next.length ? el("h3", {}, next.length > 1 ? "Can turn into" : "Turns into") : "", next.length ? el("div", { className: "chain" }, ...next.map(x => go(Graph.name(x), () => node(x)))) : "",
    members.length ? el("h3", {}, "Brightest examples") : "", ...members.slice().sort((a, b) => S.mag[a] - S.mag[b]).filter(i => i).slice(0, 5).map(i => el("div", {}, el("button", { className: "star", type: "button", on: () => star(i) }, dot(tint(i)), el("span", {}, S.name[i])))),
    wiki ? el("p", { className: "small" }, el("a", { href: "https://en.wikipedia.org/wiki/" + encodeURIComponent(wiki), target: "_blank", rel: "noopener" }, "Read more on Wikipedia")) : "");
  if (query && crowd.length) { press(null); token++; run(`SELECT ?body ?host ?days ?earths WHERE {\n  ?body a ${iri} ; os:orbits ?host .\n  OPTIONAL { ?body os:orbitDays ?days }\n  OPTIONAL { ?body os:radiusEarth ?earths }\n} ORDER BY DESC(?earths)`, { title: `${Graph.name(iri)}: ${crowd.length.toLocaleString("en")} in the graph`, read: "" }); $("#note").textContent = "Largest first."; }
  if (query && members.length) { press(TYPES[id] ? id : null); token++; const con = Graph.get(iri, "rdf:type").includes("os:Constellation"), cond = isType ? `a ${iri}` : con ? `os:constellation ${iri}` : `os:spectralClass ${iri}`; const total = members.filter(i => S.mag[i] !== null).length; run(`SELECT ?star ?mag ?ly ?temp ?radius WHERE {\n  ?star ${cond} ; os:magnitude ?mag .\n  FILTER(?mag > -20)\n  OPTIONAL { ?star os:distanceLy ?ly }\n  OPTIONAL { ?star os:temperatureK ?temp }\n  OPTIONAL { ?star os:radiusSun ?radius }\n} ORDER BY ?mag`, { title: `${total.toLocaleString("en")} ${con ? "stars in " + Graph.name(iri) : isType ? total === 1 ? lc(Graph.name(iri)) : ({ Star: "stars", MainSequence: "main sequence stars" }[id] || lc(Graph.name(iri)).replace(/star with known planets$/, "stars with known planets").replace(/(star|giant|dwarf)$/, "$1s")) : `stars of ${Graph.name(iri)}`}`, read: "" }); if (!con && !isType) $("#note").textContent = "Brightest in the sky first."; else $("#note").textContent = "Brightest in the sky first."; }
  if (view === "graph") drawWeb();
}

// ---------- a planet, moon or small body ----------
let orb = null;
function bodyCard(iri, scroll = true) {
  const b = Graph.bodies.get(iri), i = Graph.index.get(b.host), up = Graph.bodies.get(b.host), c = $("#card"), size = b.size ? Graph.CLASSES[b.size] : null, sun = i === 0, what = b.kind === "planet" && size ? lc(size.name) : b.kind, notes = [], about = (v, u, guess) => v === null || v === undefined ? "" : `${guess ? "about " : ""}${fmt(v)}${u}`; focus = iri; View.choose(i ?? -1);
  if (!orb) orb = el("div", { className: "face", ariaHidden: "true" }, el("canvas", { width: 300, height: 300 })); System.portrait(orb.firstChild, b);
  if (b.meLeast) notes.push("Its mass is a minimum, because the tilt of its orbit isn’t known."); if (b.reGuess) notes.push("Its radius was worked out from its mass, not measured."); if (b.aGuess || b.daysGuess) notes.push(`${b.aGuess ? "Its distance" : "Its orbit time"} was worked out from the other orbit figures.`); if (b.me > 4132) notes.push("It is so heavy that it may be a brown dwarf instead of a planet."); if (b.doubt) notes.push("Some astronomers doubt that this planet exists.");
  const kids = Graph.around.get(iri) || [], rad = b.km ? `${fmt(b.km, 4)} km` : about(b.re, " × Earth", b.reGuess);
  c.replaceChildren(orb, el("h2", {}, b.name), el("p", {}, `${/^[aeiou]/i.test(what) ? "An" : "A"} ${what} orbiting `, go(sun ? "the Sun" : up ? up.name : S.name[i], () => up ? bodyCard(b.host) : star(i)), ".", size ? " " : "", size ? go("About this type", () => node("os:" + b.size)) : ""),
    facts([[up ? "Distance from it" : "Distance from its star", up ? fmt(b.a) + " km" : about(b.a, " × Earth–Sun", b.aGuess)], ["Orbit", b.days > 1000 ? about(b.days / 365.25, " years", b.daysGuess) : about(b.days, " days", b.daysGuess)], ["Orbit shape", b.e === null || b.e === undefined ? "" : b.e < .02 ? "nearly a circle" : b.e < .25 ? "slightly stretched" : b.e < .6 ? "stretched" : "very stretched"], ["Radius", rad], ["Mass", b.me ? b.me < .001 ? "" : `${b.meLeast ? "at least " : ""}${fmt(b.me)} × Earth` : ""], ["Temperature, estimated", b.eqt ? fmt(b.eqt) + " K" : ""], ["Liquid water possible", b.temperate ? b.name === "Earth" ? "yes, and it has oceans" : b.size === "RockyPlanet" ? "by distance, yes" : "by distance, though it may have no solid surface" : ""], ["Found", b.year ? String(b.year) + (b.how ? ", by " + lc(b.how) : "") : ""], ["System’s distance", i ? fmt(S.dist[i], 4) + " light years" : ""]]),
    notes.length ? el("p", { className: "small" }, notes.join(" ")) : "", b.re && b.name !== "Earth" ? scale(b.re, System.colour(b), b.name, "Earth", "#6ea3e0") : "",
    kids.length ? el("h3", {}, kids.length > 8 ? `Largest of ${kids.length} moons` : kids.length > 1 ? "Moons" : "Moon") : "", kids.length ? el("ul", { className: "pl" }, ...[...kids].sort((x, y) => (y.re || 0) - (x.re || 0)).slice(0, 8).map(m => el("li", {}, world(m.iri), el("span", {}, `${fmt(m.days)}-day orbit`)))) : "",
    el("div", { className: "row" }, kids.length ? el("button", { className: "go", type: "button", on: () => explore(iri) }, kids.length > 1 ? "Explore its moons" : "See its moon’s orbit") : "", view === "system" && System.centre === b.host ? "" : el("button", { className: "more", type: "button", on: () => { explore(b.host); bodyCard(iri, false); } }, "Show its orbit")),
    el("div", { className: "live", id: "live" }, el("h3", {}, "From Wikidata, live"), el("p", {}, "Looking it up…")));
  if (view === "graph") drawWeb(); else if (view === "system") drawSystem(); if (scroll && innerWidth <= 980) c.scrollIntoView({ block: "start", behavior: "smooth" }); clearTimeout(star.t); star.t = setTimeout(() => lookupBody(b), 350);
}
async function lookupBody(b) {
  const box = $("#live"), put = (...k) => { if (focus === b.iri && box.isConnected) box.replaceChildren(el("h3", {}, "From Wikidata, live"), ...k); }, same = t => t.toLowerCase().replace(/[^a-z0-9]/g, "");
  try { const want = b.kind === "moon" ? /moon|satellite/i : b.kind === "comet" ? /comet/i : /planet|asteroid|dwarf/i, l = (await Live.find(b.name)).filter(x => want.test(x.about)), hit = l.find(x => same(x.name) === same(b.name)) || (b.host === Graph.starIri[0] || b.kind === "moon" ? l[0] : l.length === 1 ? l[0] : null); if (!hit) return put(el("p", {}, `Wikidata has no entry I can match to this ${b.kind}.`)); const f = await Live.facts(hit.id); f.list = f.list.filter(x => !["Mass", "Radius", "Distance"].includes(x[0])); put(...liveBits(f)); } catch (e) { put(el("p", {}, e.message)); }
}

// ---------- the graph itself ----------
function drawWeb() {
  const box = $("#web"), W = Math.max(320, box.clientWidth), H = Math.max(360, box.clientHeight), NS = "http://www.w3.org/2000/svg", mk = (t, a, x) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (x !== undefined) e.textContent = x; return e; }, svg = mk("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": "What the graph connects to " + Graph.name(focus) });
  if (focus.startsWith("wd:")) focus = "os:Star"; const small = W < 560, cap = small ? 9 : 16, groups = [], g = (label, list, act) => { if (list.length) groups.push({ label, list, act }); }, known = x => typeof x === "string" && /^os:/.test(x);
  for (const p of ["rdf:type", "rdfs:subClassOf", "os:becomes", "os:spectralClass", "os:constellation", "os:companion", "os:hasPlanet", "os:hasMoon", "os:hasSmallBody", "os:orbits"]) g(PRED[p], Graph.get(focus, p).filter(x => known(x) && x !== "os:Star" && x !== "os:Body" && x !== "os:NakedEyeStar"));
  g("comes from", Graph.from(focus, "os:becomes")); g("kinds", Graph.from(focus, "rdfs:subClassOf"));
  const kids = [...Graph.from(focus, "rdf:type"), ...Graph.from(focus, "os:constellation"), ...Graph.from(focus, "os:spectralClass")]; if (kids.length) g("example", kids.slice().sort((a, b) => (S.mag[Graph.index.get(a)] ?? 99) - (S.mag[Graph.index.get(b)] ?? 99)));
  if (!groups.length) g("start here", ["os:Star"]);
  let room = cap - groups.length; const take = groups.map(() => 1); while (room > 0) { let any = false; groups.forEach((x, i) => { if (room > 0 && take[i] < x.list.length) { take[i]++; room--; any = true; } }); if (!any) break; }
  const items = groups.flatMap((x, i) => x.list.slice(0, take[i]).map((v, n) => ({ v, label: x.label, rest: n === take[i] - 1 ? x.list.length - take[i] : 0 }))), cx = W / 2, cy = H / 2 + 16, rx = W / 2 - (small ? 66 : 130), ry = H / 2 - 74, lines = mk("g", {}), nodes = mk("g", {});
  const looks = v => { const i = Graph.index.get(v); if (i !== undefined) return [tint(i), 8]; if (Graph.bodies.has(v)) return [System.colour(Graph.bodies.get(v)), 9]; const id = v.slice(3); if (TYPES[id]) return [css(View.colour(TYPES[id])), 11]; if (v.startsWith("os:class-")) return ["#7f93b2", 9]; return Graph.CLASSES[id] ? ["#d9b566", 9] : ["#6f8099", 8]; };
  const cut = t => small && t.length > 17 ? t.slice(0, 16) + "…" : t;
  items.forEach((it, n) => {
    const a = -Math.PI / 2 + (n + .5) / items.length * 2 * Math.PI, wob = items.length > 9 && n % 2 ? .8 : 1, x = cx + Math.cos(a) * rx * wob, y = cy + Math.sin(a) * ry * (items.length > 9 && n % 2 ? .84 : 1); lines.append(mk("line", { x1: cx, y1: cy, x2: x, y2: y }));
    const [f, r] = looks(it.v), b = mk("g", { role: "button", tabindex: 0, "aria-label": `${it.label}: ${Graph.name(it.v)}` }); b.append(mk("circle", { cx: x, cy: y, r: 20, fill: "transparent" }), mk("circle", { cx: x, cy: y, r, fill: f }), mk("text", { x, y: y + (Math.sin(a) < 0 ? -r - 7 : r + 17), "text-anchor": "middle" }, cut(Graph.name(it.v))), mk("text", { x, y: y + (Math.sin(a) < 0 ? -r - 23 : r + 32), "text-anchor": "middle", class: "pred" }, it.label + (it.rest > 0 ? ` (+${it.rest.toLocaleString("en")})` : "")));
    const act = () => { node(it.v); $("#web .mid")?.focus?.(); }; b.addEventListener("click", act); b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } }); nodes.append(b);
  });
  const m = mk("g", { class: "mid", tabindex: -1 }), [f] = looks(focus); m.append(mk("circle", { cx, cy, r: 22, fill: f }), mk("text", { x: cx, y: cy + 46, "text-anchor": "middle" }, Graph.name(focus))); svg.append(lines, nodes, m); box.replaceChildren(svg);
}

// ---------- start ----------
for (const [t, temp] of Object.entries(TYPES)) { const b = el("button", { type: "button", on: () => node("os:" + t) }, dot(css(View.colour(temp)), DOT[t] || 12), plural(Graph.CLASSES[t].name)); b.dataset.t = t; b.setAttribute("aria-pressed", "false"); $("#types").append(b); }
$("#built").textContent = new Date(DATA.built + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
View.start($("#plate"), star);
System.start($("#orbit"), iri => node(iri), d => { const i = Graph.index.get(System.centre); $("#clock").textContent = i === 0 ? System.date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : d < 1000 ? `${d.toFixed(d < 100 ? 1 : 0)} days` : `${(d / 365.25).toFixed(1)} years`; });
const playLabel = () => { $("#play").textContent = System.playing ? "Pause" : "Play"; }; playLabel(); $("#play").addEventListener("click", () => { System.play(!System.playing); playLabel(); });
$("#spread").addEventListener("click", e => { const on = e.currentTarget.getAttribute("aria-pressed") !== "true"; e.currentTarget.setAttribute("aria-pressed", on); System.scale(on); drawSystem(); });
$("#ask").addEventListener("submit", e => { e.preventDefault(); ask($("#q").value || $("#q").placeholder); if (!$("#q").value) $("#q").value = $("#q").placeholder; });
for (const r of document.querySelectorAll("[name=src]")) r.addEventListener("change", () => { if ($("#q").value.trim()) ask($("#q").value); });
$("#run").addEventListener("click", runCode); for (const b of $("#zoom").children) b.addEventListener("click", () => (view === "system" ? System : View).zoom(+b.dataset.z));
const tabs = [...document.querySelectorAll("[data-view]")]; tabs.forEach((b, i) => { b.addEventListener("click", () => setView(b.dataset.view)); b.addEventListener("keydown", e => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { const t = tabs[(i + d + tabs.length) % tabs.length]; t.focus(); t.click(); } }); });
let rs; addEventListener("resize", () => { clearTimeout(rs); rs = setTimeout(() => view === "graph" && drawWeb(), 150); });
function open() { const m = /^#q=(.+)/.exec(location.hash); let q = "brightest stars in Orion"; if (m) try { q = decodeURIComponent(m[1]); } catch { } $("#q").value = q; ask(q); if (!m) remember(""); }
addEventListener("hashchange", open); open();
