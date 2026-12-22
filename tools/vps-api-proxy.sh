#!/usr/bin/env bash
# NOEON: api.noeon.org -> Supabase через турецкий VPS (обход ограничений Cloudflare в России).
# Запуск на VPS (Ubuntu 24):  sudo bash vps-api-proxy.sh
set -euo pipefail
DOMAIN=api.noeon.org
UP=sbpqwwsnvbpfwqoxfpza.supabase.co

IP=$(curl -4 -s https://api.ipify.org || true)
echo "=================================================="
echo " IP этого сервера: $IP"
echo " Пришли этот IP в чат Claude и подожди: он добавит"
echo " запись $DOMAIN. Скрипт ждёт её сам (до 20 минут)."
echo "=================================================="

apt-get update -y >/dev/null
DEBIAN_FRONTEND=noninteractive apt-get install -y nginx certbot dnsutils >/dev/null

# 443 может быть занят VPN (Xray/Amnezia) — тогда API будет на 8443
PORT=443
if ss -ltn '( sport = :443 )' | grep -q LISTEN && ! ss -ltnp '( sport = :443 )' | grep -q nginx; then PORT=8443; fi
echo "Порт для API: $PORT"

cat > /etc/nginx/conf.d/noeon-map.conf <<'EOF'
map $http_upgrade $connection_upgrade { default upgrade; '' close; }
EOF
mkdir -p /var/www/acme
cat > /etc/nginx/sites-available/noeon-api <<EOF
server {
  listen 80;
  server_name $DOMAIN;
  location /.well-known/acme-challenge/ { root /var/www/acme; }
  location / { return 404; }
}
EOF
ln -sf /etc/nginx/sites-available/noeon-api /etc/nginx/sites-enabled/noeon-api
nginx -t && systemctl reload nginx
if command -v ufw >/dev/null && ufw status | grep -q active; then ufw allow 80/tcp; ufw allow $PORT/tcp; fi

echo "Жду, пока $DOMAIN начнёт указывать на $IP ..."
for i in $(seq 1 120); do
  R=$(dig +short @1.1.1.1 $DOMAIN A | tail -1)
  [ "$R" = "$IP" ] && break
  sleep 10
done
[ "$(dig +short @1.1.1.1 $DOMAIN A | tail -1)" = "$IP" ] || { echo "Запись DNS так и не появилась. Запусти скрипт ещё раз позже."; exit 1; }

certbot certonly --webroot -w /var/www/acme -d $DOMAIN --agree-tos --register-unsafely-without-email --non-interactive \
  --deploy-hook "systemctl reload nginx"

cat > /etc/nginx/sites-available/noeon-api <<EOF
server {
  listen 80;
  server_name $DOMAIN;
  location /.well-known/acme-challenge/ { root /var/www/acme; }
  location / { return 404; }
}
server {
  listen $PORT ssl;
  http2 on;
  server_name $DOMAIN;
  ssl_certificate     /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
  client_max_body_size 25m;
  location / {
    proxy_pass https://$UP;
    proxy_ssl_server_name on;
    proxy_ssl_name $UP;
    proxy_set_header Host $UP;
    proxy_http_version 1.1;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection \$connection_upgrade;
    proxy_buffering off;
    proxy_request_buffering off;
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
  }
}
EOF
nginx -t && systemctl reload nginx

echo
echo "Проверка:"
curl -s -o /dev/null -w "  https://$DOMAIN:$PORT/auth/v1/health -> HTTP %{http_code}\n" "https://$DOMAIN:$PORT/auth/v1/health" || true
echo "ГОТОВО. Напиши в чат: готово, порт $PORT"
