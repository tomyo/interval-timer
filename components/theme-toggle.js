/**
 * <theme-toggle> — cycling theme button: system → light → dark → system.
 *
 * Self-contained: renders its own shadow-DOM button and persists the choice
 * in localStorage under "theme-preference" (system | light | dark; the legacy
 * "☀️"/"🌑" values of earlier versions are migrated on first read).
 *
 * Page contract:
 * - "system" REMOVES data-theme from <html>, so plain `color-scheme: dark light`
 *   CSS (e.g. light-dark() colors) follows the OS setting, live.
 * - "light"/"dark" set data-theme="☀️" / data-theme="🌑" on <html>; style those
 *   two attribute values in the page to force a scheme.
 * - No OS-preference listener is needed: in "system" the absence of the
 *   attribute makes the page track the OS by itself.
 *
 * Anti-flash (optional but recommended): a one-liner in <head>, before the
 * stylesheets, applies a stored choice before first paint:
 *
 *   <script>try { const p = localStorage.getItem("theme-preference");
 *     if (p === "light") document.documentElement.dataset.theme = "☀️";
 *     else if (p === "dark") document.documentElement.dataset.theme = "🌑";
 *   } catch {}</script>
 *
 * Usage:
 *   <script type="module" src="theme-toggle.js"></script>
 *   <theme-toggle></theme-toggle> anywhere in <body>.
 */

const STORAGE_KEY = "theme-preference";
const STATES = ["system", "light", "dark"];
// Older versions of this component stored the attribute values directly.
const LEGACY = { "☀️": "light", "🌑": "dark" };

const ICONS = {
  system: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18" fill="currentColor" stroke="none"/></svg>`,
  light: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`,
  dark: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
};

const LABELS = {
  system: "Color theme: system — activate to switch to light",
  light: "Color theme: light — activate to switch to dark",
  dark: "Color theme: dark — activate to switch back to system",
};

const store = {
  get() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  },
  set(value) {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* private mode: choice just won't survive reloads */
    }
  },
};

class ThemeToggle extends HTMLElement {
  #state = "system";
  #button;

  connectedCallback() {
    const stored = store.get();
    this.#state = STATES.includes(stored) ? stored : (LEGACY[stored] ?? "system");

    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.innerHTML = `
        <style>
          :host { display: inline-block; }
          button {
            display: grid;
            place-items: center;
            inline-size: 44px;
            block-size: 44px;
            padding: 0;
            border: 0;
            border-radius: 50%;
            background: none;
            color: inherit;
            cursor: pointer;
          }
          button:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
          svg { display: block; }
        </style>
        <button type="button"></button>
      `;
      this.#button = this.shadowRoot.querySelector("button");
      this.#button.addEventListener("click", this);
    }

    this.#apply();
    this.#render();
  }

  handleEvent() {
    this.#state = STATES[(STATES.indexOf(this.#state) + 1) % STATES.length];
    store.set(this.#state);
    this.#apply();
    this.#render();
  }

  #apply() {
    const root = document.documentElement;
    if (this.#state === "light") root.dataset.theme = "☀️";
    else if (this.#state === "dark") root.dataset.theme = "🌑";
    else delete root.dataset.theme;
  }

  #render() {
    this.#button.innerHTML = ICONS[this.#state];
    this.#button.setAttribute("aria-label", LABELS[this.#state]);
  }
}

customElements.define("theme-toggle", ThemeToggle);
