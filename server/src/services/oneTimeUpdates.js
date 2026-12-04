import { Settings, Excursion } from '../models/index.js';

/** Politique enfants de toutes les excursions : 1–4 ans gratuit, 5 ans et plus plein tarif */
export const CHILD_POLICY = { childDiscount: 0, infantDiscount: 1, childAges: [5, 12], infantAges: [1, 4] };

const UPDATES = [
  {
    id: 'child-prices-2026-12',
    async run() {
      const set = Object.fromEntries(Object.entries(CHILD_POLICY).map(([k, v]) => [`pricing.${k}`, v]));
      const r = await Excursion.updateMany({}, { $set: set });
      return `${r.modifiedCount} excursion(s) : 1–4 ans gratuit, 5–12 ans −50 %`;
    },
  },
  {
    // Réduction enfant annulée : les 5 ans et plus paient le plein tarif ; les 1–4 ans restent gratuits
    id: 'child-full-price-2026-12',
    async run() {
      const r = await Excursion.updateMany({}, { $set: { 'pricing.childDiscount': 0 } });
      return `${r.modifiedCount} excursion(s) : enfants 5 ans et plus au plein tarif`;
    },
  },
];

/** Au démarrage : chaque mise à jour n'est appliquée qu'une fois (les réglages faits ensuite dans l'admin sont gardés) */
export async function runOneTimeUpdates() {
  const s = await Settings.findOne().select('appliedUpdates').lean();
  const done = new Set(s?.appliedUpdates || []);
  for (const u of UPDATES) {
    if (done.has(u.id)) continue;
    const msg = await u.run();
    await Settings.updateOne({}, { $addToSet: { appliedUpdates: u.id } }, { upsert: true });
    console.log(`[mise à jour] ${u.id} — ${msg}`);
  }
}
