import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../server.js', import.meta.url), 'utf8');
const slice = (name) => {
  const start = source.indexOf(`function ${name}(`);
  return source.slice(start, source.indexOf('\n}\n', start) + 3);
};
const context = vm.createContext({ normalizeHost: (h) => String(h || '').trim().toLowerCase() });
vm.runInContext(`${slice('hostMatchesTenant')}\n${slice('sharedLogCountForTenant')}`, context);
const count = (summary, tenant, hasHostInfo) => vm.runInContext('sharedLogCountForTenant', context)(summary, tenant, hasHostInfo);

test('shared log without host info is not credited to every customer', () => {
  const summary = { count: 7, hosts: [{ key: 'unknown host', count: 7 }] };
  assert.equal(count(summary, { id: 'mark', source: 'self_signup', domain: '' }, false), 0);
  assert.equal(count(summary, { id: 'shop', source: 'customer_account', domain: 'track.shop.com' }, false), 0);
  assert.equal(count(summary, { id: 'default', source: 'environment' }, false), 7);
});

test('shared log with host info still counts only matching hosts', () => {
  const summary = { count: 12, hosts: [{ key: 'track.shop.com', count: 9 }, { key: 'other.com', count: 3 }] };
  assert.equal(count(summary, { id: 'shop', domain: 'track.shop.com' }, true), 9);
  assert.equal(count(summary, { id: 'multi', containerDomains: ['other.com'] }, true), 3);
  assert.equal(count(summary, { id: 'mark', domain: '' }, true), 0);
});
