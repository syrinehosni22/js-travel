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
