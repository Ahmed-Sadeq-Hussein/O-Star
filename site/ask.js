/* Turns a plain English question into SPARQL by rules, with no language model. It reports any words it did not use. */
const Ask = (() => {
  const S = DATA.stars, CON = Object.entries(DATA.cons), fold = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'");
  const names = new Map();
  S.name.forEach((n, i) => { const k = fold(n); if (!names.has(k)) names.set(k, i); });
  for (const [a, n] of [["alpha centauri", "Rigil Kentaurus"], ["alpha centauri a", "Rigil Kentaurus"], ["alpha centauri b", "Toliman"], ["north star", "Polaris"], ["pole star", "Polaris"], ["sol", "Sun"], ["our star", "Sun"], ["dog star", "Sirius"]]) { const i = S.name.indexOf(n); if (i >= 0) names.set(a, i); }
  S.hd.forEach((h, i) => { if (h) names.set("hd " + h, i); }); S.hip.forEach((h, i) => { if (h) names.set("hip " + h, i); });
  const LETTERS = Object.fromEntries("α alpha β beta γ gamma δ delta ε epsilon ζ zeta η eta θ theta ι iota κ kappa λ lambda μ mu ν nu ξ xi ο omicron π pi ρ rho σ sigma τ tau υ upsilon φ phi χ chi ψ psi ω omega".split(" ").map((x, i, l) => i % 2 ? null : [x, l[i + 1]]).filter(Boolean));
  S.name.forEach((n, i) => { const g = LETTERS[n[0]]; if (g) { const t = fold(g + n.slice(1)).replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, c => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)); for (const k of [t, t.replace(/\d+ /, " ")]) if (!names.has(k)) names.set(k, i); } });
  for (const p of DATA.planets) { const h = p[1].replace(/ [a-zA-Z]$/, ""); for (const k of [fold(h), fold(h.replace(/ ([A-Z][A-Za-z]{2})$/, (m, c) => DATA.gen[c] ? " " + DATA.gen[c] : m))]) if (!names.has(k)) names.set(k, p[0]); }
  const worlds = new Map(); for (const b of Graph.bodies.values()) { const put = k => { if (!worlds.has(k)) worlds.set(k, b.iri); }; put(fold(b.name)); const m = / ([a-z])$/.exec(b.name), i = Graph.index.get(b.host); if (m && i) { put(fold(S.name[i]) + " " + m[1]); if (LETTERS[S.name[i][0]]) put(fold(LETTERS[S.name[i][0]] + S.name[i].slice(1)) + " " + m[1]); } } worlds.set("the moon", "os:body-Moon"); worlds.set("halley", "os:body-HalleysComet"); worlds.set("proxima b", worlds.get("proxima centauri b"));
  const TYPES = [["red supergiants?", "RedSupergiant"], ["blue supergiants?", "BlueSupergiant"], ["supergiants?", "Supergiant"], ["red giants?", "RedGiant"], ["blue giants?", "BlueGiant"], ["bright giants?", "BrightGiant"], ["subgiants?", "Subgiant"], ["giants?", "Giant"],
    ["red dwarf(?:s|ves)?", "RedDwarf"], ["orange dwarf(?:s|ves)?", "OrangeDwarf"], ["white dwarf(?:s|ves)?", "WhiteDwarf"], ["yellow dwarf(?:s|ves)?", "SunLike"], ["(?:sun|solar)[- ]?(?:like|type)", "SunLike"], ["(?:stars )?like the sun", "SunLike"], ["blue main sequence", "BlueMainSequence"], ["main[- ]sequence", "MainSequence"], ["evolved", "EvolvedStar"]];
  const HAS = [["variable", "VariableStar"], ["(?:with|have|has|having|that host|hosting) (?:any |known |confirmed )*(?:exo)?planets?|planet hosts?", "PlanetHost"], ["naked[- ]eye|visible(?: without a telescope)?", "NakedEyeStar"]];
  const SORT = [["most luminous|intrinsically brightest", "lum", 1], ["least luminous", "lum", 0], ["brightest", "mag", 0], ["faintest|dimmest", "mag", 1], ["nearest|closest", "ly", 0], ["farthest|furthest|most distant", "ly", 1], ["hottest", "temp", 1], ["coolest|coldest", "temp", 0], ["largest|biggest", "radius", 1], ["smallest|tiniest", "radius", 0]];
  const PROP = { lum: "os:luminositySun", mag: "os:magnitude", ly: "os:distanceLy", temp: "os:temperatureK", radius: "os:radiusSun" };
  const KEY = { lum: "lum", mag: "mag", ly: "dist", temp: "temp", radius: "rad" };
  const COMPARE = [["hotter than|warmer than|above", "temp", ">"], ["cooler than|colder than", "temp", "<"], ["larger than|bigger than|over", "radius", ">"], ["smaller than", "radius", "<"], ["brighter than", "mag", "<"], ["fainter than|dimmer than", "mag", ">"], ["more luminous than", "lum", ">"], ["less luminous than", "lum", "<"], ["within|closer than|nearer than|less than", "ly", "<"], ["farther than|further than|beyond|more than", "ly", ">"]];
  const FILLER = new Set("a an the of in is are was were what which who whom show me find list give all any stars star and or that there do does i we you can see from earth to our us sky night with by for it its please tell about information info how many much hot big far bright away sun's than constellation known currently named most right now light years year suns times size kelvin k ly magnitude some their have has be on at temperature distance size radius type class kind kinds types".split(" "));
  const num = t => parseFloat(t.replace(/,/g, "")) * (/\bthousand\b/.test(t) ? 1e3 : 1);
  const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function findName(q) {                               // the longest star name in the question
    const w = q.replace(/[?!.,]+(?=\s|$)/g, "").split(/\s+/);
    for (let n = Math.min(5, w.length); n; n--) for (let i = 0; i + n <= w.length; i++) { const k = w.slice(i, i + n).join(" ").replace(/'s$/, m => names.has(w.slice(i, i + n).join(" ")) ? m : ""); if (names.has(k) && !(n === 1 && CON.some(c => fold(c[1]) === k))) return { i: names.get(k), k }; }
    return null;
  }
  const listOf = iri => `SELECT ?body ?kind ?${Graph.bodies.has(iri) ? "km" : "au"} ?days ?earths WHERE {\n  ?body os:orbits ${iri} ; os:kind ?kind ; ${Graph.bodies.has(iri) ? "os:distanceKm ?km" : "os:distanceAu ?au"} .\n  OPTIONAL { ?body os:orbitDays ?days }\n  OPTIONAL { ?body os:radiusEarth ?earths }\n} ORDER BY ?${Graph.bodies.has(iri) ? "km" : "au"}`;
  // questions about planets, moons and whole systems
  function planetary(q) {
    q = q.replace(/[·,.]+(?=\s|$)/g, " ").replace(/\s+/g, " ").trim(); const sys = iri => ({ system: iri, sparql: listOf(iri), read: "", ignored: [] });
    if (/\b(?:solar|our(?: own)?) system\b/.test(q)) return sys(Graph.starIri[0]);
    const own = q.replace(/\b(?:show me|show|the|what|which|are|is|there|list|all|explore|find|how many|does|do|has|have|known|star|see|open|about|tell|me)\b/g, " ").replace(/\s+/g, " ").trim(), m = /^(planets|moons|bodies|system|worlds|everything) (?:(?:of|around|orbiting|orbit|in|near|for) )?(.+)$/.exec(own) || (own.match(/^(.+?)(?:'s?)? (planets|moons|system|planetary system)$/) || []).slice(0, 3).map((x, i, l) => i ? l[3 - i] : x);
    if (m[2]) { const n = m[2].trim(), w = worlds.get(n), s = names.get(n.replace(/ system$/, "")); if (/moons/.test(m[1])) { if (w) return Graph.around.has(w) ? sys(w) : { body: w, read: "", ignored: [] }; } else if (s !== undefined) return sys(Graph.starIri[s]); else if (w) return sys(Graph.around.has(w) ? w : Graph.bodies.get(w).host); }
    const bare = q.replace(/^(?:what is|what's|tell me about|show me|find|where is|how (?:big|far|hot|heavy|old) is) /, "").replace(/^(?:planet|moon|asteroid|comet) | (?:planet|moon|asteroid|comet)$/g, "").trim(), w = worlds.get(bare); if (w && (!names.has(bare) || bare !== q)) return { body: w, read: "", ignored: [] };
    if (/\bstars?\b|\b(?:with|have|has|having|hosting) (?:any |known |confirmed )*(?:exo)?planets?\b/.test(q) || !/\b(?:(?:exo|dwarf )?planets?|worlds?|moons?|asteroids?|comets?|super-?earths?|mini-?neptunes?|gas giants?)\b/.test(q)) return null;
    const take = re => { const x = q.match(re); if (x) q = q.replace(x[0], " "); return x; }, pats = [], filt = [], said = []; let kind = "Planet", sort = ["ly", 0], cols = new Set(["ly"]);
    for (const [re, id] of [[/\bdwarf planets?\b/, "DwarfPlanet"], [/\bmoons?\b/, "Moon"], [/\basteroids?\b/, "Asteroid"], [/\bcomets?\b/, "Comet"], [/\b(?:rocky|earth[- ]size[d]?|earth[- ]like|small)(?: (?:exo)?planets?| worlds?)?/, "RockyPlanet"], [/\bsuper-?earths?\b|\bmini-?neptunes?\b/, "MiniNeptune"], [/\bneptune[- ]?(?:like|size[d]?)(?: (?:exo)?planets?)?/, "NeptuneSize"], [/\b(?:gas giants?|giant (?:exo)?planets?|jupiter[- ]?(?:like|size[d]?)(?: (?:exo)?planets?)?)/, "GiantPlanet"]]) if (take(re)) { kind = id; break; }
    take(/\b(?:exo)?planets?\b|\bworlds?\b/); const types = [kind], local = ["DwarfPlanet", "Moon", "Asteroid", "Comet"].includes(kind); said.push(Graph.CLASSES[kind].name.toLowerCase());
    if (take(/\b(?:in the |inside the )?(?:habitable|goldilocks|liquid water|temperate) ?(?:zones?)?\b|\bwith liquid water\b|\bwhere liquid water is possible\b/) && !local) { types.push("TemperatePlanet"); said.push("liquid water possible"); }
    const d = take(/\b(?:within|closer than|nearer than|less than) ([\d.,]+) ?(light[- ]?years?|ly|parsecs?|pc)\b/); if (d && !local) { const v = +(parseFloat(d[1].replace(/,/g, "")) * (/^p/.test(d[2]) ? 3.26156 : 1)).toFixed(2); filt.push(`  FILTER(?ly < ${v})`); said.push(`distance below ${v} light years`); }
    const y = take(/\b(?:discovered|found) (in|since|after|before) (\d{4})\b/); if (y) { filt.push(`  FILTER(?year ${{ in: "=", since: ">=", after: ">", before: "<" }[y[1]]} ${y[2]})`); cols.add("year"); said.push(`found ${y[1]} ${y[2]}`); }
    for (const [re, k, down] of [[/\b(?:nearest|closest)\b/, local ? "orbit" : "ly", 0], [/\b(?:farthest|furthest|most distant)\b/, local ? "orbit" : "ly", 1], [/\b(?:largest|biggest)\b/, "earths", 1], [/\bsmallest\b/, "earths", 0], [/\b(?:heaviest|most massive)\b/, "mass", 1], [/\blightest\b/, "mass", 0], [/\b(?:fastest|shortest)(?: orbits?)?\b/, "days", 0], [/\b(?:slowest|longest)(?: orbits?)?\b/, "days", 1], [/\b(?:newest|latest)\b/, "year", 1], [/\boldest\b/, "year", 0]]) { const x = take(re); if (x) { sort = [k, down]; said.push(x[0] + " first"); break; } }
    if (local) { cols.delete("ly"); if (sort[0] === "ly") sort = [kind === "Moon" ? "earths" : "orbit", kind === "Moon" ? 1 : 0]; } if (sort[0] === "orbit") sort[0] = kind === "Moon" ? "km" : "au"; const lim = take(/\b(?:top |first )?(\d{1,3})\b/); cols.add(sort[0]); cols.add("earths"); cols.add("days"); if (!local) cols.add("au");
    const P = { ly: "?host os:distanceLy", earths: "?body os:radiusEarth", mass: "?body os:massEarth", days: "?body os:orbitDays", year: "?body os:discoveredIn", au: "?body os:distanceAu", km: "?body os:distanceKm" }, must = k => k === sort[0] || filt.some(f => f.includes("?" + k + " "));
    const count = !!take(/\b(how many|count|number of)\b/), ignored = q.split(/\s+/).filter(w => w && !FILLER.has(w)), head = `  ?body a ${types.map(t => "os:" + t).join(" , ")} ; os:orbits ?host .`;
    if (count) return { sparql: `SELECT (COUNT(DISTINCT ?body) AS ?bodies) WHERE {\n${[head, ...[...cols].filter(k => filt.some(f => f.includes("?" + k + " "))).map(k => `  ${P[k]} ?${k} .`), ...filt].join("\n")}\n}`, read: said.join(", "), count: true, bodies: true, ignored };
    return { sparql: `SELECT ?body ?host ${[...cols].map(k => "?" + k).join(" ")} WHERE {\n${[head, ...[...cols].filter(must).map(k => `  ${P[k]} ?${k} .`), ...filt, ...[...cols].filter(k => !must(k)).map(k => `  OPTIONAL { ${P[k]} ?${k} }`)].join("\n")}\n} ORDER BY ${sort[1] ? `DESC(?${sort[0]})` : `?${sort[0]}`} LIMIT ${lim ? lim[1] : 500}`, read: said.join(", "), bodies: true, ignored };
  }
  function parse(text) {
    let q = " " + fold(text).replace(/[?!]+/g, " ").replace(/\s+/g, " ").trim() + " "; const said = [], take = re => { const m = q.match(re); if (m) q = q.replace(m[0], " · "); return m; };
    const B = s => new RegExp("(?<![\\w-])(?:" + s + ")(?![\\w-])");
    // what a kind of star turns into
    const fate = /\b(become|becomes|turn into|turns into|end|ends|die|dies|happens to|fate|future)\b/.test(q);
    if (fate) {
      for (const [re, id] of [...TYPES, ["neutron stars?", "NeutronStar"], ["supernova[es]?", "Supernova"], ["planetary nebula[es]?", "PlanetaryNebula"]]) if (B(re).test(q)) return { focus: "os:" + id, sparql: `SELECT ?next ?name ?description WHERE {\n  os:${id} os:becomes ?next .\n  ?next rdfs:label ?name ; os:description ?description .\n}`, read: `What a ${Graph.CLASSES[id].name.toLowerCase()} turns into`, ignored: [] };
      const s = findName(q.trim()); const t = s && (Graph.kind[s.i] || S.stage[s.i]);
      if (t) return { star: s.i, sparql: `SELECT ?type ?next WHERE {\n  ${Graph.starIri[s.i]} a ?class .\n  ?class rdfs:label ?type ; os:becomes ?later .\n  ?later rdfs:label ?next .\n}`, read: `What ${s.i ? S.name[s.i] : "the Sun"} is expected to turn into`, ignored: [] };
    }
    const per = q.match(/\b(?:per|by|in each|for each|of each) (spectral class|class|constellation|type|kind)\b/);
    if (per) {
      const con = per[1] === "constellation", cls = /class/.test(per[1]);
      return { sparql: con ? "SELECT ?constellation (COUNT(?star) AS ?stars) WHERE {\n  ?star a os:Star ; os:constellation ?c .\n  ?c rdfs:label ?constellation .\n} GROUP BY ?constellation ORDER BY DESC(?stars)" : cls ? "SELECT ?class (COUNT(?star) AS ?stars) WHERE {\n  ?star a os:Star ; os:spectralClass ?c .\n  ?c rdfs:label ?class .\n} GROUP BY ?class ORDER BY DESC(?stars)" : "SELECT ?type (COUNT(?star) AS ?stars) WHERE {\n  ?star a ?t .\n  ?t rdfs:label ?type ; rdfs:subClassOf ?parent .\n} GROUP BY ?type ORDER BY DESC(?stars)", read: `Number of stars in each ${per[1]}`, ignored: [] };
    }
    const far = planetary(q); if (far) return far;
    const types = [], filt = [], cols = new Set(); let con = null, letter = null, sort = null;
    const count = !!take(/\b(how many|count|number of)\b/); if (count) said.push("count");
    for (const [re, id] of HAS) if (take(B(re))) { types.push(id); said.push(Graph.CLASSES[id].name.toLowerCase()); }
    if (take(/\b(?:binary|multiple|double) stars?\b|\bwith (?:a )?companions?\b/)) { filt.push("  ?star os:companion ?other ."); said.push("has a companion star"); }
    const L = take(/\b(?:class|type|spectral class|spectral type) ([obafgkmcsw])\b|(?<!['\w-])([obafgkmcsw])[- ](?:type|class|stars?)\b/);
    if (L) { letter = (L[1] || L[2]).toUpperCase(); if (L[2] && /stars?/.test(L[0]) && letter === "A" && !/-/.test(L[0]) && !/ class| type/.test(L[0])) letter = null; else said.push("class " + letter); }
    if (take(/\bcarbon stars?\b/)) { letter = "C"; said.push("carbon stars"); } if (take(/\bwolf[- ]rayet(?: stars?)?\b/)) { letter = "W"; said.push("Wolf–Rayet stars"); }
    // comparisons, with a number or with a named star
    for (let guard = 0; guard < 4; guard++) {
      let hit = false;
      for (const [re, key, op] of COMPARE) {
        const m = q.match(new RegExp("(?<![\\w-])(?:" + re + ") (?:magnitude )?(-?[\\d][\\d,.]*(?: thousand)?)( ?(?:light[- ]?years?|ly|parsecs?|pc|kelvin|k|degrees|solar radii|suns?|times the sun|x the sun|°))?(?![\\w])"));
        if (m) {
          let k = key, v = num(m[1]); const u = (m[2] || "").trim();
          if (/parsec|pc/.test(u)) { v = +(v * 3.26156).toFixed(2); k = "ly"; } else if (/light|ly/.test(u)) k = "ly"; else if (/kelvin|^k$|degrees|°/.test(u)) k = "temp"; else if (/sun|solar/.test(u) && k !== "lum") k = "radius"; else if (k === "temp" && v < 300) k = "radius";
          const o = k === "mag" ? op : /within|closer|nearer|less|smaller|cooler|colder/.test(m[0]) ? "<" : ">"; q = q.replace(m[0], " · "); cols.add(k); filt.push(`  FILTER(?${k} ${o} ${v})`); said.push(`${{ ly: "distance", temp: "temperature", radius: "radius", mag: "magnitude", lum: "luminosity" }[k]} ${o === "<" ? "below" : "above"} ${v.toLocaleString("en")}${{ ly: " light years", temp: " K", radius: " Suns", mag: "", lum: " Suns" }[k]}`); hit = true; break;
        }
        const r = q.match(new RegExp("(?<![\\w-])(?:" + re + ") (.+)")), s = r && findName(r[1].trim());
        if (s && S[KEY[key]][s.i] !== null) { q = q.replace(new RegExp("(?:" + re + ") (?:the )?" + esc(s.k)), " · "); if (!q.includes("·") || q.includes(s.k)) q = q.replace(s.k, " · ").replace(B(re), " · "); cols.add(key); filt.push(`  ${Graph.starIri[s.i]} ${PROP[key]} ?limit .\n  FILTER(?${key} ${op} ?limit)`); said.push(`${r[0].trim().split(" than")[0]} than ${S.name[s.i]}`); hit = true; break; }
      }
      if (!hit) break;
    }
    for (const [k, v] of CON.slice().sort((a, b) => b[1].length - a[1].length)) if (take(B(esc(fold(v))))) { con = Graph.conIri[k]; said.push("in " + v); break; }
    for (const [re, id] of TYPES) if (take(B(re))) { types.push(id); said.push(Graph.CLASSES[id].name.toLowerCase()); break; }
    for (const [re, key, down] of SORT) { const m = take(B(re)); if (m) { sort = [key, down]; cols.add(key); said.push(m[0] + " first"); break; } }
    const lim = take(/\b(?:top |first )?(\d{1,3})\b/);
    const star = findName(q.replace(/·/g, " ").trim());
    if (star && !types.length && !filt.length && !sort && !letter && !con) {
      const s = Graph.starIri[star.i];
      return { star: star.i, sparql: `SELECT ?property ?value WHERE {\n  ${s} ?property ?value .\n}`, read: `Everything the graph knows about ${S.name[star.i]}`, ignored: [] };
    }
    if (!types.length && !filt.length && !sort && !letter && !con && !count) return null;
    const ignored = q.replace(/[·,.]/g, " ").split(/\s+/).filter(w => w && !FILLER.has(w));
    const main = types.find(t => TYPES.some(x => x[1] === t)); if (!types.length) types.push("Star");
    const pats = [`  ?star a ${types.map(t => "os:" + t).join(" , ")} ; rdfs:label ?name .`];
    if (letter) pats.push(`  ?star os:spectralClass os:class-${letter} .`); if (con) pats.push(`  ?star os:constellation ${con} .`);
    const sunny = sort || filt.length ? "  FILTER(?name != \"Sun\")" : null;
    if (count) { const need = [...cols].map(k => `  ?star ${PROP[k]} ?${k} .`); return { sparql: `SELECT (COUNT(DISTINCT ?star) AS ?stars) WHERE {\n${[...pats, ...need, ...filt].join("\n")}\n}`, read: said.filter(x => x !== "count").join(", ") || "all stars", count: true, type: main, ignored }; }
    const [key, down] = sort || (cols.has("ly") ? ["ly", 0] : ["mag", 0]); cols.add(key);
    for (const k of ["ly", "temp"]) cols.add(k);
    const must = [...cols].filter(k => k === key || filt.some(f => f.includes("?" + k + " "))), may = [...cols].filter(k => !must.includes(k));
    const body = [...pats, ...must.map(k => `  ?star ${PROP[k]} ?${k} .`), ...filt, sunny, ...may.map(k => `  OPTIONAL { ?star ${PROP[k]} ?${k} }`)].filter(Boolean);
    return { sparql: `SELECT DISTINCT ?star ${[...cols].map(k => "?" + k).join(" ")} WHERE {\n${body.join("\n")}\n} ORDER BY ${down ? `DESC(?${key})` : `?${key}`}${lim ? " LIMIT " + lim[1] : sort && /first/.test(said.join()) ? " LIMIT 50" : " LIMIT 500"}`, type: main, sorted: !!sort, read: said.join(", ") || "all stars", ignored };
  }
  return { parse, names, listOf };
})();
