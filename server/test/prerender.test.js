import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePage, preferredLang, renderHtml, PAGE_TEXT } from '../src/services/prerender.js';

test('langue préférée du visiteur (Accept-Language)', () => {
  assert.equal(preferredLang('fr-FR,fr;q=0.9,en;q=0.8'), 'fr');
  assert.equal(preferredLang('ar-TN,ar;q=0.9,de;q=0.5'), 'de');
  assert.equal(preferredLang(''), 'en');       // Googlebot : x-default
});

test('adresses : pages, redirections et 404', () => {
  assert.deepEqual(resolvePage('/', 'fr'), { redirect: '/fr' });
  assert.deepEqual(resolvePage('/contact', 'it'), { redirect: '/it/contatti' });
  assert.deepEqual(resolvePage('/fr/transfers'), { redirect: '/fr/transferts', permanent: true });
  assert.deepEqual(resolvePage('/fr/transferts'), { lang: 'fr', key: 'transfers', slug: undefined });
  assert.deepEqual(resolvePage('/de/ausfluege/karthago'), { lang: 'de', key: 'excursions', slug: 'karthago' });
  assert.equal(resolvePage('/es/contacto').key, 'contact');
  assert.equal(resolvePage('/fr/inconnu').key, 'notFound');
  assert.equal(resolvePage('/fr/contact/extra').key, 'notFound');
  assert.equal(resolvePage('/fr/panier').key, 'cart');
  assert.equal(PAGE_TEXT.fr.transfers, 'Transferts privés');
});

test('HTML de la page : langue, titre, description, canonical, hreflang et contenu', () => {
  const tpl = '<!doctype html>\n<html lang="en">\n<head>\n  <title>Old</title>\n  <meta name="description" data-rh="true" content="Ancien">\n</head>\n<body>\n  <div id="root"></div>\n</body></html>';
  const html = renderHtml(tpl, { lang: 'de', title: 'Kontakt | JS Travel Tunisia', description: 'Schreiben Sie uns & wir antworten', h1: 'Kontakt',
    canonical: '/de/kontakt', alternates: { en: '/en/contact', fr: '/fr/contact', de: '/de/kontakt' }, links: [{ href: '/de/ausfluege', text: 'Ausflüge' }] }, 'https://jstraveltrip.com');
  assert.ok(html.includes('<html lang="de"'));
  assert.ok(html.includes('<title>Kontakt | JS Travel Tunisia</title>'));
  assert.ok(html.includes('<meta name="description" content="Schreiben Sie uns &amp; wir antworten" data-rh="true">'));
  assert.ok(html.includes('<link rel="canonical" href="https://jstraveltrip.com/de/kontakt" data-rh="true">'));
  assert.ok(html.includes('hreflang="fr" href="https://jstraveltrip.com/fr/contact"'));
  assert.ok(html.includes('hreflang="x-default" href="https://jstraveltrip.com/en/contact"'));
  assert.ok(html.includes('<div id="root"><main><h1>Kontakt</h1>'));
  assert.ok(html.includes('<a href="/de/ausfluege">Ausflüge</a>'));
  assert.ok(!html.includes('Ancien'));
  assert.ok(!html.includes('noindex'));
  assert.ok(renderHtml(tpl, { lang: 'fr', title: 'x', description: 'y', noindex: true }).includes('<meta name="robots" content="noindex"'));
});

test('accueil : canonical et hreflang sans barre finale, comme le sitemap', async () => {
  const { renderHtml } = await import('../src/services/prerender.js');
  const html = renderHtml('<html lang="en"><head><title>x</title><meta name="description" content=""></head><body><div id="root"></div></body></html>',
    { lang: 'fr', title: 'Accueil', description: 'd', canonical: '/fr', alternates: { en: '/en', fr: '/fr' } }, 'https://jstraveltrip.com');
  assert.match(html, /<link rel="canonical" href="https:\/\/jstraveltrip\.com\/fr"/);
  assert.match(html, /hreflang="x-default" href="https:\/\/jstraveltrip\.com\/en"/);
  assert.doesNotMatch(html, /jstraveltrip\.com\/fr\//);
});
