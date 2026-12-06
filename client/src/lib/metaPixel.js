/**
 * Meta Pixel côté navigateur, relié à l'API Conversions du serveur (même event_id → un seul événement compté).
 * Le pixel reste bloqué tant que le visiteur n'a pas accepté les cookies (fbq('consent','revoke') dans index.html).
 */
const KEY = 'metaPurchase';

/** Cookie « consent » lu par le serveur (hasConsent) : le Purchase serveur n'est envoyé qu'avec l'accord du visiteur */
export function setConsentCookie(value) {
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `consent=${value}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${secure}`;
  } catch { /* cookies bloqués */ }
}

/** Au checkout : garde l'event_id renvoyé par l'API pour la page de confirmation */
export function rememberPurchase(r) {
  if (!r?.metaEventId) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ref: r.ref, eventId: r.metaEventId, value: r.totalEur, contentIds: r.metaContentIds || [] }));
  } catch { /* stockage indisponible */ }
}

/** Page de confirmation : « Purchase » envoyé une seule fois, avec le même event_id que le serveur */
export function trackPurchaseOnce(ref) {
  let p = null;
  try { p = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { /* ignore */ }
  if (!p || p.ref !== ref || typeof window.fbq !== 'function') return false;
  window.fbq('track', 'Purchase', { value: p.value, currency: 'EUR', content_ids: p.contentIds, content_type: 'product', num_items: p.contentIds.length }, { eventID: p.eventId });
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  return true;
}
