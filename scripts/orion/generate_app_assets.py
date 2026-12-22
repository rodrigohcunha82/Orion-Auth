"""Substitui toda a arte do projeto original nos ativos do app pela identidade Orion.

Arte 100% própria, desenhada por código a partir de brand.py. Mantém nomes e
tamanhos, para o código Dart não mudar.
Uso: python scripts/orion/generate_app_assets.py   (requer Pillow)
"""
import os
import random

from PIL import Image, ImageDraw

from brand import BG, BLUE, LINE, MUTED, PANEL, ROOT, SHIELD_D, STARS, TEAL, TEXT, mark

APP = os.path.join(ROOT, "mobile", "apps", "auth")
ASSETS = os.path.join(APP, "assets")
S = 4  # supersampling


def path(*p):
    full = os.path.join(ASSETS, *p)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    return full


class Canvas:
    """Desenho em coordenadas lógicas w x h, exportado em 1x, 2x e 3x."""

    def __init__(self, w, h, bg=None):
        self.w, self.h = w, h
        self.k = 3 * S
        self.img = Image.new("RGBA", (w * self.k, h * self.k), bg or (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)

    def box(self, x, y, w, h, r=10, fill=PANEL, outline=LINE, width=1.5):
        k = self.k
        self.d.rounded_rectangle([x * k, y * k, (x + w) * k, (y + h) * k], r * k, fill=fill,
                                 outline=outline, width=round(width * k) if outline else 0)

    def dot(self, x, y, r, fill):
        k = self.k
        self.d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=fill)

    def line(self, pts, fill=LINE, width=1.5):
        k = self.k
        self.d.line([(x * k, y * k) for x, y in pts], fill=fill, width=round(width * k), joint="curve")

    def mark(self, x, y, size):
        self.img.alpha_composite(mark(int(size * self.k), supersample=1), (int(x * self.k), int(y * self.k)))

    def sky(self, seed, n=14):
        rnd = random.Random(seed)
        pts = [(rnd.uniform(6, self.w - 6), rnd.uniform(6, self.h - 6)) for _ in range(n)]
        for i, (x, y) in enumerate(pts):
            self.dot(x, y, rnd.uniform(1, 2.4), (BLUE, TEAL, MUTED)[i % 3])

    def save(self, name, scales=((1, ""), (2, "2.0x"), (3, "3.0x"))):
        for scale, folder in scales:
            self.img.resize((self.w * scale, self.h * scale), Image.LANCZOS).save(
                path(folder, name), optimize=True)


def icon(size, bg=BG, scale=0.74, mono=False, radius=0.0):
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if bg:
        ImageDraw.Draw(out).rounded_rectangle([0, 0, size - 1, size - 1], int(size * radius), fill=bg)
    m = mark(int(size * scale), mono=mono)
    out.alpha_composite(m, ((size - m.width) // 2,) * 2)
    return out


def illustrations():
    # Onboarding 1: cofre protegido pelo escudo
    c = Canvas(194, 188)
    c.sky(1)
    c.box(20, 40, 130, 116, 18)
    c.box(34, 54, 102, 88, 12, fill=BG)
    for x, y in ((85, 98),):
        c.dot(x, y, 24, PANEL)
        c.dot(x, y, 8, BLUE)
        c.line([(x - 24, y), (x + 24, y)], BLUE, 3)
        c.line([(x, y - 24), (x, y + 24)], BLUE, 3)
    c.mark(108, 92, 80)
    c.save("onboarding-1.png")
    # Onboarding 2: lista de códigos com busca
    c = Canvas(175, 184)
    c.sky(2)
    c.box(16, 16, 143, 26, 13)
    c.dot(32, 29, 6, BG)
    c.line([(36, 33), (42, 39)], MUTED, 2)
    for i, color in enumerate((BLUE, TEAL, BLUE)):
        y = 52 + i * 40
        c.box(16, y, 143, 34, 9)
        c.box(24, y + 7, 20, 20, 6, fill=color, outline=None)
        for d in range(6):
            c.dot(62 + d * 10 + (6 if d > 2 else 0), y + 17, 3, TEXT)
        c.dot(142, y + 17, 8, color)
        c.dot(142, y + 17, 4.5, PANEL)
    c.save("onboarding-2.png")
    # Onboarding 3: constelação aberta, sincronizada entre aparelhos
    c = Canvas(173, 195)
    c.sky(3, 20)
    c.box(14, 46, 92, 70, 10)
    c.box(36, 120, 48, 6, 3, fill=LINE, outline=None)
    c.box(106, 70, 52, 100, 12)
    c.line([(60, 81), (132, 118)], TEAL, 2)
    c.mark(36, 58, 48)
    c.mark(114, 100, 36)
    c.save("onboarding-3.png")
    # Tela de bloqueio
    c = Canvas(129, 95)
    c.sky(4, 10)
    c.mark(20, 3, 89)
    c.save("lock_screen_icon.png")
    # Banners e selos (ocultos na versão Orion, mas presentes no pacote)
    for name, (w, h) in {"rate_us.png": (60, 61), "star_us.png": (60, 62), "discount.png": (60, 62),
                         "ente_5gb.png": (61, 62)}.items():
        c = Canvas(w, h)
        c.dot(w / 2, h / 2, 28, PANEL)
        c.mark(10, 10, w - 20)
        c.save(name)
    for theme, bg in (("dark", PANEL), ("light", "#E8EEF8")):
        c = Canvas(197, 86, bg)
        c.sky(5, 30)
        c.save(f"calender_banner_{theme}.png")
    c = Canvas(351, 351)
    c.sky(6, 30)
    c.mark(90, 90, 171)
    c.save("broken_heart.png", ((1, ""), (2, "2.0x"), (3, "3.0x")))
    c = Canvas(336, 320)
    c.sky(7, 60)
    c.save("loading_photos_background_dark.png")
    c = Canvas(200, 200)
    c.mark(16, 16, 168)
    c.line([(68, 100), (90, 122), (136, 74)], TEAL, 11)
    c.save("sheild-front-gradient.png")
    c = Canvas(200, 200)
    c.box(24, 52, 152, 108, 18)
    c.box(120, 88, 56, 36, 10, fill=BG)
    c.dot(138, 106, 7, TEAL)
    c.save("wallet-front-gradient.png", ((2, "2.0x"), (3, "3.0x")))
    c = Canvas(103, 79)
    c.box(10, 18, 68, 50, 8)
    c.box(10, 10, 30, 14, 5)
    c.dot(76, 58, 16, BLUE)
    c.line([(68, 58), (84, 58)], BG, 4)
    c.line([(76, 50), (76, 66)], BG, 4)
    c.save("upload_file.png")
    c = Canvas(101, 89)
    c.line([(50, 8), (94, 80), (7, 80), (50, 8), (60, 24)], MUTED, 7)
    c.line([(50, 34), (50, 56)], MUTED, 8)
    c.dot(50, 68, 5, MUTED)
    c.save("warning-grey.png")


def icons():
    icon(1024, bg=None, scale=0.9).save(path("qr_logo.png"))
    icon(1024, radius=0.0).save(path("icons", "auth-icon.png"))
    icon(512, bg=None, scale=0.96, mono=True).save(path("icons", "auth-icon-monochrome.png"))
    icon(580, bg=None, scale=0.72, mono=True).save(path("icons", "auth-icon-monochrome-padded.png"))
    for name in ("auth-icon.ico", "auth-icon-monochrome.ico"):
        icon(256, mono="mono" in name, bg=None if "mono" in name else BG).save(
            path("icons", name), sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
    for name, bg in (("default", BG), ("dark", BG), ("light", "#F4F7FB"), ("og", PANEL)):
        icon(1024, bg=bg).save(path("launcher_icon", f"icon-{name}.png"))
    gen = {"icon-dark": icon(1024), "icon-light": icon(1024, "#F4F7FB"), "icon-purple": icon(1024),
           "icon-macos": icon(1024, radius=0.22), "icon-windows-linux": icon(512, radius=0.22),
           "icon-ios-foreground": icon(1024, bg=None), "icon-light-adaptive-fg": icon(1024, None, 0.55),
           "icon-monochrome": icon(1024, None, 0.55, True), "icon-tinted": icon(1024, BG, 0.74, True),
           "ios-menu-icon": icon(36, None, 0.96, True),
           "splash-icon-ios-padded": icon(1152, None, 0.4)}
    for name, img in gen.items():
        img.save(path("generation-icons", f"{name}.png"), optimize=True)


def svg(name, w, h, body):
    with open(path("svg", name), "w", encoding="utf-8", newline="\n") as f:
        f.write(f'<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" fill="none" '
                f'xmlns="http://www.w3.org/2000/svg">\n{body}\n</svg>\n')


def svgs():
    # Logotipo "Orion" em traços (o flutter_svg não garante fontes em <text>)
    svg("app-logo.svg", 53, 18,
        '<g stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'
        '<ellipse cx="7" cy="10" rx="5.4" ry="6.6"/>'
        '<path d="M17 16.6V7M17 10.4C17.8 8 19.6 7 22 7.4"/>'
        '<path d="M26.4 7.4V16.6M26.4 2.4v.1"/>'
        '<ellipse cx="35" cy="12" rx="4" ry="4.8"/>'
        '<path d="M43.6 16.6V7.4M43.6 10c1-1.8 2.4-2.8 4.2-2.6 2.2.2 3.2 1.8 3.2 4v5.2"/></g>')
    stars = "".join(f'<circle cx="{x}" cy="{y}" r="{r * 1.3}" fill="white"/>' for x, y, r, _ in STARS)
    svg("auth-mark.svg", 40, 36,
        f'<g transform="translate(2.5 0) scale(.375)"><path d="{SHIELD_D}" stroke="white" '
        f'stroke-width="7" stroke-linejoin="round"/>{stars}</g>')
    rnd = random.Random(8)
    for theme, fill, dot in (("dark", PANEL, MUTED), ("light", "#E8EEF8", BLUE)):
        dots = "".join(f'<circle cx="{rnd.randint(12, 212)}" cy="{rnd.randint(10, 132)}" '
                       f'r="{rnd.choice((1, 1.5, 2))}" fill="{dot}"/>' for _ in range(26))
        svg(f"empty-state-bg-{theme}.svg", 224, 142,
            f'<rect width="224" height="142" rx="71" fill="{fill}"/>{dots}')


if __name__ == "__main__":
    illustrations()
    icons()
    svgs()
