"""Gera o conjunto de icones do Orion Auth (escudo + constelacao de Orion).

Arte 100% original (geometria em brand.py): sem marcas de terceiros.
Uso: python scripts/orion/generate_icons.py   (requer Pillow)
Saida: mobile/apps/auth/android/app/src/orion/res/
"""
import os
from PIL import Image, ImageDraw

from brand import BG, mark

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RES = os.path.join(ROOT, "mobile", "apps", "auth", "android", "app", "src", "orion", "res")
NAVY = tuple(int(BG[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
SS = 4  # supersampling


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
