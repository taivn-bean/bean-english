"""Generate vocab sticker images locally (Z-Image-Turbo via mflux) and post-process them.

Usage (run with the art venv, see scripts/art/README.md):
  gen_art.py gen  PROMPTS.jsonl [--only v-animals] [--seeds 2] [--limit N]
  gen_art.py post [--only v-animals]

gen  : art/raw/<id>/<seed>.png (+ <seed>.json with prompt hash). Skips images whose prompt hash
       is unchanged, so an interrupted run just continues. Model is loaded once.
post : picks art/raw/<id>/<chosen seed>.png (art/picks.json, default = lowest seed), removes the
       background (BiRefNet), adds a uniform white die-cut border, centers on a square canvas
       and writes art/stickers/<id>.webp (256 px, alpha).
"""

import argparse
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "art" / "raw"
OUT = ROOT / "art" / "stickers"
PICKS = ROOT / "art" / "picks.json"
MODEL = "filipstrand/Z-Image-Turbo-mflux-4bit"
SIZE = 768
STEPS = 8
BASE_SEED = 7
OUT_PX = 256
BORDER = 0.018  # extra white rim on top of the border the model already draws
FILL = 0.86  # subject + border share of the canvas


def sha(s: str) -> str:
    return hashlib.sha256(s.encode()).hexdigest()[:16]


def match(word_id, only):
    """--only accepts a deck id (v-time) or a word id (v-time-001)."""
    if not only or word_id == only:
        return True
    if not word_id.startswith(only + "-"):
        return False
    # exact deck: "v-actions" must not also match "v-actions-2-001"; non-vocab prefixes (badges "b") match all
    return word_id[len(only) + 1:].isdigit() or not only.startswith("v-")


def load_prompts(path, only):
    rows = [json.loads(l) for l in Path(path).read_text().splitlines() if l.strip()]
    return [r for r in rows if match(r["id"], only)]


def cmd_gen(a):
    rows = load_prompts(a.prompts, a.only)
    seeds = [BASE_SEED + i for i in range(a.seeds)]
    todo = []
    for r in rows:
        h = sha(r["prompt"] + f"|{STEPS}|{SIZE}|{MODEL}")
        for s in seeds:
            meta = RAW / r["id"] / f"{s}.json"
            if meta.exists() and json.loads(meta.read_text()).get("hash") == h and meta.with_suffix(".png").exists():
                continue
            todo.append((r, s, h))
    if a.limit:
        todo = todo[: a.limit]
    print(f"{len(rows)} words · {len(todo)} images to render", flush=True)
    if not todo:
        return

    from mflux.models.z_image.cli.z_image_turbo_generate import ZImageTurboCommand, build_parser

    # mflux's parser only reads sys.argv
    sys.argv = ["mflux", "--model", MODEL, "--base-model", "z-image-turbo", "--prompt", "x",
                "--width", str(SIZE), "--height", str(SIZE), "--steps", str(STEPS)]
    args = build_parser().parse_args()
    t0 = time.time()
    model = ZImageTurboCommand.load(args)
    print(f"model loaded in {time.time() - t0:.0f}s", flush=True)
    for n, (r, s, h) in enumerate(todo, 1):
        t = time.time()
        img = ZImageTurboCommand.generate(model, args, s, r["prompt"])
        d = RAW / r["id"]
        d.mkdir(parents=True, exist_ok=True)
        img.image.save(d / f"{s}.png")
        (d / f"{s}.json").write_text(json.dumps({"id": r["id"], "en": r["en"], "seed": s, "hash": h,
                                                 "kind": r.get("kind", "scene"), "prompt": r["prompt"]}, indent=1))
        print(f"[{n}/{len(todo)}] {r['id']} {r['en']} seed {s} · {time.time() - t:.0f}s", flush=True)


def cmd_post(a):
    import cv2
    import numpy as np
    from PIL import Image
    from rembg import new_session, remove

    picks = json.loads(PICKS.read_text()) if PICKS.exists() else {}
    OUT.mkdir(parents=True, exist_ok=True)
    session = new_session("birefnet-general")
    dirs = sorted(p for p in RAW.iterdir() if p.is_dir() and match(p.name, a.only))
    done = 0
    for d in dirs:
        seeds = sorted(int(p.stem) for p in d.glob("*.png"))
        if not seeds:
            continue
        seed = picks.get(d.name, seeds[0])
        src = d / f"{seed}.png"
        dst = OUT / f"{d.name}.webp"
        if dst.exists() and dst.stat().st_mtime > max(src.stat().st_mtime, PICKS.stat().st_mtime if PICKS.exists() else 0):
            continue
        cut = remove(Image.open(src).convert("RGB"), session=session, post_process_mask=True)
        rgba = np.array(cut)
        alpha = rgba[:, :, 3]
        alpha = np.where(alpha > 24, alpha, 0).astype(np.uint8)
        # keep only blobs big enough (drop specks)
        n, lab, stats, _ = cv2.connectedComponentsWithStats((alpha > 0).astype(np.uint8))
        keep = np.zeros_like(alpha)
        for i in range(1, n):
            if stats[i, cv2.CC_STAT_AREA] > 0.002 * alpha.size:
                keep[lab == i] = 1
        alpha = alpha * keep
        ys, xs = np.nonzero(alpha)
        if not len(xs):
            print(f"✗ {d.name}: empty mask")
            continue
        crop = rgba[ys.min(): ys.max() + 1, xs.min(): xs.max() + 1].copy()
        crop[:, :, 3] = alpha[ys.min(): ys.max() + 1, xs.min(): xs.max() + 1]
        # place on a square canvas so the border fits, then grow a white border
        side = max(crop.shape[:2])
        canvas = int(side / FILL)
        b = int(canvas * BORDER)
        img = np.zeros((canvas, canvas, 4), np.uint8)
        y0, x0 = (canvas - crop.shape[0]) // 2, (canvas - crop.shape[1]) // 2
        img[y0: y0 + crop.shape[0], x0: x0 + crop.shape[1]] = crop
        solid = (img[:, :, 3] > 127).astype(np.uint8)
        # drop thin strands (stray hair, faint shadow) so the rim stays smooth
        o = max(3, int(canvas * 0.02)) | 1
        solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (o, o)))
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * b + 1, 2 * b + 1))
        outline = cv2.dilate(solid, k)
        outline = cv2.GaussianBlur(outline.astype(np.float32) * 255, (5, 5), 0)
        white = np.zeros_like(img)
        white[:, :, :3] = 255
        white[:, :, 3] = outline.astype(np.uint8)
        img[:, :, 3] = np.minimum(img[:, :, 3], outline.astype(np.uint8))  # clip strands outside the rim
        a_fg = img[:, :, 3:4].astype(np.float32) / 255
        comp = white.astype(np.float32)
        comp[:, :, :3] = img[:, :, :3] * a_fg + comp[:, :, :3] * (1 - a_fg)
        comp[:, :, 3] = np.maximum(white[:, :, 3], img[:, :, 3])
        out = Image.fromarray(comp.astype(np.uint8), "RGBA").resize((OUT_PX, OUT_PX), Image.LANCZOS)
        out.save(dst, "WEBP", quality=82, method=6)
        done += 1
        print(f"✓ {d.name} (seed {seed}) {dst.stat().st_size // 1024} KB", flush=True)
    print(f"{done} stickers written to {OUT.relative_to(ROOT)}")


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("gen")
    g.add_argument("prompts")
    g.add_argument("--only")
    g.add_argument("--seeds", type=int, default=1)
    g.add_argument("--limit", type=int)
    q = sub.add_parser("post")
    q.add_argument("--only")
    a = p.parse_args()
    {"gen": cmd_gen, "post": cmd_post}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
