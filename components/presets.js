import { activities } from "/lib/timer-phases.mjs";
import { createPresetStore, presetURL } from "/lib/presets.mjs";

const quickstart = document.querySelector("#quickstart");
const nameInput = document.querySelector("#preset-name");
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
  card.append(button);
}

/** @param {import("/lib/presets.mjs").Preset} preset */
function showPreset(preset) {
  const card = template.content.firstElementChild.cloneNode(true);
  card.querySelector("legend").textContent = preset.name;
  const durations = activities.map((activity) => {
    const minutes = preset.settings[`${activity}-minutes`];
    const seconds = preset.settings[`${activity}-seconds`];
    return `${activity} ${minutes}m ${seconds}s`;
  });
  card.querySelector(".preset-summary").textContent = [`Sets: ${preset.settings.sets}`, ...durations].join(" | ");
  const play = card.querySelector("a");
  play.href = presetURL(preset);
  play.setAttribute("aria-label", `Play ${preset.name}`);
  addRemoveButton(card, preset.name, () => store.removeSaved(preset.id));
  presets.append(card);
}

for (const card of presets.querySelectorAll("[data-built-in]")) {
  const name = card.querySelector("legend").textContent;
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

nameInput.addEventListener("input", () => nameInput.setCustomValidity(""));
// Enter in the name field should save, not submit Quickstart.
nameInput.addEventListener("keydown", (event) => {
  if (event.key != "Enter" || event.isComposing) return;
  event.preventDefault();
  savePreset();
});

document.querySelector("#save-preset").addEventListener("click", savePreset);

function savePreset() {
  if (!nameInput.value.trim()) {
    nameInput.setCustomValidity("Enter a name for the preset.");
    nameInput.reportValidity();
    nameInput.setCustomValidity("");
    return;
  }
  if (!quickstart.reportValidity()) return;

  let preset;
  try {
    preset = store.save(nameInput.value, new FormData(quickstart));
  } catch (error) {
    status.textContent = error instanceof RangeError
      ? error.message
      : "Could not save the preset. Browser storage may be unavailable.";
    return;
  }
  showPreset(preset);
  nameInput.value = "";
  status.textContent = `Saved ${preset.name}.`;
}
