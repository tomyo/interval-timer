import { activities } from "/lib/timer-phases.mjs";
import { TimerPlayback } from "/lib/timer-playback.mjs";

let audioContext;

/**
 * Custom element for an interval timer
 * @element interval-timer
 * @slot set - The current sets remaining
 * @slot minutes - The minutes left
 * @slot seconds - The seconds left
 * @slot activity - The activity name
 */
customElements.define(
  "interval-timer",
  class extends HTMLElement {
    intervalId = null;

    constructor() {
      super();

      this.set = this.querySelector("[slot=set]");
      this.minutes = this.querySelector("[slot=minutes]");
      this.seconds = this.querySelector("[slot=seconds]");
      this.activity = this.querySelector("[slot=activity]");
      this.sets = this.querySelector("input[name=sets]");
    }

    setUpIntervalTimer() {
      /** @type {import("/lib/timer-phases.mjs").Durations} */
      const durations = {};
      for (const activity of activities) {
        const minutes = this.querySelector(`[name=${activity}-minutes]`).valueAsNumber;
        const seconds = this.querySelector(`[name=${activity}-seconds]`).valueAsNumber;
        durations[activity] = Math.max(0, Math.trunc(minutes || 0) * 60 + Math.trunc(seconds || 0));
      }
      this.playback = new TimerPlayback(this.sets.valueAsNumber, durations);
      this.render();
    }

    startIntervalTimer() {
      if (!this.playback) this.setUpIntervalTimer();
      const cue = this.playback.play();
      if (cue) {
        playBeep(cue);
        this.intervalId = setInterval(this.tick, 1000);
      }
      this.render();
    }

    pauseIntervalTimer() {
      this.playback.pause();
      this.render();
    }

    doNextActivity() {
      const cue = this.playback.next();
      this.render();
      if (cue) playBeep(cue);
    }

    tick = () => {
      // Near-silent tone intended to help keep the page from being suspended.
      playBeep({ volume: 0.0001, length: 0.0001 });
      const cue = this.playback.tick();
      this.render();
      if (cue) playBeep(cue);
    };

    disconnectedCallback() {
      if (this.playback?.state == "running") this.pauseIntervalTimer();
    }

    render() {
      const { activity, state, secondsRemaining, setsRemaining, showSets } = this.playback;
      if (state != "running" && this.intervalId !== null) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }

      this.setAttribute("state", state);
      if (activity) this.setAttribute("activity", activity);
      else this.removeAttribute("activity");
      this.activity.textContent = activity == "preparation" ? "prepare" : activity ?? "finished";
      this.set.textContent = setsRemaining;
      this.set.toggleAttribute("hidden", !showSets);
      this.minutes.textContent = String(Math.floor(secondsRemaining / 60)).padStart(2, "0");
      this.seconds.textContent = String(secondsRemaining % 60).padStart(2, "0");
    }
  }
);

/**
 * Play a beep sound
 * @param {object} options
 * @param {number} options.volume - The volume of the beep (0-1)
 * @param {number} options.length - The length of the beep (in seconds)
 * @param {number} options.times - The number of times the beep should repeat, the pause is the same `length` as the beep
 *
 * @returns {AudioContext} The audio context
 */
function playBeep({ volume = 0.4, length = 0.2, times = 1 } = {}) {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();

  const oscillator = audioContext.createOscillator();
  oscillator.type = "sine"; // You can also use 'square', 'sawtooth', 'triangle'

  // Create a gain node to control volume
  const gainNode = audioContext.createGain();

  // Connect the gain node to the destination to control the output volume
  gainNode.connect(audioContext.destination);

  // Connect the oscillator to the gain node
  oscillator.connect(gainNode);

  // Set the frequency of the oscillator (in Hz)
  const f5 = 698.46;
  const f_5 = 739.99;
  const a_5 = 880.0;
  const freq = 1024;
  oscillator.frequency.setValueAtTime(freq, audioContext.currentTime);

  // Set the volume of the oscillator
  volume = Math.min(1, Math.max(0, volume));
  gainNode.gain.setValueAtTime(volume, audioContext.currentTime);

  // Start the oscillator
  oscillator.start();

  oscillator.stop(audioContext.currentTime + length);

  // Call itself recursively repeate the beeb `times` times.
  oscillator.onended = () => {
    if (times > 1) {
      setTimeout(() => {
        playBeep({ volume, length, times: times - 1 });
      }, length * 1000); // Use same audio length for pause length
    }
  };

  return audioContext;
}
