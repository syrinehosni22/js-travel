import { Booking } from '../models/index.js';

/** Ajoute des lignes à l'historique d'une réservation sans réécrire le reste du document */
export async function logHistory(bookingId, entries) {
  const list = (Array.isArray(entries) ? entries : [entries]).filter(Boolean).map((e) => ({ at: new Date(), ...e }));
  if (!list.length || !bookingId) return;
  await Booking.updateOne({ _id: bookingId }, { $push: { history: { $each: list } } }).catch((e) => console.error('[historique]', e.message));
}

/** « E-mail client : envoyé » ou « E-mail client : non envoyé (raison) » */
export function sendResult(label, r) {
  if (!r) return `${label} : non envoyé`;
  if (Array.isArray(r)) {
    if (!r.length) return `${label} : aucun destinataire`;
    return r.map((x) => `${label} ${x.phone || ''} : ${x.ok ? 'envoyé' : `non envoyé (${x.error || '?'})`}`.replace(/\s+:/, ' :')).join(' · ');
  }
  return `${label}${r.to ? ` (${r.to})` : ''} : ${r.ok ? 'envoyé' : `non envoyé (${r.error || '?'})`}`;
}

const CUSTOMER_LABELS = { name: 'Nom', email: 'E-mail', phone: 'Téléphone', nationality: 'Pays', hotel: 'Hôtel', city: 'Ville', room: 'Chambre', notes: 'Remarques' };
const ITEM_LABELS = { date: 'date', time: 'heure', status: 'statut', driver: 'chauffeur', vehicle: 'véhicule', vehiclePlate: 'immatriculation' };
const STATUS_FR = { new: 'Nouvelle', confirmed: 'Confirmée', paid_on_site: 'Réglée sur place', completed: 'Terminée', cancelled: 'Annulée', no_show: 'Absent', pending: 'En attente', waitlist: 'Liste d’attente' };
const show = (v) => (v === undefined || v === null || v === '' ? '—' : String(v));

/**
 * Liste lisible des champs modifiés entre deux états d'une réservation.
 * `names` traduit les identifiants de chauffeur et de véhicule en noms.
 */
export function bookingChanges(before, after, names = {}) {
  const out = [];
  const label = (v) => names[String(v)] || STATUS_FR[v] || v;
  for (const [k, l] of Object.entries(CUSTOMER_LABELS)) {
    const a = before.customer?.[k]; const b = after.customer?.[k];
    if (show(a) !== show(b)) out.push(`${l} : ${show(a)} → ${show(b)}`);
  }
  if (before.status !== after.status) out.push(`Statut : ${show(STATUS_FR[before.status] || before.status)} → ${show(STATUS_FR[after.status] || after.status)}`);
  if (show(before.collectedAmount) !== show(after.collectedAmount)) out.push(`Encaissé : ${show(before.collectedAmount)} → ${show(after.collectedAmount)} ${after.collectedCurrency || ''}`.trim());
  for (const it of after.items || []) {
    const old = (before.items || []).find((x) => String(x._id) === String(it._id));
    if (!old) continue;
    for (const [k, l] of Object.entries(ITEM_LABELS)) {
      if (show(old[k]) !== show(it[k])) out.push(`${it.title} — ${l} : ${show(label(old[k]))} → ${show(label(it[k]))}`);
    }
  }
  return out;
}
