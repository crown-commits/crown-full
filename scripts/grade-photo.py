"""Unify stock photos into one grade: softer saturation, lake-green shadows,
warm stone highlights, a gentle matte. usage: grade.py src dst [maxw] [strength]"""
import sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
maxw = int(sys.argv[3]) if len(sys.argv) > 3 else 2400
k = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0

im = Image.open(src).convert("RGB")
if im.width > maxw:
    im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
a = np.asarray(im).astype(np.float32) / 255.0
lum = (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2])[..., None]
a = lum + (a - lum) * (1 - 0.24 * k)                      # soften saturation
shadow = np.array([20, 38, 34], np.float32) / 255        # lake
high = np.array([236, 226, 208], np.float32) / 255       # stone
ws = ((1 - lum) ** 2) * 0.22 * k
wh = (lum ** 2) * 0.10 * k
a = a * (1 - ws - wh) + shadow * ws + high * wh
a = 0.035 + a * (0.955 - 0.035)                          # matte: lift blacks, soften whites
a = np.clip(a, 0, 1)
Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(dst, quality=84, optimize=True, progressive=True)
print(dst, im.size)
