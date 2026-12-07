import { API_URL } from '../api.js';

/**
 * Suivi Meta : Pixel (navigateur) + API Conversions (serveur), avec le même event_id
 * pour que Meta ne compte chaque événement qu'une fois.
 * Suivi actif par défaut, sans attendre la bannière ; arrêté si le visiteur clique « Refuser ».
 */
const PURCHASE_KEY = 'metaPurchase';
const CONSENT_KEY = 'consent';

/** event_id unique (navigateur et serveur) */
export const newEventId = (name = 'ev') => `${name.toLowerCase()}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

/** Cookie « consent » lu par le serveur : sans lui, le serveur ne connaît pas le choix du visiteur */
function writeConsentCookie(value) {
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `consent=${value}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${secure}`;
  } catch { /* cookies bloqués */ }
}

export function getConsent() {
  try { return localStorage.getItem(CONSENT_KEY); } catch { return null; }
}

/** Choix du visiteur (bouton Accepter / Refuser) : localStorage + cookie + Pixel */
export function setConsent(granted) {
  const v = granted ? 'granted' : 'denied';
  try { localStorage.setItem(CONSENT_KEY, v); } catch { /* stockage indisponible */ }
  writeConsentCookie(v);
  window.fbq?.('consent', granted ? 'grant' : 'revoke');
  return v;
}

/** Au démarrage : réapplique un choix déjà fait (et pose le cookie pour les choix faits avant cette version) */
export function restoreConsent() {
  const v = getConsent();
  if (!v) return null;
  writeConsentCookie(v);
  if (v === 'granted') window.fbq?.('consent', 'grant');
  return v;
}

/**
 * Événement standard Meta : Pixel + serveur, même event_id.
 * Ex. track('ViewContent', { content_ids: [id], value: 45, currency: 'EUR' })
 */
export function track(eventName, customData = {}) {
  if (getConsent() === 'denied') return null;
  const eventId = newEventId(eventName);
  try { window.fbq?.('track', eventName, customData, { eventID: eventId }); } catch { /* pixel absent */ }
  try {
    fetch(`${API_URL}/api/meta/event`, {
      method: 'POST', keepalive: true, credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName, eventId, customData, sourceUrl: window.location.href }),
    }).catch(() => {});
  } catch { /* réseau indisponible */ }
  return eventId;
}

/** Clic sur un lien WhatsApp vers l'agence (wa.me/<numéro>, api.whatsapp.com) → « Contact ». Les liens de partage sans numéro sont ignorés. */
export function isContactWhatsApp(href = '') {
  return /^https?:\/\/(wa\.me\/\d|api\.whatsapp\.com\/send\?(?:.*&)?phone=\d)/.test(href);
}

/** Écoute tous les clics : chaque bouton WhatsApp du site envoie « Contact » sans câblage un par un */
export function listenWhatsAppClicks() {
  const on = (e) => {
    const a = e.target?.closest?.('a[href]');
    if (a && isContactWhatsApp(a.href)) track('Contact', { content_name: 'WhatsApp' });
  };
  document.addEventListener('click', on, true);
  return () => document.removeEventListener('click', on, true);
}

/** Au checkout : garde l'event_id du « Purchase » renvoyé par l'API pour la page de confirmation */
export function rememberPurchase(r) {
  if (!r?.metaEventId) return;
  try {
    sessionStorage.setItem(PURCHASE_KEY, JSON.stringify({ ref: r.ref, eventId: r.metaEventId, value: r.totalEur, contentIds: r.metaContentIds || [] }));
  } catch { /* stockage indisponible */ }
}

/** Page de confirmation : « Purchase » du Pixel seulement (le serveur envoie le sien à la confirmation), même event_id */
export function trackPurchaseOnce(ref) {
  let p = null;
  try { p = JSON.parse(sessionStorage.getItem(PURCHASE_KEY) || 'null'); } catch { /* ignore */ }
  if (!p || p.ref !== ref || typeof window.fbq !== 'function') return false;
  window.fbq('track', 'Purchase', { value: p.value, currency: 'EUR', content_ids: p.contentIds, content_type: 'product', num_items: p.contentIds.length }, { eventID: p.eventId });
  try { sessionStorage.removeItem(PURCHASE_KEY); } catch { /* ignore */ }
  return true;
}
