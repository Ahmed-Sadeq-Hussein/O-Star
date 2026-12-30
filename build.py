"""Builds the O-Star knowledge graph from open data.
Usage: python -X utf8 build.py    Writes site/data.js.
The star catalogue (34 MB) is downloaded into source/ the first time.
Temperature, radius and total luminosity are estimates from spectral type, colour and brightness."""
import csv, json, math, re, urllib.request
from pathlib import Path
HERE = Path(__file__).resolve().parent; SRC, OUT = HERE/"source", HERE/"site"; OUT.mkdir(exist_ok=True)
HYG = "https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv"
if not (SRC/"hyg.csv").exists(): print("Downloading the star catalogue"); urllib.request.urlretrieve(HYG, SRC/"hyg.csv")
onto = json.loads((HERE/"ontology.json").read_text(encoding="utf-8"))
LET = "OBAFGKM"
def table(rows):
    rows = sorted(rows)
    def at(x):
        if x <= rows[0][0]: return rows[0][1]
        for (a, p), (b, q) in zip(rows, rows[1:]):
            if x <= b: return p + (q-p)*(x-a)/(b-a)
        return rows[-1][1]
    return at
code = lambda s: LET.index(s[0])*10 + float(s[1:])
DWARF = table([(code(a), t) for a, t in [("O3",44900),("O5",41400),("O9",33300),("B0",31400),("B1",26000),("B2",20600),("B3",17000),("B5",15700),("B8",12500),("A0",9700),("A5",8080),("F0",7220),("F5",6550),("G0",5930),("G2",5770),("G5",5660),("K0",5270),("K5",4440),("M0",3850),("M2",3560),("M4",3210),("M6",2810),("M8",2570)]])
GIANT = table([(code(a), t) for a, t in [("O3",42000),("O9",31500),("B0",29000),("B2",20000),("B5",14800),("B8",12100),("A0",9500),("A5",8000),("F0",7150),("F5",6500),("G0",5600),("G5",5050),("K0",4780),("K5",3950),("M0",3800),("M2",3600),("M5",3350),("M8",2900)]])
BC = table([(2570,-5.0),(2810,-3.9),(3210,-2.4),(3560,-1.7),(3850,-1.25),(4440,-.65),(5270,-.2),(5770,-.09),(6550,0),(8080,0),(9700,-.21),(12500,-.73),(15700,-1.34),(20600,-2.03),(26000,-2.58),(31400,-2.99),(41400,-3.76)])
MSMAG = table([(2570,18.7),(2810,16),(3210,12.6),(3560,10),(3850,8.8),(4440,7.3),(5270,5.9),(5770,4.8),(6550,3.4),(7220,2.6),(8080,1.9),(9700,1),(15700,-1.1),(31400,-4),(41400,-5.6)])
ballesteros = lambda bv: 4600*(1/(.92*bv+1.7)+1/(.92*bv+.62))

def spectral(s):
    """Class letter, subtype and luminosity class from a catalogue spectral type."""
    raw = s.strip()
    if re.match(r"D[ABCOQZXP]?\d?|wd|DA|DC", raw) and not re.match(r"d[a-zA-Z]", raw): return "D", None, "WD"
    t = re.sub(r"^(sd|esd|usd)", "", raw); dwarf = bool(re.match(r"d[OBAFGKMk]", t)); giant = bool(re.match(r"g[OBAFGKM]", t))
    if dwarf or giant: t = t[1:]
    if re.match(r"[kmfga](\b|-|\+|$)", t): t = t[0].upper() + t[1:]      # photometric classes such as "m" or "k-m"
    m = re.match(r"\(?([OBAFGKMCSWNR])", t)
    if not m: return None, None, None
    letter = {"N": "C", "R": "C"}.get(m[1], m[1]); n = re.match(r"\(?[A-Z]-?(\d(?:\.\d)?)", t)
    lum = re.search(r"(Ia|Ib|III|II|IV|I|V)(?![a-z]*[A-Z]?I)", t)
    lc = lum[1] if lum else "V" if dwarf else "III" if giant else None
    return letter, float(n[1]) if n and letter in LET else None, lc
STAGE = {"V":"MainSequence","IV":"Subgiant","III":"Giant","II":"BrightGiant","I":"Supergiant","Ia":"Supergiant","Ib":"Supergiant","WD":"WhiteDwarf"}

names = {f["id"]: f["properties"] for f in json.loads((SRC/"names.json").read_text(encoding="utf-8"))["features"]}
GREEK = dict(zip("Alp Bet Gam Del Eps Zet Eta The Iot Kap Lam Mu Nu Xi Omi Pi Rho Sig Tau Ups Phi Chi Psi Ome".split(), "αβγδεζηθικλμνξοπρστυφχψω"))
SUP = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")
def label(r):
    if r["id"] == "0": return "Sun"
    extra = {"Gl 244B": "Sirius B", "Gl 280B": "Procyon B", "Gl 166B": "40 Eridani B"}.get(re.sub(r"\s+", " ", r["gl"]))
    if extra: return extra
    gen = names.get(r["con"], {}).get("gen", r["con"])
    if r["proper"]: return r["proper"]
    if r["bayer"]:
        m = re.match(r"([A-Za-z]+)-?(\d*)", r["bayer"]); return GREEK.get(m[1], m[1]) + m[2].translate(SUP) + " " + gen
    if r["flam"]: return r["flam"] + " " + gen
    if r["gl"]: return re.sub(r"\s+", " ", r["gl"])
    return "HD "+r["hd"] if r["hd"] else "HIP "+r["hip"] if r["hip"] else "Star "+r["id"]

planets = {}
for p in csv.DictReader(open(SRC/"planets.csv", encoding="utf-8")):
    keys = {k for k in ((p["hip_name"] or "").replace("HIP ", "hip"), (p["hd_name"] or "").replace("HD ", "hd")) if k}
    keys = {re.sub(r"\s*[A-Z]$", "", k) for k in keys}
    num = lambda k: float(f"{float(p[k]):.6g}") if p[k] else None
    a, days = num("pl_orbsmax"), num("pl_orbper"); worked_out = late = 0
    if not a and days and num("st_mass"): a, worked_out = float(f"{(num('st_mass')*(days/365.25)**2)**(1/3):.4g}"), 1          # Kepler's third law
    if a and not days and num("st_mass"): late, days = 16, float(f"{365.25*math.sqrt(a**3/num('st_mass')):.4g}")
    flags = worked_out + late + 2*(p["rade_calculated"] == "1") + 4*(p["pl_bmassprov"] == "Msini") + 8*(p["pl_controv_flag"] == "1")
    rec = [p["pl_name"], num("pl_bmasse"), num("pl_rade"), days, int(p["disc_year"]), p["discoverymethod"], a, num("pl_orbeccen"), num("pl_eqt"), flags]
    for k in keys: planets.setdefault(k, []).append(rec)

rows = []; P = []; taken = set(); inferred = fixed = 0
for r in csv.DictReader(open(SRC/"hyg.csv", encoding="utf-8")):
    dist, mag = float(r["dist"]), float(r["mag"]); known = dist < 90000
    mine = planets.get("hip"+r["hip"]) if r["hip"] else None
    mine = mine or (planets.get("hd"+r["hd"]) if r["hd"] else None)
    if not (r["id"] == "0" or mag <= 6.5 or dist <= 25 or mine): continue
    cls, sub, lc = spectral(r["spect"]); stage = STAGE.get(lc); basis = 0 if stage else None
    bv = float(r["ci"]) if r["ci"] else None
    temp = None
    if cls and cls in LET and sub is not None: temp = (DWARF if stage in (None, "MainSequence", "Subgiant") else GIANT)(LET.index(cls)*10+sub)
    elif bv is not None and cls not in ("W","C","S") : temp = min(40000, ballesteros(bv))
    wd = re.match(r"D[A-Z]*(\d+(?:\.\d)?)", r["spect"].strip()) if cls == "D" else None
    if wd and float(wd[1]) > 0: temp = 50400/float(wd[1])                     # white dwarf numbers are 50,400 / temperature
    absm = float(r["absmag"]) if known else None
    if cls == "D" and absm is not None and absm < 8:                          # far too bright to be a white dwarf
        cls, sub, stage, basis, fixed = "FA"[bv is not None and bv < .3] if bv is not None and bv < .6 else None, None, None, None, fixed+1
        temp = ballesteros(bv) if bv is not None else None
    if stage in ("Giant", "BrightGiant", "Supergiant") and cls in tuple("FGKM") and temp and absm is not None and absm > 4:
        stage, basis, fixed = "MainSequence", 2, fixed+1                  # called a giant in the catalogue, but far too faint to be one
        if cls in LET and sub is not None: temp = DWARF(LET.index(cls)*10+sub)
    if cls and cls in "FGK" and bv is not None and temp and abs(ballesteros(bv)/temp-1) < .12: temp = ballesteros(bv)   # colour is finer than the subtype
    if not stage and temp and absm is not None and cls != "D":
        off = MSMAG(temp) - absm                                          # how much brighter than the main sequence
        stage = "MainSequence" if -2.5 < off < 1.5 else "Giant" if 2.5 < off < 12 and temp < 5600 and absm < 3 else "MainSequence" if temp < 5000 and absm > 6 else None
        if stage: basis = 1; inferred += 1
    if r["id"] == "0": temp = 5772.
    lum = 10**(.4*(4.74 - absm - BC(temp))) if temp and absm is not None and temp >= 2570 else None
    rad = math.sqrt(lum)*(5772/temp)**2 if lum else None
    if r["id"] == "0": lum = rad = 1.
    i = len(rows)
    if mine:
        for p in mine:
            if p[0] not in taken: taken.add(p[0]); P.append([i]+p)
    g = lambda v, n=3: None if v is None else float(f"{v:.{n}g}")
    rows.append([int(r["id"]), label(r), int(r["hip"] or 0), int(r["hd"] or 0), round(float(r["ra"])*15, 3), round(float(r["dec"]), 3),
                 round(dist*3.26156, 5 if r["id"]=="0" else 2) if known else None, round(mag, 2), None if absm is None else round(absm, 2), r["spect"].strip(), cls, stage, basis,
                 None if temp is None else int(round(temp, -1)) if r["id"] != "0" else 5772, g(lum), g(rad), r["con"], r["base"] or None, 1 if r["var"] else 0])
byname = {}
for x in rows:                                                            # keep labels unique
    byname.setdefault(x[1], []).append(x)
for n, xs in byname.items():
    for x in xs[1:]: x[1] = f"{n} ({'HD '+str(x[3]) if x[3] else 'HIP '+str(x[2]) if x[2] else x[0]})"
base = {}
for i, x in enumerate(rows):
    if x[17]: base.setdefault(x[17], []).append(i)
comp = [v for v in base.values() if len(v) > 1]
cons = {k: v["name"] for k, v in names.items()}
cons.update({k: v for k, v in {"CrA": "Corona Australis", "Ser": "Serpens"}.items() if k in cons})
used = {x[16] for x in rows}; cons = {k: cons[k] for k in sorted(cons) if k in used}
fold = lambda t: "".join(c for c in __import__("unicodedata").normalize("NFD", t.lower()) if c.isalpha())
q = {}
for b in json.loads((SRC/"conq.json").read_text(encoding="utf-8"))["results"]["bindings"]: q[fold(b["l"]["value"])] = b["c"]["value"].rsplit("/", 1)[1]
q.update(aries="Q10584", cancer="Q8849")                                 # listed under another kind of item
conq = {k: q[fold(v)] for k, v in cons.items() if fold(v) in q}
print("constellations without a Wikidata id:", [v for k, v in cons.items() if k not in conq])
lines = [[f["id"], [[[round(a % 360, 2), round(b, 2)] for a, b in seg] for seg in f["geometry"]["coordinates"]]] for f in json.loads((SRC/"lines.json").read_text(encoding="utf-8"))["features"]]
cols = ["id","name","hip","hd","ra","dec","dist","mag","abs","sp","cls","stage","basis","temp","lum","rad","con","_","var"]
data = {"built": (SRC/"planets-date.txt").read_text().strip(), "onto": onto, "cons": cons, "gen": {k: names[k]["gen"] for k in cons}, "conq": conq, "lines": lines,
        "stars": {c: [x[j] for x in rows] for j, c in enumerate(cols) if c != "_"}, "companions": comp, "planets": P, "solar": json.loads((SRC/"solar.json").read_text(encoding="utf-8"))}
(OUT/"data.js").write_text("const DATA="+json.dumps(data, ensure_ascii=False, separators=(",", ":"))+";\n", encoding="utf-8")
print(len(rows), "stars,", len(P), "planets,", len(data["solar"]), "Solar System bodies,", len(comp), "multiple systems,", inferred, "stages estimated,", fixed, "wrong star types corrected,", round((OUT/"data.js").stat().st_size/1e6, 2), "MB")
if __name__ == "__main__":
    import collections
    print(collections.Counter(x[11] for x in rows)); print(collections.Counter(x[10] for x in rows))
    for n in ["Sun","Sol","Sirius","Vega","Betelgeuse","Antares","Rigel","Arcturus","Aldebaran","Proxima Centauri","Deneb","Naos","Barnard's Star","Rigil Kentaurus","Spica"]:
        for x in rows:
            if x[1] == n: print(n, "ly", x[6], x[9], x[11], x[12], "T", x[13], "L", x[14], "R", x[15])
