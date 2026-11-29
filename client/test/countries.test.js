import { describe, it, expect } from 'vitest';
import { dialCode, withDialCode, DIAL } from '../src/lib/countries.js';

describe('indicatif téléphonique selon le pays', () => {
  it('connaît l’indicatif de chaque pays de la liste', () => {
    expect(dialCode('TN')).toBe('+216');
    expect(dialCode('FR')).toBe('+33');
    expect(dialCode('CA')).toBe('+1');
    expect(dialCode('XX')).toBe('');
    expect(Object.keys(DIAL).length).toBeGreaterThan(190);
  });
  it('remplit le champ vide, puis remplace l’indicatif quand le pays change', () => {
    expect(withDialCode('', 'TN')).toBe('+216 ');
    expect(withDialCode('+216 ', 'FR', 'TN')).toBe('+33 ');
    expect(withDialCode('+216 24 500 358', 'FR', 'TN')).toBe('+33 24 500 358');
    expect(withDialCode('+33', 'DE', 'FR')).toBe('+49 ');
  });
  it('ajoute l’indicatif à un numéro local et retire le 0 (sauf Italie)', () => {
    expect(withDialCode('06 12 34 56 78', 'FR')).toBe('+33 6 12 34 56 78');
    expect(withDialCode('24500358', 'TN')).toBe('+216 24500358');
    expect(withDialCode('06 1234 5678', 'IT')).toBe('+39 06 1234 5678');
  });
  it('ne touche pas un numéro international saisi par le client', () => {
    expect(withDialCode('+44 7700 900123', 'FR', 'TN')).toBe('+44 7700 900123');
    expect(withDialCode('0044 7700 900123', 'FR')).toBe('0044 7700 900123');
    // « +2161… » ne doit pas être pris pour l'indicatif +216 suivi d'autre chose
    expect(withDialCode('+21612345', 'FR', 'TN')).toBe('+21612345');
  });
});

import { countryFromPhone } from '../src/lib/countries.js';
describe('pays deviné d’après le numéro', () => {
  it('reconnaît l’indicatif', () => {
    expect(countryFromPhone('+216 24 500 358')).toBe('TN');
    expect(countryFromPhone('0033612345678')).toBe('FR');
    expect(countryFromPhone('+1 514 555 0100')).toBe('US');
    expect(countryFromPhone('+44 7700 900123')).toBe('GB');
    expect(countryFromPhone('24500358')).toBe(null);
  });
});
