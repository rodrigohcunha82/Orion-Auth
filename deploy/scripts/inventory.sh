#!/usr/bin/env bash
# Inventario SOMENTE LEITURA do host (executar no MEXFS02). Saida em logs/inventory-<ts>.txt. Nao altera nada.
TS="$(date -u +%Y%m%dT%H%M%SZ)"; OUT="${1:-$(dirname "$0")/../logs/inventory-$TS.txt}"; mkdir -p "$(dirname "$OUT")"
sec() { printf '\n===== %s =====\n' "$1"; }
{
sec host; hostname; . /etc/os-release 2>/dev/null && echo "$PRETTY_NAME"; uname -r; uptime
sec cpu/ram; nproc; free -h
sec disco; df -hT -x tmpfs -x devtmpfs; lsblk 2>/dev/null
sec docker; docker --version; docker compose version; docker info --format 'root={{.DockerRootDir}} driver={{.Driver}} cgroup={{.CgroupVersion}}'
sec containers; docker ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
sec redes; docker network ls; sec volumes; docker volume ls
sec systemd; systemctl list-units --type=service --state=running --no-pager 2>/dev/null
sec portas; ss -tulpn 2>/dev/null
sec firewall; (ufw status verbose 2>/dev/null; nft list ruleset 2>/dev/null | head -80; iptables -S 2>/dev/null | head -80) || true
sec proxies; (command -v nginx caddy traefik apache2 haproxy 2>/dev/null; ls /etc/nginx/sites-enabled /etc/caddy 2>/dev/null) || true
sec certs; (ls /etc/letsencrypt/live 2>/dev/null; command -v certbot acme.sh 2>/dev/null; systemctl list-timers --no-pager 2>/dev/null | grep -Ei 'certbot|acme') || true
sec vpn; (ip -br addr; command -v wg tailscale 2>/dev/null) || true
sec backups; (crontab -l 2>/dev/null; ls /etc/cron.d 2>/dev/null; systemctl list-timers --no-pager 2>/dev/null | head -20) || true
sec opt; ls -la /opt 2>/dev/null
} > "$OUT" 2>&1
echo "inventario salvo em $OUT"
