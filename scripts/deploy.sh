#!/usr/bin/env bash
# Single script to deploy Tazaker-Elio on stage007.tazaker.co with HTTPS (Let's Encrypt).
# Does: teardown old site -> Route53 A record -> Node/npm build -> nginx (app only on domain) -> certbot.
# Usage: EMAIL=your@email.com ./scripts/deploy.sh
# Uses AWS profile tazakerV3 for Route53. Logs to scripts/build-logs/.

set -e
APP_ROOT="/home/ubuntu/tzkr-em-cah/Tazaker-Elio"
SCRIPTS_DIR="$APP_ROOT/scripts"
LOG_DIR="$SCRIPTS_DIR/build-logs"
NGINX_SITE="/etc/nginx/sites-available/tazaker-elio"
DOMAIN="stage007.tazaker.co"
AWS_PROFILE_ROUTE53="${AWS_PROFILE_ROUTE53:-tazakerV3}"

mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/build-$(date +%Y-%m-%d_%H-%M-%S).log"
exec 1> >(tee -a "$LOG_FILE") 2>&1
echo ""
echo "=============================================="
echo "  DEPLOY LOG - $DOMAIN"
echo "  Started: $(date -Iseconds)"
echo "  Log: $LOG_FILE"
echo "=============================================="

section() { echo ""; echo "---------- $(date +%H:%M:%S) | $* ----------"; }

# --- 1. Teardown old nginx site and cert so we start clean
section "Teardown old site"
DOMAIN_FROM_CONF=
[[ -f "$NGINX_SITE" ]] && DOMAIN_FROM_CONF=$(sudo grep -m1 'server_name' "$NGINX_SITE" 2>/dev/null | sed 's/.*server_name\s*\([^;]*\);/\1/' | tr -d ' ')
[[ -n "$DOMAIN_FROM_CONF" ]] && sudo certbot delete --cert-name "$DOMAIN_FROM_CONF" --non-interactive 2>/dev/null || true
sudo rm -f /etc/nginx/sites-enabled/tazaker-elio "$NGINX_SITE"
sudo rm -f /etc/nginx/ssl/tazaker-selfsigned.crt /etc/nginx/ssl/tazaker-selfsigned.key 2>/dev/null || true
[[ -f /etc/nginx/sites-available/default ]] && sudo ln -sf /etc/nginx/sites-available/default /etc/nginx/sites-enabled/
sudo nginx -t 2>/dev/null && sudo systemctl reload nginx || true
echo "Teardown done."

# --- 2. Email (required for Let's Encrypt)
section "Email"
if [[ -z "$EMAIL" ]]; then
  if [[ -t 0 ]]; then
    echo "Enter email for Let's Encrypt:"
    read -r EMAIL
  else
    echo "Set EMAIL=your@email.com and re-run."
    exit 1
  fi
fi
echo "Domain: $DOMAIN | Email: $EMAIL"

# --- 3. Route53: point DOMAIN to this instance's public IP
section "Route53"
PUBLIC_IP=$(curl -s --connect-timeout 3 http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null) || true
if [[ -n "$PUBLIC_IP" ]] && command -v aws &>/dev/null; then
  ZONE_ID=$(aws route53 list-hosted-zones --profile "$AWS_PROFILE_ROUTE53" --query "HostedZones[?Name=='tazaker.co.'].Id" --output text 2>/dev/null | head -1)
  ZONE_ID="${ZONE_ID#/hostedzone/}"
  ZONE_ID="${ZONE_ID%/}"
  if [[ -n "$ZONE_ID" ]]; then
    BATCH=$(printf '{"Comment":"Deploy script","Changes":[{"Action":"UPSERT","ResourceRecordSet":{"Name":"%s.","Type":"A","TTL":300,"ResourceRecords":[{"Value":"%s"}]}}]}' "${DOMAIN}." "$PUBLIC_IP")
    if aws route53 change-resource-record-sets --hosted-zone-id "$ZONE_ID" --change-batch "$BATCH" --profile "$AWS_PROFILE_ROUTE53"; then
      echo "Route53: $DOMAIN -> $PUBLIC_IP (profile $AWS_PROFILE_ROUTE53)"
    else
      echo "Route53 update failed. In Route53 set A record: $DOMAIN -> $PUBLIC_IP then re-run this script."
    fi
  else
    echo "Hosted zone tazaker.co not found. Set A record manually: $DOMAIN -> $PUBLIC_IP"
  fi
else
  echo "Set A record manually: $DOMAIN -> <this instance public IP>"
fi

# --- 4. Node 18+
section "Node 18+"
NEED_NODE=
if ! command -v node &>/dev/null; then NEED_NODE=1; else
  V=$(node -v 2>/dev/null | sed -n 's/^v\([0-9]*\).*/\1/p')
  [[ -z "$V" || "$V" -lt 18 ]] && NEED_NODE=1
fi
if [[ -n "$NEED_NODE" ]]; then
  echo "Installing Node 20..."
  sudo apt --fix-broken install -y 2>/dev/null || true
  sudo apt remove -y nodejs libnode-dev nodejs-doc libnode72 2>/dev/null || true
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt install -y nodejs
fi
echo "Node: $(node -v)"

# --- 5. Nginx + certbot
section "Nginx and certbot"
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx

# --- 6. Build app
section "Build app"
cd "$APP_ROOT"
npm install
npm run build

# --- 6b. Permissions so nginx (www-data) can read the app
section "Permissions for nginx"
sudo chmod -R o+rX "$APP_ROOT/dist"
sudo chmod o+x "$APP_ROOT"
sudo chmod o+x /home /home/ubuntu 2>/dev/null || true
echo "dist and parent dirs readable by nginx."

# --- 7. Nginx config (embedded: app only on DOMAIN, 443 block has root so certbot only replaces cert)
section "Nginx config"
sudo mkdir -p /etc/nginx/ssl
if [[ ! -f /etc/nginx/ssl/default-444.crt ]]; then
  sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout /etc/nginx/ssl/default-444.key \
    -out /etc/nginx/ssl/default-444.crt \
    -subj "/CN=default"
fi
sudo tee "$NGINX_SITE" > /dev/null << NGINX_EOF
# App only for $DOMAIN; all other hostnames get 444
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    return 444;
}
server {
    listen 443 ssl default_server;
    listen [::]:443 ssl default_server;
    server_name _;
    ssl_certificate     /etc/nginx/ssl/default-444.crt;
    ssl_certificate_key /etc/nginx/ssl/default-444.key;
    return 444;
}
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;
    root $APP_ROOT/dist;
    index index.html;
    location / { try_files \$uri \$uri/ /index.html; }
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?)\$ { expires 1y; add_header Cache-Control "public, immutable"; }
}
NGINX_EOF
sudo ln -sf /etc/nginx/sites-available/tazaker-elio /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
echo "Nginx configured for $DOMAIN only."

# --- 8. Let's Encrypt
section "Let's Encrypt HTTPS"
echo "Waiting 30s for DNS to propagate..."
sleep 30
echo "Requesting certificate for $DOMAIN..."
sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL"

section "Done"
echo "App is live at: https://$DOMAIN"
echo "Log: $LOG_FILE"
echo ""
