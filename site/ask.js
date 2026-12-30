/* Turns a plain English question into SPARQL by rules, with no language model. It reports any words it did not use. */
const Ask = (() => {
  const S = DATA.stars, CON = Object.entries(DATA.cons), fold = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'");
  const names = new Map();
  S.name.forEach((n, i) => { const k = fold(n); if (!names.has(k)) names.set(k, i); });
  for (const [a, n] of [["alpha centauri", "Rigil Kentaurus"], ["alpha centauri a", "Rigil Kentaurus"], ["alpha centauri b", "Toliman"], ["north star", "Polaris"], ["pole star", "Polaris"], ["sol", "Sun"], ["our star", "Sun"], ["dog star", "Sirius"]]) { const i = S.name.indexOf(n); if (i >= 0) names.set(a, i); }
  S.hd.forEach((h, i) => { if (h) names.set("hd " + h, i); }); S.hip.forEach((h, i) => { if (h) names.set("hip " + h, i); });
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
  return { parse, names };
})();
