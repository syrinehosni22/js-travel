#!/usr/bin/env bash
# Met à jour et redémarre l'API.
#   cd server && ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

# git pull peut modifier ce script pendant qu'il tourne : on relance la nouvelle version après la mise à jour
if [ "${JS_DEPLOY_PULLED:-}" != "1" ]; then
  git pull || true
  JS_DEPLOY_PULLED=1 exec bash "$0" "$@"
fi

npm install --omit=dev
mkdir -p logs uploads
if pm2 describe js-travel-api > /dev/null 2>&1; then pm2 restart js-travel-api --update-env; else pm2 start ecosystem.config.cjs; fi
pm2 save
sleep 3
curl -fsS http://127.0.0.1:4000/api/health && echo && echo "✓ API en ligne" || { echo "✗ L'API ne répond pas : pm2 logs js-travel-api"; exit 1; }

# SEO : Nginx doit envoyer les pages au serveur Node (sinon Google ne voit qu'une page vide).
# /contact doit répondre 301 vers /xx/contact (une redirection http → https ne compte pas).
SITE_HOST=${SITE_HOST:-jstraveltrip.com}
check() { curl -sk -o /dev/null -w '%{http_code} %{redirect_url}' --resolve "$SITE_HOST:443:127.0.0.1" --resolve "$SITE_HOST:80:127.0.0.1" "$1" 2>/dev/null || true; }
seo_ok() {
  res=$(check "https://$SITE_HOST/contact"); case "$res" in 000*|"") res=$(check "http://$SITE_HOST/contact");; esac
  echo "$res" | grep -Eq '^30[12] .*/(en|fr|de|it|es)/'
}
if seo_ok; then
  echo "✓ SEO : Nginx envoie les pages au serveur Node"
else
  echo "⚠ SEO : /contact répond « $res » : correction de la config Nginx…"
  sudo python3 ../deploy/fix_nginx.py || true
  seo_ok && echo "✓ SEO : corrigé" || echo "✗ SEO : toujours « $res » — envoyer ce message pour diagnostic"
fi
