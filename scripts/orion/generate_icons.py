"""Gera o conjunto de icones do Orion Auth (escudo + constelacao de Orion).

Arte 100% original, desenhada proceduralmente: sem marcas de terceiros.
Uso: python scripts/orion/generate_icons.py   (requer Pillow)
Saida: mobile/apps/auth/android/app/src/orion/res/
"""
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RES = os.path.join(ROOT, "mobile", "apps", "auth", "android", "app", "src", "orion", "res")
NAVY = (11, 16, 32, 255)
DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
SS = 4  # supersampling


def bez(p0, p1, p2, n=24):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])
            for t in [i / n for i in range(n + 1)]]


def shield_points():
    pts = [(0.50, 0.06), (0.86, 0.17), (0.86, 0.50)]
    pts += bez((0.86, 0.50), (0.84, 0.78), (0.50, 0.95))[1:]
    pts += bez((0.50, 0.95), (0.16, 0.78), (0.14, 0.50))[1:]
    pts += [(0.14, 0.17)]
    return pts


STARS = {  # coordenadas unitarias, dentro do escudo
    "betelgeuse": (0.35, 0.28, 0.050),
    "bellatrix": (0.65, 0.30, 0.042),
    "alnitak": (0.41, 0.52, 0.036),
    "alnilam": (0.50, 0.50, 0.040),
    "mintaka": (0.59, 0.48, 0.034),
    "saiph": (0.38, 0.74, 0.038),
    "rigel": (0.63, 0.76, 0.050),
}
LINES = [("betelgeuse", "alnitak"), ("bellatrix", "mintaka"), ("alnitak", "alnilam"),
         ("alnilam", "mintaka"), ("alnitak", "saiph"), ("mintaka", "rigel"),
         ("betelgeuse", "bellatrix")]


def mark(size, mono=False):
    """Desenha a marca num canvas RGBA size x size (transparente)."""
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    pts = [(x * s, y * s) for x, y in shield_points()]
    lw = max(2, int(0.035 * s))
    if mono:
        ImageDraw.Draw(img).line(pts + [pts[0]], fill=(255, 255, 255, 255), width=lw, joint="curve")
        col = (255, 255, 255, 255)
    else:
        grad = Image.new("RGBA", (s, s))
        gd = ImageDraw.Draw(grad)
        for y in range(s):
            t = y / s
            gd.line([(0, y), (s, y)], fill=(int(30 - 14 * t), int(40 - 20 * t), int(92 - 55 * t), 255))
        mask = Image.new("L", (s, s), 0)
        ImageDraw.Draw(mask).polygon(pts, fill=255)
        img.paste(grad, (0, 0), mask)
        ring = Image.new("L", (s, s), 0)
        ImageDraw.Draw(ring).line(pts + [pts[0]], fill=255, width=lw, joint="curve")
        gl = Image.new("RGBA", (s, s))
        gd = ImageDraw.Draw(gl)
        for x in range(s):
            t = x / s
            gd.line([(x, 0), (x, s)], fill=(int(90 + 34 * t), int(200 - 108 * t), 255, 255))
        img.paste(gl, (0, 0), ring)
        col = (236, 244, 255, 255)
    d = ImageDraw.Draw(img)
    for a, b in LINES:
        pa, pb = STARS[a], STARS[b]
        d.line([(pa[0] * s, pa[1] * s), (pb[0] * s, pb[1] * s)],
               fill=col[:3] + ((255,) if mono else (150,)), width=max(1, int(0.012 * s)))
    if not mono:
        glow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        for x, y, r in STARS.values():
            gd.ellipse([(x - r * 1.9) * s, (y - r * 1.9) * s, (x + r * 1.9) * s, (y + r * 1.9) * s],
                       fill=(90, 200, 250, 110))
        glow = glow.filter(ImageFilter.GaussianBlur(s * 0.02))
        img = Image.alpha_composite(img, glow)
        d = ImageDraw.Draw(img)
    for x, y, r in STARS.values():
        d.ellipse([(x - r) * s, (y - r) * s, (x + r) * s, (y + r) * s], fill=col)
    return img.resize((size, size), Image.LANCZOS)


def place(art, canvas, scale):
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    a = art.resize((int(canvas * scale),) * 2, Image.LANCZOS)
    o = (canvas - a.size[0]) // 2
    out.paste(a, (o, o), a)
    return out


def legacy(size):
    bg = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    m = Image.new("L", (size * SS, size * SS), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * SS - 1, size * SS - 1], radius=int(size * SS * 0.22), fill=255)
    m = m.resize((size, size), Image.LANCZOS)
    bg.paste(Image.new("RGBA", (size, size), NAVY), (0, 0), m)
    return Image.alpha_composite(bg, place(mark(size * 2), size, 0.86))


def save(img, *parts):
    p = os.path.join(RES, *parts)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    img.save(p, optimize=True)


def main():
    for dn, f in DENS.items():
        a108 = int(108 * f)
        fg = place(mark(a108 * 2), a108, 0.64)
        mono = place(mark(a108 * 2, mono=True), a108, 0.64)
        for n in ("ic_launcher_foreground", "ic_launcher_foreground_og"):
            save(fg, f"drawable-{dn}", n + ".png")
        for n in ("ic_launcher_monochrome", "ic_launcher_monochrome_og"):
            save(mono, f"drawable-{dn}", n + ".png")
        save(Image.new("RGBA", (a108, a108), NAVY), f"drawable-{dn}", "ic_launcher_background.png")
        a288 = int(288 * f)
        sp = place(mark(a288), a288, 0.5)
        save(sp, f"drawable-{dn}", "splash.png")
        save(sp, f"drawable-{dn}", "android12splash.png")
        save(sp, f"drawable-night-{dn}", "android12splash.png")
        q = int(24 * f)
        save(mark(q * 2, mono=True).resize((q, q), Image.LANCZOS), f"drawable-{dn}", "ic_qs_monochrome.png")
        ic = legacy(int(48 * f))
        for n in ("launcher_icon", "icon_default", "icon_light", "icon_dark", "icon_og"):
            save(ic, f"mipmap-{dn}", n + ".png")
    save(mark(192, mono=True).resize((96, 96), Image.LANCZOS), "drawable", "notification_icon.png")
    one = Image.new("RGB", (1, 1), NAVY[:3])
    for d in ("drawable", "drawable-v21", "drawable-night", "drawable-night-v21"):
        save(one, d, "background.png")
    out = os.path.join(ROOT, "docs", "assets")
    os.makedirs(out, exist_ok=True)
    legacy(512).save(os.path.join(out, "orion-auth-icon-512.png"), optimize=True)


if __name__ == "__main__":
    main()
