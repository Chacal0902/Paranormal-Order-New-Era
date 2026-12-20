"""Gera as texturas próprias das fichas (papel envelhecido, papel escuro, papel do aliado).
Tudo procedural: pode ir para o repositório público. Uso: python3 tools/gen-paper.py art/"""
import sys, numpy as np
from PIL import Image, ImageFilter

rng = np.random.default_rng(1996)
OUT = sys.argv[1] if len(sys.argv) > 1 else "art"
W, H = 1024, 1024

def tile_noise(scale, w=W, h=H):
    """Ruído suave e repetível (tileable): grade aleatória pequena ampliada com wrap."""
    gw, gh = max(2, w // scale), max(2, h // scale)
    g = rng.random((gh, gw)).astype(np.float32)
    g = np.concatenate([g, g[:, :1]], 1); g = np.concatenate([g, g[:1, :]], 0)
    im = Image.fromarray((g * 255).astype(np.uint8)).resize((w + scale, h + scale), Image.BICUBIC)
    return np.asarray(im, np.float32)[:h, :w] / 255.0

def fbm(octaves):
    acc = np.zeros((H, W), np.float32); amp = 1.0; tot = 0
    for s in octaves:
        acc += tile_noise(s) * amp; tot += amp; amp *= 0.55
    return acc / tot

def fibers(n=900):
    im = Image.new("L", (W, H), 0)
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = rng.random() * W, rng.random() * H
        a = rng.random() * np.pi; l = 6 + rng.random() * 22
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                d.line([(x + ox, y + oy), (x + ox + np.cos(a) * l, y + oy + np.sin(a) * l)], fill=int(40 + rng.random() * 60), width=1)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255.0

def stains(count, rmin, rmax):
    """Manchas de café/umidade: anéis com borda mais escura (com wrap)."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    acc = np.zeros((H, W), np.float32)
    for _ in range(count):
        cx, cy = rng.random() * W, rng.random() * H
        r = rmin + rng.random() * (rmax - rmin)
        dx = np.minimum(np.abs(xx - cx), W - np.abs(xx - cx)); dy = np.minimum(np.abs(yy - cy), H - np.abs(yy - cy))
        wob = 1 + 0.45 * (tile_noise(48) - 0.5) + 0.2 * (tile_noise(16) - 0.5)
        d = np.sqrt(dx * dx + dy * dy) / (r * wob)
        body = np.clip(1 - d, 0, 1) ** 0.5 * 0.22 * (0.5 + tile_noise(32))
        ring = np.exp(-((d - 1) ** 2) / 0.006) * 0.28 * np.clip(tile_noise(24) * 1.6 - 0.3, 0, 1)
        acc += (body + ring) * (0.4 + rng.random() * 0.6)
    return np.clip(acc, 0, 1)

def paper(base, dark, name, stain_n=5, grain=0.10, fiber=0.10, mottle=0.22, tint_stain=(0.55, 0.36, 0.16)):
    m = fbm([256, 128, 64, 32, 8])
    g = rng.random((H, W)).astype(np.float32) * 0.6 + tile_noise(3) * 0.4
    f = fibers()
    s = stains(stain_n, 40, 150)
    base = np.array(base, np.float32) / 255; dark = np.array(dark, np.float32) / 255
    t = np.clip(m * mottle * 2.2 + (g - 0.5) * grain, 0, 1)[..., None]
    img = base * (1 - t) + dark * t
    img = img * (1 - f[..., None] * fiber)
    st = np.array(tint_stain, np.float32)
    img = img * (1 - s[..., None] * 0.55) + st * s[..., None] * 0.25
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f"{OUT}/{name}.webp", quality=82, method=4)
    print("ok", name)

paper((238, 226, 198), (196, 166, 116), "paper-agent", stain_n=5, grain=0.16, fiber=0.22, mottle=0.30)
paper((228, 230, 216), (178, 186, 166), "paper-ally", stain_n=3, grain=0.14, fiber=0.2, mottle=0.28, tint_stain=(0.42, 0.40, 0.30))
paper((58, 40, 32), (22, 14, 12), "paper-creature", stain_n=7, grain=0.30, fiber=0.30, mottle=0.45, tint_stain=(0.45, 0.05, 0.04))
