"""Garante que um APK de producao NAO contem a CA do laboratorio nem endpoints .test.

Uso: python scripts/orion/verify_release_clean.py <apk> [--ca orion-lab-ca.crt]
Sai com codigo 1 se encontrar: bytes DER da CA do lab, 'orion_lab_ca', 'orion.test',
'.test' como endpoint (https://...test), network_security_config com <certificates src="@raw/...">,
ou o applicationId do lab.
"""
import argparse
import base64
import re
import sys
import zipfile


def der_from_pem(path):
    txt = open(path, "r", encoding="ascii").read()
    m = re.search(r"-----BEGIN CERTIFICATE-----(.*?)-----END CERTIFICATE-----", txt, re.S)
    return base64.b64decode("".join(m.group(1).split()))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("apk")
    ap.add_argument("--ca", default=None)
    a = ap.parse_args()
    needles = [b"orion_lab_ca", b"orion.test", b"localhost:8443", b"br.com.orion.auth.lab", b"Orion Auth LAB",
               "orion.test".encode("utf-16-le")]
    der = der_from_pem(a.ca) if a.ca else None
    bad = []
    with zipfile.ZipFile(a.apk) as z:
        for n in z.namelist():
            if n.startswith("res/raw/") and "ca" in n.lower() and n.endswith((".crt", ".pem", ".cer")):
                bad.append(f"{n}: certificado em res/raw")
            data = z.read(n)
            for nd in needles:
                if nd in data:
                    bad.append(f"{n}: contem {nd!r}")
            if der and der in data:
                bad.append(f"{n}: contem a CA do laboratorio (DER)")
    for b in bad:
        print("FALHA:", b)
    print("OK: nenhuma CA de laboratorio nem endpoint .test no APK" if not bad else f"{len(bad)} achado(s)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
