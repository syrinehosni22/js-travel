import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizePhone, countryFromPhone } from '../src/lib/dial.js';

test('indicatifs : fichiers client et serveur identiques', () => {
  assert.equal(readFileSync(new URL('../src/lib/dial.js', import.meta.url), 'utf8'), readFileSync(new URL('../../client/src/lib/dial.js', import.meta.url), 'utf8'));
});

test('numéro enregistré au format international d’après le pays', () => {
  assert.equal(normalizePhone('06 12 34 56 78', 'FR'), '+33 6 12 34 56 78');
  assert.equal(normalizePhone('24 500 358', 'TN'), '+216 24 500 358');
  assert.equal(normalizePhone('0021624500358', 'FR'), '+21624500358');
  assert.equal(normalizePhone('+44 7700 900123', 'TN'), '+44 7700 900123');
  assert.equal(normalizePhone('06 1234 5678', 'IT'), '+39 06 1234 5678');
  assert.equal(normalizePhone('24500358'), '24500358');   // pays inconnu : inchangé
  assert.equal(normalizePhone('', 'TN'), '');
  assert.equal(countryFromPhone('+216 24 500 358'), 'TN');
});
