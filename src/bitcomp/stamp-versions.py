# Puts a content hash on every /b/*.js reference in the Bitcomp pages, so a browser that kept an old script
# for a few minutes never pairs it with a new page. Run after any build: python3 src/bitcomp/stamp-versions.py
import hashlib, pathlib, re
root = pathlib.Path(__file__).resolve().parents[2]
for page in ["bitcomp-sale.html", "bitcomp-terminal.html", "bitcomp-deploy.html", "bitcomp-door.html", "bitcomp-referrals.html"]:
    p = root / page
    if not p.exists(): continue
    s = p.read_text()
    def stamp(m):
        f = root / "b" / m.group(1)
        return f'/b/{m.group(1)}?v={hashlib.sha256(f.read_bytes()).hexdigest()[:10]}' if f.exists() else m.group(0)
    s2 = re.sub(r'/b/([a-z0-9-]+\.js)(?:\?v=[0-9a-f]+)?', stamp, s)
    if s2 != s: p.write_text(s2); print("stamped", page)
