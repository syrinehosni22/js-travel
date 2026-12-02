import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixText, fixObject } from '../src/services/textFixes.js';

test('fixText : « seul ou en groupe », sans toucher aux autres « seule »', () => {
  assert.equal(fixText('100 % privé, seule ou en groupe'), '100 % privé, seul ou en groupe');
  assert.equal(fixText('Seule ou en groupe, paiement sur place'), 'Seul ou en groupe, paiement sur place');
  assert.equal(fixText('que vous voyagiez seule ou en groupe'), 'que vous voyagiez seul ou en groupe');
  assert.equal(fixText('une seule demande · seule cité punique'), 'une seule demande · seule cité punique');
  assert.equal(fixText('Accepteur'), 'Accepter');
});

test('fixObject : chemins des champs à corriger', () => {
  assert.deepEqual(fixObject({ _id: 'x', about: { text: { fr: 'seule ou en groupe', en: 'alone' } }, faq: [{ a: 'Seule ou en groupe' }] }),
    { 'about.text.fr': 'seul ou en groupe', 'faq.0.a': 'Seul ou en groupe' });
});
