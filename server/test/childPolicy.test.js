import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeExcursionPrice } from '../src/lib/pricing.js';
import { CHILD_POLICY } from '../src/services/oneTimeUpdates.js';

test('politique enfants : 1–4 ans gratuit, 5 ans et plus plein tarif', () => {
  const exc = { pricing: { mode: 'per_person', seasons: { low: { adult: 40 }, mid: { adult: 40 }, high: { adult: 40 } }, ...CHILD_POLICY } };
  const r = computeExcursionPrice(exc, { date: '2026-12-10', participants: { adult: 2, child: 1, infant: 1 } });
  assert.equal(r.subtotalEur, 120); // 2 × 40 + 1 × 40 + 1 × 0
  assert.equal(r.lines.find((l) => l.key === 'child').unit, 40);
  assert.equal(r.lines.find((l) => l.key === 'infant').unit, 0);
});

test('transferts : pas de réduction enfant, petits enfants non comptés', async () => {
  const { computeTransferQuotes, transferChildShare } = await import('../src/lib/pricing.js');
  assert.equal(transferChildShare({ adult: 2, child: 1, infant: 1 }), 1);
  const cfg = { grid: [{ fromZone: 'a', toZone: 'b', vehicle: 'sedan', price: 40 }], vehicles: [{ key: 'sedan', maxPassengers: 4 }] };
  const [q] = computeTransferQuotes(cfg, { fromZone: 'a', toZone: 'b', datetime: '2026-12-10T12:00', passengers: { adult: 2, child: 1, infant: 1 } });
  assert.equal(q.totalEur, 40);
  assert.equal(q.lines.find((l) => l.key === 'childReduction'), undefined);
});

test('petits enfants : jamais comptés comme personne (véhicule, tranche, groupe)', async () => {
  const { computeTransferQuotes, computeExcursionPrice } = await import('../src/lib/pricing.js');
  const cfg = { grid: [{ fromZone: 'a', toZone: 'b', vehicle: 'sedan', price: 40 }, { fromZone: 'a', toZone: 'b', vehicle: 'van', price: 60 }],
    vehicles: [{ key: 'sedan', maxPassengers: 4 }, { key: 'van', minPassengers: 5, maxPassengers: 8 }] };
  const q = computeTransferQuotes(cfg, { fromZone: 'a', toZone: 'b', datetime: '2026-12-10T12:00', passengers: { adult: 4, infant: 2 } });
  assert.deepEqual(q.map((x) => [x.vehicle, x.totalEur]), [['sedan', 40]]);   // 4 personnes, pas 6
  const veh = { pricing: { mode: 'per_vehicle', vehicle: { capacity: 4 }, seasons: { mid: { vehicle: 100 }, low: { vehicle: 100 }, high: { vehicle: 100 } } } };
  assert.equal(computeExcursionPrice(veh, { date: '2026-12-10', participants: { adult: 4, infant: 1 } }).totalEur, 100);   // 1 véhicule
});
