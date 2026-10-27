import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { seedState } from "../domain/seed";
import {
  restoreOperationalState,
  taskForFeedback,
  repeatCounts,
  priorityScore,
  isOverdue,
} from "../domain/operations";
import { filterFeedback } from "../domain/metrics";
import { State } from "../domain/types";
import { readState } from "../lib/cxa/store";
test("legacy local state gains tasks on read and persists them without modifying existing observations", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "cxa-parity-"));
  const prior = {
    file: process.env.CXA_DATA_FILE,
    db: process.env.CXA_DATABASE_URL,
  };
  try {
    const state = seedState();
    const records = JSON.stringify(state.feedback);
    delete (state as Partial<State>).tasks;
    const file = path.join(folder, "old.json");
    await writeFile(file, JSON.stringify(state));
    process.env.CXA_DATA_FILE = file;
    process.env.CXA_DATABASE_URL = "";
    const restored = await readState();
    assert.equal(restored.tasks.length, restored.feedback.length);
    assert.equal(JSON.stringify(restored.feedback), records);
    const saved = JSON.parse(await readFile(file, "utf8"));
    assert.equal(saved.tasks.length, restored.tasks.length);
    const again = await readState();
    assert.deepEqual(again.tasks, restored.tasks);
  } finally {
    if (prior.file === undefined) delete process.env.CXA_DATA_FILE;
    else process.env.CXA_DATA_FILE = prior.file;
    if (prior.db === undefined) delete process.env.CXA_DATABASE_URL;
    else process.env.CXA_DATABASE_URL = prior.db;
    await rm(folder, { recursive: true, force: true });
  }
});
test("operational backfill preserves custom tasks and never duplicates linked work", () => {
  const state = seedState();
  const first = state.feedback[0];
  state.tasks = [{ ...taskForFeedback(first), owner: "مالك مخصص" }];
  restoreOperationalState(state, true);
  restoreOperationalState(state, true);
  assert.equal(state.tasks.length, state.feedback.length);
  assert.equal(state.tasks[0].owner, "مالك مخصص");
});
test("repeat signals keep datasets and locations separate and omit archived records from active filters", () => {
  const state = seedState();
  const first = { ...state.feedback[0], id: "a", details: { city: "تبوك" } };
  const same = { ...first, id: "b" };
  const otherCity = { ...first, id: "c", details: { city: "الرياض" } };
  const live = { ...first, id: "d", demo: false };
  const counts = repeatCounts([first, same, otherCity, live]);
  assert.equal(counts.get("a"), 2);
  assert.equal(counts.get("c"), 1);
  assert.equal(counts.get("d"), 1);
  assert.equal(
    filterFeedback([first, same, otherCity, live], {
      city: "تبوك",
      repeated: "true",
      dataset: "demo",
    }).length,
    2,
  );
  assert.equal(
    filterFeedback([{ ...first, archivedAt: new Date().toISOString() }]).length,
    0,
  );
});
test("deadline scoring is operational, and resolved cases are not marked overdue", () => {
  const record = {
    ...seedState().feedback[1],
    urgency: "high" as const,
    dueAt: "2020-01-01T00:00:00.000Z",
    status: "assigned" as const,
  };
  assert.equal(isOverdue(record), true);
  assert.ok(priorityScore(record, [record]) >= 70);
  assert.equal(isOverdue({ ...record, status: "resolved" }), false);
});
