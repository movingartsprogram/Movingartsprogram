"""Makes the light 120x150 thumbnail (<photo>-thumb.webp) for every Past Gigs poster that has none yet.
Run from the repo root after adding a poster:   python3 tools/past-thumbs.py      (needs: pip install pillow)"""
import os, re
from PIL import Image

made = 0
for name in sorted(set(re.findall(r'photo: "([^"<]+)"', open("past-gigs.js", encoding="utf-8").read()))):
    src, out = f"past-gigs/img/{name}.jpg", f"past-gigs/img/{name}-thumb.webp"
    if os.path.exists(src) and (not os.path.exists(out) or os.path.getmtime(src) > os.path.getmtime(out)):
        Image.open(src).convert("RGB").resize((120, 150), Image.LANCZOS).save(out, "WEBP", quality=65, method=6)
        made += 1
print(f"{made} thumbnail(s) made.")
