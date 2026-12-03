import { activities } from "/lib/timer-phases.mjs";
import { builtInPresetId, createPresetStore } from "/lib/presets.mjs";

const fieldsTemplate = document.querySelector("#timer-fields");
for (const fields of document.querySelectorAll(".timer-fields")) {
  fields.append(document.importNode(fieldsTemplate.content, true));
}

const presets = document.querySelector("#presets");
const heading = presets.querySelector("h2");
const status = document.querySelector("#preset-status");
const template = document.querySelector("#saved-preset");
const menuTemplate = document.querySelector("#preset-menu");
const editor = document.querySelector("#preset-editor");
const editForm = editor.querySelector("form");
const editTitle = editor.querySelector("h3");
const editSubmit = editForm.querySelector("button[type=submit]");
const editError = editor.querySelector(".preset-edit-error");
const presetName = editForm.elements.namedItem("preset-name");
let activeEdit;
let menuNumber = 0;

// Access localStorage inside each operation: even the getter can be blocked.
const store = createPresetStore({
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});

function addMenu(card, id, builtIn) {
  const name = card.querySelector("legend").textContent?.trim();
  const options = menuTemplate.content.firstElementChild.cloneNode(true);
  const toggle = card.querySelector(".preset-menu-toggle");
  options.id = `preset-options-${++menuNumber}`;
  toggle.setAttribute("popovertarget", options.id);
  toggle.setAttribute("aria-label", `Options for ${name}`);
  toggle.setAttribute("aria-expanded", "false");
  options.addEventListener("toggle", (event) => {
    toggle.setAttribute("aria-expanded", String(event.newState === "open"));
  });
  card.querySelector(".preset-play").setAttribute("aria-label", `Play ${name}`);
  options.querySelector(".edit-preset").addEventListener("click", () => {
    options.hidePopover();
    toggle.focus();
    openEditor({ card, id, builtIn });
  });
  options.querySelector(".remove-preset").addEventListener("click", () => {
    if (!confirm(`Remove ${name}?`)) return;
    try {
      if (builtIn) store.hideBuiltIn(builtIn);
      else store.removeSaved(id);
    } catch {
      options.hidePopover();
      toggle.focus();
      status.textContent = "Could not remove the preset. Browser storage may be unavailable.";
      return;
    }
    card.remove();
    heading.focus();
    status.textContent = `Removed ${name}.`;
  });
  card.append(options);
}

function renderSettings(info, settings) {
  for (const activity of ["sets", ...activities]) {
    const row = document.createElement("div");
    const label = document.createElement("span");
    label.className = "preset-label";
    label.textContent = activity.toUpperCase();
    row.append(label);

    const fields = activity == "sets" ? ["sets"] : [`${activity}-minutes`, `${activity}-seconds`];
    row.hidden =
      activity == "preparation" || (activity == "cooldown" && fields.every((key) => !settings[key]));
    fields.forEach((key, index) => {
      if (index) row.append(":");
      const input = document.createElement("input");
      input.type = "number";
      input.name = key;
      input.readOnly = true;
      input.tabIndex = -1;
      input.value = String(settings[key] ?? 0).padStart(activity == "sets" ? 1 : 2, "0");
      input.setAttribute("aria-label", key.replace("-", " "));
      row.append(input);
    });
    info.append(row);
  }
}

function presetCard(preset, builtIn) {
  const card = template.content.firstElementChild.cloneNode(true);
  if (builtIn) card.dataset.builtIn = builtIn;
  card.querySelector("legend span").textContent = preset.name;
  renderSettings(card.querySelector(".info"), preset.settings);
  addMenu(card, preset.id, builtIn);
  return card;
}

let saved = [];
let hiddenBuiltIns = [];
try {
  ({ saved, hiddenBuiltIns } = store.load());
} catch {
  status.textContent = "Could not load saved presets. Quickstart and built-in presets are still available.";
}
for (const card of presets.querySelectorAll("[data-built-in]")) {
  for (const input of card.querySelectorAll("input")) {
    input.readOnly = true;
    input.tabIndex = -1;
  }
  const builtIn = card.dataset.builtIn;
  const id = builtInPresetId(builtIn);
  const override = saved.find((preset) => preset.id === id);
  if (hiddenBuiltIns.includes(builtIn)) card.remove();
  else if (override) card.replaceWith(presetCard(override, builtIn));
  else addMenu(card, id, builtIn);
  saved = saved.filter((preset) => preset.id !== id);
}
for (const preset of saved) presets.append(presetCard(preset));

function openEditor(edit = null) {
  activeEdit = edit;
  editForm.reset();
  editError.textContent = "";
  editTitle.textContent = edit ? "Edit preset" : "New preset";
  editSubmit.textContent = edit ? "Save changes" : "Save preset";
  if (edit) {
    const fields = new FormData(edit.card.querySelector("form"));
    // Built-ins can omit a field; keep the playback defaults for those fields.
    const settings = {
      "rest-seconds": 20,
      "cooldown-minutes": 0,
      "cooldown-seconds": 0,
      ...Object.fromEntries(fields),
    };
    for (const [key, value] of Object.entries(settings)) editForm.elements.namedItem(key).value = value;
    presetName.value = edit.card.querySelector("legend").textContent;
  } else {
    editForm.elements.namedItem("cooldown-seconds").value = "00";
  }
  editor.showModal();
}

document.querySelector("#add-preset").addEventListener("click", () => openEditor());
editor.querySelector(".cancel-preset-edit").addEventListener("click", () => editor.close());
editForm.addEventListener("submit", (event) => {
  event.preventDefault();
  let preset;
  try {
    preset = store.save(presetName.value, new FormData(editForm), activeEdit?.id);
  } catch (error) {
    editError.textContent =
      error instanceof RangeError
        ? error.message
        : "Could not update the preset. Browser storage may be unavailable.";
    return;
  }
  const updated = presetCard(preset, activeEdit?.builtIn);
  editor.close();
  if (activeEdit) {
    activeEdit.card.replaceWith(updated);
    updated.querySelector(".preset-menu-toggle").focus();
  } else {
    presets.append(updated);
  }
  status.textContent = `${activeEdit ? "Updated" : "Saved"} ${preset.name}.`;
});
