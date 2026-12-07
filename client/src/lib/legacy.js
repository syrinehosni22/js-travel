import { PATHS } from './paths.js';

const LANGS = Object.keys(PATHS);
const keyOf = (l, seg) => Object.keys(PATHS[l]).find((k) => PATHS[l][k] === seg);
const anyKey = (seg) => LANGS.map((l) => keyOf(l, seg)).find(Boolean);
const build = (lang, key, rest) => '/' + [lang, PATHS[lang][key], ...rest].filter(Boolean).join('/');

/**
 * Adresse d'avant les préfixes de langue (ou avec un segment d'une autre langue) → adresse actuelle.
 * Même règle que resolvePage() côté serveur (server/src/services/prerender.js) :
 *   /excursions/carthage   → /{lang}/excursions/carthage   (lang = langue du visiteur)
 *   /contact               → /{lang}/contact
 *   /fr/transfers          → /fr/transferts
 *   /fr/excursions/        → /fr/excursions                (slash final retiré)
 * Renvoie null si l'adresse est déjà bonne ou inconnue (la page 404 s'affiche alors).
 */
export function legacyTarget(pathname, visitorLang = 'en') {
  let decoded = pathname;
  try { decoded = decodeURIComponent(pathname); } catch {}
  const parts = decoded.split('/').filter(Boolean);
  const [first, seg, ...rest] = parts;
  if (!first) return null;
  if (!LANGS.includes(first)) {
    const k = anyKey(first);
    const lang = LANGS.includes(visitorLang) ? visitorLang : 'en';
    return k ? build(lang, k, [seg, ...rest]) : null;
  }
  if (seg && !keyOf(first, seg)) {
    const k = anyKey(seg);
    if (k) return build(first, k, rest);
  }
  if (pathname.length > 1 && pathname.endsWith('/')) return '/' + parts.join('/');
  return null;
}
