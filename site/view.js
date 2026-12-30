/* Draws every star once and moves it between three layouts: the sky, the Hertzsprung–Russell diagram and 3D space. */
const View = (() => {
  const S = DATA.stars, N = S.id.length, D = Math.PI / 180, still = matchMedia("(prefers-reduced-motion: reduce)");
  let box, gl, prog, buf, flat, over, ink, W = 0, H = 0, dpr = 1, mode = "sky", matched = null, chosen = -1, hover = -1, onPick = () => {}, pending = false, move = null;
  const sky = { lon: 83, lat: 5, zoom: 1 }, space = { yaw: .6, pitch: .45, zoom: 1 };
  const X = new Float32Array(N), Y = new Float32Array(N), fromX = new Float32Array(N), fromY = new Float32Array(N), A = new Float32Array(N), fromA = new Float32Array(N), R = new Float32Array(N), fromR = new Float32Array(N);
  const data = new Float32Array(N * 7), rgb = [], dir = new Float32Array(N * 3);
  function colour(t) {                                 // black-body colour, a little stronger than the eye sees it
    if (!t) return [.6, .65, .72]; const k = Math.min(40000, Math.max(1900, t)) / 100;
    let r = k <= 66 ? 255 : 329.7 * (k - 60) ** -.1332, g = k <= 66 ? 99.47 * Math.log(k) - 161.1 : 288.1 * (k - 60) ** -.0755, b = k >= 66 ? 255 : k <= 19 ? 0 : 138.5 * Math.log(k - 10) - 305;
    const c = [r, g, b].map(v => Math.min(255, Math.max(0, v)) / 255), m = (c[0] + c[1] + c[2]) / 3; return c.map(v => Math.min(1, Math.max(0, m + (v - m) * (t < 5200 ? 1.9 : 1.45))));
  }
  for (let i = 0; i < N; i++) { rgb.push(colour(S.temp[i])); const a = S.ra[i] * D, d = S.dec[i] * D; dir[3 * i] = Math.cos(d) * Math.cos(a); dir[3 * i + 1] = Math.cos(d) * Math.sin(a); dir[3 * i + 2] = Math.sin(d); }
  const sizeUnit = () => Math.min(W, H) / 2;
  function toSky(ra, dec) {                            // stereographic, seen from inside the sphere
    const a = (ra - sky.lon) * D, d = dec * D, l = sky.lat * D, c = Math.sin(l) * Math.sin(d) + Math.cos(l) * Math.cos(d) * Math.cos(a); if (c < -.55) return null;
    const k = 1.15 * sizeUnit() * sky.zoom / (1 + c); return [W / 2 - k * Math.cos(d) * Math.sin(a), H / 2 - k * (Math.cos(l) * Math.sin(d) - Math.sin(l) * Math.cos(d) * Math.cos(a))];
  }
  const pad = () => ({ l: 58, r: 18, t: 88, b: 46 }), T0 = Math.log(45000), T1 = Math.log(2300), L0 = -5.2, L1 = 6.2;
  const hrX = t => { const p = pad(); return p.l + (T0 - Math.log(t)) / (T0 - T1) * (W - p.l - p.r); }, hrY = l => { const p = pad(); return H - p.b - (Math.log10(l) - L0) / (L1 - L0) * (H - p.t - p.b); };
  const shell = ly => Math.log10(1 + ly / 12) / Math.log10(1 + 3000 / 12);
  function toSpace(x, y, z) {
    const cy = Math.cos(space.yaw), sy = Math.sin(space.yaw), cp = Math.cos(space.pitch), sp = Math.sin(space.pitch), a = x * cy - y * sy, b = x * sy + y * cy, u = b * sp + z * cp, w = b * cp - z * sp, k = 1.05 * sizeUnit() * space.zoom * 3 / (3 + w);
    return [W / 2 + a * k, H / 2 - u * k, w];
  }
  function layout() {
    const crowd = matched && matched.size > 350 && mode !== "sky";
    for (let i = 0; i < N; i++) {
      let p = null, a = 0, r = 1; const m = S.mag[i], l = S.lum[i];
      if (mode === "sky") { p = i ? toSky(S.ra[i], S.dec[i]) : null; r = Math.max(1, 6.2 * 10 ** (-.125 * (m + 1.5))) * Math.min(1.5, .75 + sky.zoom * .25); a = m <= 6.5 ? Math.max(.38, 1.15 - m * .12) : .16; }
      else if (mode === "hr") { if (S.temp[i] && l && S.temp[i] >= 2300) p = [hrX(S.temp[i] * (i ? 1 + (S.id[i] * .618 % 1 - .5) * .05 : 1)), hrY(l)]; r = i ? 1.7 : 3.4; a = .62; }
      else if (S.dist[i] !== null) { const q = shell(S.dist[i]); p = toSpace(dir[3 * i] * q, dir[3 * i + 1] * q, dir[3 * i + 2] * q); r = Math.max(.9, 1.3 + (l ? Math.log10(l) * .42 : 0)) * (3 / (3 + p[2])); a = .6; if (!i) { r = 3; a = 1; } }
      if (p) { X[i] = p[0]; Y[i] = p[1]; } else a = 0;
      if (matched && a) { if (matched.has(i)) { r = Math.max(r * 1.15, crowd ? 1.8 : 2.6); a = crowd ? .6 : 1; } else { a *= mode === "sky" ? .4 : .3; r *= .8; } }
      if (i === chosen && a) { a = 1; r = Math.max(r, 3.4); }
      A[i] = Math.min(1, a); R[i] = r;
    }
  }
  function draw(now) {
    pending = false; if (!W) return; layout(); let e = 1;
    if (move) { const t = Math.min(1, (now - move.at) / move.ms); e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; if (t >= 1) move = null; else ask(); }
    let n = 0;
    for (let i = 0; i < N; i++) {
      let x = X[i], y = Y[i], a = A[i], r = R[i]; if (e < 1) { if (!fromA[i]) { fromX[i] = x; fromY[i] = y; } if (!a) { x = fromX[i]; y = fromY[i]; } x = fromX[i] + (x - fromX[i]) * e; y = fromY[i] + (y - fromY[i]) * e; a = fromA[i] + (a - fromA[i]) * e; r = fromR[i] + (r - fromR[i]) * e; }
      if (a < .01 || x < -20 || y < -20 || x > W + 20 || y > H + 20) continue; const c = rgb[i], o = 7 * n++; data[o] = x; data[o + 1] = y; data[o + 2] = r; data[o + 3] = c[0]; data[o + 4] = c[1]; data[o + 5] = c[2]; data[o + 6] = a;
    }
    if (gl) { gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform3f(prog.view, W, H, dpr); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 7), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, n); }
    else { flat.setTransform(dpr, 0, 0, dpr, 0, 0); flat.clearRect(0, 0, W, H); for (let k = 0; k < n; k++) { const o = 7 * k; flat.globalAlpha = data[o + 6]; flat.fillStyle = `rgb(${data[o + 3] * 255},${data[o + 4] * 255},${data[o + 5] * 255})`; flat.beginPath(); flat.arc(data[o], data[o + 1], data[o + 2], 0, 7); flat.fill(); } }
    annotate(e);
  }
  const INK = "#efe6d2", DIM = "#9fabbd", RULE = "#31435e", BRASS = "#d9b566";
  function text(s, x, y, c = DIM, f = "12px", al = "left") { ink.font = f + " system-ui, 'Segoe UI', sans-serif"; ink.textAlign = al; ink.lineWidth = 3; ink.strokeStyle = "#0d1626cc"; ink.strokeText(s, x, y); ink.fillStyle = c; ink.fillText(s, x, y); }
  function annotate(e) {
    ink.setTransform(dpr, 0, 0, dpr, 0, 0); ink.clearRect(0, 0, W, H); ink.globalAlpha = move ? Math.max(0, e * 2 - 1) : 1; const placed = [];
    const free = (x, y, w) => { const b = [x, y - 12, x + w, y + 4]; if (placed.some(p => p[0] < b[2] && p[2] > b[0] && p[1] < b[3] && p[3] > b[1])) return false; placed.push(b); return true; };
    if (mode === "sky") {
      ink.strokeStyle = RULE; ink.lineWidth = 1.1; ink.beginPath();
      for (const [, segs] of DATA.lines) for (const s of segs) { let last = null; for (const [ra, dec] of s) { const p = toSky(ra, dec); if (p && last && Math.hypot(p[0] - last[0], p[1] - last[1]) < W) { ink.moveTo(...last); ink.lineTo(...p); } last = p; } }
      ink.stroke();
    } else if (mode === "hr") {
      const p = pad(); ink.strokeStyle = RULE; ink.lineWidth = 1; ink.beginPath();
      for (const l of [-4, -2, 0, 2, 4, 6]) { const y = Math.round(hrY(10 ** l)) + .5; ink.moveTo(p.l, y); ink.lineTo(W - p.r, y); } ink.stroke();
      for (const l of [-4, -2, 0, 2, 4, 6]) text(l < 0 ? String(10 ** l) : (10 ** l).toLocaleString("en").replace(",000,000", "M"), p.l - 7, hrY(10 ** l) + 4, DIM, "11px", "right");
      for (const t of W < 520 ? [30000, 10000, 5000, 3000] : [40000, 20000, 10000, 7500, 5000, 3000]) text(t.toLocaleString("en"), hrX(t), H - p.b + 18, DIM, "11px", "center");
      text("Temperature in kelvin, hot on the left", (p.l + W - p.r) / 2, H - 8, DIM, "12px", "center"); text("Light output, Sun = 1", 10, p.t - 14, DIM, "12px");
      for (const [s, t, l] of [["Main sequence", 7600, .9], ["Giants", 4000, 900], ["Supergiants", 9500, 4e5], ["White dwarfs", 12500, .0004]]) text(s, hrX(t), hrY(l), INK, "italic 14px", "center");
    } else {
      for (const ly of [10, 100, 1000]) { const r = shell(ly); ink.strokeStyle = RULE; ink.beginPath(); for (let a = 0; a <= 72; a++) { const q = toSpace(r * Math.cos(a * 5 * D), r * Math.sin(a * 5 * D), 0); a ? ink.lineTo(q[0], q[1]) : ink.moveTo(q[0], q[1]); } ink.stroke(); const q = toSpace(r * Math.cos(-space.yaw - 1.2), r * Math.sin(-space.yaw - 1.2), 0); text(ly.toLocaleString("en") + " light years", q[0], q[1], DIM, "11px"); }
      text("Distances are squeezed, so near and far stars both fit", 12, H - 12, DIM, "11px");
    }
    if (mode === "sky" && sky.zoom < 4) for (const [id, segs] of DATA.lines) { let x = 0, y = 0, z = 0, c = 0; for (const s of segs) for (const [a, d] of s) { x += Math.cos(d * D) * Math.cos(a * D); y += Math.cos(d * D) * Math.sin(a * D); z += Math.sin(d * D); c++; } const p = toSky(Math.atan2(y, x) / D, Math.atan2(z, Math.hypot(x, y)) / D), nm = DATA.cons[id]; if (p && nm && p[0] > 0 && p[0] < W && p[1] > 50 && p[1] < H) { const w = nm.length * 6.4; if (free(p[0] - w / 2, p[1], w)) text(nm.toUpperCase(), p[0], p[1], "#6f8099", "10px", "center"); } }
    const tags = [];
    if (chosen >= 0) tags.push(chosen); if (hover >= 0 && hover !== chosen) tags.push(hover);
    if (!move) { const pool = matched ? [...matched].slice(0, mode === "sky" ? 14 : 7) : mode === "sky" ? bright.slice(0, W < 520 ? 14 : 34) : famous; for (const i of pool) if (!tags.includes(i)) tags.push(i); }
    for (const i of tags) {
      if (!A[i] || X[i] < 0 || X[i] > W || Y[i] < 0 || Y[i] > H) continue; const pick = i === chosen, w = S.name[i].length * 7.6;
      if (pick || i === hover) { ink.strokeStyle = BRASS; ink.lineWidth = 1.6; ink.beginPath(); ink.arc(X[i], Y[i], Math.max(9, R[i] + 6), 0, 7); ink.stroke(); }
      const left = X[i] + w + 14 > W, x = left ? X[i] - 11 - w : X[i] + 11; if (free(x, Y[i] + 4, w) || pick || i === hover) text(S.name[i], left ? X[i] - 11 : x, Y[i] + 4, pick || i === hover ? INK : "#c9c3b2", pick ? "600 13px" : "12px", left ? "right" : "left");
    }
    ink.globalAlpha = 1;
  }
  const bright = [...S.mag.keys()].filter(i => i && S.mag[i] < 2.2).sort((a, b) => S.mag[a] - S.mag[b]);
  const famous = ["Sun", "Betelgeuse", "Rigel", "Sirius", "Vega", "Proxima Centauri", "Arcturus", "Antares", "Sirius B", "Deneb", "Barnard's Star", "Naos"].map(n => S.name.indexOf(n)).filter(i => i >= 0);
  const ask = () => { if (!pending) { pending = true; requestAnimationFrame(draw); } };
  function glide(ms) { fromX.set(X); fromY.set(Y); fromA.set(A); fromR.set(R); move = still.matches || document.hidden ? null : { at: performance.now(), ms }; ask(); }
  function size() { const r = box.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(1.5, devicePixelRatio || 1); for (const c of box.querySelectorAll("canvas")) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } move = null; ask(); }
  function start(el, cb) {
    box = el; onPick = cb; const [g, o] = el.querySelectorAll("canvas"); ink = o.getContext("2d"); gl = g.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: false });
    if (gl) {
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }; prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec3 p;attribute vec4 c;uniform vec3 v;varying vec4 k;varying float s;void main(){gl_Position=vec4(p.x/v.x*2.-1.,1.-p.y/v.y*2.,0.,1.);s=(p.z*5.+3.)*v.z;gl_PointSize=s;s=p.z*v.z*2./s;k=c;}"));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, "precision mediump float;varying vec4 k;varying float s;void main(){float d=length(gl_PointCoord-.5)*2.;float core=1.-smoothstep(s-.05,s+.22,d);float glow=pow(max(0.,1.-d),3.)*.5;gl_FragColor=vec4(mix(k.rgb,vec3(1.),core*.35),min(1.,core+glow)*k.a);}"));
      gl.linkProgram(prog); gl.useProgram(prog); prog.view = gl.getUniformLocation(prog, "v"); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (const [n, k, off] of [["p", 3, 0], ["c", 4, 12]]) { const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 28, off); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); g.addEventListener("webglcontextlost", e => { e.preventDefault(); location.reload(); });
    } else flat = g.getContext("2d");
    new ResizeObserver(size).observe(el); size();
    const at = e => { const r = o.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const near = ([x, y], reach) => { let best = -1, d = reach; for (let i = 0; i < N; i++) if (A[i] > .05) { let q = Math.hypot(X[i] - x, Y[i] - y); if (q > reach) continue; q -= R[i] * .8; if (matched && !matched.has(i)) q += 9; if (q < d) { d = q; best = i; } } return best; };
    const held = new Map(); let gone = 0, gap = 0;
    o.addEventListener("pointerdown", e => { o.setPointerCapture(e.pointerId); held.set(e.pointerId, at(e)); gone = 0; if (held.size === 2) { const [a, b] = [...held.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    o.addEventListener("pointermove", e => {
      const p = at(e), was = held.get(e.pointerId); if (!was) { const h = near(p, 12); if (h !== hover) { hover = h; o.style.cursor = h >= 0 ? "pointer" : mode === "hr" ? "default" : "grab"; ask(); } return; }
      held.set(e.pointerId, p); if (held.size === 2) { const [a, b] = [...held.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(g / gap); gap = g; gone = 99; return; }
      const dx = p[0] - was[0], dy = p[1] - was[1]; gone += Math.abs(dx) + Math.abs(dy); if (gone < 4) return; turn(dx, dy);
    });
    const up = e => { if (held.delete(e.pointerId) && gone < 6 && e.type === "pointerup") { const i = near(at(e), e.pointerType === "touch" ? 24 : 14); if (i >= 0) onPick(i); } };
    o.addEventListener("pointerup", up); o.addEventListener("pointercancel", up); o.addEventListener("pointerleave", () => { if (hover >= 0) { hover = -1; ask(); } });
    o.addEventListener("wheel", e => { if (mode === "hr" || !(e.ctrlKey || document.activeElement === o)) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .0012)); }, { passive: false });
    o.addEventListener("keydown", e => { const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) { e.preventDefault(); turn(...k); } else if (e.key === "+" || e.key === "=") zoom(1.25); else if (e.key === "-") zoom(.8); });
  }
  function turn(dx, dy) { if (mode === "sky") { const k = 60 / (sizeUnit() * sky.zoom); sky.lon = (sky.lon + dx * k / Math.max(.3, Math.cos(sky.lat * D)) + 360) % 360; sky.lat = Math.max(-88, Math.min(88, sky.lat + dy * k)); } else if (mode === "space") { space.yaw += dx * .006; space.pitch = Math.max(-1.5, Math.min(1.5, space.pitch + dy * .006)); } ask(); }
  function zoom(f) { const v = mode === "sky" ? sky : mode === "space" ? space : null; if (v) { v.zoom = Math.max(.6, Math.min(mode === "sky" ? 9 : 14, v.zoom * f)); ask(); } }
  function aim(list) { let x = 0, y = 0, z = 0; for (const i of list) if (i) { x += dir[3 * i]; y += dir[3 * i + 1]; z += dir[3 * i + 2]; } const n = Math.hypot(x, y, z); if (n < .8 * list.length) { sky.zoom = Math.min(sky.zoom, 1); return false; } const u = [x / n, y / n, z / n]; let far = 1; for (const i of list) if (i) far = Math.min(far, dir[3 * i] * u[0] + dir[3 * i + 1] * u[1] + dir[3 * i + 2] * u[2]); if (list.length > 3) sky.zoom = Math.max(.9, Math.min(4.5, .62 / Math.tan(Math.max(.12, Math.acos(Math.min(1, far))) / 2) / 1.15)); sky.lon = (Math.atan2(y, x) / D + 360) % 360; sky.lat = Math.atan2(z, Math.hypot(x, y)) / D; return n / list.length; }
  return {
    start, colour, get mode() { return mode; }, zoom,
    set(m) { if (m !== mode) { mode = m; hover = -1; glide(1100); } },
    match(list, turnTo = true) { matched = list ? new Set(list) : null; if (list?.length && turnTo && mode === "sky") aim(list.slice(0, 60)); if (list?.length) { let m = 0; for (const i of list) m = Math.max(m, S.dist[i] || 0); if (m) space.zoom = Math.max(1, Math.min(7, .8 / shell(m))); } glide(600); },
    choose(i, turnTo = true) { chosen = i; if (i > 0 && turnTo && mode === "sky") { const p = toSky(S.ra[i], S.dec[i]); if (!p || p[0] < 40 || p[1] < 60 || p[0] > W - 40 || p[1] > H - 30) aim([i]); } glide(500); },
  };
})();

/* A close-up of one star: a shaded ball with moving granules. An impression, not a photograph. */
const Portrait = (() => {
  let gl, u, raf = 0, last = 0, on = false, state = { c: [1, 1, 1], r: 1 }; const still = matchMedia("(prefers-reduced-motion: reduce)");
  function start(c) {
    gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: false }); if (!gl) return;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}"));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform vec3 c;uniform float t,g,r;
float h(vec3 p){return fract(sin(dot(p,vec3(17.1,113.5,57.3)))*43758.5453);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float b(vec3 p){return n(p)*.55+n(p*2.1)*.28+n(p*4.3)*.17;}
void main(){float d=length(v)/r;float glow=pow(max(0.,1.-(d-1.)*r/(1.-r)),3.)*.55;if(d<1.){float z=sqrt(1.-d*d);vec3 q=vec3(v/r,z);float a=t*.05;q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;float w=b(q*g+vec3(0.,t*.06,0.)+b(q*g*.6));float l=(.62+.38*z)*(.5+.75*w);vec3 k=c*l*1.12+pow(max(0.,w-.6),2.)*1.1*c;float e=1.-smoothstep(.985,1.,d);gl_FragColor=vec4(mix(c,k,e),1.);gl_FragColor.a=max(e,glow);}else gl_FragColor=vec4(c,glow);}`));
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(["c", "t", "g", "r"].map(k => [k, gl.getUniformLocation(p, k)]));
    new IntersectionObserver(e => { on = e[0].isIntersecting; if (on) tick(); }).observe(c); document.addEventListener("visibilitychange", tick);
  }
  function paint(t) { if (!gl) return; const c = gl.canvas; gl.viewport(0, 0, c.width, c.height); gl.uniform3fv(u.c, state.c); gl.uniform1f(u.t, t / 1000); gl.uniform1f(u.g, state.g || 6); gl.uniform1f(u.r, .72); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function tick() { cancelAnimationFrame(raf); if (!on || document.hidden || !gl) return; raf = requestAnimationFrame(t => { if (t - last > 45) { last = t; paint(t); } if (!still.matches) tick(); }); }
  return { start, show(temp, giant) { state = { c: View.colour(temp), g: giant ? 2.6 : 7 }; paint(performance.now()); tick(); } };
})();
