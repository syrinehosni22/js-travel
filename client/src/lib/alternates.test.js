import { describe, it, expect } from 'vitest';
import { browserLang } from './alternates.js';

describe('browserLang', () => {
  const L = ['en', 'fr', 'de', 'it', 'es'];
  it('prend la première langue du navigateur proposée par le site', () => {
    expect(browserLang(L, { languages: ['de-AT', 'en-US'] })).toBe('de');
    expect(browserLang(L, { languages: ['ar-TN', 'fr-FR'] })).toBe('fr');
  });
  it('aucune langue du site : null', () => {
    expect(browserLang(L, { languages: ['ar', 'ru'] })).toBe(null);
    expect(browserLang(L, { language: 'es-MX' })).toBe('es');
  });
});
