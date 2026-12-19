import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { openEventStore } from '../db.js';

const source = readFileSync(new URL('../server.js', import.meta.url), 'utf8');
const slice = (name, prefix = 'function') => {
  const start = source.indexOf(`${prefix} ${name}(`);
  assert.ok(start !== -1, `${name} not found`);
  return source.slice(start, source.indexOf('\n}\n', start) + 3);
};

function makeContext(extra = {}) {
  const context = vm.createContext({
    URL, URLSearchParams, console, Date, encodeURIComponent, createHash,
    localDateKey: () => '2026-12-09',
    addDays: (date) => date,
    ORDER_RECOVERY_MAX_AGE_MS: 7 * 86400000,
    ...extra
  });
  vm.runInContext([
    slice('escapeRegExp'), slice('isPurchaseLineForTransaction'), slice('browserPurchaseSeen'),
    slice('gtagQueryString'), slice('sha256Hex'), slice('sha256PhoneE164'), slice('phoneCallingCode'), slice('forwardOrderToSgtm', 'async function'), slice('recoverOrderPurchase', 'async function'),
    'let orderRecoveryRunning = false;', slice('runOrderRecovery', 'async function')
  ].join('\n'), context);
  return context;
}

const pixelLine = (txn, host = 'happy.vaeyoo.com') =>
  `1.2.3.4 - - [09/Dec/2026:07:59:20 +0600] "POST /g/collect?v=2&tid=G-X&cid=abc&en=purchase&_et=1&dt=Thank%20you&ep.event_id=${txn}&cu=USD&epn.value=1299.95&ep.transaction_id=${txn}&pr1=id1 HTTP/1.1" 200 0 "-" "UA" host="${host}"`;

test('purchase line matcher only matches the exact transaction id and purchase events', () => {
  const ctx = makeContext();
  const match = vm.runInContext('isPurchaseLineForTransaction', ctx);
  assert.equal(match(pixelLine('7945781543201'), '7945781543201'), true);
  assert.equal(match(pixelLine('79457815432019'), '7945781543201'), false);
  assert.equal(match(pixelLine('7945781543201').replace('en=purchase', 'en=add_payment_info'), '7945781543201'), false);
  assert.equal(match(pixelLine('7945781543201').replace('&pr1=id1 HTTP/1.1', ''), '7945781543201'), true);
});

test('event store finds the pixel purchase for the tenant or its shared-log host', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tagioo-recovery-'));
  const store = openEventStore(dir);
  try {
    store.insertLines?.([]);
    const rows = [
      { tenantId: 'shop', workerId: 'w', source: 'access', dateKey: '2026-12-09', line: pixelLine('111') },
      { tenantId: '', workerId: 'w', source: 'access', dateKey: '2026-12-09', line: pixelLine('222') },
      { tenantId: '', workerId: 'w', source: 'access', dateKey: '2026-12-09', line: pixelLine('333', 'other.example.com') },
      { tenantId: 'other', workerId: 'w', source: 'access', dateKey: '2026-12-09', line: pixelLine('444') }
    ];
    for (const row of rows) store.insertLines([row]);
    const ctx = makeContext({ eventStore: store });
    const seen = (txn) => vm.runInContext('browserPurchaseSeen', ctx)('shop', { domain: 'https://happy.vaeyoo.com' }, txn);
    assert.equal(seen('111'), true, 'own tenant line');
    assert.equal(seen('222'), true, 'shared line with own host');
    assert.equal(seen('333'), false, 'shared line from another host');
    assert.equal(seen('444'), false, 'another tenant');
    assert.equal(seen('555'), false, 'never sent');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('recovery hit encodes spaces as %20 and flags the direct Meta send', async () => {
  const requests = [];
  const ctx = makeContext({
    mpClientId: () => '1.2',
    fetch: async (url, init) => { requests.push({ url, init }); return { ok: true, status: 200 }; },
    sendOrderToMetaCapi: async () => true
  });
  const order = { id: '7945781543201', amount: 1299.95, currency: 'USD', pageLocation: 'https://vaeyoo.com/checkouts/x?a=1', items: [{ item_id: '10823748387105', item_name: 'The Collection Snowboard', price: 699.95, quantity: 1 }] };
  await vm.runInContext('recoverOrderPurchase', ctx)({}, order, { domain: 'https://happy.vaeyoo.com', measurementId: 'G-X' });
  assert.equal(requests.length, 1);
  const url = requests[0].url;
  assert.ok(!url.includes('+'), `no form-encoded spaces: ${url}`);
  assert.ok(url.includes('nmThe%20Collection%20Snowboard'));
  const params = new URL(url).searchParams;
  assert.equal(params.get('ep.tagioo_capi_direct'), '1');
  assert.equal(params.get('ep.event_id'), '7945781543201');
  assert.equal(params.get('ep.transaction_id'), '7945781543201');
  assert.equal(params.get('dl'), 'https://vaeyoo.com/checkouts/x?a=1');
});

test('recovery hit lets the container Meta tag send when the direct send failed', async () => {
  const requests = [];
  const ctx = makeContext({
    mpClientId: () => '1.2',
    fetch: async (url) => { requests.push(url); return { ok: true, status: 200 }; },
    sendOrderToMetaCapi: async () => false
  });
  await vm.runInContext('recoverOrderPurchase', ctx)({}, { id: '9', amount: 5, currency: 'USD', items: [] }, { domain: 'https://t.example.com', measurementId: 'G-X' });
  assert.equal(new URL(requests[0]).searchParams.get('ep.tagioo_capi_direct'), null);
});

test('due orders are skipped when the pixel purchase arrived and recovered when it did not', async () => {
  const now = Date.parse('2026-12-09T02:10:00Z');
  const data = {
    tenants: [{ id: 'shop' }],
    orders: [
      { id: 'seen', tenantId: 'shop', createdAt: '2026-12-09T02:00:00Z', recoveryDueAt: '2026-12-09T02:03:00Z', items: [] },
      { id: 'missed', tenantId: 'shop', createdAt: '2026-12-09T02:00:00Z', recoveryDueAt: '2026-12-09T02:03:00Z', items: [] },
      { id: 'later', tenantId: 'shop', createdAt: '2026-12-09T02:09:00Z', recoveryDueAt: '2026-12-09T02:12:00Z', items: [] },
      { id: 'done', tenantId: 'shop', createdAt: '2026-12-09T02:00:00Z', recoveryDueAt: '2026-12-09T02:03:00Z', forwardedToSgtmAt: 'x', items: [] }
    ]
  };
  const sent = [];
  let writes = 0;
  const ctx = makeContext({
    withDbLock: (fn) => fn(),
    readDatabase: async () => ({ available: true, data }),
    writeDatabase: async () => { writes += 1; },
    trackingForContainer: () => ({ domain: 'https://happy.vaeyoo.com', measurementId: 'G-X' }),
    eventStore: { linesMentioning: (needle) => (needle === 'transaction_id=seen' ? [{ tenantId: 'shop', line: pixelLine('seen') }] : []) },
    sendOrderToMetaCapi: async (tenant, order) => { sent.push(`meta:${order.id}`); return true; },
    fetch: async (url) => { sent.push(`gtag:${new URL(url).searchParams.get('ep.transaction_id')}`); return { ok: true }; },
    mpClientId: () => '1.2'
  });
  const result = await vm.runInContext('runOrderRecovery', ctx)(now);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), { sent: 1, skipped: 1 });
  assert.deepEqual(sent, ['meta:missed', 'gtag:missed']);
  assert.equal(writes, 1);
  const byId = Object.fromEntries(data.orders.map((o) => [o.id, o]));
  assert.equal(byId.seen.recoverySkipReason, 'pixel_purchase_seen');
  assert.ok(byId.missed.forwardedToSgtmAt);
  assert.equal(byId.later.forwardedToSgtmAt, undefined);
  assert.equal(byId.later.recoverySkippedAt, undefined);
});

test('rollout gate: only listed tenants (or "*") use the deduplicated recovery', () => {
  const run = (list) => {
    const ctx = vm.createContext({ process: { env: { ORDER_RECOVERY_DEDUP_TENANTS: list } }, String });
    const start = source.indexOf('const ORDER_RECOVERY_DEDUP_TENANTS');
    vm.runInContext(source.slice(start, source.indexOf('\n}\n', start) + 3), ctx);
    return (id) => vm.runInContext('orderRecoveryDedupEnabled', ctx)(id);
  };
  assert.equal(run('')('shop'), false);
  assert.equal(run('test-store, other')('test-store'), true);
  assert.equal(run('test-store')('shop'), false);
  assert.equal(run('*')('anyone'), true);
});

test('legacy (not yet gated) recovery hit is byte-for-byte the old format', async () => {
  const requests = [];
  const ctx = makeContext({ mpClientId: () => '1.2', fetch: async (url) => { requests.push(url); return { ok: true }; } });
  await vm.runInContext('forwardOrderToSgtm', ctx)({ id: '9', amount: 5, currency: 'USD', items: [{ item_id: '1', item_name: 'A B', price: 5, quantity: 1 }] }, { domain: 'https://t.example.com', measurementId: 'G-X' }, { legacy: true });
  assert.ok(requests[0].includes('nmA+B'));
  assert.equal(new URL(requests[0]).searchParams.get('ep.event_id'), null);
});
