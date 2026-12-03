from pathlib import Path
from PIL import Image, ImageSequence, ImageDraw
import numpy as np
import cv2
import math

root = Path("projects/mainan-suara")
source = root / "media/2-medium.gif"
target = root / "media/2-stabilized.gif"
frames, durations = [], []
with Image.open(source) as im:
    loop = im.info.get("loop", 0)
    for f in ImageSequence.Iterator(im):
        frames.append(f.convert("RGB"))
        durations.append(f.info.get("duration", 530))
w,h = frames[0].size

def locate(frame):
    # Detect the dense body of the actual sculpture, not its thin trailing cord.
    a = np.asarray(frame)
    factor = min(1.0, 640/max(w,h))
    small = cv2.resize(a, (round(w*factor), round(h*factor)), interpolation=cv2.INTER_AREA)
    sh,sw = small.shape[:2]
    lab = cv2.cvtColor(small, cv2.COLOR_RGB2LAB).astype(np.float32)
    corners = np.concatenate([lab[:max(2,sh//12),:max(2,sw//12)].reshape(-1,3),
                              lab[:max(2,sh//12),-max(2,sw//12):].reshape(-1,3)])
    bg = np.median(corners, axis=0)
    delta = np.linalg.norm(lab-bg,axis=2)
    mask = ((delta>24)&((lab[:,:,0]<bg[0]-20)|(np.linalg.norm(lab[:,:,1:]-bg[1:],axis=2)>14))).astype(np.uint8)*255
    k=max(3,round(min(sh,sw)*.018))|1
    mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((k,k),np.uint8))
    mask=cv2.morphologyEx(mask,cv2.MORPH_OPEN,np.ones((k,k),np.uint8))
    n,labels,stats,centers=cv2.connectedComponentsWithStats(mask)
    if n<2: raise RuntimeError("No sculpture detected")
    idx=1+np.argmax(stats[1:,cv2.CC_STAT_AREA])
    x,y,bw,bh,area=stats[idx]
    if area<sw*sh*.018 or area>sw*sh*.8:
        raise RuntimeError("Unreliable subject detection")
    # Robust center from body bounds, height as scale cue so changing
    # apparent width during real rotation is not artificially flattened.
    ys,xs=np.where(labels==idx)
    x0,x1=np.percentile(xs,[1,99])
    y0,y1=np.percentile(ys,[1,99])
    return np.array([(x0+x1)/2/factor,(y0+y1)/2/factor,(y1-y0)/factor])

measure=np.array([locate(f) for f in frames])
median_h=float(np.median(measure[:,2]))
if np.any(measure[:,2]<median_h*.55) or np.any(measure[:,2]>median_h*1.8):
    raise RuntimeError("Inconsistent detection: review original frames")
# Preserve natural perspective while correcting modest camera distance changes.
scales=np.clip((median_h/measure[:,2])**.85,.80,1.25)
# Use one common framing and a conservative global scale, retaining the cord.
# Keep all original photo boundaries inside the output where possible.
anchor=np.median(measure[:,:2],axis=0)
anchor[0]=w*.5
anchor[1]=np.clip(anchor[1],h*.35,h*.65)
out=[]
for i,(f,m,s) in enumerate(zip(frames,measure,scales)):
    a=np.asarray(f)
    tx=float(anchor[0]-s*m[0])
    ty=float(anchor[1]-s*m[1])
    matrix=np.array([[s,0,tx],[0,s,ty]],np.float32)
    # Extend only the existing photographic backdrop at the image edges.
    result=cv2.warpAffine(a,matrix,(w,h),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE)
    out.append(Image.fromarray(result))
    print(f"frame {i+1}: center {m[:2]}, scale {s:.3f}, shift ({tx:.1f}, {ty:.1f})")

# Same frame order, same delays and loop. No synthesized intermediate frames.
indexed=[f.quantize(colors=256,method=Image.Quantize.MEDIANCUT) for f in out]
indexed[0].save(target,save_all=True,append_images=indexed[1:],duration=durations,loop=loop,disposal=2,optimize=False)
with Image.open(target) as check:
    if check.n_frames!=len(frames):
        raise RuntimeError("Frame count changed; refusing publication")
    new_delays=[f.info.get("duration",0) for f in ImageSequence.Iterator(check)]
    if new_delays!=durations:
        raise RuntimeError("Timing changed")
    if check.info.get("loop",0)!=loop:
        raise RuntimeError("Loop changed")

# Contact sheet: original above, stabilized below, for every frame.
tw=220; th=round(h*tw/w)
sheet=Image.new("RGB",(tw*min(len(frames),6),(2*th+26)*math.ceil(len(frames)/6)),"white")
draw=ImageDraw.Draw(sheet)
for i,(before,after) in enumerate(zip(frames,out)):
    x=(i%6)*tw;y=(i//6)*(2*th+26)
    draw.text((x+4,y+4),f"Frame {i+1}: original / stabilized",fill="black")
    sheet.paste(before.resize((tw,th),Image.Resampling.LANCZOS),(x,y+22))
    sheet.paste(after.resize((tw,th),Image.Resampling.LANCZOS),(x,y+22+th))
sheet.save("/tmp/gif2-comparison.jpg",quality=90)
for page in [root/"index.html",Path("index.html")]:
    html=page.read_text(encoding="utf-8")
    if "2-medium.gif" not in html and "2-stabilized.gif" not in html:
        raise RuntimeError(f"Missing GIF 2 reference in {page}")
    page.write_text(html.replace("2-medium.gif","2-stabilized.gif"),encoding="utf-8")
print(f"Preserved {len(frames)} frames; durations {durations}; loop {loop}; size {w} x {h}")
