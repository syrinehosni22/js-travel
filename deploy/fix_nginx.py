#!/usr/bin/env python3
"""
Corrige la config Nginx du site pour que les pages passent par le serveur Node
(titre, texte, canonical, hreflang, vraie 404, redirections) au lieu d'un index.html vide.

  sudo python3 deploy/fix_nginx.py            # corrige, teste (nginx -t) et recharge Nginx
  sudo python3 deploy/fix_nginx.py --dry-run  # montre seulement ce qui changerait

- Ne touche qu'aux blocs « server » du site (root /var/www/js-travel ou server_name jstraveltrip).
- Garde tout le reste (SSL, /api/, /uploads/, redirections…).
- Copie de sauvegarde avant modification ; si « nginx -t » échoue, l'ancienne config est remise.
"""
import glob, os, re, shutil, subprocess, sys, time

SITE_HINTS = ('/var/www/js-travel', 'jstraveltrip')


def blocks(text, start):
    """Fin (index après « } ») du bloc dont l'accolade ouvrante est à `start`."""
    depth, i = 0, start
    while i < len(text):
        c = text[i]
        if c == '#':  # commentaire jusqu'à la fin de ligne
            j = text.find('\n', i)
            i = len(text) if j < 0 else j
            continue
        if c in '"\'':  # chaîne entre guillemets
            j = text.find(c, i + 1)
            i = len(text) if j < 0 else j + 1
            continue
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    raise ValueError('accolades non équilibrées')


def find_servers(text):
    for m in re.finditer(r'(?m)^[ \t]*server\s*\{', text):
        brace = text.index('{', m.start())
        yield m.start(), blocks(text, brace)


def upstream(server):
    m = re.search(r'location\s+/api/\s*\{[^}]*?proxy_pass\s+([^;\s]+)', server)
    if m:
        return re.sub(r'/api/?$', '', m.group(1))
    return 'http://127.0.0.1:4000'


def new_blocks(indent, target):
    i, j = indent, indent + '    '
    return (
        f"{i}# Pages : le serveur Node renvoie la page avec son titre, son texte, canonical, hreflang (SEO)\n"
        f"{i}location = / {{\n{j}try_files /__aucun_fichier__ @pages;\n{i}}}\n\n"
        f"{i}location / {{\n{j}try_files $uri @pages;\n{j}add_header Cache-Control \"no-cache\";\n{i}}}\n\n"
        f"{i}location @pages {{\n"
        f"{j}proxy_pass {target};\n{j}proxy_http_version 1.1;\n{j}proxy_set_header Connection \"\";\n"
        f"{j}proxy_set_header Host $host;\n{j}proxy_set_header Accept-Language $http_accept_language;\n"
        f"{j}proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n{j}proxy_set_header X-Forwarded-Proto $scheme;\n"
        f"{j}proxy_intercept_errors on;\n{j}error_page 502 503 504 = /index.html;\n{i}}}"
    )


def patch_server(server):
    """Renvoie (nouveau texte, modifié ?) pour un bloc server."""
    if '@pages' in server or not any(h in server for h in SITE_HINTS):
        return server, False
    m = re.search(r'(?m)^([ \t]*)location\s+/\s*\{', server)
    if not m or 'index.html' not in server[m.start():blocks(server, server.index('{', m.start()))]:
        return server, False
    # Un ancien « location = / » ferait doublon avec le nouveau : on le retire d'abord
    old = re.search(r'(?m)^[ \t]*location\s*=\s*/\s*\{', server)
    if old:
        server = server[:old.start()] + server[blocks(server, server.index('{', old.start())):].lstrip('\n')
        m = re.search(r'(?m)^([ \t]*)location\s+/\s*\{', server)
    end = blocks(server, server.index('{', m.start()))
    out = server[:m.start()] + new_blocks(m.group(1), upstream(server)) + server[end:]
    return out, True


def patch(text):
    out, pos, changed = [], 0, 0
    for s, e in find_servers(text):
        new, ok = patch_server(text[s:e])
        out.append(text[pos:s]); out.append(new); pos = e; changed += ok
    out.append(text[pos:])
    return ''.join(out), changed


def config_files():
    seen, files = set(), []
    for pat in ('/etc/nginx/sites-enabled/*', '/etc/nginx/conf.d/*.conf'):
        for f in glob.glob(pat):
            real = os.path.realpath(f)
            if real in seen or not os.path.isfile(real):
                continue
            seen.add(real)
            try:
                if any(h in open(real, encoding='utf-8').read() for h in SITE_HINTS):
                    files.append(real)
            except OSError:
                pass
    return files


def main():
    dry = '--dry-run' in sys.argv
    files = config_files()
    if not files:
        print('✗ Aucune config Nginx du site trouvée dans /etc/nginx/sites-enabled ou conf.d'); return 1
    backups = []
    for f in files:
        text = open(f, encoding='utf-8').read()
        new, n = patch(text)
        if not n:
            print(f'= {f} : déjà correct (ou aucun bloc « location / » à remplacer)'); continue
        print(f'→ {f} : {n} bloc(s) server corrigé(s)')
        if dry:
            print(new); continue
        bak = f'{f}.bak-{time.strftime("%Y%m%d-%H%M%S")}'
        shutil.copy2(f, bak); backups.append((f, bak))
        open(f, 'w', encoding='utf-8').write(new)
    if dry or not backups:
        return 0
    t = subprocess.run(['nginx', '-t'], capture_output=True, text=True)
    if t.returncode != 0:
        for f, bak in backups:
            shutil.copy2(bak, f)
        print('✗ nginx -t a échoué, ancienne config remise :\n' + t.stderr); return 1
    subprocess.run(['systemctl', 'reload', 'nginx'], check=True)
    print('✓ Nginx rechargé. Sauvegardes : ' + ', '.join(b for _, b in backups))
    return 0


if __name__ == '__main__':
    sys.exit(main())
