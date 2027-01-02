// Sound routing for Babyz: standalone single-room pages keep the three original switches, while
// the full house page exposes Master + 5 category volumes (Babyz, Toys And Effects, Ambience,
// Music, Interface), Mute, and Mute When The Game Is In The Background for Options > Sound Options.
import {BROWSER_BACKGROUND_MUTE_KEY, createBrowserSoundLevels, validateBrowserSoundSettings} from "../shared/browser-sound-output.js";
import {BABYZ_SOUND_KEY, BABYZ_SOUND_OUTPUT_KEY, babyzPreferenceStorage} from "./storage.mjs";

export const BABYZ_SOUND_CHANNELS = Object.freeze([
  Object.freeze({id: "pets", key: "petsVolume", labelKey: "babyz.soundOptions.channel.babyz"}),
  Object.freeze({id: "effects", key: "effectsVolume"}),
  Object.freeze({id: "ambience", key: "ambienceVolume"}),
  Object.freeze({id: "music", key: "musicVolume"}),
  Object.freeze({id: "interface", key: "interfaceVolume"}),
]);

const SOUND_LEVEL_KEYS = Object.freeze(["volume", ...BABYZ_SOUND_CHANNELS.map(channel => channel.key)]);
const SOUND_ALL_KEYS = Object.freeze([...SOUND_LEVEL_KEYS, "muted"]);
const SOUND_DEFAULTS = Object.freeze({
  volume: 100,
  muted: false,
  ...Object.fromEntries(BABYZ_SOUND_CHANNELS.map(channel => [channel.key, 100])),
});

function categoryKeyForGroup(group) {
  if (group === "pets") return "petsVolume";
  if (group === "area" || group === "ambience") return "ambienceVolume";
  if (group === "music") return "musicVolume";
  if (group === "interface") return "interfaceVolume";
  return "effectsVolume";
}

export function createBabyzSoundController(doc, storage = null) {
  const prefStorage = babyzPreferenceStorage(storage);
  let state = {...SOUND_DEFAULTS};
  let backgroundMute = false;
  let migratedBackground = false;

  try {
    const rawOutput = storage?.getItem?.(BABYZ_SOUND_OUTPUT_KEY) ?? null;
    if (rawOutput !== null) {
      const parsed = JSON.parse(rawOutput);
      if (parsed?.version === 2) {
        const candidate = {volume: parsed.volume, muted: parsed.muted};
        for (const {key} of BABYZ_SOUND_CHANNELS) {
          if (parsed[key] !== undefined) candidate[key] = parsed[key];
        }
        validateBrowserSoundSettings(candidate, SOUND_ALL_KEYS, SOUND_LEVEL_KEYS);
        state = {...SOUND_DEFAULTS, ...candidate};
      }
    } else {
      const rawLegacy = storage?.getItem?.(BABYZ_SOUND_KEY) ?? null;
      if (rawLegacy !== null) {
        const legacy = JSON.parse(rawLegacy);
        if (legacy && typeof legacy === "object") {
          state = {
            ...SOUND_DEFAULTS,
            muted: legacy.on === false,
            ambienceVolume: legacy.area === false ? 0 : 100,
          };
          if (legacy.front === true) {
            backgroundMute = true;
            migratedBackground = true;
          }
          try {
            storage?.setItem?.(BABYZ_SOUND_OUTPUT_KEY, JSON.stringify({version: 2, ...state}));
          } catch {
            // Live routing still works when storage is read-only.
          }
        }
      }
    }
  } catch {
    state = {...SOUND_DEFAULTS};
  }

  try {
    const rawBg = prefStorage?.getItem?.(BROWSER_BACKGROUND_MUTE_KEY) ?? null;
    if (rawBg !== null) backgroundMute = rawBg === "true";
    else if (migratedBackground) prefStorage?.setItem?.(BROWSER_BACKGROUND_MUTE_KEY, "true");
  } catch {
    // Keep current session flag.
  }

  const active = new Map();
  let focused = typeof doc?.hasFocus === "function" ? doc.hasFocus() : true;
  const isBackground = () => doc?.hidden === true || doc?.visibilityState === "hidden" || !focused;

  function applyToAudio(audio, group) {
    if (!audio) return;
    const gain = (state.volume / 100) * (state[categoryKeyForGroup(group)] / 100);
    const silent = state.muted || gain <= 0 || (backgroundMute && isBackground());
    audio.muted = silent;
    try {
      audio.volume = Math.max(0, Math.min(1, gain));
    } catch {
      // EventTarget test doubles without a writable volume property still track muted.
    }
  }

  const rabbitMuted = () => state.muted || state.volume <= 0 ||
    (state.petsVolume <= 0 && state.effectsVolume <= 0) ||
    (backgroundMute && isBackground());
  const soundDetail = () => ({
    on: !state.muted && state.volume > 0,
    area: state.ambienceVolume > 0,
    front: backgroundMute,
    focused,
    hidden: Boolean(doc?.hidden),
    muted: rabbitMuted(),
  });
  doc?.addEventListener?.("babyz-sound-query", event => {
    if (event?.detail) Object.assign(event.detail, soundDetail());
  });

  function refresh() {
    for (const [audio, group] of active) applyToAudio(audio, group);
    const EventCtor = doc?.defaultView?.CustomEvent ?? CustomEvent;
    doc?.dispatchEvent?.(new EventCtor("babyz-sound-state", {detail: soundDetail()}));
  }

  doc?.addEventListener?.("babyz-audio", ({detail}) => {
    const audio = detail?.audio;
    const group = detail?.group;
    if (!audio) return;
    applyToAudio(audio, group);
    audio.addEventListener?.("play", () => {
      applyToAudio(audio, group);
      active.set(audio, group);
    });
    const forget = () => active.delete(audio);
    audio.addEventListener?.("pause", forget);
    audio.addEventListener?.("ended", forget);
    audio.addEventListener?.("error", forget);
  });

  const view = doc?.defaultView;
  view?.addEventListener?.("focus", () => { focused = true; refresh(); });
  view?.addEventListener?.("blur", () => { focused = false; refresh(); });
  doc?.addEventListener?.("visibilitychange", refresh);

  const levels = createBrowserSoundLevels({
    snapshot: () => ({...state}),
    apply(values) {
      validateBrowserSoundSettings(values, SOUND_ALL_KEYS, SOUND_LEVEL_KEYS);
      state = {...state, ...values};
      try {
        storage?.setItem?.(BABYZ_SOUND_OUTPUT_KEY, JSON.stringify({version: 2, ...state}));
      } catch {
        // Keep session volume changes when storage throws.
      }
      refresh();
      return {...state};
    },
  });

  const backgroundControl = Object.freeze({
    allowed: () => true,
    enabled: () => backgroundMute,
    set(value) {
      const next = value === true;
      if (next === backgroundMute) return;
      backgroundMute = next;
      try {
        prefStorage?.setItem?.(BROWSER_BACKGROUND_MUTE_KEY, String(next));
      } catch {
        // Keep session background mute when storage throws.
      }
      refresh();
    },
  });

  const sound = Object.freeze({
    snapshot: () => levels.snapshot(),
    apply: values => levels.apply(values),
    subscribe: listener => levels.subscribe(listener),
    backgroundMute: backgroundControl,
  });

  return Object.freeze({
    sound,
    channels: BABYZ_SOUND_CHANNELS,
    get activeCount() { return active.size; },
    refresh,
  });
}

export function bindSoundOptions(doc, storage) {
  const master = doc.getElementById("babyz-sounds");
  if (!master) {
    if (doc.getElementById("babyz-house")) {
      doc.babyzSoundController ??= createBabyzSoundController(doc, storage);
      return doc.babyzSoundController;
    }
    return null;
  }
  const area = doc.getElementById("babyz-area-sounds"), front = doc.getElementById("babyz-front-sounds");
  let saved;
  try {
    saved = JSON.parse(storage?.getItem(BABYZ_SOUND_KEY) ?? "null");
  } catch {
    // A missing or unreadable preference leaves the original defaults.
  }
  let on = saved?.on !== false, ambient = saved?.area !== false, frontOnly = saved?.front === true;
  function enableControls() {
    area.disabled = front.disabled = !master.checked;
  }
  function populate() {
    master.checked = on;
    area.checked = ambient;
    front.checked = frontOnly;
    enableControls();
  }
  populate();

  // Keep clocks, cues and looping sounds in step when the player changes a setting.
  // A record follows the master switch even when the window loses focus.
  const active = new Map();
  let focused = doc.hasFocus();
  function apply(audio, group) {
    audio.muted = !on || (group === "area" && !ambient) ||
      (group !== "music" && frontOnly && (!focused || doc.hidden));
  }
  doc.addEventListener("babyz-audio", ({detail: {audio, group}}) => {
    apply(audio, group);
    // A browser can reject play(). Track a recording only once playback starts.
    audio.addEventListener("play", () => {
      apply(audio, group);
      active.set(audio, group);
    });
    const forget = () => active.delete(audio);
    audio.addEventListener("pause", forget);
    audio.addEventListener("ended", forget);
    audio.addEventListener("error", forget);
  });
  const rabbitMuted = () => !on || (frontOnly && (!focused || Boolean(doc.hidden)));
  const soundDetail = () => ({on, area: ambient, front: frontOnly, focused, hidden: Boolean(doc.hidden), muted: rabbitMuted()});
  doc.addEventListener("babyz-sound-query", event => {
    if (event.detail) Object.assign(event.detail, soundDetail());
  });
  function refresh() {
    for (const [audio, group] of active) apply(audio, group);
    doc.dispatchEvent(new CustomEvent("babyz-sound-state", {detail: soundDetail()}));
  }
  function save() {
    on = master.checked;
    ambient = area.checked;
    frontOnly = front.checked;
    refresh();
    try {
      storage?.setItem(BABYZ_SOUND_KEY, JSON.stringify({on, area: ambient, front: frontOnly}));
    } catch {
      // The controls still work for this visit.
    }
  }
  master.addEventListener("change", enableControls);
  const form = doc.getElementById("house-options-form");
  if (form) {
    form.addEventListener("babyz-options-open", populate);
    form.addEventListener("submit", save);
  } else {
    for (const control of [master, area, front]) control.addEventListener("change", save);
  }
  doc.defaultView.addEventListener("focus", () => { focused = true; refresh(); });
  doc.defaultView.addEventListener("blur", () => { focused = false; refresh(); });
  doc.addEventListener("visibilitychange", refresh);
  refresh();
}
