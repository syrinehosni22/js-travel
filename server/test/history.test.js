import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookingChanges, sendResult } from '../src/services/history.js';

test('bookingChanges : liste les champs modifiés avec ancienne et nouvelle valeur', () => {
  const before = { status: 'new', customer: { name: 'Ana', phone: '+216 1', hotel: '' }, items: [{ _id: 'i1', title: 'Sahara', date: '2026-12-10', driver: null }] };
  const after = { status: 'confirmed', customer: { name: 'Ana', phone: '+216 2', hotel: 'Riu' }, items: [{ _id: 'i1', title: 'Sahara', date: '2026-12-11', driver: 'd1' }] };
  assert.deepEqual(bookingChanges(before, after, { d1: 'Sami' }), [
    'Téléphone : +216 1 → +216 2', 'Hôtel : — → Riu', 'Statut : Nouvelle → Confirmée',
    'Sahara — date : 2026-12-10 → 2026-12-11', 'Sahara — chauffeur : — → Sami',
  ]);
  assert.deepEqual(bookingChanges(before, before), []);
});

test('sendResult : texte lisible du résultat d’un envoi', () => {
  assert.equal(sendResult('E-mail équipe', { ok: true, to: 'booking@x.com' }), 'E-mail équipe (booking@x.com) : envoyé');
  assert.equal(sendResult('E-mail', { ok: false, error: 'SMTP' }), 'E-mail : non envoyé (SMTP)');
  assert.equal(sendResult('WhatsApp équipe', []), 'WhatsApp équipe : aucun destinataire');
  assert.equal(sendResult('WhatsApp équipe', [{ phone: '216', ok: true }]), 'WhatsApp équipe 216 : envoyé');
});
