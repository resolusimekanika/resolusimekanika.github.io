from pathlib import Path
import struct

root = Path("projects/mainan-suara")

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
    old_total = new_total = 0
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
                old_total += old
                desired_total = round(old_total / 1.01)
                new = min(65535, max(2, desired_total - new_total))
                new_total += new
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

source = root / "media/2-stabilized.gif"
target = root / "media/2-stabilized-v2.gif"
data, delays = retime(source.read_bytes())
target.write_bytes(data)
print("Frames:",len(delays),"Old/new loop durations (ms):",10*sum(x[0] for x in delays),10*sum(x[1] for x in delays))
for page in [root/"index.html", Path("index.html")]:
    html = page.read_text(encoding="utf-8")
    if "2-stabilized.gif" not in html and "2-stabilized-v2.gif" not in html:
        raise RuntimeError(f"Missing stabilized GIF reference: {page}")
    page.write_text(html.replace("2-stabilized.gif","2-stabilized-v2.gif"),encoding="utf-8")
