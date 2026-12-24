import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// SERVER_JS lets the deploy script run these tests on the merged live file.
const source = readFileSync(process.env.SERVER_JS || new URL('../server.js', import.meta.url), 'utf8');
const slice = (name, prefix = 'function') => {
  // Last match: the GTM template strings earlier in the file define their own firstValue.
  const start = source.lastIndexOf(`${prefix} ${name}(`);
  assert.ok(start !== -1, `${name} not found`);
  return source.slice(start, source.indexOf('\n}\n', start) + 3);
};
const statusSet = source.slice(source.indexOf('const UNPAID_ORDER_STATUSES'), source.indexOf('function isPaidOrderStatus('));

// Runs the real webhook intake. `sent` lists what left the panel immediately.
function intake({ dedup }) {
  const data = { tenants: [{ id: 'shop' }], orders: [] };
  const sent = [];
  const record = (channel) => async (first, second) => { sent.push(`${channel}:${(second?.id ? second : first).id}`); return true; };
  const ctx = vm.createContext({
    console: { log() {}, warn() {}, error() {} }, Date, Boolean, String, JSON,
    config: { tenantId: 'panel' },
    sanitizeId: (value) => String(value || ''),
    normalizeContainerId: (value) => String(value || ''),
    parseMoney: (value) => (value === '' || value === undefined ? null : Number(value)),
    withDbLock: (fn) => fn(),
    readDatabase: async () => ({ available: true, data }),
    writeDatabase: async () => {},
    trackingForContainer: () => ({ domain: 'https://track.example.com', measurementId: 'G-X' }),
    setTrackingForContainer() {},
    eventStore: {},
    ORDER_RECOVERY_DELAY_MS: 180000,
    orderRecoveryDedupEnabled: () => dedup,
    recoverOrderPurchase: record('recover'),
    forwardOrderToSgtm: record('sgtm'),
    sendOrderToMetaCapi: record('meta')
  });
  vm.runInContext([
    statusSet, slice('firstValue'), slice('orderDate'), slice('normalizeOrderPayload'), slice('isPaidOrderStatus'),
    slice('orderRecoverySourceSkipReason'), slice('addOrderWebhook', 'async function'), slice('addOrderWebhookLocked', 'async function')
  ].join('\n'), ctx);
  return { data, sent, add: vm.runInContext('addOrderWebhook', ctx) };
}

// Shape sent by the Shopify app's sendOrderToTagioo.
const shopifyOrder = (id, extra) => ({
  order_id: id, total: '30.00', currency: 'USD', created_at: '2026-12-24T03:00:00Z', status: 'paid',
  order_type: 'shopify', source: 'tagioo-shopify-app', tenant_id: 'shop', items: [], ...extra
});

const cases = [
  ['online checkout', { source_name: 'web' }, ''],
  ['draft invoice paid by the customer in checkout', { source_name: 'web' }, ''],
  ['first subscription order', { source_name: 'web' }, ''],
  ['headless storefront or other sales channel (app ID)', { source_name: '755357713' }, ''],
  ['older app version without the field', {}, ''],
  ['app update with an order queued before it', { source_name: '' }, ''],
  ['subscription renewal', { source_name: 'subscription_contract_checkout_one' }, 'subscription_renewal'],
  ['subscription renewal, value before October 2025', { source_name: 'subscription_contract' }, 'subscription_renewal'],
  ['draft marked as paid by staff', { source_name: 'shopify_draft_order' }, 'draft_marked_paid'],
  ['POS order', { source_name: 'pos' }, 'pos_order']
];

for (const [name, extra, reason] of cases) {
  test(`${name}: ${reason ? `skipped as ${reason}` : 'recovered'}`, async () => {
    const delayed = intake({ dedup: true });
    assert.equal((await delayed.add(shopifyOrder('1', extra))).ok, true);
    const order = delayed.data.orders[0];
    assert.equal(order.recoverySkipReason || '', reason);
    assert.equal(Boolean(order.recoverySkippedAt), Boolean(reason));
    assert.equal(Boolean(order.recoveryDueAt), !reason);
    assert.deepEqual(delayed.sent, []);

    const immediate = intake({ dedup: false });
    await immediate.add(shopifyOrder('1', extra));
    assert.equal(immediate.data.orders[0].recoverySkipReason || '', reason);
    assert.equal(Boolean(immediate.data.orders[0].forwardedToSgtmAt), !reason);
    assert.deepEqual(immediate.sent, reason ? [] : ['sgtm:1', 'meta:1']);
  });
}

test('another platform that happens to use the same word is still sent', async () => {
  const run = intake({ dedup: false });
  await run.add(shopifyOrder('1', { source: 'webhook', source_name: 'pos' }));
  assert.equal(run.data.orders[0].recoverySkipReason, undefined);
  assert.deepEqual(run.sent, ['sgtm:1', 'meta:1']);
});

test('a repeated webhook keeps the skip and sends nothing', async () => {
  const run = intake({ dedup: false });
  await run.add(shopifyOrder('7', { source_name: 'pos' }));
  const again = await run.add(shopifyOrder('7', { source_name: 'pos' }));
  assert.equal(again.created, false);
  assert.equal(run.data.orders.length, 1);
  assert.equal(run.data.orders[0].recoverySkipReason, 'pos_order');
  assert.deepEqual(run.sent, []);
  // A retry of an older order must not mark the newest one.
  await run.add(shopifyOrder('8', { source_name: 'web' }));
  await run.add(shopifyOrder('7', { source_name: 'pos' }));
  assert.equal(run.data.orders[1].recoverySkipReason, undefined);
  assert.deepEqual(run.sent, ['sgtm:8', 'meta:8']);
});
