"""Gera src/orionlab/res a partir de src/orion/res, com selo "LAB" nos icones.

Uso: python scripts/orion/generate_lab_assets.py   (requer Pillow)
O flavor orionlab so existe para homologacao local; o selo evita confundir
com o app de producao. Nao contem a CA do laboratorio (injetada no build).
"""
import os
import shutil
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "mobile", "apps", "auth", "android", "app", "src")
ORION, LAB = os.path.join(SRC, "orion", "res"), os.path.join(SRC, "orionlab", "res")
AMBER = (255, 160, 0, 255)


def badge(img, y0, y1):
    w, h = img.size
    d = ImageDraw.Draw(img)
    top, bot = int(h * y0), int(h * y1)
    d.rounded_rectangle([int(w * 0.18), top, int(w * 0.82), bot], radius=max(2, (bot - top) // 4), fill=AMBER)
    size = max(6, (bot - top) * 7 // 10)
    try:
        font = ImageFont.truetype("arialbd.ttf", size)
    except OSError:
        font = ImageFont.load_default()
    d.text((w // 2, (top + bot) // 2), "LAB", fill=(20, 20, 20, 255), font=font, anchor="mm")


def main():
    # Copia por cima: res/xml (configuração de rede do LAB) é mantido à mão.
    shutil.copytree(ORION, LAB, dirs_exist_ok=True)
    for root, _, files in os.walk(LAB):
        for f in files:
            p = os.path.join(root, f)
            rel = os.path.relpath(p, LAB)
            if rel.startswith("mipmap-") and f.endswith(".png"):
                im = Image.open(p).convert("RGBA")
                badge(im, 0.70, 0.92)
                im.save(p, optimize=True)
            elif f in ("ic_launcher_foreground.png", "ic_launcher_foreground_og.png"):
                im = Image.open(p).convert("RGBA")
                badge(im, 0.62, 0.76)  # dentro da zona segura do icone adaptativo
                im.save(p, optimize=True)


if __name__ == "__main__":
    main()
