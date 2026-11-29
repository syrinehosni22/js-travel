/**
 * Délai minimum de réservation d'une excursion.
 * Le délai est compté jusqu'à l'heure réelle de départ (heure de Tunisie), pas jusqu'à 8 h fixe
 * ni à l'heure du serveur : avec 6 h (valeur par défaut), une excursion qui part demain à 8 h se réserve
 * jusqu'à cette nuit 2 h ; avec 12 h, jusqu'à ce soir 20 h.
 */
export const TUNISIA_OFFSET = '+01:00';   // la Tunisie n'a pas d'heure d'été
/** Délai par défaut : réservable la veille, jusque dans la nuit */
export const DEFAULT_NOTICE_HOURS = 6;

const hhmm = (t) => (/^\d{1,2}:\d{2}$/.test(String(t || '').trim()) ? String(t).trim().padStart(5, '0') : null);

/** Heure de départ : celle choisie par le client, sinon la plus tardive de l'excursion, sinon 8 h */
export function departureAt(date, time) {
  return new Date(`${date}T${hhmm(time) || '08:00'}:00${TUNISIA_OFFSET}`);
}

export function latestStart(excursion) {
  const times = (excursion?.startTimes || []).map(hhmm).filter(Boolean).sort();
  return times.at(-1) || '08:00';
}

/** Trop tard pour réserver ce départ ? */
export function isTooLate(excursion, date, time, now = Date.now()) {
  const hours = excursion?.availability?.minNoticeHours ?? DEFAULT_NOTICE_HOURS;
  return (departureAt(date, time || latestStart(excursion)) - now) / 3600000 < hours;
}
