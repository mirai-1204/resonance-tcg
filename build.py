"""Build a portable, offline HTML/ZIP. Usage: python build.py v0.12 [--allow-missing-art]."""
import argparse, base64, json, zipfile
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("version")
p.add_argument("--allow-missing-art", action="store_true")
a = p.parse_args()
if not a.version.startswith("v") or any(ch not in "v0123456789." for ch in a.version):
    p.error("Use a version such as v0.12.")
root = Path(__file__).resolve().parent
art, missing = {}, []
for i in range(20):
    f = root / "art" / f"{i:02}.jpg"
    if f.is_file():
        b = f.read_bytes()
        if not b.startswith(b"\xff\xd8\xff"):
            p.error(f"{f.name} is not a JPEG.")
        art[i] = "data:image/jpeg;base64," + base64.b64encode(b).decode("ascii")
    else:
        missing.append(i)
if missing and not a.allow_missing_art:
    p.error(f"Missing card illustrations: {missing}.")
leaders = {}
for i in range(3):
    f = root / "art" / "leaders" / f"{i:02}.jpg"
    if f.is_file():
        b = f.read_bytes()
        if not b.startswith(b"\xff\xd8\xff"):
            p.error(f"{f.name} is not a JPEG.")
        leaders[i] = "data:image/jpeg;base64," + base64.b64encode(b).decode("ascii")
if a.version != "v0.12" and len(leaders) < 2 and not a.allow_missing_art:
    p.error("At least two leader portraits are required.")
shell = (root / "shell.html").read_text()
name = f"Resonance-TCG-{a.version}"
out = root / "dist"
out.mkdir(exist_ok=True)
html = out / f"{name}.html"
html.write_text(shell.replace("__VERSION__", a.version).replace("__ART__", json.dumps(art)).replace("__LEADER_ART__", json.dumps(leaders))
                .replace("__ENGINE__", (root / "engine.js").read_text())
                .replace("__UI__", (root / "ui.js").read_text()), encoding="utf-8")
with zipfile.ZipFile(out / f"{name}.zip", "w", zipfile.ZIP_DEFLATED) as z:
    z.write(html, html.name)
    z.write(root / "README.md", "遊び方.md")
print(f"Built {html.name} with {len(art)}/20 card illustrations and {len(leaders)} leader skins.")
