import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { openEventStore } from '../db.js';
import { primaryContainerId, scopedTrackingEntries } from '../container-scope.js';
import { normalizeShopDomain } from '../shopify-billing.js';
import { emailLayout } from '../email-template.js';
import { REVIEW_URL, dueFounderEmail, founderEmailContent, founderEmailKey, founderEmailMode, planFounderEmails, reviewActivation } from '../shopify-review-flow.js';

const source = readFileSync(process.env.SERVER_JS || new URL('../server.js', import.meta.url), 'utf8');
const slice = (name, prefix = 'function') => {
  const start = source.lastIndexOf(`${prefix} ${name}(`);
  assert.ok(start !== -1, `${name} not found`);
  return source.slice(start, source.indexOf('\n}\n', start) + 3);
};
const DAY = 86400000;
const NOW = Date.parse('2026-12-24T06:00:00Z');
const daysAgo = (n) => new Date(NOW - n * DAY).toISOString();
const shop = 'happy-store.myshopify.com';

const storeData = ({ connected = 3, created = connected, extra = {}, account = { fullName: 'Rina Akter' } } = {}) => ({
  tenants: [{ id: 'happy', name: 'Happy Store', source: 'shopify_app', shopifyShop: shop, createdAt: daysAgo(created), tracking: { domain: 'https://t.happy.com', shopify: { shop, status: 'connected', connectedAt: daysAgo(connected) } }, ...extra }],
  customerAccounts: [{ tenantId: 'happy', email: 'rina@happy.com', ...account }]
});

test('any one activation point is enough, and nothing about results or mood counts', () => {
  const keys = { weekAgoKey: '2026-12-17', recentKey: '2026-12-22', now: NOW };
  assert.equal(reviewActivation({ ...keys }), '');
  assert.equal(reviewActivation({ ...keys, verifiedPurchase: true }), 'server_purchase');
  assert.equal(reviewActivation({ ...keys, orders: [{ recoverySkipReason: 'pixel_purchase_seen' }] }), 'deduplicated_purchase');
  assert.equal(reviewActivation({ ...keys, orders: [{ recoverySkipReason: 'pos_order' }, { forwardedToSgtmAt: daysAgo(1) }] }), '');
  const week = { ...keys, connectedAt: daysAgo(7), eventDates: ['2026-12-17', '2026-12-23'] };
  assert.equal(reviewActivation(week), 'active_7_days');
  assert.equal(reviewActivation({ ...week, connectedAt: daysAgo(6.9) }), '');
  assert.equal(reviewActivation({ ...week, eventDates: ['2026-12-17'] }), '', 'events stopped');
  assert.equal(reviewActivation({ ...week, eventDates: ['2026-12-23'] }), '', 'events only just started');
});

test('each email has one window, and older stores are never emailed late', () => {
  const kind = (age, sent = {}) => dueFounderEmail({ installedAt: daysAgo(age), ...sent }, NOW)?.kind || '';
  assert.deepEqual([2.9, 3, 4.9, 5, 6.9, 7, 10.9, 11, 60].map((age) => kind(age)), ['', 'day3', 'day3', '', '', 'day7', 'day7', '', '']);
  assert.equal(kind(3, { day3EmailSentAt: daysAgo(0) }), '');
  assert.equal(kind(8, { day7ReviewEmailSentAt: daysAgo(1) }), '');
  assert.equal(dueFounderEmail({}, NOW), null);
});

test('email copy is the approved text, neutral and with nothing offered for the review', () => {
  const day3 = founderEmailContent('day3', { firstName: 'Rina', storeName: 'Happy Store' });
  assert.equal(day3.subject, "How's your Tagioo setup going?");
  assert.match(day3.text, /^Hi Rina,\n\nI'm Sif, the founder of Tagioo\. Thanks for installing it on Happy Store\.\n\nDid your test order/);
  assert.match(day3.text, /\n\nSif\nFounder, Tagioo$/);
  const day7 = founderEmailContent('day7', { firstName: 'Rina', storeName: 'Happy Store' });
  assert.equal(day7.subject, 'A quick favor, only if you have a minute');
  assert.ok(day7.text.includes(`honest review on the Shopify App Store? Good or bad, it helps other store owners decide and tells me what to improve:\n${REVIEW_URL}\n`));
  assert.match(day7.text, /\n\nThanks,\nSif$/);
  assert.equal(REVIEW_URL, 'https://apps.shopify.com/tagioo-tracking#modal-show=WriteReviewModal');
  assert.doesNotMatch(day7.text, /discount|credit|free|five|5.star|positive/i);
});

test('every connected store is planned the same way, whatever its tickets, plan or orders', () => {
  const quiet = storeData({ connected: 8 });
  const busy = storeData({ connected: 8, extra: { plan: 'Pro' } });
  busy.supportTickets = [{ tenantId: 'happy', status: 'open' }];
  for (const data of [quiet, busy]) assert.deepEqual(planFounderEmails(data, NOW).due.map((item) => item.kind), ['day7']);
  assert.equal(planFounderEmails(storeData({ connected: 8, extra: { reviewAsk: { optOut: true } } }), NOW).due.length, 0);
  const gone = storeData();
  delete gone.tenants[0].tracking.shopify;
  assert.equal(planFounderEmails(gone, NOW).due.length, 0, 'uninstalled or disconnected');
  const [item] = planFounderEmails(storeData(), NOW).due;
  assert.deepEqual([item.email, item.firstName, item.storeName], ['rina@happy.com', 'Rina', 'Happy Store']);
  assert.equal(planFounderEmails(storeData({ account: { fullName: 'Happy Store' } }), NOW).due[0].firstName, 'there');
});

test('a reconnect neither restarts the clock nor repeats an email, and no store domain is kept', () => {
  const data = storeData({ connected: 30, created: 30 });
  assert.equal(planFounderEmails(data, NOW).due.length, 0);
  data.tenants[0].tracking.shopify.connectedAt = daysAgo(3);
  data.tenants[0].source = 'website';
  const plan = planFounderEmails(data, NOW);
  assert.equal(plan.due.length, 0);
  assert.equal(plan.changed, false);
  assert.deepEqual(Object.keys(data.shopifyFounderEmails), [founderEmailKey(shop)]);
  assert.equal(JSON.stringify(data.shopifyFounderEmails).includes('happy'), false);
});

test('sending is off by default', () => {
  assert.deepEqual(['', undefined, 'yes', 'dry-run', 'OFF', ' on '].map(founderEmailMode), ['dry-run', 'dry-run', 'dry-run', 'dry-run', 'off', 'on']);
});

// Runs the real hourly job on a database that goes through JSON on every write.
function job({ mode = 'on', answer = async () => ({ ok: true, status: 200 }), data = storeData({ connected: 3 }), key = 're_test' } = {}) {
  let stored = JSON.stringify(data);
  const calls = [];
  const ctx = vm.createContext({
    console: { log() {}, error(message) { throw new Error(message); } }, Date, Boolean,
    config: { founderEmailMode: mode, resendApiKey: key, brevoApiKey: '', emailReplyTo: '' },
    withDbLock: (fn) => fn(),
    readDatabase: async () => ({ available: true, data: JSON.parse(stored) }),
    writeDatabase: async (next) => { stored = JSON.stringify(next); },
    planFounderEmails: (value) => planFounderEmails(value, NOW), founderEmailContent,
    sendEmail: async (message) => { calls.push({ message, marked: JSON.parse(stored).shopifyFounderEmails }); return answer(); }
  });
  vm.runInContext(`let founderEmailTickRunning = false;\n${slice('founderEmailTick', 'async function')}`, ctx);
  return { tick: vm.runInContext('founderEmailTick', ctx), calls, record: () => JSON.parse(stored).shopifyFounderEmails?.[founderEmailKey(shop)] };
}

test('an email is marked before it is sent, and later runs never repeat it', async () => {
  const { tick, calls, record } = job();
  await Promise.all([tick(), tick()]);
  await tick();
  assert.equal(calls.length, 1);
  assert.ok(calls[0].marked[founderEmailKey(shop)].day3EmailSentAt, 'marked first');
  assert.equal(calls[0].message.to, 'rina@happy.com');
  assert.equal(calls[0].message.replyTo, 'hello@tagioo.com');
  assert.equal(calls[0].message.bodyHtml, undefined, 'plain text only');
  assert.ok(record().day3EmailSentAt);
  assert.equal(record().day7ReviewEmailSentAt, undefined);
});

test('only a clear refusal is retried; an unanswered send is not', async () => {
  for (const [status, sends] of [[422, 2], [429, 2], [0, 1], [500, 1]]) {
    const { tick, calls } = job({ answer: async () => ({ ok: false, status }) });
    await tick();
    await tick();
    assert.equal(calls.length, sends, String(status));
  }
});

test('dry-run, off and a missing email key send and mark nothing', async () => {
  for (const options of [{ mode: 'dry-run' }, { mode: 'off' }, { key: '' }]) {
    const { tick, calls, record } = job(options);
    await tick();
    assert.equal(calls.length, 0);
    assert.equal(record()?.day3EmailSentAt, undefined);
  }
});

test('plain-text email: no HTML part, own sender name and reply address', async () => {
  const bodies = [];
  const ctx = vm.createContext({
    console, JSON, emailLayout, config: { resendApiKey: 're_test', emailFrom: 'notifications@tagioo.com', emailReplyTo: 'support@tagioo.com' },
    fetch: async (_url, options) => { bodies.push(JSON.parse(options.body)); return { ok: true, status: 200 }; }
  });
  vm.runInContext(slice('sendEmail', 'async function'), ctx);
  const send = vm.runInContext('sendEmail', ctx);
  await send({ to: 'a@b.co', subject: 'S', text: 'Hi\n\nSif', fromName: 'Sif from Tagioo', replyTo: 'hello@tagioo.com' });
  assert.deepEqual(bodies[0], { from: 'Sif from Tagioo <notifications@tagioo.com>', to: ['a@b.co'], subject: 'S', text: 'Hi\n\nSif', reply_to: 'hello@tagioo.com' });
  await send({ to: 'a@b.co', subject: 'S', bodyHtml: '<p>Hi</p>' });
  assert.equal(bodies[1].from, 'Tagioo <notifications@tagioo.com>');
  assert.equal(bodies[1].reply_to, 'support@tagioo.com');
  assert.match(bodies[1].html, /<p>Hi<\/p>/);
  assert.match(bodies[1].text, /^Hi/);
  await send({ to: 'a@b.co', subject: 'S', text: 'Hi', headers: { 'List-Unsubscribe': '<https://x.co>' } });
  assert.deepEqual(bodies[2].headers, { 'List-Unsubscribe': '<https://x.co>' });
});

test('activation is read from the store\'s own orders and event log', () => {
  const store = openEventStore(mkdtempSync(join(tmpdir(), 'review-flow-')));
  const localDateKey = (date = new Date()) => new Date(date.getTime() + 6 * 3600000).toISOString().slice(0, 10);
  const addDays = (date, days) => new Date(date.getTime() + days * DAY);
  const ctx = vm.createContext({
    URL, Date, eventStore: store, localDateKey, addDays, normalizeShopDomain, primaryContainerId, scopedTrackingEntries, reviewActivation,
    customerAccessLogPaths: (shape, tenantId, containerId) => { assert.ok(shape.customerSetup.requests && shape.provisioning.requests); return [`/logs/${containerId}.log`]; }
  });
  vm.runInContext(['escapeRegExp', 'isPurchaseLineForTransaction', 'serverPurchaseLogged', 'shopifyReviewActivation'].map((name) => slice(name)).join('\n'), ctx);
  const activation = vm.runInContext('shopifyReviewActivation', ctx);
  const now = new Date();
  const line = (id, status) => `1.2.3.4 - - [x] "POST /g/collect?v=2&en=purchase&ep.transaction_id=${id} HTTP/1.1" ${status} 0 "-" "UA" host="t.happy.com"`;
  const insert = (text, days = 0, log = '/logs/c1.log') => store.insertLines([{ tenantId: 'happy', workerId: 'local', source: log, dateKey: localDateKey(addDays(now, -days)), line: text }]);
  const order = (id, fields) => ({ id, tenantId: 'happy', containerId: '', source: 'tagioo-shopify-app', raw: { shop_domain: shop }, ...fields });
  const data = {
    tenants: [], customerSetupRequests: [{ id: 'c1', tenantId: 'happy', status: 'live', trackingDomain: 't.happy.com' }],
    orders: [order('1', { forwardedToSgtmAt: now.toISOString() }), order('9', { raw: { shop_domain: 'other.myshopify.com' }, recoverySkipReason: 'pixel_purchase_seen' })]
  };
  const tenant = { id: 'happy', tracking: { domain: 'https://t.happy.com', shopify: { shop, connectedAt: addDays(now, -9).toISOString() } } };
  assert.equal(activation(data, tenant, shop), '', 'sent but not in the log; another store\'s order ignored');
  insert(line('1', 400));
  assert.equal(activation(data, tenant, shop), '', 'rejected by the container');
  insert('"GET /g/collect?en=page_view HTTP/1.1" 200', 8, '/logs/c2.log');
  assert.equal(activation(data, tenant, shop), '', 'another container\'s events');
  insert('"GET /g/collect?en=page_view HTTP/1.1" 200', 8);
  assert.equal(activation(data, tenant, shop), 'active_7_days');
  insert(line('1', 200));
  assert.equal(activation(data, tenant, shop), 'server_purchase');
  assert.equal(activation(data, tenant, 'other.myshopify.com'), '');
});
