import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';


function exec(db, sql, args, size) {
  const st = db.prepare(sql);
  // Statements that return columns are reads; the rest report changes.
  if (st.columns().length) {
    const results = st.all(...args).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Uint8Array ? Array.from(v) : v]))); // D1 gives a BLOB as a list
    return { results, success: true, meta: { changes: 0, last_row_id: 0, size_after: size } };
  }
  const r = st.run(...args);
  return { results: [], success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid), size_after: size } };
}

// In-memory SQLite exposing the D1 subset the Worker uses. With stopBefore, only migrations whose
// file name sorts before it are applied; migrateRest() applies the others (to test a backfill).
// dir: the folder of the migrations; sizeAfter: how large the database says it is.
export function openTestDb({ stopBefore, dir = 'migrations', sizeAfter = 0 } = {}) {
  const MIGRATIONS = fileURLToPath(new URL(`../${dir}/`, import.meta.url));
  const db = new DatabaseSync(':memory:');
  const files = readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort();
  const apply = (list) => { for (const f of list) db.exec(readFileSync(MIGRATIONS + f, 'utf8')); };
  apply(stopBefore ? files.filter((f) => f < stopBefore) : files);
  const prepare = (sql, args = []) => ({
    sql,
    args,
    bind: (...a) => prepare(sql, a),
    all: async () => exec(db, sql, args, sizeAfter),
    first: async () => exec(db, sql, args, sizeAfter).results[0] ?? null,
    run: async () => exec(db, sql, args, sizeAfter),
  });
  return {
    prepare: (sql) => prepare(sql),
    async migrateRest() { if (stopBefore) apply(files.filter((f) => f >= stopBefore)); },
    async batch(stmts) {
      db.exec('BEGIN');
      try {
        const out = stmts.map((s) => exec(db, s.sql, s.args, sizeAfter));
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
