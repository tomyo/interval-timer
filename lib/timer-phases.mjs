/** @typedef {"preparation" | "work" | "rest" | "cooldown"} Activity */
/** @typedef {Partial<Record<Activity, number>>} Durations Phase lengths in whole seconds. */
/** @typedef {{activity: Activity, seconds: number, completesSet: boolean}} Phase */

/** @type {readonly Activity[]} */
export const activities = ["preparation", "work", "rest", "cooldown"];

/**
 * Yield the phases of a routine in playback order, omitting invalid or zero durations.
 * @param {number} sets
 * @param {Durations} durations
 * @returns {Generator<Phase, void>}
 */
export function* timerPhases(sets, durations) {
  if (!Number.isSafeInteger(sets) || sets < 1) return;

  const { preparation, work, rest, cooldown } = durations;
  if (isPositiveDuration(preparation)) {
    yield { activity: "preparation", seconds: preparation, completesSet: false };
  }

  const hasWork = isPositiveDuration(work);
  const hasRest = isPositiveDuration(rest);
  if (hasWork || hasRest) {
    for (let set = 1; set <= sets; set++) {
      const restThisSet = hasRest && set < sets;
      if (hasWork) yield { activity: "work", seconds: work, completesSet: !restThisSet };
      if (restThisSet) yield { activity: "rest", seconds: rest, completesSet: true };
    }
  }

  if (isPositiveDuration(cooldown)) {
    yield { activity: "cooldown", seconds: cooldown, completesSet: false };
  }
}

/** @param {number | undefined} seconds @returns {seconds is number} */
function isPositiveDuration(seconds) {
  return seconds !== undefined && Number.isSafeInteger(seconds) && seconds > 0;
}
