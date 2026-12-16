"""Convert Rocketbox TGA textures to jpg/png and recolour clothes/skin for an Indian temple setting.
usage: python -I rb_prep.py <avatars_dir> <out_dir>"""
import sys, os, glob, numpy as np
from PIL import Image
from skimage.color import rgb2hsv

RECIPE = {  # avatar dir: (clothes colour or None, skin multiplier)
    'Male_Adult_04': ((0.95, 0.92, 0.85), (0.86, 0.78, 0.70)),
    'Male_Adult_02': ((0.96, 0.94, 0.88), (0.70, 0.56, 0.44)),
    'Female_Adult_11': ((0.72, 0.10, 0.36), (0.80, 0.68, 0.56)),
    'Female_Adult_07': ((0.88, 0.45, 0.10), (0.72, 0.58, 0.46)),
    'Gardener_Male_01': (None, (0.72, 0.58, 0.46)),
    'Male_Adult_06': (None, (0.74, 0.60, 0.48)),
    'Male_Adult_03': (None, (0.74, 0.60, 0.48)),
    'Male_Adult_09': (None, (0.72, 0.58, 0.46)),
    'Male_Adult_15': (None, (0.70, 0.56, 0.44)),
    'Female_Adult_05': (None, (0.76, 0.62, 0.50)),
    'Female_Adult_08': (None, (0.74, 0.60, 0.48)),
    'Female_Adult_13': (None, (0.76, 0.62, 0.50)),
    'Male_Child_01': (None, (0.74, 0.60, 0.48)),
    'Female_Child_01': (None, (0.76, 0.62, 0.50)),
    'Security_Male_01': (None, (0.72, 0.58, 0.46)),
}
def skin_mask(a):
    h = rgb2hsv(a)
    return (((h[..., 0] < 0.11) | (h[..., 0] > 0.96)) & (h[..., 1] > 0.18) & (h[..., 1] < 0.75) & (h[..., 2] > 0.3) & (a[..., 0] > a[..., 2] + 0.06)).astype(np.float32)

src, dst = sys.argv[1], sys.argv[2]
only = sys.argv[3:]
for d, (cloth, skin) in RECIPE.items():
    if only and d not in only: continue
    od = os.path.join(dst, d); os.makedirs(od, exist_ok=True)
    for f in glob.glob(os.path.join(src, d, '*.tga')):
        n = os.path.basename(f)[:-4]; im = Image.open(f)
        if 'opacity' in n:
            im.convert('RGBA').save(os.path.join(od, n + '.png')); continue
        if 'normal' in n:
            im.convert('RGB').resize((1024, 1024), Image.LANCZOS).save(os.path.join(od, n + '.jpg'), quality=90); continue
        a = np.asarray(im.convert('RGB'), np.float32) / 255
        m = skin_mask(a)
        if d.startswith('Male') and 'body' in n: m[: int(m.shape[0] * 0.74)] = 0  # male body atlas: skin only in hand strip at the bottom
        from scipy import ndimage
        m = ndimage.gaussian_filter(m, 2)
        out = a.copy()
        out = out * (1 - m[..., None]) + out * np.array(skin) * m[..., None]
        if cloth is not None and 'body' in n:
            L = a.mean(2); cm = (1 - m) * (a.max(2) > 0.03)  # clothes = non-skin, non-empty
            Ln = np.clip(0.82 + (L - ndimage.gaussian_filter(L, 12)) * 1.6, 0.45, 1.05)
            col = np.array(cloth)[None, None] * Ln[..., None]
            out = out * (1 - cm[..., None]) + col * cm[..., None]
        Image.fromarray(np.uint8(np.clip(out, 0, 1) * 255)).save(os.path.join(od, n + '.jpg'), quality=92)
    print('ok', d)
