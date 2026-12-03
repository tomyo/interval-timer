import { activities } from "./timer-phases.mjs";

export const PRESETS_KEY = "interval-timer.presets";

/** @param {string} id */
export const builtInPresetId = (id) => `built-in:${id}`;

const durationFields = activities.flatMap((activity) => [`${activity}-minutes`, `${activity}-seconds`]);

/** @typedef {{id: string, name: string, settings: Record<string, number>}} Preset */
/** @typedef {{saved: Preset[], hiddenBuiltIns: string[]}} PresetState */

/**
 * Snapshot the timer fields that `/timer/` accepts, including explicit zeros.
 * @param {{get(name: string): unknown}} fields
 * @returns {Record<string, number>}
 */
export function timerSettings(fields) {
  const entries = ["sets", ...durationFields].map((key) => {
    const raw = fields.get(key);
    const value = typeof raw == "string" || typeof raw == "number" ? Number(raw) : NaN;
    if (!Number.isSafeInteger(value) || value < (key == "sets" ? 1 : 0)) {
      throw new RangeError("Enter a set count and nonnegative whole-number durations.");
    }
    return [key, value];
  });
  return Object.fromEntries(entries);
}

/** @param {Pick<Storage, "getItem" | "setItem">} storage */
export function createPresetStore(storage) {
  /** @returns {PresetState} */
  function load() {
    const raw = storage.getItem(PRESETS_KEY);
    let data;
    try {
      data = JSON.parse(raw ?? "null");
    } catch {
      // Invalid JSON should not make the built-ins unavailable.
    }

    const saved = [];
    const seen = new Set();
    if (Array.isArray(data?.saved)) {
      for (const preset of data.saved) {
        if (typeof preset?.id != "string" || !preset.id || seen.has(preset.id)) continue;
        if (typeof preset.name != "string" || !preset.name.trim()) continue;
        try {
          const settings = timerSettings(new Map(Object.entries(preset.settings ?? {})));
          saved.push({ id: preset.id, name: preset.name, settings });
          seen.add(preset.id);
        } catch (error) {
          if (!(error instanceof RangeError)) throw error;
        }
      }
    }
    const hiddenBuiltIns = Array.isArray(data?.hiddenBuiltIns)
      ? data.hiddenBuiltIns.filter((id) => typeof id == "string")
      : [];
    return { saved, hiddenBuiltIns };
  }

  /** @param {PresetState} state */
  function write(state) {
    storage.setItem(PRESETS_KEY, JSON.stringify(state));
  }

  return {
    load,

    /**
     * @param {string} name
     * @param {{get(name: string): unknown}} fields
     * @param {string} [id] Existing preset or built-in override ID.
     * @returns {Preset}
     */
    save(name, fields, id = crypto.randomUUID()) {
      name = name.trim();
      if (!name) throw new RangeError("Enter a name for the preset.");
      const preset = { id, name, settings: timerSettings(fields) };
      const state = load();
      const index = state.saved.findIndex((item) => item.id === id);
      if (index === -1) state.saved.push(preset);
      else state.saved[index] = preset;
      write(state);
      return preset;
    },

    /** @param {string} id */
    removeSaved(id) {
      const state = load();
      state.saved = state.saved.filter((preset) => preset.id != id);
      write(state);
    },

    /** @param {string} id */
    hideBuiltIn(id) {
      const state = load();
      if (state.hiddenBuiltIns.includes(id)) return;
      state.hiddenBuiltIns.push(id);
      state.saved = state.saved.filter((preset) => preset.id !== builtInPresetId(id));
      write(state);
    },
  };
}
