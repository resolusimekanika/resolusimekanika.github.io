from pathlib import Path
from io import BytesIO
import json, urllib.request
from PIL import Image, ImageOps

root = Path("projects/bowls")
data = json.loads((root / "photo-sequence.json").read_text())
selected = [data[-3], data[-1]]
assert [x["n"] for x in selected] == [25, 35]
frames = []
for item in selected:
    req = urllib.request.Request(item["original"], headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=90) as response:
        im = ImageOps.exif_transpose(Image.open(BytesIO(response.read()))).convert("RGB")
    frames.append(ImageOps.fit(im, (960, 640), method=Image.Resampling.LANCZOS))
out = root / "media" / "thumb-hover.gif"
out.parent.mkdir(parents=True, exist_ok=True)
frames[0].save(out, save_all=True, append_images=frames[1:], duration=[700,700], loop=0, disposal=2, optimize=True)
with Image.open(out) as gif:
    assert gif.n_frames == 2
    for i in range(2):
        gif.seek(i)
        assert gif.info["duration"] == 700
print(f"Created {out}: {out.stat().st_size} bytes")
