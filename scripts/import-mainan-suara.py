"""One-time, explicit import of selected public Are.na photographs."""
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlparse, unquote
from io import BytesIO
import json
import re
import shutil
import time
import requests
from PIL import Image, ImageOps
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

API = "https://api.are.na/v3"
DEST = Path("projects/mainan-suara/media")
MAIN = "mainan-suara"
CHANNELS = {"1": "one-tkxtjy5tr_y", "2": "two-gnpye8ibhhu",
            "3": "three-fnahbmcwplo", "gallery": "dash-nw11rgvspnc"}
session = requests.Session()
session.headers["User-Agent"] = "ResolusiMekanika-MainanSuara-Importer/1.0"
session.mount("https://", HTTPAdapter(max_retries=Retry(
    total=5, backoff_factor=2, status_forcelist=[429, 500, 502, 503, 504],
    allowed_methods=["GET"], respect_retry_after_header=True)))
Image.MAX_IMAGE_PIXELS = 80_000_000

def api(path, **params):
    response = session.get(API + path, params=params, timeout=40)
    if not response.ok:
        print(f"Are.na API error {response.status_code}: {response.text[:800]}", flush=True)
    response.raise_for_status()
    return response.json()

def block(identifier):
    return api(f"/blocks/{identifier}")

def contents(slug):
    result = []
    page = 1
    while page:
        data = api(f"/channels/{slug}/contents", per=100, page=page, sort="position_asc")
        result.extend(data["data"])
        page = data.get("meta", {}).get("next_page")
        if len(result) > 500:
            raise RuntimeError(f"Unexpectedly large channel: {slug}")
    print(f"{slug}: {len(result)} blocks", flush=True)
    return result

def image_url(b):
    img = b.get("image") or {}
    if not isinstance(img, dict):
        return None
    src = img.get("src") or img.get("original") or img.get("original_url")
    if isinstance(src, dict):
        src = src.get("src") or src.get("url")
    return src if isinstance(src, str) and src.startswith("https://") else None

def filenames(b):
    img = b.get("image") or {}
    candidates = [b.get("title"), b.get("filename"), img.get("filename"), image_url(b)]
    names = set()
    for value in candidates:
        if isinstance(value, str):
            name = unquote(urlparse(value).path).split("/")[-1].strip().lower()
            names.add(name)
            names.add(Path(name).stem)
    return names

def find_named(items, name):
    matches = [b for b in items if name.lower() in filenames(b)
               or Path(name.lower()).stem in filenames(b)]
    unique = {b["id"]: b for b in matches}
    if len(unique) != 1:
        raise RuntimeError(f"Expected exactly one match for {name}; found {list(unique)}")
    return next(iter(unique.values()))

def photo(b):
    url = image_url(b)
    if not url:
        url = image_url(block(b["id"]))
    if not url:
        raise RuntimeError(f"No original image for block {b['id']}")
    host = urlparse(url).hostname or ""
    if not (host.endswith(".cloudfront.net") or host.endswith(".are.na") or host.endswith(".amazonaws.com")):
        raise RuntimeError(f"Unexpected image host for block {b['id']}: {host}")
    with session.get(url, timeout=(20, 90), stream=True) as response:
        response.raise_for_status()
        chunks = bytearray()
        for chunk in response.iter_content(1024 * 1024):
            chunks.extend(chunk)
            if len(chunks) > 80_000_000:
                raise RuntimeError(f"Image exceeds 80 MB: {b['id']}")
    raw = bytes(chunks)
    with Image.open(BytesIO(raw)) as im:
        im.verify()
    return raw

def still(b, folder, stem):
    raw = photo(b)
    with Image.open(BytesIO(raw)) as im:
        fmt = im.format
        ext = {"JPEG": ".jpg", "PNG": ".png", "GIF": ".gif", "WEBP": ".webp"}.get(fmt)
        if not ext:
            raise RuntimeError(f"Unsupported web image format: {fmt}")
    path = folder / (stem + ext)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(raw)
    return path

def gif(items, folder, stem, duration):
    if len(items) < 2:
        raise RuntimeError(f"{stem} needs at least two photographs")
    if len(items) > 120:
        raise RuntimeError(f"{stem}: too many frames")
    frames = []
    for b in items:
        with Image.open(BytesIO(photo(b))) as im:
            frame = ImageOps.exif_transpose(im).convert("RGB")
            frame.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
            frames.append(frame)
    size = (max(f.width for f in frames), max(f.height for f in frames))
    padded = []
    for f in frames:
        canvas = Image.new("RGB", size, (226, 213, 193))
        canvas.paste(f, ((size[0]-f.width)//2, (size[1]-f.height)//2))
        padded.append(canvas)
    path = folder / (stem + ".gif")
    for limit in (1600, 1200, 900):
        scaled = []
        for f in padded:
            f = f.copy()
            f.thumbnail((limit, limit), Image.Resampling.LANCZOS)
            scaled.append(f.quantize(colors=256))
        scaled[0].save(path, save_all=True, append_images=scaled[1:],
                       duration=duration, loop=0, disposal=2, optimize=True)
        if path.stat().st_size <= 25_000_000:
            break
    else:
        raise RuntimeError(f"{stem} exceeds 25 MB after resizing")
    with Image.open(path) as im:
        if im.n_frames < 2 or im.info.get("loop") != 0:
            raise RuntimeError(f"{stem} is not a valid looping animation")
    print(f"{stem}: {len(items)} source frames, {path.stat().st_size} bytes", flush=True)
    return path

def image_blocks(slug):
    items = contents(slug)
    selected = [b for b in items if str(b.get("type", b.get("class", ""))).lower() == "image"]
    if not selected:
        raise RuntimeError(f"No image blocks in {slug}")
    print(f"{slug}: selected {len(selected)} image blocks; ignored {len(items)-len(selected)} non-image blocks")
    return selected

def main():
    # The main channel is searched by filename only. No other images are copied.
    main_items = contents(MAIN)
    hero = [find_named(main_items, n) for n in ("dsc03890.jpg", "dsc03891.jpg")]
    top = find_named(main_items, "dsc03835.jpg")
    with TemporaryDirectory() as tmp:
        folder = Path(tmp) / "media"
        folder.mkdir()
        manifest = {"thumbnail": "", "hero": "", "gallery": []}
        def relative(path):
            return path.relative_to(folder).as_posix()
        manifest["thumbnail"] = relative(still(block(45671433), folder, "thumbnail"))
        manifest["hero"] = relative(gif(hero, folder, "hero-360", 650))
        manifest["gallery"].append(relative(still(block(45671440), folder, "close-up")))
        manifest["gallery"].append(relative(still(top, folder, "top-view")))
        for key in ("1", "2", "3"):
            manifest["gallery"].append(relative(gif(image_blocks(CHANNELS[key]), folder, key, 350)))
        for index, b in enumerate(image_blocks(CHANNELS["gallery"]), 1):
            manifest["gallery"].append(relative(still(b, folder, f"gallery/{index:03d}-{b['id']}")))
        (folder / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        total = sum(p.stat().st_size for p in folder.rglob("*") if p.is_file())
        if total > 350_000_000:
            raise RuntimeError("Media import exceeds 350 MB; inspect before publishing")
        # Do not change existing repository media until every requested asset succeeds.
        DEST.parent.mkdir(parents=True, exist_ok=True)
        if DEST.exists():
            shutil.rmtree(DEST)
        shutil.copytree(folder, DEST)
        print(json.dumps(manifest, indent=2))
        print(f"Import complete: {total:,} bytes")

if __name__ == "__main__":
    main()
