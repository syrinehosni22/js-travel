import crypto from 'node:crypto';
import { config } from '../config.js';
import { Booking } from '../models/index.js';

/**
 * Meta Conversions API (CAPI) : événements envoyés par le serveur, en plus du Meta Pixel du navigateur.
 * Le même event_id est envoyé des deux côtés : Meta ne compte l'événement qu'une fois.
 *
 * Variables du serveur (.env) :
 *   META_PIXEL_ID          identifiant du pixel (celui de index.html par défaut)
 *   META_CAPI_TOKEN        jeton d'accès : Gestionnaire d'événements → Paramètres → API Conversions → Générer un jeton
 *   META_TEST_EVENT_CODE   facultatif : code « Tester les événements » (ex. TEST12345), à retirer en production
 *   META_API_VERSION       facultatif (v21.0 par défaut)
 * Sans META_CAPI_TOKEN, rien n'est envoyé.
 */
const meta = () => ({
  pixelId: process.env.META_PIXEL_ID || '1689716516146791',
  token: process.env.META_CAPI_TOKEN || '',
  testCode: process.env.META_TEST_EVENT_CODE || '',
  version: process.env.META_API_VERSION || 'v21.0',
});

export const metaEnabled = () => Boolean(meta().pixelId && meta().token);

/** Cookies de la requête (sans dépendance) */
export function cookies(req) {
  const out = {};
  for (const part of String(req?.headers?.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) { try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* cookie illisible */ } }
  }
  return out;
}

/**
 * Suivi Meta autorisé : actif par défaut (sans attendre la bannière), sauf si le visiteur a cliqué « Refuser »
 * (cookie « consent=denied » posé par la bannière).
 */
export function hasConsent(req) {
  return cookies(req).consent !== 'denied';
}

/**
 * Infos du visiteur à garder dans la réservation : la confirmation arrive souvent plus tard
 * (admin, webhook), quand la requête ne vient plus du visiteur.
 */
export function visitorInfo(req) {
  const c = cookies(req);
  let fbc = c._fbc || '';
  // Pas encore de cookie _fbc mais un fbclid dans l'adresse d'origine : on le reconstruit (format Meta)
  if (!fbc) {
    try {
      const fbclid = new URL(req.get?.('referer') || '').searchParams.get('fbclid');
      if (fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
    } catch { /* pas de referer */ }
  }
  return {
    ip: req.ip || '',
    ua: req.get?.('user-agent') || '',
    fbp: c._fbp || '',
    fbc,
    sourceUrl: req.get?.('referer') || '',
  };
}

const sha = (v) => (v ? crypto.createHash('sha256').update(String(v)).digest('hex') : undefined);
const norm = (v) => String(v || '').trim().toLowerCase();

/** Données client hachées (SHA-256) comme l'exige Meta */
export function userData(user = {}, visitor = {}) {
  const phone = String(user.phone || '').replace(/\D/g, '').replace(/^00/, '');
  const [first = '', ...rest] = norm(user.name).split(/\s+/);
  const ud = {
    em: user.email ? [sha(norm(user.email))] : undefined,
    ph: phone ? [sha(phone)] : undefined,
    fn: sha(norm(user.firstName) || first || undefined),
    ln: sha(norm(user.lastName) || rest.join(' ') || undefined),
    country: user.country ? [sha(norm(user.country))] : undefined,
    external_id: user.externalId ? [sha(String(user.externalId))] : undefined,
    client_ip_address: visitor.ip || undefined,
    client_user_agent: visitor.ua || undefined,
    fbp: visitor.fbp || undefined,
    fbc: visitor.fbc || undefined,
  };
  return Object.fromEntries(Object.entries(ud).filter(([, v]) => v !== undefined && v !== ''));
}

/**
 * Envoie un événement à Meta. `req` (visiteur présent) ou `visitor` (infos gardées, ex. confirmation par l'admin).
 * Renvoie { ok, error?, skipped? } et ne lève jamais d'erreur.
 */
export async function sendMetaEvent({ req, visitor, eventName, eventId, sourceUrl, user, customData, eventTime }) {
  const m = meta();
  if (!metaEnabled()) return { ok: false, skipped: true, error: 'META_CAPI_TOKEN manquant' };
  const v = visitor || (req ? visitorInfo(req) : {});
  const body = {
    data: [{
      event_name: eventName,
      event_time: Math.floor((eventTime ? new Date(eventTime) : new Date()).getTime() / 1000),
      event_id: eventId,
      action_source: 'website',
      event_source_url: sourceUrl || v.sourceUrl || config.siteUrl,
      user_data: userData(user, v),
      custom_data: customData,
    }],
    ...(m.testCode && { test_event_code: m.testCode }),
  };
  try {
    const r = await fetch(`https://graph.facebook.com/${m.version}/${m.pixelId}/events?access_token=${encodeURIComponent(m.token)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: j.error?.message || `HTTP ${r.status}` };
    return { ok: true, received: j.events_received };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/** event_id d'une réservation : le même côté navigateur (fbq) et côté serveur */
export const bookingEventId = (b) => b.meta?.eventId || `order_${b._id}`;

/**
 * « Purchase » quand une réservation est confirmée (à la création si confirmation immédiate, sinon par l'admin).
 * Envoyé une seule fois, et seulement si le visiteur avait accepté les cookies au moment de réserver.
 */
export async function trackPurchase(b) {
  if (!b?.meta?.consent || b.meta.purchaseSentAt || !metaEnabled()) return null;
  const [first, ...rest] = String(b.customer?.name || '').trim().split(/\s+/);
  const r = await sendMetaEvent({
    visitor: b.meta,
    eventName: 'Purchase',
    eventId: bookingEventId(b),
    sourceUrl: b.meta.sourceUrl || `${config.siteUrl}/${b.lang || 'en'}/cart`,
    user: { email: b.customer?.email, phone: b.customer?.phone, firstName: first, lastName: rest.join(' '), country: b.customer?.nationality, externalId: b.customer?.email },
    customData: {
      value: b.totalEur, currency: 'EUR', order_id: b.ref,
      content_ids: (b.items || []).map((i) => String(i.excursion || i.transfer?.vehicle || i.type)),
      content_type: 'product',
      num_items: (b.items || []).length,
    },
  });
  await Booking.updateOne({ _id: b._id }, r.ok
    ? { $set: { 'meta.purchaseSentAt': new Date() }, $unset: { 'meta.error': 1 } }
    : { $set: { 'meta.error': r.error } }).catch(() => {});
  if (!r.ok) console.error('[meta capi]', b.ref, r.error);
  return r;
}
