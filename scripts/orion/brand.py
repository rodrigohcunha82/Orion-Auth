"""Geometria e cores da marca Orion Auth (fonte única dos ícones e do logotipo).

Arte original do projeto. Coordenadas numa grade de 96 x 96.
Uso: python scripts/orion/brand.py  (requer Pillow) regrava o SVG da Web e o PNG dos e-mails.
"""
import os

from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BG, PANEL, LINE = "#0B1220", "#162338", "#293C58"
BLUE, TEAL, TEXT, MUTED = "#5988FF", "#42C8BC", "#F1F5F9", "#91A4C3"

SHIELD_D = "M48 4 84 17v29c0 23-14 38-36 46C26 84 12 69 12 46V17Z"
LINKS = [[(33, 27), (40, 52), (33, 71)], [(64, 25), (56, 44), (66, 69)],
         [(33, 27), (64, 25)], [(40, 52), (48, 48), (56, 44)]]
STARS = [(33, 27, 4.2, TEXT), (64, 25, 3.4, TEXT), (33, 71, 3.2, TEXT), (66, 69, 4.6, TEXT),
         (40, 52, 3.6, TEAL), (48, 48, 4.0, TEAL), (56, 44, 3.6, TEAL)]


def _bez(p0, p1, p2, p3, n=40):
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append(tuple(u**3 * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t**3 * p3[k]
                         for k in (0, 1)))
    return out


def shield_points():
    pts = [(48, 4), (84, 17), (84, 46)]
    pts += _bez((84, 46), (84, 69), (70, 84), (48, 92))[1:]
    pts += _bez((48, 92), (26, 84), (12, 69), (12, 46))[1:]
    return pts + [(12, 17)]


def mark(size, mono=False, supersample=4):
    """Marca num canvas RGBA size x size. mono=True: silhueta branca (ícone temático)."""
    s = size * supersample
    k = s / 96
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pts = [(x * k, y * k) for x, y in shield_points()]
    white = (255, 255, 255, 255)
    if not mono:
        d.polygon(pts, fill=PANEL)
    d.line(pts + pts[:2], fill=white if mono else BLUE, width=max(2, round(4 * k)), joint="curve")
    for path in LINKS:
        d.line([(x * k, y * k) for x, y in path], fill=white if mono else "#56678A",
               width=max(1, round(1.6 * k)))
    for x, y, r, color in STARS:
        d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=white if mono else color)
    return img.resize((size, size), Image.LANCZOS)


def svg():
    links = "".join("M" + " ".join(f"{x} {y}" for x, y in p) for p in LINKS)
    stars = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>' for x, y, r, c in STARS)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none">\n'
            '    <title>Orion Auth</title>\n'
            f'    <path d="{SHIELD_D}" fill="{PANEL}" stroke="{BLUE}" stroke-width="4" stroke-linejoin="round"/>\n'
            f'    <path d="{links}" stroke="{MUTED}" stroke-opacity=".55" stroke-width="1.6"/>\n'
            f'    {stars}\n</svg>\n')


if __name__ == "__main__":
    with open(os.path.join(ROOT, "web/apps/auth/public/images/orion-auth.svg"), "w",
              encoding="utf-8", newline="\n") as f:
        f.write(svg())
    mark(96).save(os.path.join(ROOT, "server/pkg/utils/email/orion-logo.png"), optimize=True)
