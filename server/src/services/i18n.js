/** Textes des e-mails, WhatsApp et bons PDF, dans les 5 langues (§6). */
const T = {
  en: {
    received: 'Booking request received', confirmed: 'Booking confirmed', cancelled: 'Booking cancelled', reminder: 'See you tomorrow!',
    review: 'How was your trip?', hello: 'Hello', ref: 'Booking reference', total: 'Total to pay on site',
    pending: 'Our team will confirm within a few hours.', manage: 'View or cancel your booking',
    voucher: 'Voucher', extras: 'Extras', guide: 'Guide', transferFrom: 'Travel from', ttc: 'incl. taxes', pickup: 'Pick-up', dropoff: 'Drop-off', flight: 'flight', date: 'Date', people: 'Participants', driver: 'Driver', vehicle: 'Vehicle', discount: 'Discount',
    reviewAsk: 'Your opinion helps other travellers. Could you leave us a review?', thanks: 'Thank you!',
    adults: 'adults', children: 'children', infants: 'young children', adult: 'adult', child: 'child', infant: 'young child', payOnSite: 'Payment on site on the day of the service',
  },
  fr: {
    received: 'Demande de réservation reçue', confirmed: 'Réservation confirmée', cancelled: 'Réservation annulée', reminder: 'À demain !',
    review: 'Votre excursion s’est bien passée ?', hello: 'Bonjour', ref: 'Référence', total: 'Total à régler sur place',
    pending: 'Notre équipe confirme votre demande sous quelques heures.', manage: 'Voir ou annuler ma réservation',
    voucher: 'Bon de réservation', extras: 'Extras', guide: 'Guide', transferFrom: 'Déplacement depuis', ttc: 'TTC', pickup: 'Prise en charge', dropoff: 'Destination', flight: 'vol', date: 'Date', people: 'Participants', driver: 'Chauffeur', vehicle: 'Véhicule', discount: 'Remise',
    reviewAsk: 'Votre avis aide d’autres voyageurs. Pouvez-vous nous en laisser un ?', thanks: 'Merci !',
    adults: 'adultes', children: 'enfants', infants: 'petits enfants', adult: 'adulte', child: 'enfant', infant: 'petit enfant', payOnSite: 'Paiement sur place le jour de la prestation',
  },
  de: {
    received: 'Buchungsanfrage erhalten', confirmed: 'Buchung bestätigt', cancelled: 'Buchung storniert', reminder: 'Bis morgen!',
    review: 'Wie war Ihr Ausflug?', hello: 'Hallo', ref: 'Buchungsnummer', total: 'Vor Ort zu zahlen',
    pending: 'Unser Team bestätigt innerhalb weniger Stunden.', manage: 'Buchung ansehen oder stornieren',
    voucher: 'Gutschein', extras: 'Extras', guide: 'Reiseleiter', transferFrom: 'Anfahrt ab', ttc: 'inkl. Steuern', pickup: 'Abholung', dropoff: 'Ziel', flight: 'Flug', date: 'Datum', people: 'Teilnehmer', driver: 'Fahrer', vehicle: 'Fahrzeug', discount: 'Rabatt',
    reviewAsk: 'Ihre Meinung hilft anderen Reisenden. Hinterlassen Sie uns eine Bewertung?', thanks: 'Danke!',
    adults: 'Erwachsene', children: 'Kinder', infants: 'Kleinkinder', adult: 'Erwachsener', child: 'Kind', infant: 'Kleinkind', payOnSite: 'Zahlung vor Ort am Tag der Leistung',
  },
  it: {
    received: 'Richiesta di prenotazione ricevuta', confirmed: 'Prenotazione confermata', cancelled: 'Prenotazione annullata', reminder: 'A domani!',
    review: 'Com’è andata l’escursione?', hello: 'Ciao', ref: 'Codice prenotazione', total: 'Totale da pagare sul posto',
    pending: 'Il nostro team conferma entro poche ore.', manage: 'Vedi o annulla la prenotazione',
    voucher: 'Voucher', extras: 'Extra', guide: 'Guida', transferFrom: 'Spostamento da', ttc: 'tasse incluse', pickup: 'Ritiro', dropoff: 'Destinazione', flight: 'volo', date: 'Data', people: 'Partecipanti', driver: 'Autista', vehicle: 'Veicolo', discount: 'Sconto',
    reviewAsk: 'La tua opinione aiuta altri viaggiatori. Ci lasci una recensione?', thanks: 'Grazie!',
    adults: 'adulti', children: 'bambini', infants: 'bambini piccoli', adult: 'adulto', child: 'bambino', infant: 'bambino piccolo', payOnSite: 'Pagamento sul posto il giorno del servizio',
  },
  es: {
    received: 'Solicitud de reserva recibida', confirmed: 'Reserva confirmada', cancelled: 'Reserva cancelada', reminder: '¡Hasta mañana!',
    review: '¿Qué tal la excursión?', hello: 'Hola', ref: 'Referencia', total: 'Total a pagar en destino',
    pending: 'Nuestro equipo confirmará en pocas horas.', manage: 'Ver o cancelar mi reserva',
    voucher: 'Bono', extras: 'Extras', guide: 'Guía', transferFrom: 'Desplazamiento desde', ttc: 'impuestos incluidos', pickup: 'Recogida', dropoff: 'Destino', flight: 'vuelo', date: 'Fecha', people: 'Participantes', driver: 'Conductor', vehicle: 'Vehículo', discount: 'Descuento',
    reviewAsk: 'Tu opinión ayuda a otros viajeros. ¿Nos dejas una reseña?', thanks: '¡Gracias!',
    adults: 'adultos', children: 'niños', infants: 'niños pequeños', adult: 'adulto', child: 'niño', infant: 'niño pequeño', payOnSite: 'Pago en destino el día del servicio',
  },
};
export const t = (lang, key) => (T[lang] || T.en)[key] || T.en[key] || key;
