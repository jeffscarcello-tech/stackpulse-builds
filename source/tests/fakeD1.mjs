// A stand-in for Cloudflare D1 using Node's built-in SQLite (tests only).
import { DatabaseSync } from 'node:sqlite';
export function fakeD1() {
  const s = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a.map(x => x instanceof ArrayBuffer ? new Uint8Array(x) : x)),
    run: async () => { const r = s.prepare(sql).run(...args); return { meta: { changes: r.changes } }; },
    first: async () => s.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: s.prepare(sql).all(...args) }),
  });
  return { prepare: sql => stmt(sql), batch: async list => { const out = []; for (const x of list) out.push(await x.run()); return out; } };
}
