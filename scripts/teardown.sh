#!/usr/bin/env bash
# Tear down Tazaker-Elio: remove nginx site and certbot certificate.
# Usage: ./scripts/teardown.sh
# Safe to re-run.

set -e
NGINX_SITE="/etc/nginx/sites-available/tazaker-elio"

echo "Tearing down Tazaker-Elio (nginx + certbot)..."

# Get domain from existing nginx config to revoke cert
DOMAIN=
if [[ -f "$NGINX_SITE" ]]; then
  DOMAIN=$(sudo grep -m1 'server_name' "$NGINX_SITE" 2>/dev/null | sed 's/.*server_name[^a-z0-9.-]*\([a-z0-9.-]*\).*/\1/' | head -1) || true
fi
[[ -z "$DOMAIN" ]] && DOMAIN="stage007.tazaker.co"

if sudo certbot certificates 2>/dev/null | grep -q "$DOMAIN"; then
  echo "Removing certbot certificate for $DOMAIN..."
  sudo certbot delete --cert-name "$DOMAIN" --non-interactive 2>/dev/null || true
fi

echo "Removing nginx site..."
sudo rm -f /etc/nginx/sites-enabled/tazaker-elio "$NGINX_SITE"
sudo rm -f /etc/nginx/ssl/default-444.crt /etc/nginx/ssl/default-444.key 2>/dev/null || true
sudo rm -f /etc/nginx/ssl/tazaker-selfsigned.crt /etc/nginx/ssl/tazaker-selfsigned.key 2>/dev/null || true

if [[ ! -e /etc/nginx/sites-enabled/default ]] && [[ -f /etc/nginx/sites-available/default ]]; then
  sudo ln -sf /etc/nginx/sites-available/default /etc/nginx/sites-enabled/
fi

sudo nginx -t 2>/dev/null && sudo systemctl reload nginx || true
echo "Teardown complete."
