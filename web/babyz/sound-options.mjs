// The three stored sound flags of General Options (babyz/rooms.md#sound-settings).
import {BABYZ_SOUND_KEY} from "./storage.mjs";

export function bindSoundOptions(doc, storage) {
  const master = doc.getElementById("babyz-sounds");
  if (!master) return;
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
