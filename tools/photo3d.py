"""Turn photos into stylised 3D assets: depth map (Depth Anything V2 small, ONNX), normal map, and a CG/clay-look texture.
usage: python -I photo3d.py <in_dir> <out_dir> [name.jpg ...]
writes <out_dir>/<stem>_tex.jpg, <stem>_depth.png, <stem>_nrm.png"""
import sys, os, numpy as np
from PIL import Image, ImageFilter, ImageEnhance
from scipy import ndimage
import onnxruntime as ort

MODEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models', 'depth_anything_v2_small.onnx')
sess = ort.InferenceSession(MODEL, providers=['CPUExecutionProvider'])

def depth(img):
    w, h = img.size; s = 770 / max(w, h)
    W, H = max(14, round(w * s / 14) * 14), max(14, round(h * s / 14) * 14)
    x = np.asarray(img.resize((W, H), Image.BICUBIC), np.float32) / 255
    x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    d = sess.run(None, {'pixel_values': x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]
    lo, hi = np.percentile(d, 1), np.percentile(d, 99.5)
    return np.clip((d - lo) / (hi - lo), 0, 1)  # 1 = near

def box(a, r): return ndimage.uniform_filter(a, size=2 * r + 1, mode='reflect')
def guided(I, p, r, eps):
    mI, mp = box(I, r), box(p, r); cov = box(I * p, r) - mI * mp; var = box(I * I, r) - mI * mI
    a = cov / (var + eps); b = mp - a * mI
    return box(a, r) * I + box(b, r)

def stylise(img):
    a = np.asarray(img, np.float32) / 255
    g = a.mean(2)
    for r, eps in ((12, 0.006), (5, 0.003), (2, 0.0015)):          # edge-preserving "clay" smoothing
        a = np.stack([guided(g, a[..., c], r, eps) for c in range(3)], 2); g = a.mean(2)
    q = np.round(a * 14) / 14                          # soft toon banding
    a = a
    lum = ndimage.gaussian_filter(a.mean(2), 1.2)
    e = np.hypot(ndimage.sobel(lum, 0), ndimage.sobel(lum, 1))
    e = np.clip((e - 0.22) / 0.6, 0, 1)                # thin dark outlines on strong edges
    a = a * (1 - 0.38 * e[..., None])
    out = Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255))
    out = ImageEnhance.Color(out).enhance(1.18); out = ImageEnhance.Contrast(out).enhance(1.05)
    return out

def normals(d, strength=6.0):
    gy, gx = np.gradient(ndimage.gaussian_filter(d, 1.0))
    n = np.stack([-gx * strength * d.shape[1] / 100, gy * strength * d.shape[0] / 100, np.ones_like(d)], 2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(np.uint8((n * 0.5 + 0.5) * 255))

src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True)
names = sys.argv[3:] or sorted(f for f in os.listdir(src) if f.lower().endswith('.jpg'))
for n in names:
    img = Image.open(os.path.join(src, n)).convert('RGB')
    s = 2048 / max(img.size)
    if s < 1: img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    d = depth(img)
    d = ndimage.median_filter(d, 5)
    dimg = Image.fromarray(np.uint8(d * 255)).resize((img.width // 4, img.height // 4), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.5))
    stem = os.path.splitext(n)[0]
    dimg.save(os.path.join(dst, stem + '_depth.png'))
    normals(np.asarray(dimg, np.float32) / 255).save(os.path.join(dst, stem + '_nrm.png'))
    stylise(img).save(os.path.join(dst, stem + '_tex.jpg'), quality=92)
    print('ok', stem, img.size, flush=True)
