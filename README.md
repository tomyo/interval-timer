# Interval Timer

A browser-based interval timer for workouts and other timed routines. Use Quickstart to set your own durations and number of sets, or pick a preset. Then press Play on the timer screen. The timer sounds cues as phases change and when the routine finishes.

To keep a routine, select the **+** button next to the Presets title (or **Save preset** below Quickstart's Start) and fill in the preset dialog: name, sets, preparation, work, rest, and cooldown. Each preset's title opens its menu, with **Edit** to open the same dialog and change those values in place, or **Remove** — after a confirmation prompt — to delete a saved routine or hide a built-in preset. All of these changes survive reloads in the same browser profile; they are not synced, and clearing this site's browser data restores the built-ins and deletes your saved routines.

The color-theme button at the top right cycles between following your device's setting, forced light, and forced dark. Like presets, the choice is remembered only in this browser profile.

## Run locally

From the repository root, run `make dev` or start the server directly with Python 3:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000/>. There is no build step, package install, or backend. Serve the project over HTTP rather than opening `index.html` as a file.

## How it works

- [`index.html`](index.html) contains the Quickstart form and presets. Both send the routine to `/timer/` as URL query parameters, so you can bookmark or share a configured routine. The URL does not store playback progress.
- [`timer/index.html`](timer/index.html) reads `sets` and the `<phase>-minutes` / `<phase>-seconds` parameters into the timer's inputs via [`lib/fillInputsFromURLParams.js`](lib/fillInputsFromURLParams.js). Omitted parameters keep the defaults in the timer page.
- [`lib/timer-phases.mjs`](lib/timer-phases.mjs) defines the phase order. [`lib/timer-playback.mjs`](lib/timer-playback.mjs) tracks the countdown, sets, and sound cues without depending on the browser. [`components/interval-timer.js`](components/interval-timer.js) schedules ticks, renders the timer, and plays the cues. [`components/interval-timer-controls.js`](components/interval-timer-controls.js) handles playback controls and requests a screen wake lock when supported.

A routine can start with preparation, repeats work with rest between sets, and ends with an optional cooldown. There is no rest after the final work phase. Zero-duration phases are skipped, so setting preparation to zero can start a routine directly at work.

## Automated tests

Run `make test` with Node.js 22 or newer. No npm install, browser, or local server is required. The tests check preset persistence; the browser smoke test checks launching a saved timer. They also drive playback one second at a time to check phase order, countdown boundaries, set counts, playback controls, and sound requests. They do not check DOM wiring, actual audio output, or browser and device behavior; use the smoke test for those.

## Browser smoke test

1. In Quickstart, enter two sets with 3 seconds each of preparation, work, rest, and cooldown (set all minute fields to zero). Start the routine and press Play. Check the phase order: prepare, work, rest, work, cooldown, finished. Listen for transition and finish cues.
2. Replay the routine. Check that pause holds the countdown, play resumes it, and Next advances one phase. Open one preset and verify its durations were carried over.
3. On a phone, check whether the screen stays awake during playback and whether the timer stays accurate after backgrounding and returning. Record the browser and OS; a screen wake lock does not guarantee background execution.
4. For offline testing, visit the home page online, then load a routine after the service worker takes control. Go offline and reload the same routine URL. Record what works; the worker caches requests as they are made rather than preloading every route.

For preset changes, create a preset with the **+** dialog using zero preparation and a short work phase. Reload, play it, and verify it starts at work. Edit a saved preset and a built-in preset with **Edit**, changing their names and a duration; the cards should update in place and keep their play buttons working. Then remove an edited built-in, a saved preset, and an untouched built-in, accepting each removal's confirmation prompt, and reload again: all three should stay gone; a fresh browser profile should still show every built-in. Verify that Quickstart **Start** still launches without saving.

If edits appear stale locally, try bypassing the service worker in browser developer tools, or unregister it and clear the site's cache.

## Hosting

Serve the files at the site root: routes, assets, and service worker registration use root-relative paths. Use HTTPS in production for service worker and wake lock support; `localhost` works for local development. [`manifest.json`](manifest.json) points to `timer.trasla.com.ar`; review its URL fields before deploying to a different domain. The production release and rollback process is not documented in this repository.
