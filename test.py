"""Runs the checks in headless Edge or Chrome: python -X utf8 test.py"""
import os, subprocess, tempfile, shutil, sys, re, html
from pathlib import Path
H = Path(__file__).resolve().parent
exe = next((p for p in [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", r"C:\Program Files\Google\Chrome\Application\chrome.exe"] if Path(p).exists()), None) or shutil.which("google-chrome") or sys.exit("No Edge or Chrome found")
d = Path(tempfile.mkdtemp()); page = d/"t.html"
src = "".join(f'<script src="{(H/"site"/f).as_uri()}"></script>' for f in ["data.js", "graph.js", "ask.js", "system.js"])
page.write_text(f'<!doctype html><meta charset="utf-8"><pre id="o"></pre>{src}<script>const L=[];const log=(...a)=>L.push(a.join(" "));try{{{(H/"tests.js").read_text(encoding="utf-8")}}}catch(e){{log("FAIL crashed",e.stack)}}document.getElementById("o").textContent=L.join("\\n")</script>', encoding="utf-8")
r = subprocess.run([exe, "--headless=new", *(["--no-sandbox"] if os.environ.get("CI") else []), "--disable-gpu", "--allow-file-access-from-files", f"--user-data-dir={d/'p'}", "--virtual-time-budget=20000", "--dump-dom", page.as_uri()], capture_output=True, text=True, encoding="utf-8", timeout=90)
t = html.unescape(re.search(r'<pre id="o">(.*?)</pre>', r.stdout, re.S)[1]); print(t); shutil.rmtree(d, ignore_errors=True)
sys.exit("FAIL" in t or "PASS" not in t)
