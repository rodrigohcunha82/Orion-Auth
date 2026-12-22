"""Reaplica a marca Orion Auth nos textos (ARB) do pacote de strings.

Idempotente: rode novamente depois de cada merge do upstream
(os ARBs sao sobrescritos pelo Crowdin do Ente).
Uso: python scripts/orion/apply_branding.py
"""
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ARB = os.path.join(ROOT, "mobile", "packages", "strings", "lib", "l10n", "arb")
FILES = ["strings_pt_BR.arb", "strings_pt.arb", "strings_en.arb"]
# "Ente Auth" (nome do produto) -> "Orion Auth". Nao altera "Ente" isolado,
# pois pode se referir ao protocolo/servidor Ente em textos tecnicos.
PATTERN = re.compile(r"Ente Auth")


def main():
    for name in FILES:
        path = os.path.join(ARB, name)
        with open(path, encoding="utf-8", newline="") as f:
            text = f.read()
        new, n = PATTERN.subn("Orion Auth", text)
        if n:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(new)
        print(f"{name}: {n} substituicoes")


if __name__ == "__main__":
    main()
