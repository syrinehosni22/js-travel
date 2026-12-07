#!/usr/bin/env bash
# Met en ligne le front : compile client/ et le copie dans le dossier servi par Nginx.
#   cd client && ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"
WEB_ROOT=${WEB_ROOT:-/var/www/js-travel}

git pull || true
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
res=$(check "https://$SITE_HOST/contact"); case "$res" in 000*|"") res=$(check "http://$SITE_HOST/contact");; esac
if echo "$res" | grep -Eq '^30[12] .*/(en|fr|de|it|es)/'; then
  echo "✓ SEO : les pages passent par le serveur Node"
else
  echo "⚠ SEO : /contact répond « $res » au lieu d'une 301 vers /xx/contact : la config Nginx n'envoie pas les pages au serveur Node."
  echo "  Reprendre les blocs « location = / », « location / » et « location @pages » de deploy/nginx-js-travel.conf"
  echo "  dans /etc/nginx/sites-available/ (en gardant les lignes SSL), puis : sudo nginx -t && sudo systemctl reload nginx"
fi
