import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeExcursionPrice } from '../src/lib/pricing.js';
import { CHILD_POLICY } from '../src/services/oneTimeUpdates.js';

test('politique enfants : 1–4 ans gratuit, 5–12 ans −50 %', () => {
  const exc = { pricing: { mode: 'per_person', seasons: { low: { adult: 40 }, mid: { adult: 40 }, high: { adult: 40 } }, ...CHILD_POLICY } };
  const r = computeExcursionPrice(exc, { date: '2026-12-10', participants: { adult: 2, child: 1, infant: 1 } });
  assert.equal(r.subtotalEur, 100); // 2 × 40 + 1 × 20 + 1 × 0
  const child = r.lines.find((l) => l.key === 'child');
  const infant = r.lines.find((l) => l.key === 'infant');
  assert.equal(child.unit, 20);
  assert.equal(infant.unit, 0);
});

test('transferts : prix du véhicule réduit selon les enfants', async () => {
  const { computeTransferQuotes, transferChildShare } = await import('../src/lib/pricing.js');
  assert.equal(transferChildShare({ adult: 2, child: 1, infant: 1 }), 2.5 / 3);
  assert.equal(transferChildShare({ adult: 2, infant: 2 }), 1); // petits enfants : 0, aucun effet
  assert.equal(transferChildShare({ adult: 0, child: 2 }), 1);
  const cfg = { grid: [{ fromZone: 'a', toZone: 'b', vehicle: 'sedan', price: 40 }], vehicles: [{ key: 'sedan', maxPassengers: 4 }] };
  const [q] = computeTransferQuotes(cfg, { fromZone: 'a', toZone: 'b', datetime: '2026-12-10T12:00', passengers: { adult: 2, child: 1, infant: 1 } });
  assert.equal(q.totalEur, 33.33); // 40 × 2,5 / 3
  assert.deepEqual(q.lines.find((l) => l.key === 'childReduction'), { key: 'childReduction', amount: -6.67 });
  const [adults] = computeTransferQuotes(cfg, { fromZone: 'a', toZone: 'b', datetime: '2026-12-10T12:00', passengers: { adult: 3 } });
  assert.equal(adults.totalEur, 40);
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
