import assert from "node:assert/strict";
import { test } from "node:test";
import { TimerPlayback } from "../lib/timer-playback.mjs";

test("the countdown rolls through the minute and switches phases at zero", () => {
  const timer = new TimerPlayback(1, { work: 60, cooldown: 5 });
  timer.play();
  timer.tick();
  assert.equal(timer.secondsRemaining, 59);
  for (let second = 0; second < 58; second++) timer.tick();
  assert.equal(timer.activity, "work");
  assert.equal(timer.secondsRemaining, 1);
  timer.tick();
  assert.equal(timer.activity, "cooldown");
  assert.equal(timer.secondsRemaining, 5);
});

test("sets count down after rest and after the final work phase", () => {
  const timer = new TimerPlayback(2, { work: 1, rest: 1, cooldown: 1 });
  timer.play();
  timer.tick();
  assert.equal(timer.activity, "rest");
  assert.equal(timer.setsRemaining, 2);
  timer.tick();
  assert.equal(timer.activity, "work");
  assert.equal(timer.setsRemaining, 1);
  timer.tick();
  assert.equal(timer.activity, "cooldown");
  assert.equal(timer.setsRemaining, 0);
});

test("pause holds the clock, play resumes it, and duplicate play does nothing", () => {
  const timer = new TimerPlayback(1, { work: 5 });
  timer.play();
  timer.tick();
  timer.pause();
  assert.equal(timer.state, "paused");
  assert.equal(timer.tick(), undefined);
  assert.equal(timer.secondsRemaining, 4);
  timer.play();
  assert.equal(timer.play(), undefined);
  timer.tick();
  assert.equal(timer.state, "running");
  assert.equal(timer.secondsRemaining, 3);
});

test("Next advances exactly one phase without unpausing or playing a transition cue", () => {
  const timer = new TimerPlayback(2, { preparation: 3, work: 5, rest: 4 });
  timer.play();
  timer.pause();
  assert.equal(timer.next(), undefined);
  assert.equal(timer.state, "paused");
  assert.equal(timer.activity, "work");
  assert.equal(timer.secondsRemaining, 5);
  assert.equal(timer.setsRemaining, 2);
});

test("finish is stable and replay resets phase, time, and sets", () => {
  const timer = new TimerPlayback(2, { preparation: 1, work: 1 });
  timer.play();
  timer.tick();
  timer.tick();
  timer.tick();
  assert.equal(timer.state, "finished");
  assert.equal(timer.activity, undefined);
  assert.equal(timer.tick(), undefined);
  assert.equal(timer.next(), undefined);
  assert.equal(timer.secondsRemaining, 0);
  assert.deepEqual(timer.play(), { length: 0.5 });
  assert.equal(timer.state, "running");
  assert.equal(timer.activity, "preparation");
  assert.equal(timer.secondsRemaining, 1);
  assert.equal(timer.setsRemaining, 2);
  assert.equal(timer.showSets, false);
});

test("playback requests start, work, warning, transition, and finish cues in order", () => {
  const timer = new TimerPlayback(1, { preparation: 5, work: 2, cooldown: 1 });
  assert.deepEqual(timer.play(), { length: 0.5 });
  assert.equal(timer.tick(), undefined);
  for (const second of [3, 2, 1]) {
    assert.deepEqual(timer.tick(), { length: 0.1 });
    assert.equal(timer.secondsRemaining, second);
  }
  assert.deepEqual(timer.tick(), { times: 2 });
  assert.deepEqual(timer.tick(), { length: 0.1 });
  assert.deepEqual(timer.tick(), { times: 1 });
  assert.deepEqual(timer.tick(), { times: 3 });
  assert.equal(timer.tick(), undefined);
});

test("an empty routine finishes without starting a countdown or requesting a cue", () => {
  const timer = new TimerPlayback(2, {});
  assert.equal(timer.state, "finished");
  assert.equal(timer.play(), undefined);
  assert.equal(timer.tick(), undefined);
  assert.equal(timer.secondsRemaining, 0);
});
