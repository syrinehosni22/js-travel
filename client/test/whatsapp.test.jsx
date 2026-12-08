/** Boutons WhatsApp : logo + « Réserver via WhatsApp », message pré-rempli. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import '../src/i18n.js';
import App from '../src/App.jsx';

const settings = { calendar: { seasons: [] }, contact: { whatsapp: '+216 24 500 358' }, social: {}, fx: { EUR: 1 }, faq: [], seoHome: {} };

beforeEach(() => {
  localStorage.clear();
  global.fetch = vi.fn(async (url) => {
    const p = String(url).split('?')[0];
    const body = p === '/api/settings' ? settings : p === '/api/excursions' || p === '/api/posts' ? [] : undefined;
    return { ok: body !== undefined, status: body ? 200 : 404, headers: { get: () => 'application/json' }, json: async () => body ?? {} };
  });
  window.scrollTo = () => {};
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

describe('boutons WhatsApp', () => {
  it('accueil : logo et libellé « Réserver via WhatsApp » sur chaque bouton', async () => {
    render(<HelmetProvider><MemoryRouter initialEntries={['/fr']}><App /></MemoryRouter></HelmetProvider>);
    await waitFor(() => expect(document.querySelectorAll('a[href^="https://wa.me/21624500358"]').length).toBeGreaterThanOrEqual(3));
    const links = [...document.querySelectorAll('a[href^="https://wa.me/21624500358"]')];
    for (const a of links) {
      expect(a.querySelector('svg path')).not.toBeNull();
      expect(a.textContent.trim() || a.getAttribute('aria-label')).toBe('Réserver via WhatsApp');
    }
    expect(decodeURIComponent(links[0].href)).toContain('je souhaite réserver');
  });
});

describe('page Excursions', () => {
  it('bouton « Réserver via WhatsApp » sous le titre', async () => {
    render(<HelmetProvider><MemoryRouter initialEntries={['/fr/excursions']}><App /></MemoryRouter></HelmetProvider>);
    await waitFor(() => expect(document.querySelector('.page-head a[href^="https://wa.me/21624500358"]')).not.toBeNull());
    const a = document.querySelector('.page-head a[href^="https://wa.me/21624500358"]');
    expect(a.textContent).toBe('Réserver via WhatsApp');
    expect(a.querySelector('svg')).not.toBeNull();
  });
});
