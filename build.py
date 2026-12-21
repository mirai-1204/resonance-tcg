"""Build a portable, offline HTML/ZIP. Usage: python build.py v0.12 [--allow-missing-art]."""
import argparse, base64, json, re, zipfile
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("version")
p.add_argument("--allow-missing-art", action="store_true")
a = p.parse_args()
if not re.fullmatch(r"v[0-9]+(?:\.[0-9]+)+", a.version):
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
def read_jpegs(folder, ids):
    result = {}
    for i in ids:
        f = root / folder / f"{i:02}.jpg"
        if not f.is_file():
            continue
        data = f.read_bytes()
        if not data.startswith(b"\xff\xd8\xff"):
            p.error(f"{f.relative_to(root)} is not a JPEG.")
        result[i] = "data:image/jpeg;base64," + base64.b64encode(data).decode("ascii")
    return result

signature_ids = (6, 8, 9, 19)
full_art = read_jpegs(Path("art/full"), signature_ids)
version = tuple(int(n) for n in a.version[1:].split("."))
if version >= (0,14) and not a.allow_missing_art:
    if set(full_art) != set(signature_ids) or len(leaders) != 3:
        p.error("This release requires all four full-art cards and three leader skins.")
    if not all((root / f).is_file() for f in ("fx.js", "fx.css")):
        p.error("Combat effects sources are missing.")
def source(name):
    f = root / name
    return f.read_text(encoding="utf-8") if f.is_file() else ""
shell = source("shell.html")
name = f"Resonance-TCG-{a.version}"
out = root / "dist"
out.mkdir(exist_ok=True)
html = out / f"{name}.html"
replacements = {
    "__VERSION__": a.version,
    "__ART__": json.dumps(art),
    "__LEADER_ART__": json.dumps(leaders),
    "__ENGINE__": source("engine.js"),
    "__UI__": source("ui.js"),
    "__FX__": source("fx.js"),
    "__FX_CSS__": source("fx.css"),
}
if "__FULL_ART__" in shell:
    replacements["__FULL_ART__"] = json.dumps(full_art)
else:
    # Transitional support while the shell's asset declaration is being updated.
    replacements["__LEADER_ART__"] += ", FULL_ART=" + json.dumps(full_art)
html.write_text(re.sub(r"__[A-Z_]+__", lambda m: replacements.get(m[0], m[0]), shell), encoding="utf-8")
with zipfile.ZipFile(out / f"{name}.zip", "w", zipfile.ZIP_DEFLATED) as z:
    z.write(html, html.name)
    z.write(root / "README.md", "遊び方.md")
print(f"Built {html.name} with {len(art)}/20 card illustrations and {len(leaders)} leader skins.")
