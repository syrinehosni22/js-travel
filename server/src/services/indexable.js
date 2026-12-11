import { LANGS } from '../config.js';

/**
 * Langues réellement traduites d'une page : seules celles-ci sont annoncées à Google
 * (sitemap, hreflang) et indexables. Une langue qui affiche le texte anglais par défaut
 * serait vue comme un doublon (« Google a choisi une autre URL canonique »).
 */
const text = (v) => String(v || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const has = (obj, l) => text(obj?.[l]).length > 0;

/** Excursion : publiée dans la langue, avec adresse, titre et texte (description ou résumé) dans cette langue */
export function excursionLangs(e) {
  return LANGS.filter((l) => (e.publishedLangs || []).includes(l) && e.slug?.[l] && has(e.title, l)
    && (has(e.description, l) || has(e.summary, l)) && e.seo?.[l]?.index !== false);
}

/** Article : adresse, titre et contenu dans la langue */
export function postLangs(p) {
  return LANGS.filter((l) => p.slug?.[l] && has(p.title, l) && (has(p.body, l) || has(p.excerpt, l)));
}

/** Page de trajet : adresse et titre dans la langue */
export function routeLangs(t) {
  return LANGS.filter((l) => t.slug?.[l] && has(t.title, l));
}
