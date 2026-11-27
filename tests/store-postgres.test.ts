import assert from "node:assert/strict";
import { test } from "node:test";
import { seedState } from "../domain/seed";
import { transaction } from "../lib/cxa/store";

test("Postgres reads collections in one query and saves only changed or deleted records", async () => {
  const env = { ...process.env };
  const globals = globalThis as unknown as { cxaPool?: unknown; cxaQueue?: Promise<unknown> };
  const oldPool = globals.cxaPool;
  const state = seedState();
  const calls: {sql:string; values?: unknown[]}[] = [];
  globals.cxaPool = { connect: async () => ({
    query: async (sql: string, values?: unknown[]) => {
      calls.push({sql,values});
      if (sql.startsWith("SELECT version")) return { rowCount: 1, rows: [{version:1}] };
      if (sql.includes(" AS collection")) return { rows: Object.entries(state).filter(([,v]) => Array.isArray(v)).flatMap(([collection, entries]) => (entries as unknown[]).map(payload => ({collection,payload:structuredClone(payload)}))) };
      return { rows: [], rowCount: 0 };
    }, release() {},
  }) };
  process.env.CXA_DATABASE_URL = "mock-only";
  try {
    const id = state.feedback[0].id;
    await transaction(current => { current.feedback[0].text = "Updated issue"; current.knowledge.pop(); });
    assert.equal(calls.filter(c => c.sql.includes(" AS collection")).length, 1);
    const writes = calls.filter(c => c.sql.startsWith("INSERT INTO cxa_") && !c.sql.startsWith("INSERT INTO cxa_meta"));
    assert.equal(writes.length, 1);
    assert.match(writes[0].sql, /cxa_feedback/);
    assert.deepEqual((JSON.parse(String(writes[0].values![0])) as {id:string}[]).map(r => r.id), [id]);
    const deletes = calls.filter(c => c.sql.startsWith("DELETE"));
    assert.equal(deletes.length, 1);
    assert.match(deletes[0].sql, /cxa_knowledge WHERE id = ANY/);
    assert.deepEqual(deletes[0].values, [[state.knowledge.at(-1)!.id]]);
  } finally { process.env = env; globals.cxaPool = oldPool; }
});

test("a fresh Postgres store persists the initial records rather than dropping the seed", async () => {
  const globals = globalThis as unknown as {cxaPool?: unknown};
  const oldPool = globals.cxaPool, env = {...process.env};
  const writes: string[] = [];
  globals.cxaPool = {connect:async () => ({query:async (sql:string) => {
    if (sql.startsWith("INSERT INTO")) writes.push(sql);
    return {rows:[],rowCount:0};
  },release(){}})};
  process.env.CXA_DATABASE_URL="mock-only";
  process.env.CXA_DEMO_MODE="true";
  try {
    await transaction(() => undefined, false);
    assert.ok(writes.some(sql => sql.startsWith("INSERT INTO cxa_feedback ")));
    assert.ok(writes.some(sql => sql.startsWith("INSERT INTO cxa_knowledge ")));
    assert.ok(writes.some(sql => sql.startsWith("INSERT INTO cxa_members ")));
  } finally {globals.cxaPool=oldPool;process.env=env;}
});
