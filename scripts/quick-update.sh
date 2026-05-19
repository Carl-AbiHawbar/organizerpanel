#!/usr/bin/env bash
# Publish latest code to the staging site (stage007.tazaker.co) when nginx serves this repo's dist/.
#
# Usage (on the server, from repo root):
#   ./scripts/quick-update.sh              # build + permissions only
#   ./scripts/quick-update.sh --seed        # also run DB seed (artists image_url, priority, etc.)
#   ./scripts/quick-update.sh --reload-nginx
#
set -e
APP_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_ROOT"

echo "==> npm run build"
npm run build

echo "==> Readable dist/ (nginx www-data)"
chmod -R a+rX "$APP_ROOT/dist"
chmod a+x "$APP_ROOT" 2>/dev/null || true
chmod a+x "$(dirname "$APP_ROOT")" 2>/dev/null || true
chmod a+x "$(dirname "$(dirname "$APP_ROOT")")" 2>/dev/null || true

if [[ "${1:-}" == "--seed" ]] || [[ "${2:-}" == "--seed" ]]; then
  echo "==> node server/src/seed.js (updates artists from seed.js)"
  (cd "$APP_ROOT/server" && node src/seed.js)
fi

if [[ "${1:-}" == "--reload-nginx" ]] || [[ "${2:-}" == "--reload-nginx" ]] || [[ "${3:-}" == "--reload-nginx" ]]; then
  echo "==> nginx reload"
  sudo nginx -t && sudo systemctl reload nginx
fi

echo ""
echo "Done. If API still shows old data, restart Node (e.g. pm2 restart tazaker-api)."
echo "Full first-time deploy: see scripts/deploy.sh and server/DEPLOY-NGINX-HTTPS.md"
