"""Copies planets, moons and small bodies from NASA into source/: python -X utf8 get_systems.py
Exoplanets come from the NASA Exoplanet Archive, and the Solar System from NASA JPL."""
import csv, datetime, html, io, json, re, urllib.parse, urllib.request
from pathlib import Path
SRC = Path(__file__).resolve().parent/"source"
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "star-demo/0.1"}), timeout=90).read().decode("utf-8", "replace")
def table(page, k):
    t = re.findall(r"<table.*?</table>", page, re.S)[k]; clean = lambda c: html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", c))).strip()
    return [[clean(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", r, re.S)] for r in re.findall(r"<tr.*?</tr>", t, re.S)]
def num(s):
    m = re.match(r"-?\d*\.?\d+(?:e[+-]?\d+)?", s or ""); return float(m[0]) if m else None

cols = "pl_name,hostname,hd_name,hip_name,pl_bmasse,pl_bmassprov,pl_rade,pl_rade_reflink,pl_orbper,pl_orbsmax,pl_orbeccen,pl_eqt,pl_controv_flag,disc_year,discoverymethod,st_mass"
raw = get("https://exoplanetarchive.ipac.caltech.edu/TAP/sync?" + urllib.parse.urlencode({"format": "csv", "query": f"select {cols} from pscomppars where hd_name is not null or hip_name is not null order by pl_name"}))
rows = list(csv.DictReader(io.StringIO(raw)))
if len(rows) < 1000: raise SystemExit("The planet list looks incomplete: " + raw[:200])
for r in rows: r["rade_calculated"] = int("CALCULATED" in (r.pop("pl_rade_reflink") or "").upper())
with open(SRC/"planets.csv", "w", encoding="utf-8", newline="") as f: w = csv.DictWriter(f, rows[0].keys(), lineterminator="\n"); w.writeheader(); w.writerows(rows)

JPL, EARTH_KM, EARTH_KG, EARTH_GM = "https://ssd.jpl.nasa.gov/", 6371.0084, 5.97217e24, 398600.436
out = []
phys = get(JPL+"planets/phys_par.html"); size = {}
for k, unit in ((0, 1e24), (1, 1e18)):
    for r in table(phys, k)[2:]: size[r[0]] = (num(r[2]), num(r[3])*unit/EARTH_KG)
el = get(JPL+"planets/approx_pos.html"); el = el[el.index("<pre"):]
for n in ("Mercury", "Venus", "EM Bary", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"):
    a, e, i, L, peri, node = map(float, re.search(r"^"+n+r"\s+(.+)$", el, re.M)[1].split()); rate = float(re.search(r"^"+n+r".*\n\s*(.+)$", el, re.M)[1].split()[3])
    name = "Earth" if n == "EM Bary" else n
    out.append(dict(name=name, kind="planet", of="Sun", a=a, e=e, i=i, node=node, w=peri-node, M=(L-peri) % 360, epoch=2451545.0, days=360*36525/rate, km=size[name][0], mass=size[name][1], found={"Uranus": 1781, "Neptune": 1846}.get(name)))
for code, name, kind in (("1", "Ceres", "dwarf planet"), ("134340", "Pluto", "dwarf planet"), ("136108", "Haumea", "dwarf planet"), ("136472", "Makemake", "dwarf planet"), ("136199", "Eris", "dwarf planet"), ("4", "Vesta", "asteroid"), ("2", "Pallas", "asteroid"), ("10", "Hygiea", "asteroid"), ("433", "Eros", "asteroid"), ("1P", "Halley's Comet", "comet"), ("2P", "Comet Encke", "comet")):
    d = json.loads(get(f"https://ssd-api.jpl.nasa.gov/sbdb.api?sstr={code}&phys-par=1&discovery=1&full-prec=1")); o = {x["name"]: float(x["value"]) for x in d["orbit"]["elements"] if x["value"]}; p = {x["name"]: num(x["value"]) for x in d.get("phys_par", [])}
    km, mass = size.get(name) or (p["diameter"]/2 if p.get("diameter") else None, p["GM"]/EARTH_GM if p.get("GM") else None)
    out.append(dict(name=name, kind=kind, of="Sun", a=o["a"], e=o["e"], i=o["i"], node=o["om"], w=o["w"], M=o["ma"], epoch=float(d["orbit"]["epoch"]), days=o["per"], km=km, mass=mass, found=int(d["discovery"]["date"][:4])))
big = {r[1]: (num(r[4]), (num(r[3]) or 0)/EARTH_GM or None) for r in table(get(JPL+"sats/phys_par/"), 0)[2:]}; seen = set()
for r in table(get(JPL+"sats/elem/"), 0)[1:]:
    if r[3] in seen: continue
    seen.add(r[3]); name = re.sub(r"^S/?(\d{4})_?([A-Z])_?(\d+)$", r"S/\1 \2 \3", r[2]); km, mass = big.get(r[2], (None, None))
    out.append(dict(name=name, kind="moon", of=r[1], a=num(r[7]), e=num(r[8]), w=num(r[9]), M=num(r[10]), i=num(r[11]), node=num(r[12]), days=num(r[13]), epoch=2451545.0, km=km, mass=mass, found=None))
bad = [x["name"] for x in out if None in (x["a"], x["e"], x["days"], x["M"])]
if bad or len(out) < 400: raise SystemExit(f"Something is missing: {len(out)} bodies, {bad[:9]}")
sig = lambda v: float(f"{v:.8g}") if isinstance(v, float) else v
(SRC/"solar.json").write_text("[\n"+",\n".join(json.dumps({k: sig(v) for k, v in x.items() if v is not None}, ensure_ascii=False) for x in out)+"\n]\n", encoding="utf-8", newline="\n")
(SRC/"planets-date.txt").write_text(datetime.date.today().isoformat()+"\n", newline="\n")
print(len(rows), "exoplanets,", len(out), "Solar System bodies")
