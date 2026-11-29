import { test } from 'node:test';
import assert from 'node:assert/strict';
import { departureAt, isTooLate, latestStart } from '../src/lib/notice.js';

// « Maintenant » = 29 novembre 2026, 15 h en Tunisie
const NOW = Date.parse('2026-11-29T15:00:00+01:00');
const exc = (h, startTimes) => ({ availability: { minNoticeHours: h }, startTimes });

test('départ à l’heure de Tunisie, quelle que soit l’heure du serveur', () => {
  assert.equal(departureAt('2026-11-30', '08:00').toISOString(), '2026-11-30T07:00:00.000Z');
  assert.equal(departureAt('2026-11-30', '7:30').toISOString(), '2026-11-30T06:30:00.000Z');
  assert.equal(latestStart(exc(12, ['14:00', '08:00'])), '14:00');
  assert.equal(latestStart({}), '08:00');
});

test('réservation la veille', () => {
  // Avant : 24 h jusqu'à 8 h → demain impossible à 15 h
  assert.equal(isTooLate(exc(24, ['08:00']), '2026-11-30', null, NOW), true);
  // 12 h : départ demain 8 h, réservable jusqu'à ce soir 20 h
  assert.equal(isTooLate(exc(12, ['08:00']), '2026-11-30', null, NOW), false);
  assert.equal(isTooLate(exc(12, ['08:00']), '2026-11-30', null, Date.parse('2026-11-29T20:30:00+01:00')), true);
  // Départ l'après-midi : la dernière heure compte pour le calendrier
  assert.equal(isTooLate(exc(24, ['08:00', '16:00']), '2026-11-30', null, NOW), false);
  // L'heure choisie compte au moment de la réservation
  assert.equal(isTooLate(exc(24, ['08:00', '16:00']), '2026-11-30', '08:00', NOW), true);
  // 0 h : jusqu'au départ ; aujourd'hui déjà passé
  assert.equal(isTooLate(exc(0), '2026-11-29', '16:00', NOW), false);
  assert.equal(isTooLate(exc(0), '2026-11-29', '08:00', NOW), true);
  // Valeur par défaut : 6 h → demain 8 h réservable jusqu'à cette nuit 2 h
  assert.equal(isTooLate({}, '2026-11-30', '08:00', NOW), false);
  assert.equal(isTooLate({}, '2026-11-30', '08:00', Date.parse('2026-11-30T01:30:00+01:00')), false);
  assert.equal(isTooLate({}, '2026-11-30', '08:00', Date.parse('2026-11-30T02:30:00+01:00')), true);
});
