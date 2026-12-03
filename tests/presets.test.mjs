import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS_KEY, builtInPresetId, createPresetStore } from "../lib/presets.mjs";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

const settings = {
  sets: 2,
  "preparation-minutes": 0,
  "preparation-seconds": 0,
  "work-minutes": 1,
  "work-seconds": 3,
  "rest-minutes": 0,
  "rest-seconds": 5,
  "cooldown-minutes": 0,
  "cooldown-seconds": 0,
};
const fields = () => new Map(Object.entries(settings).map(([key, value]) => [key, String(value)]));

test("saving snapshots all Quickstart fields, including explicit zeros", () => {
  const storage = memoryStorage();
  const input = fields();
  const preset = createPresetStore(storage).save("  Intervals  ", input);
  input.set("sets", "4");

  const { saved } = createPresetStore(storage).load();
  assert.deepEqual(saved, [{ id: preset.id, name: "Intervals", settings }]);
});

test("removing a saved preset identifies it by ID even when names match", () => {
  const storage = memoryStorage();
  const store = createPresetStore(storage);
  const first = store.save("Intervals", fields());
  const second = store.save("Intervals", fields());
  store.removeSaved(first.id);
  assert.deepEqual(createPresetStore(storage).load(), { saved: [second], hiddenBuiltIns: [] });
});

test("edits replace a saved preset in place and keep its ID", () => {
  const storage = memoryStorage();
  const store = createPresetStore(storage);
  const first = store.save("First", fields());
  const second = store.save("Second", fields());
  const edited = store.save("Renamed", fields().set("sets", "4"), first.id);
  assert.deepEqual(edited, { id: first.id, name: "Renamed", settings: { ...settings, sets: 4 } });
  assert.deepEqual(createPresetStore(storage).load().saved, [edited, second]);
});

test("removing an edited built-in hides it and removes its local override", () => {
  const storage = memoryStorage();
  const store = createPresetStore(storage);
  const saved = store.save("Planchas", fields());
  const override = store.save("My Planchas", fields(), builtInPresetId("planchas"));
  assert.deepEqual(createPresetStore(storage).load().saved, [saved, override]);
  store.hideBuiltIn("planchas");
  assert.deepEqual(createPresetStore(storage).load(), { saved: [saved], hiddenBuiltIns: ["planchas"] });
});

test("hiding a built-in persists that ID without removing other presets", () => {
  const storage = memoryStorage();
  const store = createPresetStore(storage);
  const saved = store.save("Planchas", fields());
  store.hideBuiltIn("planchas");
  store.hideBuiltIn("planchas");
  assert.deepEqual(createPresetStore(storage).load(), { saved: [saved], hiddenBuiltIns: ["planchas"] });
  assert.deepEqual(createPresetStore(memoryStorage()).load(), { saved: [], hiddenBuiltIns: [] });
});

test("missing, malformed, and partial storage do not break the preset list", () => {
  const storage = memoryStorage();
  const store = createPresetStore(storage);
  for (const value of [null, "{", "[]", '{"saved":null}']) {
    if (value !== null) storage.setItem(PRESETS_KEY, value);
    assert.deepEqual(store.load(), { saved: [], hiddenBuiltIns: [] });
  }
  const valid = { id: "id", name: "Intervals", settings };
  storage.setItem(PRESETS_KEY, JSON.stringify({
    saved: [null, { ...valid, settings: {} }, valid, valid],
    hiddenBuiltIns: [null, "planchas"],
  }));
  assert.deepEqual(store.load(), { saved: [valid], hiddenBuiltIns: ["planchas"] });
});

test("failed writes leave existing saved and built-in presets unchanged", () => {
  const storage = memoryStorage();
  const preset = createPresetStore(storage).save("Intervals", fields());
  const error = new Error("storage is full");
  const store = createPresetStore({ ...storage, setItem: () => { throw error; } });
  assert.throws(() => store.save("New", fields()), error);
  assert.throws(() => store.removeSaved(preset.id), error);
  assert.throws(() => store.hideBuiltIn("planchas"), error);
  assert.deepEqual(store.load(), { saved: [preset], hiddenBuiltIns: [] });
});

test("invalid inputs are not saved", () => {
  const store = createPresetStore(memoryStorage());
  assert.throws(() => store.save("  ", fields()), RangeError);
  for (const [key, value] of [["sets", "0"], ["work-seconds", "-1"], ["rest-seconds", "1.5"]]) {
    assert.throws(() => store.save("Invalid", fields().set(key, value)), RangeError);
  }
  assert.deepEqual(store.load(), { saved: [], hiddenBuiltIns: [] });
});
