from pathlib import Path
from PIL import Image, ImageOps, ImageFilter, ImageSequence
import math

root = Path("projects/mainan-suara")
source = root / "media/hero-360.gif"
target = root / "media/hero-cropped.gif"
frames, durations, boxes = [], [], []
with Image.open(source) as im:
    loop = im.info.get("loop", 0)
    for frame in ImageSequence.Iterator(im):
        rgb = frame.convert("RGB")
        frames.append(rgb)
        durations.append(frame.info.get("duration", 650))
        gray = ImageOps.grayscale(rgb).filter(ImageFilter.MedianFilter(5))
        # Find substantial dark subject pixels, excluding isolated dust.
        mask = gray.point(lambda x: 255 if x < 155 else 0)
        w, h = mask.size
        cols = [sum(mask.crop((x,0,x+1,h)).getdata()) / 255 for x in range(w)]
        rows = [sum(mask.crop((0,y,w,y+1)).getdata()) / 255 for y in range(h)]
        xs = [x for x,n in enumerate(cols) if n >= max(3,h*.015)]
        ys = [y for y,n in enumerate(rows) if n >= max(3,w*.015)]
        if not xs or not ys:
            raise RuntimeError("Could not identify subject safely")
        boxes.append((min(xs),min(ys),max(xs)+1,max(ys)+1))
w,h = frames[0].size
x0,y0,x1,y1 = min(b[0] for b in boxes),min(b[1] for b in boxes),max(b[2] for b in boxes),max(b[3] for b in boxes)
# Reference occupies roughly 82% of image width and 77% of height.
ratio = 1087 / 757
cw = max((x1-x0)/.82, (y1-y0)/.77*ratio)
ch = cw/ratio
# Never cut into the detected subject; if the source is too narrow, retain more margin.
cw = min(w, math.ceil(cw))
ch = min(h, math.ceil(ch))
left = max(0,min(w-cw,round((x0+x1-cw)/2)))
top = max(0,min(h-ch,round((y0+y1-ch)/2)))
box = (left,top,left+cw,top+ch)
if not (box[0]<=x0 and box[1]<=y0 and box[2]>=x1 and box[3]>=y1):
    raise RuntimeError("Crop would clip subject")
print("Original:", (w,h), "Subject:", (x0,y0,x1,y1), "Crop:", box)
cropped = [f.crop(box).quantize(colors=256) for f in frames]
cropped[0].save(target,save_all=True,append_images=cropped[1:],duration=durations,loop=loop,disposal=2,optimize=True)
with Image.open(target) as check:
    if check.n_frames != len(frames):
        raise RuntimeError("Frame count changed")
page = root / "index.html"
html = page.read_text(encoding="utf-8")
html = html.replace('href="media/hero-360.gif"', 'href="media/hero-cropped.gif"').replace('src="media/hero-360.gif"', 'src="media/hero-cropped.gif"')
if 'src="media/hero-cropped.gif"' not in html:
    raise RuntimeError("Hero reference not found")
page.write_text(html,encoding="utf-8")
