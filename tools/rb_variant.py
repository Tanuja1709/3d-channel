"""Make a recoloured copy of a Rocketbox avatar under a new name (e.g. forest officers in khaki).
usage: python -I rb_variant.py <avatars_dir> <web_dir> <Src> <NewName> <r,g,b clothes> [<r,g,b skin>]
The new folder gets <NewName>.fbx (copy of the source fbx) and recoloured textures with the source's file prefix."""
import sys, os, glob, shutil, numpy as np
from PIL import Image
from skimage.color import rgb2hsv
from scipy import ndimage
src, web, s, new = sys.argv[1:5]
cloth = tuple(float(v) for v in sys.argv[5].split(','))
skin = tuple(float(v) for v in sys.argv[6].split(',')) if len(sys.argv) > 6 else (0.72, 0.58, 0.46)
def skin_mask(a):
    h = rgb2hsv(a)
    return (((h[..., 0] < 0.11) | (h[..., 0] > 0.96)) & (h[..., 1] > 0.18) & (h[..., 1] < 0.75) & (h[..., 2] > 0.3) & (a[..., 0] > a[..., 2] + 0.06)).astype(np.float32)
od = os.path.join(web, new); os.makedirs(od, exist_ok=True)
shutil.copy(os.path.join(web, s, s + '.fbx'), os.path.join(od, new + '.fbx'))
for f in glob.glob(os.path.join(src, s, '*.tga')):
    n = os.path.basename(f)[:-4]; im = Image.open(f)
    if 'opacity' in n: im.convert('RGBA').save(os.path.join(od, n + '.png')); continue
    if 'normal' in n: im.convert('RGB').resize((1024, 1024), Image.LANCZOS).save(os.path.join(od, n + '.jpg'), quality=90); continue
    a = np.asarray(im.convert('RGB'), np.float32) / 255
    m = skin_mask(a)
    if s.startswith('Male') and 'body' in n: m[: int(m.shape[0] * 0.74)] = 0
    m = ndimage.gaussian_filter(m, 2)
    out = a * (1 - m[..., None]) + a * np.array(skin) * m[..., None]
    if 'body' in n:
        L = a.mean(2); cm = (1 - m) * (a.max(2) > 0.03)
        Ln = np.clip(0.82 + (L - ndimage.gaussian_filter(L, 12)) * 1.6, 0.45, 1.05)
        out = out * (1 - cm[..., None]) + np.array(cloth)[None, None] * Ln[..., None] * cm[..., None]
    Image.fromarray(np.uint8(np.clip(out, 0, 1) * 255)).save(os.path.join(od, n + '.jpg'), quality=92)
print('ok', new)
