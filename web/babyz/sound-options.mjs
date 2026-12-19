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
  master.checked = saved?.on !== false;
  area.checked = saved?.area !== false;
  front.checked = saved?.front === true;

  // Keep clocks, cues and looping sounds in step when the player changes a setting.
  // A record follows the master switch even when the window loses focus.
  const active = new Map();
  let focused = doc.hasFocus();
  function apply(audio, group) {
    audio.muted = !master.checked || (group === "area" && !area.checked) ||
      (group !== "music" && front.checked && (!focused || doc.hidden));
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
  function refresh() {
    area.disabled = front.disabled = !master.checked;
    for (const [audio, group] of active) apply(audio, group);
  }
  for (const control of [master, area, front]) {
    control.addEventListener("change", () => {
      refresh();
      try {
        storage?.setItem(BABYZ_SOUND_KEY, JSON.stringify({on: master.checked, area: area.checked, front: front.checked}));
      } catch {
        // The controls still work for this visit.
      }
    });
  }
  doc.defaultView.addEventListener("focus", () => { focused = true; refresh(); });
  doc.defaultView.addEventListener("blur", () => { focused = false; refresh(); });
  doc.addEventListener("visibilitychange", refresh);
  refresh();
}
