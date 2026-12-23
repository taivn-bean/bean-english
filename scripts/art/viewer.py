"""Local gallery to watch sticker renders: http://localhost:8765  (auto-refreshes)

  ~/.bean-art/bin/python scripts/art/viewer.py      (or: pnpm art:view)

Shows overall progress, the latest renders and a per-deck grid (raw render + final sticker at
app size). Click a card to open the full raw image and its prompt. Read-only.
"""

import html
import json
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "art" / "raw"
OUT = ROOT / "art" / "stickers"
PROMPTS = ROOT / "scripts" / ".generated" / "art-prompts.jsonl"
LOG = Path("/tmp/art-run.log")
PORT = 8765

CSS = """
body{font:14px -apple-system,sans-serif;margin:0;background:#f6f1e9;color:#333}
header{position:sticky;top:0;background:#fffaf2;padding:10px 16px;border-bottom:1px solid #e6dccb;z-index:2}
h1{font-size:18px;margin:0 0 6px} .bar{height:10px;background:#e6dccb;border-radius:5px;overflow:hidden}
.bar i{display:block;height:100%;background:#e9a23b} nav a{margin-right:8px;color:#8a5a1c;text-decoration:none}
nav a.on{font-weight:700;text-decoration:underline} main{padding:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.c{background:#fff;border-radius:12px;padding:8px;text-align:center;box-shadow:0 1px 3px #0001}
.c img.raw{width:100%;border-radius:8px;background:#eee} .c .s{width:64px;height:64px;margin-top:4px}
.c b{display:block;font-size:13px} .c small{color:#999} .wait{opacity:.35}
.cur{outline:3px solid #e9a23b} pre{white-space:pre-wrap;background:#fff;padding:12px;border-radius:8px}
.dark{background:#2a2c3c;border-radius:8px;padding:6px;display:inline-block}
#m{display:none;position:fixed;inset:0;background:#0008;z-index:9;align-items:center;justify-content:center}
#m.on{display:flex} #m .box{background:#f6f1e9;border-radius:16px;max-width:min(900px,94vw);max-height:92vh;overflow:auto;position:relative}
#m .x{position:sticky;top:8px;float:right;margin:8px;border:0;background:#fff;border-radius:50%;width:36px;height:36px;font-size:20px;cursor:pointer;box-shadow:0 1px 4px #0003}
"""


def prompts():
    if not PROMPTS.exists():
        return []
    return [json.loads(l) for l in PROMPTS.read_text().splitlines() if l.strip()]


def status():
    log = LOG.read_text(errors="ignore") if LOG.exists() else ""
    cur = re.findall(r"=== (\S+)", log)
    times = [int(x) for x in re.findall(r"· (\d+)s\n", log)][-10:]
    return (cur[-1] if cur else None), (sum(times) / len(times) if times else None), "ALL DONE" in log


def raw_of(wid):
    d = RAW / wid
    pngs = sorted(d.glob("*.png"), key=lambda p: p.stat().st_mtime) if d.exists() else []
    return pngs[-1] if pngs else None


def page(deck):
    rows = prompts()
    decks = list(dict.fromkeys(r["id"].rsplit("-", 1)[0] for r in rows))
    done = {r["id"] for r in rows if raw_of(r["id"])}
    cur, avg, finished = status()
    pct = 100 * len(done) / max(1, len(rows))
    eta = ""
    if avg and not finished:
        left = (len(rows) - len(done)) * avg / 3600
        eta = f" · ~{avg:.0f}s/ảnh · còn ~{left:.0f} giờ"
    deck = deck or cur or (decks[0] if decks else "")
    nav = " ".join(
        f'<a class="{"on" if d == deck else ""}" href="/?deck={d}">{d[2:]} '
        f'({sum(1 for r in rows if r["id"].startswith(d + "-") and r["id"] in done)}/'
        f'{sum(1 for r in rows if r["id"].startswith(d + "-"))})</a>'
        for d in decks
    )
    latest = sorted((raw_of(i) for i in done), key=lambda p: p.stat().st_mtime, reverse=True)[:8]
    latest_html = "".join(
        f'<a class="c" href="/word/{p.parent.name}"><img class="raw" loading="lazy" src="/raw/{p.parent.name}/{p.name}"><b>{p.parent.name}</b></a>'
        for p in latest
    )
    cards = []
    for r in rows:
        if not r["id"].startswith(deck + "-"):
            continue
        p = raw_of(r["id"])
        st = OUT / f"{r['id']}.webp"
        img = f'<img class="raw" loading="lazy" src="/raw/{r["id"]}/{p.name}">' if p else '<div class="raw" style="aspect-ratio:1;background:#eee"></div>'
        sticker = f'<div class="dark"><img class="s" src="/sticker/{r["id"]}.webp"></div>' if st.exists() else ""
        cls = "c" + ("" if p else " wait")
        tag = " ✍︎" if r.get("kind") == "lettering" else ""
        cards.append(f'<a class="{cls}" href="/word/{r["id"]}">{img}<b>{html.escape(r["en"])}{tag}</b>{sticker}<small>{r["id"][len(deck)+1:]}</small></a>')
    return f"""<!doctype html><meta charset=utf-8>
<title>Bean art {len(done)}/{len(rows)}</title><style>{CSS}</style>
<header><h1>🎨 Bean stickers — {len(done)}/{len(rows)} ({pct:.1f}%){' ✅ xong' if finished else f' · đang chạy: {cur or "—"}'}{eta}</h1>
<div class=bar><i style="width:{pct:.1f}%"></i></div><nav>{nav}</nav></header>
<main><h3>Mới nhất</h3><div class=grid>{latest_html}</div>
<h3>{deck}</h3><div class=grid>{''.join(cards)}</div>
<p><small>Tự làm mới mỗi 30 giây (tạm dừng khi đang mở ảnh). Ô mờ = chưa render. Ô nhỏ nền tối = sticker cuối (64px). Esc / bấm ra ngoài để đóng.</small></p></main>
<div id=m><div class=box><button class=x aria-label="Đóng">×</button><div id=mc></div></div></div>
<script>
const m=document.getElementById('m'),mc=document.getElementById('mc');
const close=()=>{{m.classList.remove('on');mc.innerHTML='';history.replaceState(null,'',location.pathname+location.search)}};
async function open(id){{mc.innerHTML='<main>Đang tải…</main>';m.classList.add('on');
  mc.innerHTML=await (await fetch('/word/'+id+'?partial=1')).text();history.replaceState(null,'','#'+id)}}
document.addEventListener('click',e=>{{const a=e.target.closest('a.c');if(a){{e.preventDefault();open(a.getAttribute('href').slice(6))}}
  if(e.target===m||e.target.closest('.x'))close()}});
document.addEventListener('keydown',e=>{{if(e.key==='Escape')close()}});
if(location.hash.length>1)open(location.hash.slice(1));
setInterval(()=>{{if(!m.classList.contains('on'))location.reload()}},30000);
</script>"""


def word(wid, partial=False):
    r = next((x for x in prompts() if x["id"] == wid), None)
    imgs = sorted((RAW / wid).glob("*.png")) if (RAW / wid).exists() else []
    st = OUT / f"{wid}.webp"
    body = "".join(f'<p>seed {p.stem}<br><img style="max-width:100%;width:768px" src="/raw/{wid}/{p.name}"></p>' for p in imgs)
    if st.exists():
        body += f'<p>Sticker cuối (256px / 128px):<br><span class=dark><img src="/sticker/{wid}.webp"> <img width=128 src="/sticker/{wid}.webp"></span></p>'
    prompt = html.escape(r["prompt"]) if r else ""
    inner = f"""<main><h2>{html.escape(r['en'] if r else wid)} <small>{wid}</small></h2>
{body or '<p>Chưa render.</p>'}<h3>Prompt</h3><pre>{prompt}</pre></main>"""
    if partial:
        return inner
    return f"""<!doctype html><meta charset=utf-8><style>{CSS}</style><p style="padding:0 16px"><a href="/?deck={wid.rsplit('-', 1)[0]}#{wid}">← mở trong thư viện</a></p>{inner}"""


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, ctype, data):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def file(self, base, rel, ctype):
        p = (base / unquote(rel)).resolve()
        if base.resolve() in p.parents and p.is_file():
            return self.send(200, ctype, p.read_bytes())
        self.send(404, "text/plain", b"not found")

    def do_GET(self):
        u = urlparse(self.path)
        if u.path.startswith("/raw/"):
            return self.file(RAW, u.path[5:], "image/png")
        if u.path.startswith("/sticker/"):
            return self.file(OUT, u.path[9:], "image/webp")
        if u.path.startswith("/word/"):
            partial = "partial" in parse_qs(u.query)
            return self.send(200, "text/html; charset=utf-8", word(u.path[6:], partial).encode())
        deck = parse_qs(u.query).get("deck", [None])[0]
        self.send(200, "text/html; charset=utf-8", page(deck).encode())


if __name__ == "__main__":
    print(f"Bean art viewer → http://localhost:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
