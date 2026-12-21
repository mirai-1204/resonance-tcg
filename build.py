import re,sys,json,base64,io
from PIL import Image
from pathlib import Path
v=sys.argv[1]
art=re.search(r'<script id="art-assets">const ART=(.*?);</script>',Path('Resonance-TCG-v0.4.html').read_text()).group(1)
if v not in {'v0.4','v0.5','v0.6','v0.7'}:
    d=json.loads(art)
    for k,name in {'6':'bell-priestess'}.items():
        img=Image.open(Path('../resonance-art')/(name+'.png')).convert('RGB')
        img.thumbnail((420,630))
        buf=io.BytesIO()
        img.save(buf,'JPEG',quality=89,optimize=True)
        d[k]='data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode('ascii')
    art=json.dumps(d)
shell=Path('shell.html').read_text()
Path(f'Resonance-TCG-{v}.html').write_text(shell.replace('__ART__',art).replace('__ENGINE__',Path('engine.js').read_text()).replace('__UI__',Path('ui.js').read_text()))
