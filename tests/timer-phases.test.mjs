import assert from "node:assert/strict";
import { test } from "node:test";
import { timerPhases } from "../lib/timer-phases.mjs";

const durations = { preparation: 2, work: 5, rest: 3, cooldown: 4 };

test("two sets rest between work phases, never after the final one", () => {
  assert.deepEqual([...timerPhases(2, durations)], [
    { activity: "preparation", seconds: 2, completesSet: false },
    { activity: "work", seconds: 5, completesSet: false },
    { activity: "rest", seconds: 3, completesSet: true },
    { activity: "work", seconds: 5, completesSet: true },
    { activity: "cooldown", seconds: 4, completesSet: false },
  ]);
});

test("one set has no rest even when a rest duration is set", () => {
  const phases = [...timerPhases(1, durations)];
  assert.deepEqual(phases.map(({ activity }) => activity), ["preparation", "work", "cooldown"]);
  assert.equal(phases[1].completesSet, true);
});

test("zero preparation starts straight at work", () => {
  const phases = [...timerPhases(2, { ...durations, preparation: 0 })];
  assert.deepEqual(phases.map(({ activity }) => activity), ["work", "rest", "work", "cooldown"]);
});

test("zero rest and cooldown are omitted and each work phase completes a set", () => {
  assert.deepEqual([...timerPhases(2, { ...durations, rest: 0, cooldown: 0 })], [
    { activity: "preparation", seconds: 2, completesSet: false },
    { activity: "work", seconds: 5, completesSet: true },
    { activity: "work", seconds: 5, completesSet: true },
  ]);
});

test("invalid durations do not create phases that can never count down to zero", () => {
  assert.deepEqual([...timerPhases(1, { preparation: NaN, work: 1, rest: 1.5, cooldown: Infinity })], [
    { activity: "work", seconds: 1, completesSet: true },
  ]);
});

test("empty routines and invalid set counts yield no phases", () => {
  assert.deepEqual([...timerPhases(2, {})], []);
  for (const sets of [0, -1, 1.5, NaN, Infinity]) {
    assert.deepEqual([...timerPhases(sets, durations)], []);
  }
});
