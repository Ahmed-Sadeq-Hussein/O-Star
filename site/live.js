/* Live questions to Wikidata, straight from the browser. Everything that comes back is treated as plain text. */
const Live = (() => {
  const SP = "https://query.wikidata.org/sparql", cache = new Map(), ent = u => (u.match(/^https?:\/\/www\.wikidata\.org\/entity\/(Q\d+)$/) || [])[1];
  async function get(url) {
    if (cache.has(url)) return cache.get(url);
    const c = new AbortController(), t = setTimeout(() => c.abort(), 25000); let r;
    try { r = await fetch(url, { signal: c.signal, headers: { Accept: "application/sparql-results+json, application/json" } }); }
    catch { throw new Error(navigator.onLine === false ? "You seem to be offline." : "Wikidata didn’t answer in time."); } finally { clearTimeout(t); }
    if (r.status === 429) throw new Error("Wikidata is limiting requests. Wait a minute and try again.");
    if (r.status === 400) throw new Error("Wikidata couldn’t read that query."); if (!r.ok) throw new Error(`Wikidata returned an error (${r.status}). Try a narrower question.`);
    const j = await r.json(); cache.set(url, j); return j;
  }
  async function sparql(q) {
    const j = await get(SP + "?format=json&query=" + encodeURIComponent(q));
    return { cols: j.head.vars.map(v => "?" + v), rows: j.results.bindings.map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => ["?" + k, v.datatype && /decimal|integer|double/.test(v.datatype) ? +v.value : v.value]))) };
  }
  const find = async name => (await get("https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&origin=*&language=en&uselang=en&limit=8&search=" + encodeURIComponent(name))).search.map(x => ({ id: x.id, name: x.label || x.id, about: x.description || "" }));
  const byCode = async codes => { const r = await sparql(`SELECT ?s ?c WHERE { VALUES ?c { ${codes.map(c => JSON.stringify(c)).join(" ")} } ?s wdt:P528 ?c } LIMIT 4`); return r.rows.length ? ent((r.rows.find(x => x["?c"] === codes[0]) || r.rows[0])["?s"]) : null; };
  const SHOW = { P2067: "Mass", P2120: "Radius", P6879: "Temperature", P2060: "Luminosity", P2583: "Distance" };
  async function facts(id) {
    if (!/^Q\d+$/.test(id)) throw new Error("Not a Wikidata item.");
    const [a, b] = await Promise.all([
      sparql(`SELECT ?name ?about ?image ?article ?type ?namedLabel ?finderLabel WHERE { OPTIONAL { wd:${id} rdfs:label ?name. FILTER(lang(?name)="en" || lang(?name)="mul") } OPTIONAL { wd:${id} schema:description ?about. FILTER(lang(?about)="en") } OPTIONAL { wd:${id} wdt:P18 ?image } OPTIONAL { ?article schema:about wd:${id}; schema:isPartOf <https://en.wikipedia.org/> } OPTIONAL { wd:${id} wdt:P215 ?type } OPTIONAL { wd:${id} wdt:P138 ?named } OPTIONAL { wd:${id} wdt:P61 ?finder } SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } LIMIT 1`),
      sparql(`SELECT ?p ?v ?u WHERE { VALUES ?p { ${Object.keys(SHOW).map(p => "wd:" + p).join(" ")} } ?p wikibase:claim ?c; wikibase:statementValue ?sv. wd:${id} ?c ?s. ?s a wikibase:BestRank; ?sv ?n. ?n wikibase:quantityAmount ?v; wikibase:quantityUnit ?un. ?un rdfs:label ?u. FILTER(lang(?u)="en") } LIMIT 40`),
    ]);
    const x = a.rows[0] || {}, list = [], seen = {};
    for (const r of b.rows) { const k = r["?p"].split("/").pop(); (seen[k] ||= new Set()).add(`${(+r["?v"]).toLocaleString("en", { maximumSignificantDigits: 4 })} ${r["?u"]}`); }
    for (const k in SHOW) if (seen[k]) list.push([SHOW[k], [...seen[k]].slice(0, 2).join(" or ")]);
    if (x["?type"]) list.unshift(["Spectral type", x["?type"]]); if (x["?namedLabel"]) list.push(["Named after", x["?namedLabel"]]); if (x["?finderLabel"]) list.push(["Discovered by", x["?finderLabel"]]);
    const file = /^https?:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/(.+)$/.exec(x["?image"] || "");
    return { id, name: x["?name"], about: x["?about"], list, article: /^https:\/\/en\.wikipedia\.org\/wiki\//.test(x["?article"] || "") ? x["?article"] : null, image: file && { src: `https://commons.wikimedia.org/wiki/Special:FilePath/${file[1]}?width=640`, page: `https://commons.wikimedia.org/wiki/File:${file[1]}` } };
  }
  // the same question, written for Wikidata
  const RX = { RedDwarf: "^M[^I]*V", OrangeDwarf: "^K[^I]*V", SunLike: "^G[^I]*V", BlueMainSequence: "^[OB][^I]*V", MainSequence: "^[OBAFGKM][^I]*V", Subgiant: "^[OBAFGKM][^I]*IV", RedGiant: "^[KM][^I]*III", BlueGiant: "^[OB][^I]*III", Giant: "^[OBAFGKM][^I]*III", BrightGiant: "^[OBAFGKM][^I]*II([^I]|$)", RedSupergiant: "^[KM][^I]*I(a|b|$|-)", BlueSupergiant: "^[OB][^I]*I(a|b|$|-)", Supergiant: "^[OBAFGKM][^I]*I(a|b|$|-)", WhiteDwarf: "^D[ABCOQZ]" };
  function translate(graphQuery) {
    const t = [...graphQuery.matchAll(/os:([A-Z]\w+)/g)].map(m => m[1]), type = t.find(x => RX[x]), con = Object.keys(DATA.cons).find(k => graphQuery.includes("os:constellation " + Graph.conIri[k] + " ")), letter = (graphQuery.match(/os:class-(\w)/) || [])[1];
    if ((!type && !letter && !con) || /os:becomes|COUNT/.test(graphQuery)) return null; const rx = type ? RX[type] : letter ? "^" + letter : "", q = con && DATA.conq[con]; if (con && !q) return null;
    const lost = []; if (/FILTER\(\?(ly|temp|radius|lum|mag) /.test(graphQuery) || /limit/.test(graphQuery)) lost.push("number limits"); if (/PlanetHost|VariableStar|NakedEye|companion/.test(graphQuery)) lost.push("planets, companions and variability"); if (/ORDER BY (?!\?mag|\?ly)/.test(graphQuery)) lost.push("the sort order");
    const name = `?star rdfs:label ?label .\n  FILTER(lang(?label) = "en" || lang(?label) = "mul")`, rule = rx ? `\n  FILTER(REGEX(?type, "${rx}"))` : "";
    const sparql = q ? `SELECT ?star (SAMPLE(?label) AS ?name) (SAMPLE(?type) AS ?spectrum) (MIN(?m) AS ?magnitude) WHERE {\n  ?star wdt:P59 wd:${q} ; wdt:P1215 ?m ; wdt:P215 ?type .${rule}\n  ${name}\n} GROUP BY ?star ORDER BY ?magnitude LIMIT 50`
      : `SELECT ?star (SAMPLE(?label) AS ?name) (SAMPLE(?type) AS ?spectrum) WHERE {\n  ${type === "WhiteDwarf" ? "?star wdt:P31 wd:Q5871 ; wdt:P215 ?type ." : `{ SELECT ?star ?type WHERE { ?star wdt:P215 ?type .${rule} } LIMIT 400 }`}\n  ${name}\n} GROUP BY ?star LIMIT 50`;
    return { sparql, lost, sorted: !!q };
  }
  return { sparql, find, byCode, facts, translate, ent };
})();
