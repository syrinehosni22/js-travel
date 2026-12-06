import { describe, it, expect } from 'vitest';
import { isContactWhatsApp, newEventId } from './metaTrack.js';

describe('metaTrack', () => {
  it('reconnaît les liens WhatsApp vers l’agence, pas les liens de partage', () => {
    expect(isContactWhatsApp('https://wa.me/21624500358?text=Bonjour')).toBe(true);
    expect(isContactWhatsApp('https://api.whatsapp.com/send?phone=21624500358&text=x')).toBe(true);
    expect(isContactWhatsApp('https://wa.me/?text=https%3A%2F%2Fjstraveltrip.com')).toBe(false);
    expect(isContactWhatsApp('https://jstraveltrip.com/fr/contact')).toBe(false);
  });
  it('event_id unique, préfixé par l’événement', () => {
    const a = newEventId('Lead'); const b = newEventId('Lead');
    expect(a).toMatch(/^lead_/); expect(a).not.toBe(b);
  });
});
