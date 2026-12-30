/* Draws one star system, or one planet with its moons, as orbits you can turn. Solar System bodies start where they really are today. */
const System = (() => {
  const D = Math.PI / 180, still = matchMedia("(prefers-reduced-motion: reduce)"), INK = "#efe6d2", DIM = "#9fabbd", BRASS = "#d9b566";
  let box, base, top, W = 0, H = 0, dpr = 1, on = false, centre = null, list = [], pals = [], picked = null, hover = null, onPick = () => { }, playing = !still.matches, real = false, days = 0, rate = 1, far = 1, knee = 1, zone = null, last = 0, raf = 0, dirty = true, onTime = () => { };
  const cam = { yaw: -.5, tilt: .62, zoom: 1 }, today = () => Date.now() / 864e5 + 2440587.5;

  // ---------- where a body is on its orbit ----------
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 3600 / 10; };
  function kepler(M, e) { M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; let E = e > .8 ? Math.PI * Math.sign(M || 1) : M; for (let k = 0; k < 12; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }
  function onOrbit(b, E) {                             // eccentric anomaly to x, y, z, in the units of b.a
    const e = b.e || 0, x = b.a * (Math.cos(E) - e), y = b.a * Math.sqrt(1 - e * e) * Math.sin(E), w = b.w * D, n = b.node * D, i = b.i * D, cw = Math.cos(w), sw = Math.sin(w), cn = Math.cos(n), sn = Math.sin(n), ci = Math.cos(i), si = Math.sin(i);
    return [x * (cw * cn - sw * sn * ci) - y * (sw * cn + cw * sn * ci), x * (cw * sn + sw * cn * ci) + y * (cw * cn * ci - sw * sn), x * sw * si + y * cw * si];
  }
  const place = (b, jd) => onOrbit(b, kepler((b.M + 360 * (jd - b.epoch) / b.days) * D, b.e || 0));

  // ---------- from space to the screen ----------
  const squeeze = r => real ? r / far : .1 + .9 * Math.log1p(r / knee) / Math.log1p(far / knee);
  const span = () => Math.min(W / 2 - 46, (H / 2 - 62) / Math.sin(.62)) * cam.zoom;
  function flat([x, y, z]) {
    const r = Math.hypot(x, y, z), k = r ? squeeze(r) * span() / r : 0; x *= k; y *= k; z *= k;
    const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), u = x * c - y * s, v = x * s + y * c;
    return [W / 2 + u, H / 2 + 14 - v * Math.sin(cam.tilt) - z * Math.cos(cam.tilt), v * Math.cos(cam.tilt) - z * Math.sin(cam.tilt)];
  }
  const LOOK = { Mercury: "#a99b8d", Venus: "#e6c98f", Earth: "#6ea3e0", Mars: "#d9774f", Jupiter: "#d9b48c", Saturn: "#e3cb95", Uranus: "#9fdcdc", Neptune: "#6488ea", Pluto: "#d6bda2", Ceres: "#9d958c", Io: "#e9d46b", Europa: "#d8cbb4", Titan: "#e0a850", Moon: "#bdb9b2" };
  const colour = b => LOOK[b.name] || (b.kind === "comet" ? "#bfe3ee" : b.kind !== "planet" ? "#b3aca2" : !b.re ? "#9aa7ba" : b.re < 1.6 ? "#cf9d7d" : b.re < 3.5 ? "#9ed3d4" : b.re < 8 ? "#7097ea" : "#dcb78b");
  const isMoons = () => centre && Graph.bodies.has(centre);
  const radius = b => isMoons() ? 2 + 6 * Math.sqrt((b.re || 0) / .41) : b.kind === "planet" ? Math.min(13, 4.6 * (b.re || 2) ** .42) : b.kind === "dwarf planet" ? 3.2 : 2.6;
  const mix = (hex, k) => { const n = parseInt(hex.slice(1), 16), t = k > 0 ? 255 : 0, a = Math.abs(k); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (t - v) * a)).join(",")})`; };
  function ball(g, b, x, y, r, lx, ly) {               // a small lit sphere; lx, ly point to the light
    const c = colour(b), m = Math.hypot(lx, ly) || 1; if (r < 3.4) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); return; } lx /= m; ly /= m;
    const ring = (from, to) => { g.save(); g.translate(x, y); g.rotate(-.35); g.scale(1, .32); g.lineWidth = r * .55; g.strokeStyle = "#cdb88acc"; g.beginPath(); g.arc(0, 0, r * 1.75, from, to); g.stroke(); g.restore(); };
    if (b.name === "Saturn" && r > 4) ring(Math.PI, 2 * Math.PI);
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = c; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    if (r > 7 && (b.re || 0) > 3) { g.save(); g.translate(x, y); g.rotate(-.12); for (let k = -4; k <= 4; k++) { g.fillStyle = k % 2 ? "#00000016" : "#ffffff18"; g.fillRect(-r * 1.2, r * (k * .22 - .09), r * 2.4, r * (.13 + .05 * (k & 1))); } g.restore(); }
    else if (r > 30) { let s = hash(b.name) + 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 30; k++) { const a = rnd() * 7, q = Math.sqrt(rnd()) * r, z = r * (.05 + .16 * rnd()); g.fillStyle = k % 2 ? "#00000014" : "#ffffff12"; g.beginPath(); g.ellipse(x + Math.cos(a) * q, y + Math.sin(a) * q, z * 1.4, z, a, 0, 7); g.fill(); } }
    const s = g.createRadialGradient(x + lx * r * .55, y + ly * r * .55, r * .1, x + lx * r * .3, y + ly * r * .3, r * 1.45); s.addColorStop(0, "#ffffff40"); s.addColorStop(.35, "#ffffff00"); s.addColorStop(.62, "#00000055"); s.addColorStop(1, "#000000e0"); g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
    if (b.name === "Saturn" && r > 4) ring(0, Math.PI);
  }
  function text(g, s, x, y, c = DIM, f = "12px", al = "left") { g.font = f + " system-ui, 'Segoe UI', sans-serif"; g.textAlign = al; g.lineWidth = 3; g.strokeStyle = "#0a1220dd"; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }

  // ---------- drawing ----------
  function orbits() {
    const g = base; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (zone) {
      const edge = r => { for (let k = 0; k <= 90; k++) { const p = flat([r * Math.cos(k * 4 * D), r * Math.sin(k * 4 * D), 0]); k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); };
      g.beginPath(); edge(zone[1]); edge(zone[0]); g.fillStyle = "#5fae8a26"; g.fill("evenodd"); g.strokeStyle = "#5fae8a55"; g.lineWidth = 1; g.stroke();
    }
    for (const b of list) {
      const me = b.iri === picked || b.iri === hover, minor = isMoons() ? list.length > 12 && !(b.re > .02) : b.kind !== "planet"; g.beginPath();
      const n = b.e > .6 ? 220 : minor && list.length > 60 ? 60 : 110; for (let k = 0; k <= n; k++) { const p = flat(onOrbit(b, k / n * 2 * Math.PI)); k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
      g.strokeStyle = me ? BRASS : minor ? list.length > 60 ? "#7f93b21c" : "#7f93b260" : "#8ba0c2a0"; g.lineWidth = me ? 1.8 : 1; g.stroke();
    }
  }
  function frame(now) {
    raf = 0; if (!on || document.hidden || !W) return; const dt = Math.min(100, now - last); last = now; if (playing) { days += dt / 1000 * rate; onTime(days); }
    if (dirty) { orbits(); dirty = false; }
    const g = top, jd = today() + days; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); const mid = flat([0, 0, 0]);
    for (const b of list) { [b.x, b.y, b.z] = flat(place(b, jd)); b.r = radius(b) * Math.min(1.6, Math.max(1, cam.zoom ** .3)); }
    const all = [...list].sort((a, b) => b.z - a.z), paint = b => { if (b.iri === picked || b.iri === hover) { g.strokeStyle = BRASS; g.lineWidth = 1.8; g.beginPath(); g.arc(b.x, b.y, b.r + 6, 0, 7); g.stroke(); } ball(g, b, b.x, b.y, b.r, isMoons() ? -1 : mid[0] - b.x, isMoons() ? -.6 : mid[1] - b.y); };
    for (const b of all) if (b.z > 0) paint(b);
    if (isMoons()) ball(g, Graph.bodies.get(centre), mid[0], mid[1], 21, -1, -.6);
    else { const i = Graph.index.get(centre), c = View.colour(DATA.stars.temp[i]).map(v => Math.round(v * 255)).join(","), r = Math.max(6, Math.min(24, 11 + 5 * Math.log10(DATA.stars.rad[i] || 1))), q = g.createRadialGradient(mid[0], mid[1], r * .6, mid[0], mid[1], r * 3.4); q.addColorStop(0, `rgba(${c},.75)`); q.addColorStop(.3, `rgba(${c},.2)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.arc(mid[0], mid[1], r * 3.4, 0, 7); g.fill(); const k = g.createRadialGradient(mid[0], mid[1], 0, mid[0], mid[1], r); k.addColorStop(0, "#fff"); k.addColorStop(.45, `rgb(${c})`); k.addColorStop(1, `rgb(${c})`); g.fillStyle = k; g.beginPath(); g.arc(mid[0], mid[1], r, 0, 7); g.fill(); }
    for (const b of all) if (b.z <= 0) paint(b);
    pals.forEach((p, k) => { const s = k % 2 ? 1 : -1; p.x = W / 2 + s * (W / 2 - 26); p.y = H * .3 + (k >> 1) * 40; p.r = 6; const c = View.colour(DATA.stars.temp[p.star]).map(v => Math.round(v * 255)).join(","), q = g.createRadialGradient(p.x, p.y, 1, p.x, p.y, 16); q.addColorStop(0, "#fff"); q.addColorStop(.3, `rgb(${c})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.arc(p.x, p.y, 16, 0, 7); g.fill(); text(g, p.name, p.x - s * 16, p.y + 4, p.iri === hover ? INK : DIM, "12px", s > 0 ? "right" : "left"); });
    names(g, mid); if (playing) go();
  }
  function names(g, mid) {
    const placed = [[mid[0] - 22, mid[1] - 20, mid[0] + 22, mid[1] + 20]], rank = b => (b.iri === picked ? 1e9 : b.iri === hover ? 1e8 : 0) + (b.kind === "planet" ? 1e4 : b.kind === "dwarf planet" ? 1e3 : 0) + (b.re || 0) * 10, max = isMoons() ? W < 560 ? 7 : 12 : 24;
    if (zone) { const p = flat([zone[1] * Math.cos(-cam.yaw - Math.PI / 2), zone[1] * Math.sin(-cam.yaw - Math.PI / 2), 0]); if (p[1] < H - 70 && p[1] - mid[1] > 45) { text(g, "Liquid water possible", p[0], p[1] + 15, "#86c9a9", "11.5px", "center"); placed.push([p[0] - 62, p[1] + 3, p[0] + 62, p[1] + 19]); } }
    for (const b of [...list].sort((a, b) => rank(b) - rank(a)).slice(0, max)) {
      if (b.x < -10 || b.x > W + 10 || b.y < 40 || b.y > H) continue; const me = b.iri === picked || b.iri === hover, s = b.name, w = s.length * 7, right = b.x + b.r + w + 10 < W, x0 = right ? b.x + b.r + 6 : b.x - b.r - 6 - w, z = [x0, b.y - 9, x0 + w, b.y + 7];
      if (!me && placed.some(p => p[0] < z[2] && p[2] > z[0] && p[1] < z[3] && p[3] > z[1])) continue; placed.push(z); text(g, s, right ? x0 : b.x - b.r - 6, b.y + 4, me ? INK : "#cfc8b6", me ? "600 13px" : "12px", right ? "left" : "right");
    }
  }
  const go = () => { if (!raf && on) raf = requestAnimationFrame(frame); }, redraw = () => { dirty = true; go(); };

  const home = () => list.some(b => b.e > .4 && Math.abs(b.i) > 30) ? .84 : 1;   // leave room for tilted orbits
  function show(iri, pick) {
    if (iri !== centre) {
      centre = iri; list = Graph.around.get(iri) || []; const i = Graph.index.get(iri); pals = i === undefined ? [] : (Graph.companions[i] || []).slice(0, 6).map(j => ({ star: j, iri: Graph.starIri[j], name: DATA.stars.name[j] })); zone = i !== undefined && list.length ? Graph.zone(i) : null; days = 0; cam.zoom = home(); hover = null;
      const near = Math.min(...list.map(b => b.a)), reach = Math.max(...list.map(b => b.a * (1 + (b.e || 0)))); far = list.length ? reach * 1.02 : 1; knee = list.length ? near * .6 : 1; if (zone && zone[1] > far * 3) zone = null; else if (zone) far = Math.max(far, zone[1] * 1.05);
      rate = list.length ? Math.min(...list.map(b => b.days)) / (isMoons() ? 4 : 7) : 1; onTime(days);
    }
    picked = pick; redraw();
  }
  function size() { const r = box.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; dpr = Math.min(1.5, devicePixelRatio || 1); for (const c of [base.canvas, top.canvas]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } redraw(); }
  function zoom(f) { cam.zoom = Math.max(.6, Math.min(real ? 400 : 12, cam.zoom * f)); redraw(); }
  function turn(dx, dy) { cam.yaw += dx * .007; cam.tilt = Math.max(.12, Math.min(Math.PI / 2, cam.tilt + dy * .007)); redraw(); }
  function start(el, pick, time) {
    box = el; onPick = pick; onTime = time; const [a, o] = el.querySelectorAll("canvas"); base = a.getContext("2d"); top = o.getContext("2d"); new ResizeObserver(size).observe(el);
    const at = e => { const r = o.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, near = ([x, y], reach) => { let best = null, d = reach; for (const b of [...list, ...pals]) { const q = Math.hypot(b.x - x, b.y - y) - b.r; if (q < d) { d = q; best = b.iri; } } return best; };
    const held = new Map(); let gone = 0, gap = 0;
    o.addEventListener("pointerdown", e => { o.setPointerCapture(e.pointerId); held.set(e.pointerId, at(e)); gone = 0; if (held.size === 2) { const [p, q] = [...held.values()]; gap = Math.hypot(p[0] - q[0], p[1] - q[1]); } });
    o.addEventListener("pointermove", e => {
      const p = at(e), was = held.get(e.pointerId); if (!was) { const h = near(p, 9); if (h !== hover) { hover = h; o.style.cursor = h ? "pointer" : "grab"; redraw(); } return; }
      held.set(e.pointerId, p); if (held.size === 2) { const [a, b] = [...held.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(d / gap); gap = d; gone = 99; return; }
      const dx = p[0] - was[0], dy = p[1] - was[1]; gone += Math.abs(dx) + Math.abs(dy); if (gone >= 4) turn(dx, dy);
    });
    const up = e => { if (held.delete(e.pointerId) && gone < 6 && e.type === "pointerup") { const b = near(at(e), e.pointerType === "touch" ? 20 : 10); if (b) onPick(b); } };
    o.addEventListener("pointerup", up); o.addEventListener("pointercancel", up); o.addEventListener("pointerleave", () => { if (hover) { hover = null; redraw(); } });
    o.addEventListener("wheel", e => { if (!(e.ctrlKey || document.activeElement === o)) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .0012)); }, { passive: false });
    o.addEventListener("keydown", e => { const k = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 20], ArrowDown: [0, -20] }[e.key]; if (k) { e.preventDefault(); turn(...k); } else if (e.key === "+" || e.key === "=") zoom(1.25); else if (e.key === "-") zoom(.8); });
    document.addEventListener("visibilitychange", go);
  }
  function portrait(c, b) { const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height); ball(g, b, c.width / 2, c.height / 2, b.name === "Saturn" ? 66 : 92, -1, -.7); }
  return { start, show, zoom, place, colour, portrait, get centre() { return centre; }, get playing() { return playing; }, get real() { return real; }, active(v) { on = v; if (v) { size(); last = performance.now(); redraw(); } }, play(v) { playing = v; last = performance.now(); go(); }, scale(v) { real = v; cam.zoom = home(); redraw(); }, date: () => new Date((today() + days - 2440587.5) * 864e5) };
})();
