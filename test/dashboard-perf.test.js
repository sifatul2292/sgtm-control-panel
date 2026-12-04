import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { openEventStore } from '../db.js';

const source = readFileSync(new URL('../server.js', import.meta.url), 'utf8');
function extract(name) {
  const start = source.search(new RegExp(`^(async )?function ${name}\\(`, 'm'));
  assert.ok(start >= 0, `${name} not found`);
  const open = source.indexOf('{', source.indexOf(')', start));
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}' && --depth === 0) return source.slice(start, index + 1);
  }
  throw new Error(`unterminated ${name}`);
}

test('tailLines returns exactly what `tail -n` returns', async () => {
  const context = vm.createContext({ open, Buffer });
  vm.runInContext(extract('tailLines'), context);
  const dir = mkdtempSync(join(tmpdir(), 'tagioo-tail-'));
  try {
    const long = 'x'.repeat(300 * 1024);
    const files = {
      empty: '',
      oneNoNewline: 'only line',
      oneNewline: 'only line\n',
      blanks: 'a\n\nb\n\n\nc\n',
      noTrailing: 'a\nb\nc',
      unicode: Array.from({ length: 3000 }, (_, i) => `লাইন ${i} ✓ ${'ক'.repeat(i % 97)}`).join('\n') + '\n',
      longLines: `${long}\nshort\n${long}\nlast\n`,
      many: Array.from({ length: 50000 }, (_, i) => `203.0.113.7 - - [04/Dec/2026:10:00:00 +0600] "POST /g/collect?en=page_view&n=${i} HTTP/2.0" 204 0 "-" "ua"`).join('\n') + '\n'
    };
    for (const [name, content] of Object.entries(files)) {
      const pathname = join(dir, `${name}.log`);
      writeFileSync(pathname, content);
      for (const count of [0, 1, 2, 3, 80, 2999, 10000, 60000]) {
        const expected = execFileSync('tail', ['-n', String(count), pathname], { maxBuffer: 64 * 1024 * 1024 }).toString().trim();
        const actual = await context.tailLines(pathname, count, { maxBuffer: 64 * 1024 * 1024 });
        assert.equal(actual.ok, true, `${name} ${count}`);
        assert.equal(actual.stdout, expected, `${name} -n ${count}`);
      }
    }
    // Over maxBuffer fails like execFile does; a missing file fails too.
    assert.equal((await context.tailLines(join(dir, 'longLines.log'), 4, { maxBuffer: 1024 })).ok, false);
    assert.equal((await context.tailLines(join(dir, 'missing.log'), 4)).ok, false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('lineRowsForTenantDate reads rows after an id in id order for every scope', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tagioo-rows-'));
  const store = openEventStore(dir);
  try {
    store.insertLines([
      { tenantId: 't', workerId: 'local', source: 'a.log', dateKey: '2026-12-04', line: 'a1' },
      { tenantId: 't', workerId: 'local', source: 'b.log', dateKey: '2026-12-04', line: 'b1' },
      { tenantId: '', workerId: 'local', source: 'shared.log', dateKey: '2026-12-04', line: 's1' },
      { tenantId: 'other', workerId: 'local', source: 'o.log', dateKey: '2026-12-04', line: 'o1' },
      { tenantId: 't', workerId: 'local', source: 'a.log', dateKey: '2026-12-03', line: 'old' },
      { tenantId: 't', workerId: 'local', source: 'a.log', dateKey: '2026-12-04', line: 'a2' }
    ]);
    for (const [sourceName, dedicated] of [['', true], ['a.log', true], ['', false], ['a.log', false]]) {
      const all = store.lineRowsForTenantDate('t', '2026-12-04', sourceName, dedicated, 0);
      assert.deepEqual(all.map((row) => row.line), store.linesForTenantDate('t', '2026-12-04', sourceName, dedicated));
      for (const [index, row] of all.entries()) {
        assert.deepEqual(store.lineRowsForTenantDate('t', '2026-12-04', sourceName, dedicated, row.id).map((r) => r.line), all.slice(index + 1).map((r) => r.line));
      }
    }
    store.setDailySummary('t:dedicated-v2', '2026-12-03', { total: 1 });
    assert.deepEqual([...store.summaryDates('t:dedicated-v2', '2026-12-01')], ['2026-12-03']);
  } finally { store.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('newestEventsFirst keeps the old sort order, ties and bad dates included', () => {
  const context = vm.createContext({});
  vm.runInContext(extract('newestEventsFirst'), context);
  const events = [];
  for (let i = 0; i < 3000; i += 1) {
    const kind = i % 7;
    events.push({ id: i, date: kind === 0 ? undefined : kind === 1 ? 'not a date' : new Date(Date.UTC(2026, 11, 4, 0, 0, (i * 37) % 600)).toISOString() });
  }
  for (const limit of [500, 2000, 5000]) {
    const expected = events.slice().sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)).slice(0, limit).map((e) => e.id);
    assert.deepEqual(context.newestEventsFirst(events, limit).map((e) => e.id), expected);
  }
});

test('memoized daily summaries match the stored payload and follow writes and prunes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tagioo-memo-'));
  const store = openEventStore(dir);
  try {
    store.setDailySummary('t', '2026-12-01', { total: 1 });
    const first = store.getDailySummary('t', '2026-12-01', { memo: true });
    assert.deepEqual(first, { total: 1 });
    assert.equal(store.getDailySummary('t', '2026-12-01', { memo: true }), first, 'second read is the memoized object');
    assert.notEqual(store.getDailySummary('t', '2026-12-01'), first, 'plain reads still parse');
    store.setDailySummary('t', '2026-12-01', { total: 2 });
    assert.deepEqual(store.getDailySummary('t', '2026-12-01', { memo: true }), { total: 2 });
    store.prune(1);
    assert.equal(store.getDailySummary('t', '2026-12-01', { memo: true }), null);
  } finally { store.close(); rmSync(dir, { recursive: true, force: true }); }
});
