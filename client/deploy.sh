#!/usr/bin/env bash
# Met en ligne le front : compile client/ et le copie dans le dossier servi par Nginx.
#   cd client && ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

# git pull peut modifier ce script pendant qu'il tourne : on relance la nouvelle version après la mise à jour
if [ "${JS_DEPLOY_PULLED:-}" != "1" ]; then
  git pull || true
  JS_DEPLOY_PULLED=1 exec bash "$0" "$@"
fi
WEB_ROOT=${WEB_ROOT:-/var/www/js-travel}

npm install
npm run build
sudo mkdir -p "$WEB_ROOT"
sudo rm -rf "${WEB_ROOT:?}"/*
sudo cp -r dist/* "$WEB_ROOT"/
sudo chown -R www-data:www-data "$WEB_ROOT"
echo "✓ Front publié dans $WEB_ROOT"

# Vérification SEO : Nginx doit envoyer les pages au serveur Node (titre, canonical, hreflang, 301, 404).
# Une ancienne adresse sans langue doit répondre 301 ; si elle répond 200, Nginx sert index.html tel quel.
SITE_HOST=${SITE_HOST:-jstraveltrip.com}
check() { curl -sk -o /dev/null -w '%{http_code} %{redirect_url}' --resolve "$SITE_HOST:443:127.0.0.1" --resolve "$SITE_HOST:80:127.0.0.1" "$1" 2>/dev/null || true; }
seo_ok() {
  res=$(check "https://$SITE_HOST/contact"); case "$res" in 000*|"") res=$(check "http://$SITE_HOST/contact");; esac
  echo "$res" | grep -Eq '^30[12] .*/(en|fr|de|it|es)/'
}
if seo_ok; then
  echo "✓ SEO : les pages passent par le serveur Node"
else
  # Correction automatique de Nginx (sauvegarde, test « nginx -t », retour arrière si erreur)
  echo "⚠ SEO : /contact répond « $res » : Nginx sert une page vide à Google. Correction de la config Nginx…"
  sudo python3 ../deploy/fix_nginx.py || true
  if seo_ok; then
    echo "✓ SEO : corrigé, les pages passent maintenant par le serveur Node"
  else
    echo "✗ SEO : toujours « $res ». Vérifier que l'API tourne (pm2 status) et la config Nginx (deploy/nginx-js-travel.conf)."
  fi
fi
