import { activities } from "/lib/timer-phases.mjs";
import { createPresetStore } from "/lib/presets.mjs";

const quickstart = document.querySelector("#quickstart");
const presets = document.querySelector("#presets");
const heading = presets.querySelector("h2");
const status = document.querySelector("#preset-status");
const template = document.querySelector("#saved-preset");

// Access localStorage inside each operation: even the getter can be blocked.
const store = createPresetStore({
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});

/**
 * @param {HTMLFieldSetElement} card
 * @param {string} name
 * @param {() => void} remove
 */
function addRemoveButton(card, name, remove) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "remove-preset";
  button.textContent = "Remove";
  button.setAttribute("aria-label", `Remove ${name}`);
  button.addEventListener("click", () => {
    try {
      remove();
    } catch {
      status.textContent = "Could not remove the preset. Browser storage may be unavailable.";
      return;
    }
    card.remove();
    heading.focus();
    status.textContent = `Removed ${name}.`;
  });
  card.querySelector(".preset-actions").append(button);
}

/** @param {import("/lib/presets.mjs").Preset} preset */
function showPreset(preset) {
  const card = template.content.firstElementChild.cloneNode(true);
  card.querySelector("legend").textContent = preset.name;
  const info = card.querySelector(".info");
  for (const activity of ["sets", ...activities]) {
    const row = document.createElement("div");
    const label = document.createElement("span");
    label.className = "preset-label";
    label.textContent = activity.toUpperCase();
    row.append(label);

    const fields = activity == "sets" ? ["sets"] : [`${activity}-minutes`, `${activity}-seconds`];
    row.hidden = activity == "preparation" ||
      (activity == "cooldown" && fields.every((key) => !preset.settings[key]));
    fields.forEach((key, index) => {
      if (index) row.append(":");
      const input = document.createElement("input");
      input.type = "number";
      input.name = key;
      input.min = activity == "sets" ? "1" : "0";
      input.required = true;
      input.value = String(preset.settings[key]).padStart(activity == "sets" ? 1 : 2, "0");
      input.setAttribute("aria-label", key.replace("-", " "));
      row.append(input);
    });
    info.append(row);
  }
  card.querySelector(".preset-play").setAttribute("aria-label", `Play ${preset.name}`);
  addRemoveButton(card, preset.name, () => store.removeSaved(preset.id));
  presets.append(card);
}

for (const card of presets.querySelectorAll("[data-built-in]")) {
  const name = card.querySelector("legend").textContent;
  card.querySelector(".preset-play").setAttribute("aria-label", `Play ${name}`);
  addRemoveButton(card, name, () => store.hideBuiltIn(card.dataset.builtIn));
}

try {
  const { saved, hiddenBuiltIns } = store.load();
  for (const card of presets.querySelectorAll("[data-built-in]")) {
    if (hiddenBuiltIns.includes(card.dataset.builtIn)) card.remove();
  }
  for (const preset of saved) showPreset(preset);
} catch {
  status.textContent = "Could not load saved presets. Quickstart and built-in presets are still available.";
}

document.querySelector("#save-preset").addEventListener("click", savePreset);

function savePreset() {
  if (!quickstart.reportValidity()) return;
  const name = window.prompt("Name this preset:");
  if (name === null) return;

  let preset;
  try {
    preset = store.save(name, new FormData(quickstart));
  } catch (error) {
    status.textContent = error instanceof RangeError
      ? error.message
      : "Could not save the preset. Browser storage may be unavailable.";
    return;
  }
  showPreset(preset);
  status.textContent = `Saved ${preset.name}.`;
}
