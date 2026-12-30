/* The knowledge graph: triples in memory, and a small SPARQL engine that queries them. */
const Graph = (() => {
  const O = DATA.onto, S = DATA.stars, N = S.id.length;
  const out = new Map(), into = new Map();          // predicate -> subject -> [objects], predicate -> object -> [subjects]
  let triples = 0;
  const push = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
  const add = (s, p, o) => {
    if (o === null || o === undefined || o === "") return;
    if (!out.has(p)) { out.set(p, new Map()); into.set(p, new Map()); }
    push(out.get(p), s, o); push(into.get(p), o, s); triples++;
  };
  const LABEL = "rdfs:label", A = "rdf:type";
  const slug = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "");
  const iri = i => S.hip[i] ? "os:hip-" + S.hip[i] : "os:hyg-" + S.id[i];
  const starIri = [], index = new Map(), conIri = {};

  // What each class is, and how the classes fit together
  const CLASSES = {};
  const cls = (id, name, parent, info = {}) => {
    CLASSES[id] = { id, name, parent, ...info };
    add("os:" + id, A, "owl:Class"); add("os:" + id, LABEL, name); if (parent) add("os:" + id, "rdfs:subClassOf", "os:" + parent);
    add("os:" + id, "os:description", info.text);
  };
  cls("Star", "Star", null, { text: "A ball of hot gas that shines, or shone, by nuclear fusion.", wiki: "Star" });
  cls("EvolvedStar", "Evolved star", "Star", { text: "A star that has used up the hydrogen in its core.", wiki: "Stellar_evolution" });
  for (const [k, v] of Object.entries(O.stages)) cls(k, v.name, k === "MainSequence" ? "Star" : "EvolvedStar", v);
  const PARENT = { RedDwarf: "MainSequence", OrangeDwarf: "MainSequence", SunLike: "MainSequence", BlueMainSequence: "MainSequence", RedGiant: "Giant", BlueGiant: "Giant", RedSupergiant: "Supergiant", BlueSupergiant: "Supergiant" };
  for (const [k, v] of Object.entries(O.types)) cls(k, v.name, PARENT[k], v);
  cls("PlanetHost", "Star with known planets", "Star", { text: "At least one planet has been confirmed around it.", wiki: "Lists_of_planets" });
  cls("VariableStar", "Variable star", "Star", { text: "Its brightness changes over time.", wiki: "Variable_star" });
  cls("NakedEyeStar", "Naked-eye star", "Star", { text: "Magnitude 6.5 or brighter, so visible without a telescope from a very dark place.", wiki: "Naked_eye" });
  cls("Event", "Event or remnant", null, { text: "How a star's life ends, and what it leaves behind." });
  for (const [k, v] of Object.entries(O.events)) cls(k, v.name, "Event", v);
  cls("Planet", "Planet", null, { text: "A planet orbiting another star.", wiki: "Exoplanet" });
  cls("Constellation", "Constellation", null, { text: "One of the 88 official regions of the sky.", wiki: "Constellation" });
  cls("SpectralClass", "Spectral class", null, { text: "Sorts stars by the lines in their light, which mostly depend on temperature.", wiki: "Stellar_classification" });
  for (const group of [O.stages, O.events, O.types]) for (const [k, v] of Object.entries(group)) for (const b of v.becomes) add("os:" + k, "os:becomes", "os:" + b);
  for (const [k, v] of Object.entries(O.spectral)) {
    const c = "os:class-" + k; add(c, A, "os:SpectralClass"); add(c, LABEL, v.name); add(c, "os:temperatureRange", v.temp); add(c, "os:colour", v.colour); add(c, "os:lifetime", v.life); add(c, "os:description", v.text);
  }
  for (const [k, v] of Object.entries(DATA.cons)) { const c = conIri[k] = "os:" + slug(v); add(c, A, "os:Constellation"); add(c, LABEL, v); }

  const typeOf = (c, st) => {
    const red = c === "K" || c === "M", blue = c === "O" || c === "B";
    if (st === "MainSequence") return c === "M" ? "RedDwarf" : c === "K" ? "OrangeDwarf" : c === "G" ? "SunLike" : blue ? "BlueMainSequence" : null;
    if (st === "Giant") return red ? "RedGiant" : blue ? "BlueGiant" : null;
    if (st === "Supergiant") return red ? "RedSupergiant" : blue ? "BlueSupergiant" : null;
    return null;
  };
  const kind = [], hosts = new Set(DATA.planets.map(p => p[0]));
  for (let i = 0; i < N; i++) {
    const s = iri(i); starIri.push(s); index.set(s, i);
    add(s, A, "os:Star"); add(s, LABEL, S.name[i]);
    const st = S.stage[i], t = kind[i] = typeOf(S.cls[i], st);
    if (st) { add(s, A, "os:" + st); if (st !== "MainSequence") add(s, A, "os:EvolvedStar"); }
    if (t) add(s, A, "os:" + t);
    if (S.var[i]) add(s, A, "os:VariableStar");
    if (hosts.has(i)) add(s, A, "os:PlanetHost");
    if (S.mag[i] <= 6.5) add(s, A, "os:NakedEyeStar");
    if (S.cls[i]) add(s, "os:spectralClass", "os:class-" + S.cls[i]);
    add(s, "os:spectralType", S.sp[i]); if (conIri[S.con[i]] && S.id[i]) add(s, "os:constellation", conIri[S.con[i]]);
    add(s, "os:distanceLy", S.dist[i]); add(s, "os:magnitude", S.mag[i]); add(s, "os:absoluteMagnitude", S.abs[i]);
    add(s, "os:temperatureK", S.temp[i]); add(s, "os:luminositySun", S.lum[i]); add(s, "os:radiusSun", S.rad[i]);
    if (S.hip[i]) add(s, "os:hipparcosId", S.hip[i]);
  }
  const companions = [];
  for (const g of DATA.companions) for (const a of g) for (const b of g) if (a !== b) { add(starIri[a], "os:companion", starIri[b]); (companions[a] ||= []).push(b); }
  const planetsOf = [];
  for (const p of DATA.planets) {
    const [i, name, mass, rad, days, year, how] = p, id = "os:planet-" + slug(name);
    (planetsOf[i] ||= []).push(p);
    add(starIri[i], "os:hasPlanet", id); add(id, A, "os:Planet"); add(id, LABEL, name); add(id, "os:massEarth", mass); add(id, "os:radiusEarth", rad); add(id, "os:orbitDays", days); add(id, "os:discoveredIn", year); add(id, "os:discoveryMethod", how);
  }

  // ---------- SPARQL ----------
  const PREFIX = { "http://www.w3.org/1999/02/22-rdf-syntax-ns#": "rdf:", "http://www.w3.org/2000/01/rdf-schema#": "rdfs:", "http://www.w3.org/2002/07/owl#": "owl:", "https://dramatizer.dev/O-Star/#": "os:" };
  const TOKEN = /\s+|#[^\n]*|(<[^\s<>]*>)|(\?[A-Za-z_]\w*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')(?:@[a-z-]+|\^\^[\w:]+)?|([A-Za-z_][\w-]*:[\w-]*)|([A-Za-z_]\w*)|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(&&|\|\||!=|<=|>=|[{}().;,=<>!*+\/-])/y;
  const fail = m => { throw new Error(m); };
  function lex(q) {
    const t = []; TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < q.length) {
      const at = TOKEN.lastIndex, m = TOKEN.exec(q); if (!m) fail(`I can't read this part: "${q.slice(at, at + 20)}"`);
      if (m[1]) { let u = m[1].slice(1, -1); for (const k in PREFIX) if (u.startsWith(k)) u = PREFIX[k] + u.slice(k.length); t.push({ k: "iri", v: u }); }
      else if (m[2]) t.push({ k: "var", v: m[2] });
      else if (m[3]) t.push({ k: "lit", v: m[3].slice(1, -1).replace(/\\(.)/g, "$1") });
      else if (m[4]) t.push({ k: "iri", v: m[4] });
      else if (m[5]) t.push({ k: "word", v: m[5], u: m[5].toUpperCase() });
      else if (m[6]) t.push({ k: "lit", v: +m[6] });
      else if (m[7]) t.push({ k: "op", v: m[7] });
    }
    return t;
  }
  function parse(q) {
    const T = lex(q); let i = 0;
    const is = v => T[i] && (T[i].u === v || (T[i].k === "op" && T[i].v === v)), eat = v => is(v) ? (i++, true) : false;
    const need = v => eat(v) || fail(T[i] ? `I expected ${v} before "${T[i].v}"` : `The query ends too early. I expected ${v}`);
    const variable = () => T[i]?.k === "var" ? T[i++].v : fail("I expected a variable such as ?star");
    while (eat("PREFIX")) i += 2;
    need("SELECT"); const Q = { distinct: eat("DISTINCT"), cols: [], limit: Infinity, offset: 0, order: [], group: [] };
    const agg = () => {
      const fn = T[i++].u; if (!["COUNT", "AVG", "MIN", "MAX", "SUM", "SAMPLE"].includes(fn)) fail("I only know COUNT, AVG, MIN, MAX, SUM and SAMPLE");
      need("("); const distinct = eat("DISTINCT"), v = eat("*") ? "*" : variable(); need(")"); return { fn, distinct, v };
    };
    while (T[i] && !is("WHERE") && !is("{")) {
      if (eat("*")) Q.all = true;
      else if (eat("(")) { const g = agg(); need("AS"); g.as = variable(); need(")"); Q.cols.push(g); }
      else Q.cols.push({ v: variable() });
    }
    if (!Q.all && !Q.cols.length) fail("SELECT needs at least one variable, or *");
    eat("WHERE");
    const term = pred => { const t = T[i++] || fail("The query ends too early"); if (pred && t.v === "a") return { iri: A }; if (t.k === "var") return { v: t.v }; if (t.k === "iri") return { iri: t.v }; if (t.k === "lit") return { lit: t.v }; if (t.u === "TRUE" || t.u === "FALSE") return { lit: t.u === "TRUE" }; fail(`I didn't expect "${t.v}" here`); };
    const FN = { STR: 1, LCASE: 1, UCASE: 1, ABS: 1, ROUND: 1, BOUND: 1, CONTAINS: 2, STRSTARTS: 2, STRENDS: 2, REGEX: 3 };
    const expr = (lvl = 0) => {
      const ops = [["||"], ["&&"], ["=", "!=", "<", ">", "<=", ">="], ["+", "-"], ["*", "/"]][lvl];
      if (!ops) {
        if (eat("!")) return { op: "!", a: expr(5) };
        if (eat("(")) { const e = expr(); need(")"); return e; }
        const w = T[i]; if (w?.k === "word" && FN[w.u]) { i++; need("("); const args = [expr()]; while (eat(",")) args.push(expr()); need(")"); return { fn: w.u, args }; }
        return term();
      }
      let a = expr(lvl + 1);
      while (T[i]?.k === "op" && ops.includes(T[i].v)) { const op = T[i++].v; a = { op, a, b: expr(lvl + 1) }; }
      if (lvl === 3 && T[i]?.k === "lit" && typeof T[i].v === "number" && T[i].v < 0) a = { op: "+", a, b: term() };
      return a;
    };
    const group = () => {
      need("{"); const g = { pats: [], filters: [], opts: [] };
      while (!is("}")) {
        if (!T[i]) fail("A closing } is missing");
        if (eat("FILTER")) { g.filters.push(expr(5)); eat("."); continue; }
        if (eat("OPTIONAL")) { g.opts.push(group()); eat("."); continue; }
        if (T[i].k === "word" && T[i].v !== "a") fail(`This small engine doesn't support ${T[i].v}`);
        const s = term();
        do { if (is(".") || is("}")) break; const p = term(true); do g.pats.push([s, p, term()]); while (eat(",")); } while (eat(";"));
        eat(".");
      }
      i++; return g;
    };
    Q.where = group();
    while (i < T.length) {
      if (eat("GROUP")) { need("BY"); while (T[i]?.k === "var") Q.group.push(variable()); }
      else if (eat("ORDER")) { need("BY"); for (;;) { if (is("ASC") || is("DESC")) { const down = T[i++].u === "DESC"; need("("); Q.order.push({ v: variable(), down }); need(")"); } else if (T[i]?.k === "var") Q.order.push({ v: variable() }); else break; } }
      else if (eat("LIMIT")) Q.limit = T[i++]?.v; else if (eat("OFFSET")) Q.offset = T[i++]?.v;
      else fail(`I didn't expect "${T[i].v}" here`);
    }
    if (!Number.isFinite(Q.limit) && Q.limit !== Infinity) fail("LIMIT needs a number");
    return Q;
  }
  const val = (t, b) => t.v !== undefined ? b[t.v] : t.iri !== undefined ? t.iri : t.lit;
  const EMPTY = [];
  function* match([s, p, o], b) {
    const sv = val(s, b), pv = val(p, b), ov = val(o, b);
    for (const pr of pv !== undefined ? [pv] : out.keys()) {
      const f = out.get(pr); if (!f) continue;
      const give = (x, y) => { const n = { ...b }; if (sv === undefined) n[s.v] = x; if (pv === undefined) n[p.v] = pr; if (ov === undefined) { if (s.v !== undefined && s.v === o.v && x !== y) return null; n[o.v] = y; } return n; };
      if (sv !== undefined) { for (const y of f.get(sv) || EMPTY) if (ov === undefined || y === ov) { const n = give(sv, y); if (n) yield n; } }
      else if (ov !== undefined) for (const x of into.get(pr).get(ov) || EMPTY) yield give(x, ov);
      else for (const [x, ys] of f) for (const y of ys) { const n = give(x, y); if (n) yield n; }
    }
  }
  const cost = ([s, p, o], bound) => {                // cheapest pattern first
    const S1 = s.v === undefined || bound.has(s.v), O1 = o.v === undefined || bound.has(o.v);
    if (p.v !== undefined) return S1 ? 20 : 1e7;
    if (S1) return O1 ? 1 : 2;
    if (o.v === undefined) return 10 + (into.get(p.iri)?.get(o.iri ?? o.lit)?.length || 0);
    return O1 ? 50 : 1e5 + (out.get(p.iri)?.size || 0);
  };
  const str = x => String(x);
  function test(e, b) {
    if (e.fn) {
      if (e.fn === "BOUND") return b[e.args[0].v] !== undefined;
      const a = e.args.map(x => test(x, b)); if (a[0] === undefined) return undefined;
      switch (e.fn) { case "STR": return str(a[0]); case "LCASE": return str(a[0]).toLowerCase(); case "UCASE": return str(a[0]).toUpperCase(); case "ABS": return Math.abs(a[0]); case "ROUND": return Math.round(a[0]);
        case "CONTAINS": return str(a[0]).includes(a[1]); case "STRSTARTS": return str(a[0]).startsWith(a[1]); case "STRENDS": return str(a[0]).endsWith(a[1]); case "REGEX": return new RegExp(a[1], a[2] || "").test(str(a[0])); }
    }
    if (!e.op) return val(e, b);
    const x = test(e.a, b); if (e.op === "!") return !x; if (e.op === "&&") return x && test(e.b, b); if (e.op === "||") return x || test(e.b, b);
    const y = test(e.b, b); if (x === undefined || y === undefined) return undefined;
    switch (e.op) { case "=": return x === y; case "!=": return x !== y; case "<": return x < y; case ">": return x > y; case "<=": return x <= y; case ">=": return x >= y; case "+": return x + y; case "-": return x - y; case "*": return x * y; case "/": return x / y; }
  }
  const varsIn = (e, s = new Set()) => { if (e.v) s.add(e.v); for (const k of [e.a, e.b, ...(e.args || [])]) if (k) varsIn(k, s); return s; };
  const CAP = 400000;
  function solve(g, rows, bound) {
    const left = g.pats.slice(), filters = g.filters.slice(); bound = new Set(bound);
    const sift = () => { for (let k = filters.length; k--;) if ([...varsIn(filters[k])].every(v => bound.has(v))) { const f = filters.splice(k, 1)[0]; rows = rows.filter(b => test(f, b)); } };
    sift();
    while (left.length) {
      left.sort((a, b) => cost(a, bound) - cost(b, bound)); const p = left.shift(), next = [];
      for (const b of rows) for (const n of match(p, b)) { next.push(n); if (next.length > CAP) fail("That query matches too much. Add another condition"); }
      rows = next; for (const t of p) if (t.v) bound.add(t.v); sift();
    }
    for (const o of g.opts) { const next = []; for (const b of rows) { const r = solve(o, [b], new Set(Object.keys(b))); if (r.length) next.push(...r); else next.push(b); } rows = next; }
    for (const f of filters) rows = rows.filter(b => test(f, b));
    return rows;
  }
  function query(text) {
    const Q = parse(text); let rows = solve(Q.where, [{}], new Set());
    const matched = new Set();                        // every star that takes part in the answer
    const aggs = Q.cols.filter(c => c.fn);
    let cols = Q.all ? [...new Set(rows.flatMap(r => Object.keys(r)))] : Q.cols.map(c => c.as || c.v);
    const noteStars = rs => { for (const r of rs) for (const k in r) { const i = index.get(r[k]); if (i !== undefined) matched.add(i); } };
    if (aggs.length || Q.group.length) {
      noteStars(rows); const m = new Map();
      for (const r of rows) { const k = Q.group.map(v => r[v]).join("\u0001"); (m.get(k) || m.set(k, []).get(k)).push(r); }
      if (!m.size && !Q.group.length) m.set("", []);
      rows = [...m.values()].map(rs => {
        const r = {}; for (const v of Q.group) r[v] = rs[0]?.[v];
        for (const a of aggs) { let xs = a.v === "*" ? rs : rs.map(x => x[a.v]).filter(x => x !== undefined); if (a.distinct) xs = [...new Set(xs)]; const sum = () => xs.reduce((p, x) => p + x, 0);
          r[a.as] = a.fn === "COUNT" ? xs.length : !xs.length ? undefined : a.fn === "SUM" ? sum() : a.fn === "AVG" ? sum() / xs.length : a.fn === "SAMPLE" ? xs[0] : xs.reduce((p, x) => (a.fn === "MIN" ? x < p : x > p) ? x : p); }
        return r;
      });
    }
    if (Q.order.length) rows.sort((x, y) => { for (const o of Q.order) { const a = x[o.v], b = y[o.v]; if (a === b) continue; if (a === undefined) return 1; if (b === undefined) return -1; const c = typeof a === "string" ? a.localeCompare(b) : a - b; if (c) return o.down ? -c : c; } return 0; });
    if (Q.distinct) { const seen = new Set(); rows = rows.filter(r => { const k = cols.map(c => r[c]).join("\u0001"); return !seen.has(k) && seen.add(k); }); }
    const total = rows.length; rows = rows.slice(Q.offset, Q.offset + Q.limit);
    if (!aggs.length && !Q.group.length) noteStars(rows);
    return { cols, rows, total, stars: [...matched] };
  }
  const get = (s, p) => out.get(p)?.get(s) || EMPTY, from = (o, p) => into.get(p)?.get(o) || EMPTY;
  const name = x => typeof x === "string" ? get(x, LABEL)[0] ?? x : x;
  return { query, parse, get, from, name, index, starIri, kind, companions, planetsOf, CLASSES, conIri, get size() { return triples; }, preds: () => [...out.keys()], N };
})();
