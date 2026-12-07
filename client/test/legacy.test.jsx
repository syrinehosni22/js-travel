/** Anciennes adresses (avant les préfixes de langue) : redirection vers la même page, jamais vers l'accueil. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import '../src/i18n.js';
import App from '../src/App.jsx';
import { legacyTarget } from '../src/lib/legacy.js';

describe('legacyTarget', () => {
  it('ajoute la langue du visiteur aux adresses sans préfixe', () => {
    expect(legacyTarget('/contact', 'it')).toBe('/it/contatti');
    expect(legacyTarget('/excursions', 'fr')).toBe('/fr/excursions');
    expect(legacyTarget('/excursions/day-trip-bulla-regia-dougga', 'en')).toBe('/en/excursions/day-trip-bulla-regia-dougga');
    expect(legacyTarget('/transferts/aeroport', 'de')).toBe('/de/transfers/aeroport');
  });
  it('traduit un segment d\'une autre langue', () => {
    expect(legacyTarget('/fr/transfers')).toBe('/fr/transferts');
    expect(legacyTarget('/de/excursions/karthago')).toBe('/de/ausfluege/karthago');
  });
  it('retire le slash final', () => {
    expect(legacyTarget('/fr/')).toBe('/fr');
    expect(legacyTarget('/fr/excursions/')).toBe('/fr/excursions');
  });
  it('laisse les bonnes adresses et les inconnues', () => {
    expect(legacyTarget('/fr/transferts')).toBeNull();
    expect(legacyTarget('/de/transfers')).toBeNull();
    expect(legacyTarget('/fr')).toBeNull();
    expect(legacyTarget('/xx/nimportequoi')).toBeNull();
    expect(legacyTarget('/fr/inconnu')).toBeNull();
  });
});

describe('routeur', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('lang', 'fr');
    global.fetch = vi.fn(async () => ({ ok: false, status: 404, headers: { get: () => 'application/json' }, json: async () => ({}) }));
    window.scrollTo = () => {};
    window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  });
  let current;
  function Where() { current = useLocation().pathname; return null; }
  const renderAt = (url) => render(<HelmetProvider><MemoryRouter initialEntries={[url]}><App /><Where /></MemoryRouter></HelmetProvider>);

  it('ancienne fiche excursion → même fiche avec préfixe (pas l\'accueil)', async () => {
    renderAt('/excursions/day-trip-bulla-regia-dougga');
    await waitFor(() => expect(current).toBe('/fr/excursions/day-trip-bulla-regia-dougga'));
  });
  it('adresse inconnue → page 404 en noindex, sans redirection vers l\'accueil', async () => {
    renderAt('/xx/nimportequoi');
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex'));
    expect(current).toBe('/xx/nimportequoi');
    expect(document.body.textContent).toContain('404');
  });
});
