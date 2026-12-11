import { test } from 'node:test';
import assert from 'node:assert/strict';
import { excursionLangs, postLangs, routeLangs } from '../src/services/indexable.js';

test('excursion : seules les langues vraiment traduites sont indexables', () => {
  const e = {
    publishedLangs: ['en', 'fr', 'de', 'it', 'es'],
    slug: { en: 'carthage', fr: 'carthage', de: 'karthago', it: 'cartagine', es: 'cartago' },
    title: { en: 'Carthage', fr: 'Carthage', de: 'Karthago', it: 'Cartagine', es: '' },
    description: { en: '<p>Visit</p>', fr: 'Visite', de: '<p> </p>', it: '' },
    summary: { it: 'Visita' },
    seo: { fr: { index: false } },
  };
  // fr : noindex demandé ; de : description vide ; es : titre vide
  assert.deepEqual(excursionLangs(e), ['en', 'it']);
});

test('articles et trajets', () => {
  assert.deepEqual(postLangs({ slug: { en: 'a', fr: 'b' }, title: { en: 'A', fr: 'B' }, body: { en: 'x' } }), ['en']);
  assert.deepEqual(routeLangs({ slug: { en: 'a', de: 'b' }, title: { en: 'A' } }), ['en']);
});

test('robots.txt : /api/ ouvert à Google (sauf l’admin)', async () => {
  const express = (await import('express')).default;
  const { default: seo } = await import('../src/routes/seo.js');
  const app = express(); app.use(seo);
  const srv = app.listen(0);
  try {
    const txt = await (await fetch(`http://127.0.0.1:${srv.address().port}/robots.txt`)).text();
    assert.doesNotMatch(txt, /Disallow: \/api\/\n/);
    assert.match(txt, /Disallow: \/api\/admin\//);
    assert.match(txt, /Disallow: \/admin/);
  } finally { srv.close(); }
});
