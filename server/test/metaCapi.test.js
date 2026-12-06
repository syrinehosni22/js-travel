import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { cookies, hasConsent, visitorInfo, userData, sendMetaEvent } from '../src/services/metaCapi.js';

const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
const req = (headers = {}, ip = '1.2.3.4') => ({ headers, ip, get: (h) => headers[h.toLowerCase()] });

test('cookies et consentement', () => {
  const r = req({ cookie: 'consent=granted; _fbp=fb.1.1.123; _fbc=fb.1.1.abc' });
  assert.deepEqual(cookies(r), { consent: 'granted', _fbp: 'fb.1.1.123', _fbc: 'fb.1.1.abc' });
  assert.equal(hasConsent(r), true);
  assert.equal(hasConsent(req({ cookie: 'consent=denied' })), false);
  assert.equal(hasConsent(req({})), false);
});

test('visitorInfo : IP, navigateur, _fbp/_fbc, fbclid de secours', () => {
  const v = visitorInfo(req({ cookie: '_fbp=fb.1.1.123', 'user-agent': 'UA', referer: 'https://jstraveltrip.com/en/cart?fbclid=XYZ' }));
  assert.equal(v.ip, '1.2.3.4');
  assert.equal(v.ua, 'UA');
  assert.equal(v.fbp, 'fb.1.1.123');
  assert.match(v.fbc, /^fb\.1\.\d+\.XYZ$/);
});

test('userData : données hachées et normalisées', () => {
  const u = userData({ email: ' Ana@Mail.com ', phone: '+216 24 500 358', name: 'Ana Ben Ali', country: 'TN' }, { ip: '1.2.3.4', ua: 'UA', fbp: 'p' });
  assert.deepEqual(u.em, [sha('ana@mail.com')]);
  assert.deepEqual(u.ph, [sha('21624500358')]);
  assert.equal(u.fn, sha('ana'));
  assert.equal(u.ln, sha('ben ali'));
  assert.deepEqual(u.country, [sha('tn')]);
  assert.equal(u.client_ip_address, '1.2.3.4');
  assert.equal(u.fbc, undefined);
});

test('sendMetaEvent : rien sans jeton, appel Graph avec jeton', async () => {
  delete process.env.META_CAPI_TOKEN;
  assert.equal((await sendMetaEvent({ eventName: 'Purchase', eventId: 'order_1' })).skipped, true);
  process.env.META_CAPI_TOKEN = 'tok'; process.env.META_PIXEL_ID = '42';
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, opts) => { calls.push({ url, body: JSON.parse(opts.body) }); return { ok: true, json: async () => ({ events_received: 1 }) }; };
  try {
    const r = await sendMetaEvent({ visitor: { ip: '1.2.3.4', ua: 'UA' }, eventName: 'Purchase', eventId: 'order_1', user: { email: 'a@b.c' }, customData: { value: 10, currency: 'EUR' } });
    assert.equal(r.ok, true);
    assert.match(calls[0].url, /graph\.facebook\.com\/v\d+\.\d+\/42\/events\?access_token=tok/);
    const e = calls[0].body.data[0];
    assert.equal(e.event_name, 'Purchase');
    assert.equal(e.event_id, 'order_1');
    assert.equal(e.action_source, 'website');
    assert.deepEqual(e.custom_data, { value: 10, currency: 'EUR' });
  } finally { globalThis.fetch = orig; delete process.env.META_CAPI_TOKEN; delete process.env.META_PIXEL_ID; }
});
