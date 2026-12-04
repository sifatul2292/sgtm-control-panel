// SQLite event store for the control panel.
//
// Raw tracking log lines are ingested here (from local nginx/per-container logs and
// from remote worker VPS agents) so event history survives log rotation and container
// restarts, and can be queried per tenant per day. Summaries shown on dashboards are
// built by running the exact same line aggregation the live tail path uses, so the
// numbers stay consistent between the two sources.
//
// Storage model:
//   event_lines      — one row per raw access-log line, tagged tenant/worker/date.
//                      tenant_id '' means "shared log, tenant resolved at query time
//                      via host matching" (mirrors the live tail behaviour).
//   ingest_cursors   — byte offset + inode per local log file so each tick only reads
//                      new bytes and survives logrotate (inode change resets offset).
//   ingested_batches — batch ids already accepted from worker agents, so at-least-once
//                      delivery from workers never double-counts events.
//   daily_summaries  — cached snapshot JSON for closed days (computed once, reused).
//   pending_signups  — in-flight email verifications. Lives here rather than in a
//                      process Map so a deploy/restart mid-signup doesn't strand the
//                      visitor on "your verification session expired". Holds the
//                      already-hashed password only — never a plaintext credential.
//   tracking_reports — public website-tracking-checker reports, stored so a share link
//                      shows exactly what the server produced (never browser-submitted).
//   checker_leads    — emails people chose to send a checker report to.

import Database from "better-sqlite3";
import { join } from "node:path";
import { mkdirSync } from "node:fs";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS event_lines (
  id INTEGER PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT '',
  worker_id TEXT NOT NULL DEFAULT 'local',
  source TEXT NOT NULL DEFAULT '',
  date_key TEXT NOT NULL,
  line TEXT NOT NULL,
  ingested_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_event_lines_tenant_date ON event_lines (tenant_id, date_key);
CREATE INDEX IF NOT EXISTS idx_event_lines_date ON event_lines (date_key);

CREATE TABLE IF NOT EXISTS ingest_cursors (
  source TEXT PRIMARY KEY,
  inode INTEGER NOT NULL DEFAULT 0,
  offset INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS ingested_batches (
  batch_id TEXT PRIMARY KEY,
  worker_id TEXT NOT NULL DEFAULT '',
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS daily_summaries (
  tenant_id TEXT NOT NULL,
  date_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  computed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (tenant_id, date_key)
);

CREATE TABLE IF NOT EXISTS pending_signups (
  token TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code TEXT NOT NULL,
  payload TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  resend_at INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_pending_signups_expires ON pending_signups (expires_at);

CREATE TABLE IF NOT EXISTS error_logs (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'server',
  message TEXT NOT NULL,
  stack TEXT NOT NULL DEFAULT '',
  context TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_error_logs_created ON error_logs (created_at);

CREATE TABLE IF NOT EXISTS tracking_reports (
  id TEXT PRIMARY KEY,
  host TEXT NOT NULL,
  score INTEGER,
  report TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tracking_reports_created ON tracking_reports (created_at);

CREATE TABLE IF NOT EXISTS checker_leads (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL,
  report_id TEXT NOT NULL,
  host TEXT NOT NULL,
  marketing_opt_in INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_checker_leads_created ON checker_leads (created_at);
`;

export function openEventStore(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const db = new Database(join(dataDir, "events.db"));
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.pragma("busy_timeout = 5000");
  db.exec(SCHEMA);

  const insertLineStmt = db.prepare(
    "INSERT INTO event_lines (tenant_id, worker_id, source, date_key, line) VALUES (@tenantId, @workerId, @source, @dateKey, @line)"
  );
  const insertLinesTx = db.transaction((rows) => {
    for (const row of rows) insertLineStmt.run(row);
    return rows.length;
  });

  const getCursorStmt = db.prepare("SELECT inode, offset FROM ingest_cursors WHERE source = ?");
  const setCursorStmt = db.prepare(`
    INSERT INTO ingest_cursors (source, inode, offset, updated_at)
    VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ON CONFLICT(source) DO UPDATE SET inode = excluded.inode, offset = excluded.offset, updated_at = excluded.updated_at
  `);

  const hasBatchStmt = db.prepare("SELECT 1 FROM ingested_batches WHERE batch_id = ?");
  const markBatchStmt = db.prepare("INSERT OR IGNORE INTO ingested_batches (batch_id, worker_id) VALUES (?, ?)");

  const linesForDateStmt = db.prepare(
    "SELECT line FROM event_lines WHERE date_key = ? AND tenant_id IN (?, '') ORDER BY id"
  );
  const dateCountsStmt = db.prepare(`
    SELECT date_key AS dateKey, COUNT(*) AS total
    FROM event_lines
    WHERE tenant_id IN (?, '') AND date_key >= ?
    GROUP BY date_key
  `);
  const tenantDatesStmt = db.prepare(
    "SELECT DISTINCT date_key AS dateKey FROM event_lines WHERE tenant_id IN (?, '') AND date_key >= ? ORDER BY date_key"
  );
  const linesForContainerDateStmt = db.prepare(
    "SELECT line FROM event_lines WHERE date_key = ? AND tenant_id IN (?, '') AND (tenant_id = '' OR source = ?) ORDER BY id"
  );
  const containerDateCountsStmt = db.prepare(`
    SELECT date_key AS dateKey, COUNT(*) AS total
    FROM event_lines
    WHERE tenant_id IN (?, '') AND date_key >= ? AND (tenant_id = '' OR source = ?)
    GROUP BY date_key
  `);
  const containerDatesStmt = db.prepare(
    "SELECT DISTINCT date_key AS dateKey FROM event_lines WHERE tenant_id IN (?, '') AND date_key >= ? AND (tenant_id = '' OR source = ?) ORDER BY date_key"
  );
  const tenantSourceCountsForDateStmt = db.prepare(
    "SELECT source, COUNT(*) AS total FROM event_lines WHERE tenant_id = ? AND date_key = ? GROUP BY source"
  );
  // Dedicated logs already identify their tenant. Do not mix shared-log rows in
  // before skipping host filtering (combined logs expose the storefront referrer).
  const dedicatedLinesStmt = db.prepare("SELECT line FROM event_lines WHERE tenant_id = ? AND date_key = ? AND (? = '' OR source = ?) ORDER BY id");
  const dedicatedCountsStmt = db.prepare("SELECT date_key AS dateKey, COUNT(*) AS total FROM event_lines WHERE tenant_id = ? AND date_key >= ? AND (? = '' OR source = ?) GROUP BY date_key");
  const dedicatedDatesStmt = db.prepare("SELECT DISTINCT date_key AS dateKey FROM event_lines WHERE tenant_id = ? AND date_key >= ? AND (? = '' OR source = ?) ORDER BY date_key");

  // Same three scopes as the line reads above, returning row ids and starting
  // after a given id, so today's snapshot can read only lines it has not seen.
  const rowsForDateAfterStmt = db.prepare(
    "SELECT id, line FROM event_lines WHERE date_key = ? AND tenant_id IN (?, '') AND id > ? ORDER BY id"
  );
  const rowsForContainerDateAfterStmt = db.prepare(
    "SELECT id, line FROM event_lines WHERE date_key = ? AND tenant_id IN (?, '') AND (tenant_id = '' OR source = ?) AND id > ? ORDER BY id"
  );
  const dedicatedRowsAfterStmt = db.prepare("SELECT id, line FROM event_lines WHERE tenant_id = ? AND date_key = ? AND (? = '' OR source = ?) AND id > ? ORDER BY id");

  const getSummaryStmt = db.prepare("SELECT payload FROM daily_summaries WHERE tenant_id = ? AND date_key = ?");
  // Parsed daily_summaries kept for getDailySummary(..., { memo: true }), in
  // least-recently-used order, capped by payload size. Cleared on every delete.
  const SUMMARY_MEMO_MAX_BYTES = Number(process.env.DAILY_SUMMARY_MEMO_MB || 48) * 1024 * 1024;
  const summaryMemo = new Map(); // "tenant|date" -> { snapshot, bytes }
  let summaryMemoBytes = 0;
  const forgetSummary = (memoKey) => {
    const entry = summaryMemo.get(memoKey);
    if (!entry) return;
    summaryMemo.delete(memoKey);
    summaryMemoBytes -= entry.bytes;
  };
  const clearSummaryMemo = () => {
    summaryMemo.clear();
    summaryMemoBytes = 0;
  };
  const summaryDatesStmt = db.prepare("SELECT date_key AS dateKey FROM daily_summaries WHERE tenant_id = ? AND date_key >= ?");
  const setSummaryStmt = db.prepare(`
    INSERT INTO daily_summaries (tenant_id, date_key, payload, computed_at)
    VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ON CONFLICT(tenant_id, date_key) DO UPDATE SET payload = excluded.payload, computed_at = excluded.computed_at
  `);

  const putPendingSignupStmt = db.prepare(`
    INSERT INTO pending_signups (token, email, code, payload, attempts, expires_at, resend_at)
    VALUES (@token, @email, @code, @payload, @attempts, @expiresAt, @resendAt)
    ON CONFLICT(token) DO UPDATE SET
      code = excluded.code, payload = excluded.payload, attempts = excluded.attempts,
      expires_at = excluded.expires_at, resend_at = excluded.resend_at
  `);
  const getPendingSignupStmt = db.prepare("SELECT * FROM pending_signups WHERE token = ?");
  const deletePendingSignupStmt = db.prepare("DELETE FROM pending_signups WHERE token = ?");
  const expirePendingSignupsStmt = db.prepare("DELETE FROM pending_signups WHERE expires_at < ?");
  const putReportStmt = db.prepare("INSERT OR REPLACE INTO tracking_reports (id, host, score, report, created_at) VALUES (?, ?, ?, ?, ?)");
  const getReportStmt = db.prepare("SELECT report, created_at FROM tracking_reports WHERE id = ?");
  const addLeadStmt = db.prepare("INSERT INTO checker_leads (email, report_id, host, marketing_opt_in) VALUES (?, ?, ?, ?)");

  const insertErrorLogStmt = db.prepare(
    "INSERT INTO error_logs (source, message, stack, context) VALUES (@source, @message, @stack, @context)"
  );
  const listErrorLogsStmt = db.prepare("SELECT * FROM error_logs ORDER BY id DESC LIMIT ?");
  const countErrorLogsStmt = db.prepare("SELECT COUNT(*) AS n FROM error_logs");
  const deleteErrorLogsStmt = db.prepare("DELETE FROM error_logs");
  const capErrorLogsStmt = db.prepare(
    "DELETE FROM error_logs WHERE id NOT IN (SELECT id FROM error_logs ORDER BY id DESC LIMIT ?)"
  );

  return {
    db,

    // rows: [{ tenantId, workerId, source, dateKey, line }]
    insertLines(rows) {
      if (!rows?.length) return 0;
      return insertLinesTx(rows);
    },

    getCursor(source) {
      return getCursorStmt.get(source) || { inode: 0, offset: 0 };
    },

    setCursor(source, inode, offset) {
      setCursorStmt.run(source, Number(inode) || 0, Number(offset) || 0);
    },

    hasBatch(batchId) {
      return Boolean(hasBatchStmt.get(batchId));
    },

    markBatch(batchId, workerId) {
      markBatchStmt.run(batchId, workerId || "");
    },

    // One-time backfill: re-key existing event_lines so date_key matches the
    // Dhaka calendar day derived from each line's own offset. Touches only the
    // analytics store (never the live nginx/sGTM tracking path). Guarded by a
    // sentinel cursor so it runs once; idempotent if forced (only updates
    // mismatches). Clears cached daily summaries so they recompute on the new keys.
    rekeyDateKeys(keyFromLine, { sentinel = "__migration_dhaka_datekey_v1" } = {}) {
      if (getCursorStmt.get(sentinel)) return { migrated: false, updated: 0, scanned: 0 };
      const selectAll = db.prepare("SELECT id, date_key, line FROM event_lines");
      const updateStmt = db.prepare("UPDATE event_lines SET date_key = ? WHERE id = ?");
      // Materialize first: better-sqlite3 forbids writing on a connection that
      // is mid-iteration over a live statement, so collect the changes, then apply.
      const changes = [];
      let scanned = 0;
      for (const row of selectAll.all()) {
        scanned += 1;
        const key = keyFromLine(row.line);
        if (key && key !== row.date_key) changes.push({ id: row.id, key });
      }
      const run = db.transaction(() => {
        for (const change of changes) updateStmt.run(change.key, change.id);
        db.prepare("DELETE FROM daily_summaries").run();
        return { updated: changes.length, scanned };
      });
      const result = run();
      setCursorStmt.run(sentinel, 1, 0);
      return { migrated: true, ...result };
    },

    // Tenant's own lines plus shared-log lines (tenant resolved later by host match).
    linesForTenantDate(tenantId, dateKey, source = "", dedicatedOnly = false) {
      const rows = dedicatedOnly ? dedicatedLinesStmt.all(tenantId, dateKey, source, source) : source
        ? linesForContainerDateStmt.all(dateKey, tenantId || "", source)
        : linesForDateStmt.all(dateKey, tenantId || "");
      return rows.map((row) => row.line);
    },

    // { id, line } rows with id > afterId, in id order (the order linesForTenantDate uses).
    lineRowsForTenantDate(tenantId, dateKey, source = "", dedicatedOnly = false, afterId = 0) {
      const after = Number(afterId) || 0;
      return dedicatedOnly ? dedicatedRowsAfterStmt.all(tenantId, dateKey, source, source, after) : source
        ? rowsForContainerDateAfterStmt.all(dateKey, tenantId || "", source, after)
        : rowsForDateAfterStmt.all(dateKey, tenantId || "", after);
    },

    dateCountsForTenant(tenantId, fromDateKey, source = "", dedicatedOnly = false) {
      const counts = {};
      const rows = dedicatedOnly ? dedicatedCountsStmt.all(tenantId, fromDateKey, source, source) : source
        ? containerDateCountsStmt.all(tenantId || "", fromDateKey, source)
        : dateCountsStmt.all(tenantId || "", fromDateKey);
      for (const row of rows) counts[row.dateKey] = row.total;
      return counts;
    },

    tenantDates(tenantId, fromDateKey, source = "", dedicatedOnly = false) {
      const rows = dedicatedOnly ? dedicatedDatesStmt.all(tenantId, fromDateKey, source, source) : source
        ? containerDatesStmt.all(tenantId || "", fromDateKey, source)
        : tenantDatesStmt.all(tenantId || "", fromDateKey);
      return rows.map((row) => row.dateKey);
    },

    sourceCountsForTenantDate(tenantId, dateKey) {
      return Object.fromEntries(
        tenantSourceCountsForDateStmt.all(tenantId || "", dateKey).map((row) => [row.source, row.total])
      );
    },

    // memo: keep the parsed snapshot in memory (bounded, least recently used out)
    // for reads that repeat, such as the customer dashboard re-reading the same
    // 29 closed days on every load. Callers must treat the result as read-only.
    getDailySummary(tenantId, dateKey, { memo = false } = {}) {
      const memoKey = `${tenantId || ""}|${dateKey}`;
      if (memo) {
        const hit = summaryMemo.get(memoKey);
        if (hit) {
          summaryMemo.delete(memoKey);
          summaryMemo.set(memoKey, hit);
          return hit.snapshot;
        }
      }
      const row = getSummaryStmt.get(tenantId || "", dateKey);
      if (!row) return null;
      let snapshot;
      try {
        snapshot = JSON.parse(row.payload);
      } catch {
        return null;
      }
      if (memo && row.payload.length <= SUMMARY_MEMO_MAX_BYTES / 4) {
        summaryMemo.set(memoKey, { snapshot, bytes: row.payload.length });
        summaryMemoBytes += row.payload.length;
        for (const [key, entry] of summaryMemo) {
          if (summaryMemoBytes <= SUMMARY_MEMO_MAX_BYTES) break;
          summaryMemo.delete(key);
          summaryMemoBytes -= entry.bytes;
        }
      }
      return snapshot;
    },

    // Dates that already have a cached summary, without parsing the payloads.
    summaryDates(tenantId, fromDateKey) {
      return new Set(summaryDatesStmt.all(tenantId || "", fromDateKey).map((row) => row.dateKey));
    },

    setDailySummary(tenantId, dateKey, snapshot) {
      forgetSummary(`${tenantId || ""}|${dateKey}`);
      setSummaryStmt.run(tenantId || "", dateKey, JSON.stringify(snapshot));
    },

    // In-flight email verification for a signup that hasn't created an account yet.
    // `record.values` must already carry passwordHash rather than a plaintext password —
    // this row is written to disk and swept into data/backups.
    putPendingSignup(token, record) {
      putPendingSignupStmt.run({
        token: String(token),
        email: String(record.email || ""),
        code: String(record.code || ""),
        payload: JSON.stringify(record.values || {}),
        attempts: Number(record.attempts) || 0,
        expiresAt: Number(record.expires) || 0,
        resendAt: Number(record.resendAt) || 0
      });
    },

    // Returns null for an unknown OR expired token, so callers get one uniform
    // "start again" path and an expired row can never be redeemed.
    getPendingSignup(token) {
      const row = getPendingSignupStmt.get(String(token || ""));
      if (!row) return null;
      if (row.expires_at < Date.now()) {
        deletePendingSignupStmt.run(row.token);
        return null;
      }
      let values = {};
      try {
        values = JSON.parse(row.payload);
      } catch {
        return null;
      }
      return {
        values,
        email: row.email,
        code: row.code,
        attempts: row.attempts,
        expires: row.expires_at,
        resendAt: row.resend_at
      };
    },

    // Website tracking checker: shareable reports (kept 90 days) and opt-in report emails.
    saveTrackingReport(id, host, score, report, now = Date.now()) {
      putReportStmt.run(id, String(host || ""), Number.isFinite(score) ? score : null, JSON.stringify(report), now);
    },

    getTrackingReport(id) {
      const row = getReportStmt.get(String(id || ""));
      if (!row) return null;
      try { return { report: JSON.parse(row.report), createdAt: row.created_at }; } catch { return null; }
    },

    addCheckerLead(email, reportId, host, marketingOptIn = false) {
      addLeadStmt.run(String(email), String(reportId), String(host || ""), marketingOptIn ? 1 : 0);
    },

    deletePendingSignup(token) {
      deletePendingSignupStmt.run(String(token || ""));
    },

    expirePendingSignups(now = Date.now()) {
      return expirePendingSignupsStmt.run(Number(now)).changes;
    },

    // Owner-facing error log (server exceptions + reported client-side JS errors).
    // Capped at insert time so a repeating bug can't grow this table unbounded.
    insertErrorLog({ source, message, stack, context }, keepMax = 500) {
      insertErrorLogStmt.run({
        source: String(source || "server").slice(0, 20),
        message: String(message || "").slice(0, 2000),
        stack: String(stack || "").slice(0, 8000),
        context: String(context || "").slice(0, 2000)
      });
      capErrorLogsStmt.run(keepMax);
    },

    listErrorLogs(limit = 200) {
      return listErrorLogsStmt.all(limit);
    },

    countErrorLogs() {
      return countErrorLogsStmt.get().n;
    },

    clearErrorLogs() {
      return deleteErrorLogsStmt.run().changes;
    },

    pruneShopifyTenant(tenantId, hosts = []) {
      const cutoff = new Date(Date.now() + 6 * 3600000 - 29 * 86400000).toISOString().slice(0, 10);
      const lines = db.prepare("DELETE FROM event_lines WHERE tenant_id = ? AND date_key < ?").run(tenantId, cutoff).changes;
      // Shared rows have no tenant id: match the exact host marker, never a loose
      // substring that could delete another tenant with a similar domain.
      let shared = 0;
      for (const host of hosts) {
        if (!/^[a-z0-9.-]+$/.test(host)) continue;
        shared += db.prepare("DELETE FROM event_lines WHERE tenant_id = '' AND date_key < ? AND instr(line, ?) > 0").run(cutoff, `host="${host}"`).changes;
      }
      const summaries = db.prepare("DELETE FROM daily_summaries WHERE tenant_id = ? AND date_key < ?").run(tenantId, cutoff).changes;
      clearSummaryMemo();
      return { lines: lines + shared, summaries, cutoff };
    },

    prune(retentionDays, batchRetentionDays = 7) {
      const cutoff = isoDateKeyDaysAgo(retentionDays);
      const lines = db.prepare("DELETE FROM event_lines WHERE date_key < ?").run(cutoff).changes;
      const summaries = db.prepare("DELETE FROM daily_summaries WHERE date_key < ?").run(cutoff).changes;
      clearSummaryMemo();
      const batchCutoff = new Date(Date.now() - batchRetentionDays * 86400000).toISOString();
      const batches = db.prepare("DELETE FROM ingested_batches WHERE received_at < ?").run(batchCutoff).changes;
      const signups = expirePendingSignupsStmt.run(Date.now()).changes;
      const reports = db.prepare("DELETE FROM tracking_reports WHERE created_at < ?").run(Date.now() - 90 * 86400000).changes;
      return { cutoff, lines, summaries, batches, signups, reports };
    },

    stats() {
      return {
        lines: db.prepare("SELECT COUNT(*) AS n FROM event_lines").get().n,
        tenants: db.prepare("SELECT COUNT(DISTINCT tenant_id) AS n FROM event_lines WHERE tenant_id != ''").get().n,
        oldestDate: db.prepare("SELECT MIN(date_key) AS d FROM event_lines").get().d,
        newestDate: db.prepare("SELECT MAX(date_key) AS d FROM event_lines").get().d,
        summaries: db.prepare("SELECT COUNT(*) AS n FROM daily_summaries").get().n
      };
    },

    close() {
      db.close();
    }
  };
}

function isoDateKeyDaysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - Number(days || 0));
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
