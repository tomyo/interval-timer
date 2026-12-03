import { timerPhases } from "./timer-phases.mjs";

/** @typedef {import("./timer-phases.mjs").Durations} Durations */
/** @typedef {import("./timer-phases.mjs").Phase} Phase */
/** @typedef {"ready" | "running" | "paused" | "finished"} State */
/** @typedef {{length?: number, times?: number}} Cue */

/** Playback state. The caller schedules ticks and plays any cues returned by the timer. */
export class TimerPlayback {
  /** @type {Generator<Phase, void>} */
  #phases;
  /** @type {Phase | undefined} */
  #phase;
  #sets;
  #durations;

  /**
   * @param {number} sets
   * @param {Durations} durations Phase lengths in seconds.
   */
  constructor(sets, durations) {
    this.#sets = sets;
    this.#durations = { ...durations };
    /** @type {State} */
    this.state = "ready";
    this.#reset();
  }

  get activity() {
    return this.#phase?.activity;
  }

  #reset() {
    this.#phases = timerPhases(this.#sets, this.#durations);
    this.#phase = this.#phases.next().value || undefined;
    this.state = this.#phase ? "ready" : "finished";
    this.setsRemaining = this.#phase ? this.#sets : 0;
    this.secondsRemaining = this.#phase?.seconds ?? 0;
    this.showSets = false;
  }

  /** Start, resume, or replay a routine. @returns {Cue | undefined} */
  play() {
    if (this.state == "running") return;
    if (this.state == "finished") this.#reset();
    if (!this.#phase) return;

    this.state = "running";
    return { length: 0.5 };
  }

  /** Pause without changing the remaining time. */
  pause() {
    if (this.state == "running") this.state = "paused";
  }

  /** Advance by one second while running. @returns {Cue | undefined} */
  tick() {
    if (this.state != "running") return;

    this.secondsRemaining--;
    if (this.secondsRemaining == 0) return this.next();
    if (this.secondsRemaining <= 3) return { length: 0.1 };
  }

  /** Advance exactly one phase without resuming a paused timer. @returns {Cue | undefined} */
  next() {
    if (!this.#phase) return;

    this.showSets = true;
    if (this.#phase.completesSet) this.setsRemaining--;

    this.#phase = this.#phases.next().value || undefined;
    this.secondsRemaining = this.#phase?.seconds ?? 0;
    if (!this.#phase) {
      this.state = "finished";
      this.setsRemaining = 0;
      return { times: 3 };
    }

    if (this.state == "running") return this.activity == "work" ? { times: 2 } : { times: 1 };
  }
}
