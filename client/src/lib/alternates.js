/**
 * Adresses de la page affichée dans chaque langue ({ fr: '/fr/excursions/carthage', de: '/de/ausfluege/karthago' }).
 * Remplies par <Seo alternates>, lues par le sélecteur de langue : on va directement à la bonne adresse,
 * sans passer par une redirection.
 */
let current = { path: null, map: null };

export function setAlternates(path, map) {
  current = { path, map: map || null };
}

/** Adresse de la page courante dans la langue `lang` (null si inconnue pour cette page) */
export function alternateFor(path, lang) {
  return current.path === path ? current.map?.[lang] || null : null;
}

/** Choix de langue fait par le visiteur (sélecteur ou bandeau) : on ne lui repropose plus de langue */
export const LANG_CHOICE_KEY = 'langChoice';
export function rememberLangChoice(lang) {
  try { localStorage.setItem(LANG_CHOICE_KEY, lang); localStorage.setItem('lang', lang); } catch { /* stockage indisponible */ }
}
export function hasLangChoice() {
  try { return Boolean(localStorage.getItem(LANG_CHOICE_KEY)); } catch { return true; }
}

/** Langue du navigateur parmi celles du site (ex. « de-AT » → « de »), sinon null */
export function browserLang(langs, nav = typeof navigator !== 'undefined' ? navigator : null) {
  const list = nav?.languages?.length ? nav.languages : [nav?.language].filter(Boolean);
  for (const l of list) { const c = String(l).slice(0, 2).toLowerCase(); if (langs.includes(c)) return c; }
  return null;
}
