from pathlib import Path
import struct

root = Path("projects/mainan-suara")
names = ["1", "2", "3"]

def retime(data):
    # Modify only Graphic Control Extension delay fields, without decoding,
    # resizing or recompressing any image pixels.
    b = bytearray(data)
    if b[:6] not in (b"GIF87a", b"GIF89a"):
        raise ValueError("Not a GIF")
    p = 13
    if b[10] & 128:
        p += 3 * (2 ** ((b[10] & 7) + 1))
    changes = []
    def subblocks(pos):
        while b[pos]:
            pos += 1 + b[pos]
        return pos + 1
    while p < len(b):
        tag = b[p]
        p += 1
        if tag == 0x3B:
            break
        if tag == 0x21:
            label = b[p]
            p += 1
            if label == 0xF9:
                if b[p] != 4 or b[p+5] != 0:
                    raise ValueError("Invalid graphic control extension")
                old = struct.unpack_from("<H", b, p+2)[0]
                new = min(65535, max(2, round(old * 1.5)))
                struct.pack_into("<H", b, p+2, new)
                changes.append((old, new))
                p += 6
            else:
                p = subblocks(p)
        elif tag == 0x2C:
            flags = b[p+8]
            p += 9
            if flags & 128:
                p += 3 * (2 ** ((flags & 7) + 1))
            p += 1
            p = subblocks(p)
        else:
            raise ValueError(f"Unexpected GIF marker {tag:#x}")
    if len(changes) < 2:
        raise ValueError("Expected animated GIF")
    return bytes(b), changes

page = root / "index.html"
html = page.read_text(encoding="utf-8")
outputs = []
for name in names:
    source = root / "media" / (name + ".gif")
    target = root / "media" / (name + "-medium.gif")
    data, delays = retime(source.read_bytes())
    print(name, len(delays), "frame delays:", sorted(set(delays)), "(centiseconds)")
    outputs.append((target, data))
    for attr in ("src", "href"):
        old = f'{attr}="media/{name}.gif"'
        new = f'{attr}="media/{name}-medium.gif"'
        previous = f'{attr}="media/{name}-slow.gif"'
        html = html.replace(previous, new)
        html = html.replace(f'{attr}="media/{name}-slower.gif"', new)
        if old not in html and new not in html:
            raise RuntimeError(f"Missing page reference: {old}")
        html = html.replace(old, new)
for target, data in outputs:
    target.write_bytes(data)
page.write_text(html, encoding="utf-8")

# Activate the homepage rollover only after the new GIF files exist.
home = Path("index.html")
text = home.read_text(encoding="utf-8")
text = text.replace('data-mainan-hover="pending"', 'data-mainan-hover="ready"')
home.write_text(text, encoding="utf-8")
