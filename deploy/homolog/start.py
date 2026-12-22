"""Sobe a homologação local. Uso: python deploy/homolog/start.py

Na primeira execução gera segredos descartáveis em lab/ (fora do git).
Web: http://localhost:3011 · API: http://localhost:8011 · E-mails: http://localhost:8026
"""
import base64
import pathlib
import secrets
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAB = ROOT / "lab"
STORAGE_IMAGE = "pgsty/silo@sha256:e4c99e238f95c277084ff4ea3d1767cda5cd53739d1405d86f5bb6cfa5022d8f"


def b64(n, url=False):
    raw = secrets.token_bytes(n)
    return (base64.urlsafe_b64encode if url else base64.b64encode)(raw).decode()


def generate():
    LAB.mkdir(exist_ok=True)
    db, s3 = secrets.token_hex(16), secrets.token_hex(16)
    (LAB / ".env").write_text(f"DB_PASSWORD={db}\nSTORAGE_PASSWORD={s3}\nSTORAGE_IMAGE={STORAGE_IMAGE}\n")
    (LAB / "museum.yaml").write_text(f"""log-level: info
db:
    host: postgres
    port: 5432
    name: ente_db
    user: orion
    password: {db}
    sslmode: disable
s3:
    are_local_buckets: true
    b2-eu-cen:
        key: orion
        secret: {s3}
        endpoint: storage:3200
        region: eu-central-2
        bucket: b2-eu-cen
key:
    encryption: {b64(32)}
    hash: {b64(64)}
jwt:
    secret: {b64(32, url=True)}
internal:
    silent: true
    disable-registration: false
smtp:
    host: mailpit
    port: 1025
    email: nao-responda@orion.test
    sender-name: Orion Auth
    encryption: none
""", encoding="utf-8")


if __name__ == "__main__":
    if not (LAB / "museum.yaml").exists():
        generate()
    subprocess.run(["docker", "compose", "--env-file", str(LAB / ".env"), "-f",
                    str(ROOT / "deploy/homolog/compose.yaml"), "up", "-d", "--build", "--wait"], check=True)
