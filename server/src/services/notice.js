import { Excursion, Settings } from '../models/index.js';
import { DEFAULT_NOTICE_HOURS } from '../lib/notice.js';

/**
 * Une seule fois : les excursions enregistrées avec 24 h ou 48 h de délai (anciens réglages)
 * passent à 6 h, pour qu'on puisse réserver le lendemain, même dans la nuit.
 * Ensuite, la valeur choisie dans l'admin (onglet Disponibilités) est respectée.
 */
export async function lowerExcursionNoticeOnce() {
  const s = await Settings.findOne().select('migrations').lean();
  if (s?.migrations?.notice6) return 0;
  const r = await Excursion.updateMany(
    { $or: [{ 'availability.minNoticeHours': { $gt: DEFAULT_NOTICE_HOURS } }, { 'availability.minNoticeHours': { $exists: false } }] },
    { $set: { 'availability.minNoticeHours': DEFAULT_NOTICE_HOURS } },
  );
  await Settings.updateOne({}, { $set: { 'migrations.notice6': new Date() } }, { upsert: true });
  console.log(`[réservations] délai minimum ramené à ${DEFAULT_NOTICE_HOURS} h pour ${r.modifiedCount} excursion(s)`);
  return r.modifiedCount;
}
